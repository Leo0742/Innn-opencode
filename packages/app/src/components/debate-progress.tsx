import { Component, For, Show, createMemo } from "solid-js"
import { Icon } from "@opencode-ai/ui/icon"

export type DebatePhaseStatus = "pending" | "active" | "completed" | "failed" | "retry"

export interface DebatePhaseInfo {
  name: string
  label: string
  status: DebatePhaseStatus
  iteration?: number
  summary?: string
}

interface DebateProgressProps {
  phases: DebatePhaseInfo[]
  currentPhase?: string
  completed: boolean
  validationPassed?: boolean
}

const PHASE_ICONS: Record<string, string> = {
  planner: "checklist",
  critic: "magnifying-glass",
  judge: "task",
  implementer: "code",
  reviewer: "eye",
  verifier: "shield",
  repair: "edit",
}

export const DebateProgress: Component<DebateProgressProps> = (props) => {
  const visiblePhases = createMemo(() => {
    const result: DebatePhaseInfo[] = []
    const seen = new Set<string>()

    for (const phase of props.phases) {
      const key = `${phase.name}-${phase.iteration ?? 0}`
      if (!seen.has(key)) {
        seen.add(key)
        result.push(phase)
      }
    }

    return result
  })

  return (
    <div class="debate-progress flex flex-col gap-1 py-2 px-3 rounded-lg bg-surface-weaker border border-border-weak-base">
      <div class="flex items-center gap-2 pb-1">
        <Icon name="branch" size="small" class="text-text-weak" />
        <span class="text-12-medium text-text-strong">
          {props.completed
            ? props.validationPassed
              ? "Debate Complete"
              : "Debate Complete (Issues Found)"
            : "Debate Running"}
        </span>
      </div>
      <div class="flex flex-col gap-0.5">
        <For each={visiblePhases()}>
          {(phase) => {
            const icon = () => PHASE_ICONS[phase.name] ?? "dot-grid"
            const statusColor = () => {
              switch (phase.status) {
                case "active":
                  return "text-accent"
                case "completed":
                  return "text-success"
                case "failed":
                  return "text-error"
                case "retry":
                  return "text-warning"
                default:
                  return "text-text-weak"
              }
            }

            const statusIcon = () => {
              switch (phase.status) {
                case "completed":
                  return "circle-check"
                case "failed":
                  return "circle-x"
                case "retry":
                  return "reset"
                default:
                  return "dot-grid"
              }
            }

            return (
              <div class="flex items-center gap-2 py-0.5">
                <div class={`flex items-center justify-center w-4 ${statusColor()}`}>
                  <Show when={phase.status === "active"}>
                    <Icon name={icon() as any} size="small" />
                  </Show>
                  <Show when={phase.status !== "active"}>
                    <Icon name={statusIcon() as any} size="small" />
                  </Show>
                </div>
                <span class={`text-12-regular ${phase.status === "active" ? "text-text-strong" : "text-text-weak"}`}>
                  {phase.label}
                  <Show when={phase.iteration !== undefined && phase.iteration > 0}>
                    <span class="text-text-weak"> (attempt {phase.iteration! + 1})</span>
                  </Show>
                </span>
                <Show when={phase.summary}>
                  <span class="text-11-regular text-text-weak ml-auto">— {phase.summary}</span>
                </Show>
              </div>
            )
          }}
        </For>
      </div>
    </div>
  )
}

// Helper to create phase info from phase names
export function createPhasesFromNames(
  phaseNames: string[],
  currentPhase?: string,
  completed?: boolean,
): DebatePhaseInfo[] {
  const labels: Record<string, string> = {
    planner: "Planning",
    critic: "Critique",
    judge: "Judging",
    implementer: "Implementing",
    reviewer: "Reviewing",
    verifier: "Verifying",
    repair: "Repairing",
  }

  return phaseNames.map((name, index) => {
    let status: DebatePhaseStatus = "pending"
    if (completed) {
      status = "completed"
    } else if (name === currentPhase) {
      status = "active"
    } else if (phaseNames.indexOf(name) < phaseNames.indexOf(currentPhase ?? "")) {
      status = "completed"
    }

    return {
      name,
      label: labels[name] ?? name,
      status,
    }
  })
}
