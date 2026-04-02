import { describe, expect, test } from "bun:test"
import z from "zod"
import {
  CandidatePlan,
  CritiqueResult,
  FinalPlan,
  ReviewFinding,
  ReviewFindings,
  ValidationSummary,
  RepairResult,
} from "../../src/debate/types"

describe("debate.types", () => {
  describe("CandidatePlan", () => {
    test("accepts valid plan", () => {
      const result = CandidatePlan.safeParse({
        title: "Add dark mode",
        summary: "Add dark mode toggle to settings",
        steps: [
          { action: "Create theme provider", files: ["src/theme.ts"], rationale: "Need a context for theme state" },
          { action: "Add toggle component", files: ["src/Toggle.tsx"], rationale: "User-facing control" },
        ],
        risks: ["May affect existing styles"],
        assumptions: ["React 18+ is available"],
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.title).toBe("Add dark mode")
        expect(result.data.steps).toHaveLength(2)
        expect(result.data.steps[0].action).toBe("Create theme provider")
      }
    })

    test("rejects plan without required fields", () => {
      const result = CandidatePlan.safeParse({ title: "Only title" })
      expect(result.success).toBe(false)
    })

    test("rejects plan with wrong types", () => {
      const result = CandidatePlan.safeParse({
        title: 123,
        summary: "ok",
        steps: [],
        risks: [],
        assumptions: [],
      })
      expect(result.success).toBe(false)
    })

    test("accepts empty arrays for risks and assumptions", () => {
      const result = CandidatePlan.safeParse({
        title: "Simple",
        summary: "A simple plan",
        steps: [{ action: "Do it", files: [], rationale: "Just do it" }],
        risks: [],
        assumptions: [],
      })
      expect(result.success).toBe(true)
    })
  })

  describe("CritiqueResult", () => {
    test("accepts valid critique", () => {
      const result = CritiqueResult.safeParse({
        overallAssessment: "Good plan with minor issues",
        issues: [
          {
            severity: "major",
            location: "Step 2",
            description: "Missing error handling",
            suggestion: "Add try-catch around API calls",
          },
        ],
        strengths: ["Clear structure", "Good rationale"],
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.issues[0].severity).toBe("major")
      }
    })

    test("accepts critique with no issues", () => {
      const result = CritiqueResult.safeParse({
        overallAssessment: "Excellent plan",
        issues: [],
        strengths: ["Comprehensive"],
      })
      expect(result.success).toBe(true)
    })

    test("rejects invalid severity", () => {
      const result = CritiqueResult.safeParse({
        overallAssessment: "test",
        issues: [{ severity: "low", location: "x", description: "y", suggestion: "z" }],
        strengths: [],
      })
      expect(result.success).toBe(false)
    })
  })

  describe("FinalPlan", () => {
    test("accepts valid final plan", () => {
      const result = FinalPlan.safeParse({
        title: "Final: Add dark mode",
        summary: "Revised approach with accessibility",
        steps: [
          { action: "Create provider", files: ["theme.ts"], rationale: "State management" },
          { action: "Add WCAG compliance", files: ["a11y.ts"], rationale: "Accessibility requirement from critique" },
        ],
        modifications: [
          {
            originalStep: "Add toggle",
            change: "Added accessibility check",
            reason: "Critic flagged missing a11y",
          },
        ],
        rationale: "Merged original plan with critique feedback to improve accessibility",
      })
      expect(result.success).toBe(true)
    })
  })

  describe("ReviewFinding", () => {
    test("accepts valid finding", () => {
      const result = ReviewFinding.safeParse({
        type: "bug",
        severity: "critical",
        file: "src/theme.ts",
        line: 42,
        description: "Null reference on undefined theme",
        suggestion: "Add null check before accessing theme.colors",
      })
      expect(result.success).toBe(true)
    })

    test("accepts finding without line number", () => {
      const result = ReviewFinding.safeParse({
        type: "improvement",
        severity: "minor",
        file: "src/theme.ts",
        description: "Could use memoization",
        suggestion: "Wrap in useMemo",
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.line).toBeUndefined()
      }
    })

    test("rejects invalid type", () => {
      const result = ReviewFinding.safeParse({
        type: "typo",
        severity: "minor",
        file: "x.ts",
        description: "test",
        suggestion: "test",
      })
      expect(result.success).toBe(false)
    })
  })

  describe("ReviewFindings (array)", () => {
    test("accepts array of findings", () => {
      const result = ReviewFindings.safeParse([
        { type: "bug", severity: "major", file: "a.ts", description: "bug", suggestion: "fix" },
        { type: "style", severity: "minor", file: "b.ts", description: "style", suggestion: "fix" },
      ])
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data).toHaveLength(2)
      }
    })

    test("accepts empty array", () => {
      const result = ReviewFindings.safeParse([])
      expect(result.success).toBe(true)
    })
  })

  describe("ValidationSummary", () => {
    test("accepts passed validation", () => {
      const result = ValidationSummary.safeParse({
        passed: true,
        checks: [
          { name: "Build passes", passed: true, details: "No TypeScript errors" },
          { name: "Tests pass", passed: true, details: "All 42 tests green" },
        ],
        issues: [],
        recommendations: ["Consider adding more edge case tests"],
      })
      expect(result.success).toBe(true)
    })

    test("accepts failed validation", () => {
      const result = ValidationSummary.safeParse({
        passed: false,
        checks: [
          { name: "Build passes", passed: true, details: "OK" },
          { name: "Tests pass", passed: false, details: "3 tests failing" },
        ],
        issues: ["Test failures in theme.test.ts"],
        recommendations: ["Fix failing tests before merging"],
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.passed).toBe(false)
        expect(result.data.issues).toHaveLength(1)
      }
    })
  })

  describe("RepairResult", () => {
    test("accepts valid repair result", () => {
      const result = RepairResult.safeParse({
        fixed: [
          {
            finding: "Null reference on undefined theme",
            action: "Added null check",
            files: ["src/theme.ts"],
          },
        ],
        remaining: ["Performance optimization not addressed"],
        summary: "Fixed critical bug, deferred optimization",
      })
      expect(result.success).toBe(true)
    })

    test("accepts fully repaired with no remaining", () => {
      const result = RepairResult.safeParse({
        fixed: [{ finding: "bug", action: "fixed", files: ["a.ts"] }],
        remaining: [],
        summary: "All issues resolved",
      })
      expect(result.success).toBe(true)
    })
  })

  describe("JSON Schema compatibility", () => {
    test("CandidatePlan converts to valid JSON schema", () => {
      const schema = z.toJSONSchema(CandidatePlan)
      expect(schema.type).toBe("object")
      expect(schema.properties).toBeDefined()
      expect(schema.properties?.title).toBeDefined()
      expect(schema.properties?.steps).toBeDefined()
      expect(schema.properties?.risks).toBeDefined()
    })

    test("ValidationSummary converts to valid JSON schema", () => {
      const schema = z.toJSONSchema(ValidationSummary)
      expect(schema.type).toBe("object")
      expect(schema.properties?.passed).toBeDefined()
      expect(schema.properties?.checks).toBeDefined()
    })

    test("ReviewFindings array converts to valid JSON schema", () => {
      const schema = z.toJSONSchema(ReviewFindings)
      expect(schema.type).toBe("array")
      expect(schema.items).toBeDefined()
    })
  })
})
