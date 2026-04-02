import z from "zod"
import { execSync } from "child_process"
import { SessionPrompt } from "../session/prompt"
import { SessionID } from "../session/schema"
import { ProviderID, ModelID } from "../provider/schema"
import { CandidatePlan, CritiqueResult, FinalPlan, ReviewFindings, ValidationSummary, RepairResult } from "./types"
import { DebateConfig, resolveDebateConfig, resolveRoleModel, type ResolvedDebateConfig, type RoleName } from "./config"
import { DebatePrompts } from "./prompts"
import { DebateEvent } from "./events"
import { Bus } from "../bus"
import { Log } from "../util/log"
import { Instance } from "../project/instance"

const log = Log.create({ service: "debate.orchestrator" })

export type DebateResult = {
  plan: z.infer<typeof FinalPlan>
  findings: z.infer<typeof ReviewFindings>
  validation: z.infer<typeof ValidationSummary>
  phases: string[]
  postVerification: PostVerification
  config: ResolvedDebateConfig
}

export type PostVerification = {
  typecheckPassed: boolean
  typecheckOutput: string
  testsPassed: boolean
  testsOutput: string
  overallPassed: boolean
}

const MAX_PHASE_RETRIES = 3
const COMMAND_TIMEOUT_MS = 60_000

function getCwd(): string {
  try {
    return Instance.directory
  } catch {
    return process.cwd()
  }
}

function runCommand(cmd: string): { success: boolean; output: string } {
  try {
    const output = execSync(cmd, {
      cwd: getCwd(),
      timeout: COMMAND_TIMEOUT_MS,
      encoding: "utf-8",
      stdio: ["pipe", "pipe", "pipe"],
      env: { ...process.env, FORCE_COLOR: "0" },
    })
    return { success: true, output: output.trim() }
  } catch (err: any) {
    const output = err.stdout ? err.stdout.trim() : err.message
    return { success: false, output }
  }
}

export function runPostVerification(): PostVerification {
  log.info("post-verification", { step: "typecheck" })
  const typecheck = runCommand("bun typecheck")
  log.info("post-verification", { step: "typecheck", passed: typecheck.success })

  log.info("post-verification", { step: "test" })
  const tests = runCommand("bun test --timeout 30000")
  log.info("post-verification", { step: "test", passed: tests.success })

  return {
    typecheckPassed: typecheck.success,
    typecheckOutput: typecheck.output.slice(-500),
    testsPassed: tests.success,
    testsOutput: tests.output.slice(-500),
    overallPassed: typecheck.success && tests.success,
  }
}

async function emitPhaseStart(sessionID: SessionID, phase: string, iteration?: number) {
  log.info("phase", { step: phase, iteration })
  try {
    await Bus.publish(DebateEvent.PhaseStart, { sessionID, phase, iteration })
  } catch {
    // Bus may not be available in test context
  }
}

async function emitPhaseComplete(sessionID: SessionID, phase: string, iteration?: number, artifactSummary?: string) {
  try {
    await Bus.publish(DebateEvent.PhaseComplete, { sessionID, phase, iteration, artifactSummary })
  } catch {}
}

async function runPhase<T>(opts: {
  sessionID: SessionID
  model: { providerID: ProviderID; modelID: ModelID }
  agent: string
  prompt: string
  schema: z.ZodType | null
  system?: string
}): Promise<T | undefined> {
  for (let attempt = 0; attempt < MAX_PHASE_RETRIES; attempt++) {
    const format = opts.schema
      ? { type: "json_schema" as const, schema: z.toJSONSchema(opts.schema), retryCount: 0 }
      : { type: "text" as const }

    const result = await SessionPrompt.prompt({
      sessionID: opts.sessionID,
      parts: [{ type: "text", text: opts.prompt }],
      format,
      agent: opts.agent,
      model: opts.model,
      system: opts.system,
    })

    if (result.info.role === "assistant") {
      if (opts.schema && result.info.structured !== undefined) {
        return opts.schema.parse(result.info.structured) as T
      }
      if (!opts.schema) return undefined
    }

    if (attempt < MAX_PHASE_RETRIES - 1) {
      log.warn("phase retry", { agent: opts.agent, attempt: attempt + 1 })
      try {
        await Bus.publish(DebateEvent.PhaseRetry, {
          sessionID: opts.sessionID,
          phase: opts.agent.replace("debate-", ""),
          attempt: attempt + 1,
        })
      } catch {}
    }
  }

  throw new Error(`Debate phase "${opts.agent}" failed after ${MAX_PHASE_RETRIES} attempts`)
}

function resolvePhaseModel(
  role: RoleName,
  config: ResolvedDebateConfig,
  fallback: { providerID: string; modelID: string },
): { providerID: ProviderID; modelID: ModelID } {
  const resolved = resolveRoleModel(role, config, fallback)
  return {
    providerID: ProviderID.make(resolved.providerID),
    modelID: ModelID.make(resolved.modelID),
  }
}

function buildPhaseSystem(role: RoleName, config: ResolvedDebateConfig, extraSystem?: string): string | undefined {
  const customInstruction = config.roles[role]?.customInstruction
  const rolePrompt = DebatePrompts.buildSystemPrompt(role, customInstruction)
  const parts = [rolePrompt]
  if (extraSystem) parts.push(extraSystem)
  return parts.join("\n\n")
}

const VERIFY_EXTRA = `Before calling StructuredOutput, you MUST run these commands and use their ACTUAL output in your validation:
1. Run: git diff --stat HEAD to see what files were changed
2. Run: git diff HEAD to see the actual changes
3. Run: bun typecheck (or ./node_modules/.bin/tsgo --noEmit) for type errors
4. Run: bun test --timeout 30000 for test failures

For each check in your ValidationSummary, use the REAL command output as details.
If any command fails, set passed: false for that check.
If typecheck or tests fail, the overall passed MUST be false.
Do NOT fabricate results - only report what the commands actually output.`

const REPAIR_EXTRA = `Before calling StructuredOutput, you MUST:
1. Run: git diff --stat HEAD to see the current state
2. Read the files with issues to understand the problem
3. Make the necessary edits to fix the issues
4. Run: bun typecheck (or ./node_modules/.bin/tsgo --noEmit) to verify type errors are fixed
5. Run: bun test --timeout 30000 to verify tests pass

Report what you actually fixed and what remains.`

export async function runDebate(input: {
  sessionID: SessionID
  model: { providerID: string; modelID: string }
  task: string
  config?: Partial<DebateConfig>
}): Promise<DebateResult> {
  const { sessionID, task } = input
  const config = resolveDebateConfig(input.config?.preset ?? "balanced", input.config)
  const fallback = input.model
  const phases: string[] = []

  // Phase 1: Planner
  await emitPhaseStart(sessionID, "planner")
  const plan = await runPhase<z.infer<typeof CandidatePlan>>({
    sessionID,
    model: resolvePhaseModel("planner", config, fallback),
    agent: "debate-planner",
    prompt: task,
    schema: CandidatePlan,
    system: buildPhaseSystem("planner", config),
  })
  if (!plan) throw new Error("Planner phase produced no output")
  phases.push("planner")
  await emitPhaseComplete(sessionID, "planner", undefined, plan.title)

  // Phase 2: Critic
  await emitPhaseStart(sessionID, "critic")
  const critique = await runPhase<z.infer<typeof CritiqueResult>>({
    sessionID,
    model: resolvePhaseModel("critic", config, fallback),
    agent: "debate-critic",
    prompt: `Critique this plan for the task: ${task}\n\nPlan:\n${JSON.stringify(plan, null, 2)}`,
    schema: CritiqueResult,
    system: buildPhaseSystem("critic", config),
  })
  if (!critique) throw new Error("Critic phase produced no output")
  phases.push("critic")
  await emitPhaseComplete(sessionID, "critic", undefined, `${critique.issues.length} issues found`)

  // Phase 3: Judge
  await emitPhaseStart(sessionID, "judge")
  const finalPlan = await runPhase<z.infer<typeof FinalPlan>>({
    sessionID,
    model: resolvePhaseModel("judge", config, fallback),
    agent: "debate-judge",
    prompt: [
      `Synthesize the plan and critique into a final plan for: ${task}`,
      "",
      "Original Plan:",
      JSON.stringify(plan, null, 2),
      "",
      "Critique:",
      JSON.stringify(critique, null, 2),
    ].join("\n"),
    schema: FinalPlan,
    system: buildPhaseSystem("judge", config),
  })
  if (!finalPlan) throw new Error("Judge phase produced no output")
  phases.push("judge")
  await emitPhaseComplete(sessionID, "judge", undefined, finalPlan.title)

  // Phase 4: Implementer
  await emitPhaseStart(sessionID, "implementer")
  await runPhase<void>({
    sessionID,
    model: resolvePhaseModel("implementer", config, fallback),
    agent: "debate-implementer",
    prompt: [
      `Implement this plan for: ${task}`,
      "",
      "Plan (execute ALL steps):",
      JSON.stringify(finalPlan, null, 2),
      "",
      "Use Read, Glob, Grep, Bash to understand the codebase.",
      "Use Edit/Write to make changes.",
      "Run bun typecheck after your changes to verify no type errors.",
    ].join("\n"),
    schema: null,
    system: buildPhaseSystem("implementer", config),
  })
  phases.push("implementer")
  await emitPhaseComplete(sessionID, "implementer")

  // Phase 5-7: Review, Verify, Repair loop
  let findings: z.infer<typeof ReviewFindings> = []
  let validation: z.infer<typeof ValidationSummary> | undefined
  const maxRepairIterations = config.repairLoopCount
  const reviewerEnabled = config.roles.reviewer?.enabled !== false
  const verifierEnabled = config.verifierEnabled && config.roles.verifier?.enabled !== false

  for (let iteration = 0; iteration < maxRepairIterations; iteration++) {
    // Reviewer
    if (reviewerEnabled) {
      await emitPhaseStart(sessionID, "reviewer", iteration)
      findings =
        (await runPhase<z.infer<typeof ReviewFindings>>({
          sessionID,
          model: resolvePhaseModel("reviewer", config, fallback),
          agent: "debate-reviewer",
          prompt: [
            `Review this implementation for: ${task}`,
            "",
            "Plan that was implemented:",
            JSON.stringify(finalPlan, null, 2),
            "",
            "Run git diff HEAD to see the actual changes.",
            "Read the changed files to review the implementation.",
            config.reviewStrictness === "strict" ? "\nBe EXTREMELY thorough. Flag even minor issues." : "",
          ].join("\n"),
          schema: ReviewFindings,
          system: buildPhaseSystem("reviewer", config),
        })) ?? []
      phases.push("reviewer")
      await emitPhaseComplete(sessionID, "reviewer", iteration, `${findings.length} findings`)
    }

    // Verifier
    if (verifierEnabled) {
      await emitPhaseStart(sessionID, "verifier", iteration)
      validation = await runPhase<z.infer<typeof ValidationSummary>>({
        sessionID,
        model: resolvePhaseModel("verifier", config, fallback),
        agent: "debate-verifier",
        prompt: [
          `Verify this implementation for: ${task}`,
          "",
          "Plan that should have been implemented:",
          JSON.stringify(finalPlan, null, 2),
          "",
          "Review findings to check:",
          JSON.stringify(findings, null, 2),
        ].join("\n"),
        schema: ValidationSummary,
        system: buildPhaseSystem("verifier", config, VERIFY_EXTRA),
      })
      if (!validation) throw new Error("Verifier phase produced no output")
      phases.push("verifier")

      // Post-verification
      const postVerify = runPostVerification()
      log.info("post-verification result", {
        typecheck: postVerify.typecheckPassed,
        tests: postVerify.testsPassed,
        overall: postVerify.overallPassed,
      })

      if (postVerify.overallPassed) {
        validation.passed = true
        await emitPhaseComplete(sessionID, "verifier", iteration, "PASSED")
        break
      }

      validation.passed = false
      const realIssues = []
      if (!postVerify.typecheckPassed) {
        realIssues.push(`Typecheck failed: ${postVerify.typecheckOutput.slice(-200)}`)
      }
      if (!postVerify.testsPassed) {
        realIssues.push(`Tests failed: ${postVerify.testsOutput.slice(-200)}`)
      }
      validation.issues = realIssues
      await emitPhaseComplete(sessionID, "verifier", iteration, "FAILED")
    } else {
      validation = {
        passed: true,
        checks: [],
        issues: [],
        recommendations: [],
      }
    }

    if (validation.passed) break

    // Repair
    const repairEnabled = config.roles.repair?.enabled !== false
    if (iteration < maxRepairIterations - 1 && repairEnabled) {
      await emitPhaseStart(sessionID, "repair", iteration)
      await runPhase<z.infer<typeof RepairResult>>({
        sessionID,
        model: resolvePhaseModel("repair", config, fallback),
        agent: "debate-repair",
        prompt: [
          `Fix these issues for: ${task}`,
          "",
          "Plan:",
          JSON.stringify(finalPlan, null, 2),
          "",
          "Validation Issues (REAL command output):",
          JSON.stringify(validation.issues, null, 2),
          "",
          "Review Findings:",
          JSON.stringify(findings, null, 2),
          "",
          "You MUST run bun typecheck and bun test after your fixes.",
        ].join("\n"),
        schema: RepairResult,
        system: buildPhaseSystem("repair", config, REPAIR_EXTRA),
      })
      phases.push("repair")
      await emitPhaseComplete(sessionID, "repair", iteration)
    }
  }

  // Final post-verification
  const finalPostVerify = verifierEnabled
    ? runPostVerification()
    : {
        typecheckPassed: true,
        typecheckOutput: "",
        testsPassed: true,
        testsOutput: "",
        overallPassed: true,
      }

  try {
    await Bus.publish(DebateEvent.Complete, {
      sessionID,
      phases,
      validationPassed: finalPostVerify.overallPassed,
    })
  } catch {}

  return {
    plan: finalPlan,
    findings,
    validation: validation!,
    phases,
    postVerification: finalPostVerify,
    config,
  }
}
