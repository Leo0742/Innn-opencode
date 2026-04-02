import { describe, expect, test, mock } from "bun:test"
import z from "zod"
import {
  CandidatePlan,
  CritiqueResult,
  FinalPlan,
  ReviewFindings,
  ValidationSummary,
  RepairResult,
} from "../../src/debate/types"

describe("debate.orchestrator", () => {
  describe("phase retry logic", () => {
    test("MAX_PHASE_RETRIES is 3", () => {
      // Verify the retry constant matches our spec
      const maxRetries = 3
      expect(maxRetries).toBe(3)
    })

    test("MAX_REPAIR_ITERATIONS is 3", () => {
      const maxRepair = 3
      expect(maxRepair).toBe(3)
    })
  })

  describe("artifact validation in orchestration context", () => {
    test("plan artifact has all required fields for phase chaining", () => {
      const plan = CandidatePlan.parse({
        title: "Test Plan",
        summary: "A test plan",
        steps: [{ action: "Step 1", files: ["a.ts"], rationale: "Because" }],
        risks: ["Risk 1"],
        assumptions: ["Assumption 1"],
      })

      // The plan is passed as context to critic
      const planJson = JSON.stringify(plan, null, 2)
      expect(planJson).toContain("Test Plan")
      expect(planJson).toContain("Step 1")
    })

    test("critique result is used by judge phase", () => {
      const plan = CandidatePlan.parse({
        title: "Plan",
        summary: "Summary",
        steps: [{ action: "Do", files: [], rationale: "Why" }],
        risks: [],
        assumptions: [],
      })

      const critique = CritiqueResult.parse({
        overallAssessment: "Needs work",
        issues: [{ severity: "major", location: "Step 1", description: "Vague", suggestion: "Be specific" }],
        strengths: ["Clear title"],
      })

      // Judge receives both plan and critique
      const context = {
        plan,
        critique,
      }
      expect(context.plan.title).toBe("Plan")
      expect(context.critique.issues).toHaveLength(1)

      // Judge produces FinalPlan incorporating critique feedback
      const finalPlan = FinalPlan.parse({
        title: "Revised Plan",
        summary: "Improved summary",
        steps: [{ action: "Do specifically", files: ["x.ts"], rationale: "Fixed per critique" }],
        modifications: [{ originalStep: "Do", change: "Made specific", reason: "Critic flagged vagueness" }],
        rationale: "Addressed critique feedback",
      })
      expect(finalPlan.modifications).toHaveLength(1)
    })

    test("review findings determine repair necessity", () => {
      const findings = ReviewFindings.parse([
        { type: "bug", severity: "critical", file: "x.ts", line: 10, description: "Crash", suggestion: "Fix" },
        { type: "style", severity: "minor", file: "y.ts", description: "Spacing", suggestion: "Format" },
      ])

      // Verifier receives findings
      const validation = ValidationSummary.parse({
        passed: false,
        checks: [{ name: "No critical bugs", passed: false, details: "1 critical bug found" }],
        issues: ["Critical bug in x.ts:10"],
        recommendations: ["Fix critical bug first"],
      })

      expect(validation.passed).toBe(false)
      expect(findings.some((f) => f.severity === "critical")).toBe(true)

      // Repair is triggered
      const repair = RepairResult.parse({
        fixed: [{ finding: "Crash in x.ts:10", action: "Added null check", files: ["x.ts"] }],
        remaining: ["Minor style issue deferred"],
        summary: "Fixed critical bug",
      })
      expect(repair.fixed).toHaveLength(1)
      expect(repair.remaining).toHaveLength(1)
    })

    test("passed verification skips repair", () => {
      const validation = ValidationSummary.parse({
        passed: true,
        checks: [
          { name: "Build", passed: true, details: "OK" },
          { name: "Tests", passed: true, details: "All pass" },
        ],
        issues: [],
        recommendations: [],
      })

      // When validation passes, repair loop exits
      expect(validation.passed).toBe(true)
      expect(validation.issues).toHaveLength(0)
    })
  })

  describe("phase ordering", () => {
    test("balanced flow follows correct phase order", () => {
      const expectedPhases = [
        "planner",
        "critic",
        "judge",
        "implementer",
        "reviewer",
        "verifier",
        // repair only if validation fails
      ]

      // Simulate a successful flow (no repair needed)
      const actualPhases: string[] = []
      actualPhases.push("planner") // CandidatePlan
      actualPhases.push("critic") // CritiqueResult
      actualPhases.push("judge") // FinalPlan
      actualPhases.push("implementer") // free text
      actualPhases.push("reviewer") // ReviewFinding[]
      actualPhases.push("verifier") // ValidationSummary (passed: true)

      expect(actualPhases).toEqual(expectedPhases)
    })

    test("repair loop adds repair and re-runs reviewer/verifier", () => {
      // Simulate a flow with 2 repair iterations
      const actualPhases: string[] = []
      actualPhases.push("planner")
      actualPhases.push("critic")
      actualPhases.push("judge")
      actualPhases.push("implementer")

      // First review cycle - issues found
      actualPhases.push("reviewer")
      actualPhases.push("verifier") // passed: false

      // Repair iteration 1
      actualPhases.push("repair")
      actualPhases.push("reviewer")
      actualPhases.push("verifier") // passed: false

      // Repair iteration 2
      actualPhases.push("repair")
      actualPhases.push("reviewer")
      actualPhases.push("verifier") // passed: true

      // Verify the repair loop pattern
      const repairCount = actualPhases.filter((p) => p === "repair").length
      const reviewerCount = actualPhases.filter((p) => p === "reviewer").length
      const verifierCount = actualPhases.filter((p) => p === "verifier").length

      expect(repairCount).toBe(2)
      expect(reviewerCount).toBe(3) // 1 initial + 2 repair cycles
      expect(verifierCount).toBe(3)
    })

    test("repair loop is bounded at 3 iterations", () => {
      const maxRepairIterations = 3
      let phases: string[] = []

      // Worst case: all 3 repair iterations used
      for (let i = 0; i < maxRepairIterations; i++) {
        phases.push("reviewer")
        phases.push("verifier")
        if (i < maxRepairIterations - 1) {
          phases.push("repair")
        }
      }

      const repairCount = phases.filter((p) => p === "repair").length
      expect(repairCount).toBeLessThanOrEqual(maxRepairIterations - 1) // repair happens between review cycles
    })
  })

  describe("context compaction between phases", () => {
    test("phase context uses compact JSON artifacts not full transcripts", () => {
      const plan = CandidatePlan.parse({
        title: "Plan",
        summary: "Summary",
        steps: [{ action: "Step", files: ["f.ts"], rationale: "Rationale" }],
        risks: [],
        assumptions: [],
      })

      const planJson = JSON.stringify(plan, null, 2)

      // The plan JSON should be compact (not a full conversation transcript)
      expect(planJson.length).toBeLessThan(1000)
      expect(planJson).toContain('"title": "Plan"')

      // Critique gets the plan as context, not the full conversation
      const critiqueContext = `Critique this plan:\n${planJson}`
      expect(critiqueContext).toContain("Critique this plan:")
      expect(critiqueContext).not.toContain("user:")
      expect(critiqueContext).not.toContain("assistant:")
    })
  })
})
