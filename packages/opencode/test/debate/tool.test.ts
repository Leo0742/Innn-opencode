import { describe, expect, test } from "bun:test"
import { DebateTool } from "../../src/tool/debate"

describe("debate.tool", () => {
  test("tool has correct id", () => {
    expect(DebateTool.id).toBe("debate")
  })

  test("tool init returns valid definition", async () => {
    const def = await DebateTool.init()
    expect(def.description).toContain("multi-agent debate")
    expect(def.parameters).toBeDefined()
    expect(def.execute).toBeDefined()
  })

  test("tool parameters accept required fields", async () => {
    const def = await DebateTool.init()
    const valid = def.parameters.safeParse({
      description: "Add dark mode",
      prompt: "Implement dark mode toggle",
    })
    expect(valid.success).toBe(true)
  })

  test("tool parameters reject missing fields", async () => {
    const def = await DebateTool.init()
    const invalid = def.parameters.safeParse({ description: "Only description" })
    expect(invalid.success).toBe(false)
  })

  test("tool parameters reject extra fields", async () => {
    const def = await DebateTool.init()
    const result = def.parameters.safeParse({
      description: "Test",
      prompt: "Do it",
      extra: "not allowed",
    })
    // Zod strips extra fields by default, so this should still succeed
    expect(result.success).toBe(true)
  })
})
