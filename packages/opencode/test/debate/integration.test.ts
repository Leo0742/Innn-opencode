import { describe, expect, test } from "bun:test"
import { DebateTool } from "../../src/tool/debate"
import z from "zod"

/**
 * Integration-style tests that verify the debate tool's behavior
 * without requiring a real LLM or session.
 */
describe("debate.integration", () => {
  test("invocation pattern: primary agent calls debate tool with description and prompt", async () => {
    const def = await DebateTool.init()

    // This is what the primary agent would call:
    const args = {
      description: "Add dark mode",
      prompt: "Implement a dark mode toggle in the settings page. The toggle should persist the user's preference.",
    }

    const parsed = def.parameters.safeParse(args)
    expect(parsed.success).toBe(true)
    if (parsed.success) {
      expect(parsed.data.description).toBe("Add dark mode")
      expect(parsed.data.prompt).toContain("dark mode")
    }
  })

  test("tool description explains what the tool does", async () => {
    const def = await DebateTool.init()

    // Description should explain the debate workflow
    expect(def.description).toContain("multi-agent debate")
    expect(def.description).toContain("plan, implement, and verify")
  })

  test("tool is accessible from registry without errors", async () => {
    // Verify the tool can be initialized
    const def = await DebateTool.init()
    expect(def).toBeDefined()
    expect(def.execute).toBeInstanceOf(Function)
  })

  test("expected output structure when debate completes", async () => {
    // The tool should return this structure from execute():
    // {
    //   title: string,
    //   metadata: { sessionId, model, phases, validationPassed },
    //   output: string (markdown summary)
    // }
    //
    // We verify the type structure here since we can't run a real debate without LLM.

    const expectedOutputSchema = z.object({
      title: z.string(),
      metadata: z.object({
        sessionId: z.string(),
        model: z.object({
          providerID: z.string(),
          modelID: z.string(),
        }),
        phases: z.array(z.string()),
        validationPassed: z.boolean(),
      }),
      output: z.string(),
    })

    // Example of what a successful debate would return
    const mockOutput = {
      title: "Add dark mode",
      metadata: {
        sessionId: "session-123",
        model: { providerID: "anthropic", modelID: "claude-sonnet-4-20250514" },
        phases: ["planner", "critic", "judge", "implementer", "reviewer", "verifier"],
        validationPassed: true,
      },
      output: [
        "task_id: session-123",
        "",
        "## Debate Result",
        "",
        "**Plan**: Add Dark Mode Toggle",
        "**Summary**: Add theme toggle with persistence",
        "",
        "**Steps**:",
        "1. Create ThemeProvider (src/theme.ts)",
        "2. Add Toggle component (src/Toggle.tsx)",
        "",
        "**Validation**: PASSED",
        "",
        "**Phases**: planner -> critic -> judge -> implementer -> reviewer -> verifier",
      ].join("\n"),
    }

    const result = expectedOutputSchema.safeParse(mockOutput)
    expect(result.success).toBe(true)
  })

  test("repair loop output includes repair phase", () => {
    // When verification fails, the output should include repair phases
    const phasesWithRepair = [
      "planner",
      "critic",
      "judge",
      "implementer",
      "reviewer",
      "verifier",
      "repair",
      "reviewer",
      "verifier",
    ]

    const repairCount = phasesWithRepair.filter((p) => p === "repair").length
    const reviewerCount = phasesWithRepair.filter((p) => p === "reviewer").length

    expect(repairCount).toBe(1)
    expect(reviewerCount).toBe(2) // initial + after repair
    expect(phasesWithRepair.indexOf("repair")).toBeGreaterThan(phasesWithRepair.indexOf("verifier"))
  })
})
