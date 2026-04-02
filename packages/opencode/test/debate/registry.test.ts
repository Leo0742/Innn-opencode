import { describe, expect, test } from "bun:test"
import { DebateTool } from "../../src/tool/debate"

describe("debate.registry", () => {
  test("DebateTool is importable and has expected shape", () => {
    expect(DebateTool).toBeDefined()
    expect(DebateTool.id).toBe("debate")
  })

  test("DebateTool init produces description mentioning debate phases", async () => {
    const def = await DebateTool.init()
    const desc = def.description
    expect(desc).toContain("debate")
    expect(desc).toContain("planner")
    expect(desc).toContain("critic")
    expect(desc).toContain("implementer")
    expect(desc).toContain("verifier")
  })

  test("DebateTool execute function is defined", async () => {
    const def = await DebateTool.init()
    expect(typeof def.execute).toBe("function")
  })
})
