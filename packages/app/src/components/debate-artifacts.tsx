import { Component, For, Show, createSignal } from "solid-js"
import { Icon } from "@opencode-ai/ui/icon"

interface CandidatePlanData {
  title: string
  summary: string
  steps: Array<{ action: string; files: string[]; rationale: string }>
  risks?: string[]
  assumptions?: string[]
}

interface FinalPlanData {
  title: string
  summary: string
  steps: Array<{ action: string; files: string[]; rationale: string }>
  modifications?: Array<{ originalStep: string; change: string; reason: string }>
  rationale?: string
  risks?: string[]
  assumptions?: string[]
}

interface CritiqueData {
  overallAssessment: string
  issues: Array<{ severity: string; location: string; description: string; suggestion: string }>
  strengths: string[]
}

interface ReviewFindingData {
  type: string
  severity: string
  file: string
  line?: number
  description: string
  suggestion: string
}

interface ValidationData {
  passed: boolean
  checks: Array<{ name: string; passed: boolean; details: string }>
  issues: string[]
  recommendations: string[]
}

interface DebateArtifactProps {
  type: "plan" | "final-plan" | "critique" | "findings" | "validation"
  data: CandidatePlanData | FinalPlanData | CritiqueData | ReviewFindingData[] | ValidationData
}

const ArtifactCard: Component<{ title: string; icon: string; children: any }> = (props) => {
  const [expanded, setExpanded] = createSignal(true)

  return (
    <div class="debate-artifact rounded-lg border border-border-weak-base bg-surface-weaker">
      <button
        class="flex items-center gap-2 w-full px-3 py-2 text-left hover:bg-surface-weak"
        onClick={() => setExpanded(!expanded())}
      >
        <Icon name={props.icon as any} size="small" class="text-text-weak" />
        <span class="text-12-medium text-text-strong flex-1">{props.title}</span>
        <Icon name="selector" size="small" class="text-text-weak" classList={{ "rotate-180": expanded() }} />
      </button>
      <Show when={expanded()}>
        <div class="px-3 pb-3">{props.children}</div>
      </Show>
    </div>
  )
}

const PlanArtifact: Component<{ data: FinalPlanData }> = (props) => (
  <ArtifactCard title={props.data.title} icon="checklist">
    <div class="flex flex-col gap-2">
      <p class="text-12-regular text-text-weak">{props.data.summary}</p>
      <Show when={props.data.steps.length > 0}>
        <div class="flex flex-col gap-1">
          <span class="text-11-medium text-text-weak uppercase">Steps</span>
          <For each={props.data.steps}>
            {(step, i) => (
              <div class="flex gap-2 text-12-regular">
                <span class="text-text-weak">{i() + 1}.</span>
                <div class="flex flex-col">
                  <span class="text-text-strong">{step.action}</span>
                  <Show when={step.files.length > 0}>
                    <span class="text-11-regular text-text-weak">{step.files.join(", ")}</span>
                  </Show>
                </div>
              </div>
            )}
          </For>
        </div>
      </Show>
      <Show when={props.data.modifications && props.data.modifications.length > 0}>
        <div class="flex flex-col gap-1">
          <span class="text-11-medium text-text-weak uppercase">Modifications from Original</span>
          <For each={props.data.modifications}>
            {(mod) => (
              <div class="flex flex-col gap-0.5 pl-2 border-l-2 border-border-weak-base">
                <span class="text-12-regular text-text-strong">{mod.change}</span>
                <span class="text-11-regular text-text-weak">{mod.reason}</span>
              </div>
            )}
          </For>
        </div>
      </Show>
      <Show when={props.data.risks && props.data.risks.length > 0}>
        <div class="flex flex-col gap-1">
          <span class="text-11-medium text-warning uppercase">Risks</span>
          <For each={props.data.risks}>{(risk) => <span class="text-12-regular text-text-weak">• {risk}</span>}</For>
        </div>
      </Show>
    </div>
  </ArtifactCard>
)

const CritiqueArtifact: Component<{ data: CritiqueData }> = (props) => (
  <ArtifactCard title="Critique" icon="magnifying-glass">
    <div class="flex flex-col gap-2">
      <p class="text-12-regular text-text-weak">{props.data.overallAssessment}</p>
      <Show when={props.data.issues.length > 0}>
        <div class="flex flex-col gap-1">
          <span class="text-11-medium text-warning uppercase">Issues ({props.data.issues.length})</span>
          <For each={props.data.issues}>
            {(issue) => (
              <div class="flex flex-col gap-0.5 pl-2 border-l-2 border-border-weak-base">
                <div class="flex items-center gap-2">
                  <span
                    class={`text-11-medium ${
                      issue.severity === "critical"
                        ? "text-error"
                        : issue.severity === "major"
                          ? "text-warning"
                          : "text-text-weak"
                    }`}
                  >
                    {issue.severity}
                  </span>
                  <span class="text-12-regular text-text-weak">at {issue.location}</span>
                </div>
                <span class="text-12-regular text-text-strong">{issue.description}</span>
                <span class="text-11-regular text-text-weak">→ {issue.suggestion}</span>
              </div>
            )}
          </For>
        </div>
      </Show>
      <Show when={props.data.strengths.length > 0}>
        <div class="flex flex-col gap-1">
          <span class="text-11-medium text-success uppercase">Strengths</span>
          <For each={props.data.strengths}>{(s) => <span class="text-12-regular text-text-weak">✓ {s}</span>}</For>
        </div>
      </Show>
    </div>
  </ArtifactCard>
)

const FindingsArtifact: Component<{ data: ReviewFindingData[] }> = (props) => (
  <ArtifactCard title={`Review Findings (${props.data.length})`} icon="eye">
    <div class="flex flex-col gap-2">
      <Show when={props.data.length === 0}>
        <span class="text-12-regular text-success">No issues found</span>
      </Show>
      <For each={props.data}>
        {(finding) => (
          <div class="flex flex-col gap-0.5 pl-2 border-l-2 border-border-weak-base">
            <div class="flex items-center gap-2">
              <span
                class={`text-11-medium ${
                  finding.severity === "critical"
                    ? "text-error"
                    : finding.severity === "major"
                      ? "text-warning"
                      : "text-text-weak"
                }`}
              >
                [{finding.severity}]
              </span>
              <span class="text-11-medium text-text-weak">{finding.type}</span>
              <span class="text-11-regular text-text-weak">
                {finding.file}
                <Show when={finding.line}>:{finding.line}</Show>
              </span>
            </div>
            <span class="text-12-regular text-text-strong">{finding.description}</span>
            <span class="text-11-regular text-text-weak">→ {finding.suggestion}</span>
          </div>
        )}
      </For>
    </div>
  </ArtifactCard>
)

const ValidationArtifact: Component<{ data: ValidationData }> = (props) => (
  <ArtifactCard
    title={`Validation: ${props.data.passed ? "PASSED" : "FAILED"}`}
    icon={props.data.passed ? "shield" : "circle-x"}
  >
    <div class="flex flex-col gap-2">
      <For each={props.data.checks}>
        {(check) => (
          <div class="flex items-center gap-2">
            <Icon
              name={check.passed ? "circle-check" : "circle-x"}
              size="small"
              class={check.passed ? "text-success" : "text-error"}
            />
            <span class="text-12-regular text-text-strong">{check.name}</span>
            <span class="text-11-regular text-text-weak ml-auto">{check.details.slice(0, 80)}</span>
          </div>
        )}
      </For>
      <Show when={props.data.issues.length > 0}>
        <div class="flex flex-col gap-1 pt-1 border-t border-border-weak-base">
          <span class="text-11-medium text-error uppercase">Issues</span>
          <For each={props.data.issues}>{(issue) => <span class="text-12-regular text-text-weak">• {issue}</span>}</For>
        </div>
      </Show>
      <Show when={props.data.recommendations.length > 0}>
        <div class="flex flex-col gap-1">
          <span class="text-11-medium text-text-weak uppercase">Recommendations</span>
          <For each={props.data.recommendations}>
            {(rec) => <span class="text-12-regular text-text-weak">→ {rec}</span>}
          </For>
        </div>
      </Show>
    </div>
  </ArtifactCard>
)

export const DebateArtifact: Component<DebateArtifactProps> = (props) => {
  switch (props.type) {
    case "plan":
    case "final-plan":
      return <PlanArtifact data={props.data as FinalPlanData} />
    case "critique":
      return <CritiqueArtifact data={props.data as CritiqueData} />
    case "findings":
      return <FindingsArtifact data={props.data as ReviewFindingData[]} />
    case "validation":
      return <ValidationArtifact data={props.data as ValidationData} />
  }
}
