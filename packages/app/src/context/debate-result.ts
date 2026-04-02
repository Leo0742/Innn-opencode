import { createSignal } from "solid-js"

export type DebateResult = {
  plan: {
    title: string
    summary: string
    steps: Array<{ action: string; files: string[]; rationale: string }>
    modifications?: Array<{ originalStep: string; change: string; reason: string }>
    rationale?: string
  }
  findings: Array<{
    type: string
    severity: string
    file: string
    line?: number
    description: string
    suggestion: string
  }>
  validation: {
    passed: boolean
    checks: Array<{ name: string; passed: boolean; details: string }>
    issues: string[]
    recommendations: string[]
  }
  phases: string[]
  config: {
    preset: string
    [key: string]: any
  }
}

const [latestDebateResult, setLatestDebateResult] = createSignal<DebateResult | null>(null)
const [debateSessionId, setDebateSessionId] = createSignal<string | null>(null)

export function storeDebateResult(result: DebateResult, sessionId: string) {
  setLatestDebateResult(result)
  setDebateSessionId(sessionId)
}

export function clearDebateResult() {
  setLatestDebateResult(null)
  setDebateSessionId(null)
}

export function useDebateResult(sessionId: string | undefined) {
  return {
    result: () => (sessionId && debateSessionId() === sessionId ? latestDebateResult() : null),
    clear: clearDebateResult,
  }
}
