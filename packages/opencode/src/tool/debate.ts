import { Tool } from "./tool"
import z from "zod"
import { Session } from "../session"
import { MessageV2 } from "../session/message-v2"
import { runDebate } from "../debate/orchestrator"
import { DebatePreset, DebateConfig, PRESET_DESCRIPTIONS } from "../debate/config"

const parameters = z.object({
  description: z.string().describe("A short (3-5 words) description of the debate task"),
  prompt: z.string().describe("The task for the debate to address"),
  preset: DebatePreset.optional().describe("Preset: fast (quick review), balanced (recommended), deep (strict review)"),
  config: z
    .object({
      plannerCount: z.number().int().min(1).max(3).optional(),
      critiqueRounds: z.number().int().min(1).max(3).optional(),
      reviewerCount: z.number().int().min(1).max(3).optional(),
      verifierEnabled: z.boolean().optional(),
      repairLoopCount: z.number().int().min(0).max(5).optional(),
      reviewStrictness: z.enum(["lenient", "standard", "strict"]).optional(),
    })
    .optional()
    .describe("Custom config overrides (used when preset is not specified or to override preset defaults)"),
})

export const DebateTool = Tool.define("debate", async () => {
  const description = [
    "Run a multi-agent debate to plan, implement, and verify a task.",
    "Uses structured output for each phase: planner, critic, judge, implementer, reviewer, verifier, repair.",
    "",
    "Presets:",
    ...Object.entries(PRESET_DESCRIPTIONS).map(([k, v]) => `- ${k}: ${v}`),
  ].join(" ")

  return {
    description,
    parameters,
    async execute(params: z.infer<typeof parameters>, ctx) {
      const session = await Session.create({
        parentID: ctx.sessionID,
        title: params.description + " (debate)",
      })

      const msg = await MessageV2.get({ sessionID: ctx.sessionID, messageID: ctx.messageID })
      if (msg.info.role !== "assistant") throw new Error("Not an assistant message")

      const model = {
        modelID: msg.info.modelID,
        providerID: msg.info.providerID,
      }

      ctx.metadata({
        title: params.description,
        metadata: {
          sessionId: session.id,
          model,
          preset: params.preset ?? "balanced",
        },
      })

      const configOverrides: Partial<z.infer<typeof DebateConfig>> = {
        preset: params.preset ?? "balanced",
        ...params.config,
      }

      const result = await runDebate({
        sessionID: session.id,
        model,
        task: params.prompt,
        config: configOverrides,
      })

      const pv = result.postVerification
      const output = [
        `task_id: ${session.id}`,
        "",
        `**Preset**: ${result.config.preset}`,
        "",
        "## Debate Result",
        "",
        `**Plan**: ${result.plan.title}`,
        `**Summary**: ${result.plan.summary}`,
        "",
        "**Steps**:",
        ...result.plan.steps.map((s, i) => `${i + 1}. ${s.action} (${s.files.join(", ")})`),
        "",
        `**LLM Validation**: ${result.validation.passed ? "PASSED" : "FAILED"}`,
        `**Post-Verification**: ${pv.overallPassed ? "PASSED" : "FAILED"}`,
        `  - Typecheck: ${pv.typecheckPassed ? "PASSED" : "FAILED"}`,
        `  - Tests: ${pv.testsPassed ? "PASSED" : "FAILED"}`,
        result.validation.issues.length
          ? "\n**Issues**:\n" + result.validation.issues.map((issue) => `- ${issue}`).join("\n")
          : "",
        result.findings.length
          ? "\n**Findings**:\n" + result.findings.map((f) => `- [${f.severity}] ${f.description}`).join("\n")
          : "",
        "",
        `**Phases**: ${result.phases.join(" -> ")}`,
      ]
        .filter(Boolean)
        .join("\n")

      return {
        title: params.description,
        metadata: {
          sessionId: session.id,
          model,
          phases: result.phases,
          preset: result.config.preset,
          validationPassed: pv.overallPassed,
          typecheckPassed: pv.typecheckPassed,
          testsPassed: pv.testsPassed,
        },
        output,
      }
    },
  }
})
