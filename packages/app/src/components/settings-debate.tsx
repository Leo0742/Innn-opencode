import { Component, createMemo, createSignal, For, JSX, Show } from "solid-js"
import { Select } from "@opencode-ai/ui/select"
import { Switch } from "@opencode-ai/ui/switch"
import { useSettings } from "@/context/settings"
import { useProviders } from "@/hooks/use-providers"
import { SettingsList } from "./settings-list"

interface SettingsRowProps {
  title: string
  description: string
  children: JSX.Element
}

const SettingsRow: Component<SettingsRowProps> = (props) => {
  return (
    <div class="flex flex-wrap items-center gap-4 py-3 border-b border-border-weak-base last:border-none sm:flex-nowrap">
      <div class="flex min-w-0 flex-1 flex-col gap-0.5">
        <span class="text-14-medium text-text-strong">{props.title}</span>
        <span class="text-12-regular text-text-weak">{props.description}</span>
      </div>
      <div class="flex w-full justify-end sm:w-auto sm:shrink-0">{props.children}</div>
    </div>
  )
}

const ROLES = [
  {
    name: "planner",
    label: "Planner",
    description: "Analyzes the task and creates an implementation plan",
    required: true,
  },
  {
    name: "critic",
    label: "Critic",
    description: "Reviews the plan for issues, risks, and improvements",
    required: true,
  },
  { name: "judge", label: "Judge", description: "Combines plan and critique into a final plan", required: true },
  {
    name: "implementer",
    label: "Implementer",
    description: "Executes the plan by making code changes",
    required: true,
  },
  {
    name: "reviewer",
    label: "Reviewer",
    description: "Reviews the implementation for bugs and issues",
    required: false,
  },
  {
    name: "verifier",
    label: "Verifier",
    description: "Validates the implementation with real commands",
    required: false,
  },
  { name: "repair", label: "Repair", description: "Fixes issues found during verification", required: false },
] as const

const RoleCard: Component<{
  role: (typeof ROLES)[number]
  config: { providerID?: string; modelID?: string; customInstruction?: string } | undefined
  onConfigChange: (config: { providerID?: string; modelID?: string; customInstruction?: string }) => void
  onReset: () => void
}> = (props) => {
  const [expanded, setExpanded] = createSignal(false)
  const providers = useProviders()

  const providerOptions = createMemo(() => providers.connected().map((p) => ({ value: p.id, label: p.name })))

  const modelOptions = createMemo(() => {
    const pid = props.config?.providerID
    if (!pid) return []
    return providers
      .all()
      .filter((p) => p.id === pid)
      .flatMap((p) =>
        Object.entries(p.models).map(([id, m]) => ({
          value: id,
          label: (m as any).name ?? id,
        })),
      )
  })

  const hasCustom = createMemo(() => !!props.config?.customInstruction)
  const instructionValue = createMemo(() => props.config?.customInstruction ?? "")

  return (
    <div class="border border-border-weak-base rounded-lg">
      <button
        class="flex items-center gap-3 w-full px-3 py-2 text-left hover:bg-surface-weak"
        onClick={() => setExpanded(!expanded())}
      >
        <div class="flex-1 flex items-center gap-2 min-w-0">
          <span class="text-13-medium text-text-strong">{props.role.label}</span>
          <Show when={props.role.required}>
            <span class="text-10-regular text-text-weak bg-surface-weak px-1.5 py-0.5 rounded">Required</span>
          </Show>
          <Show when={props.config?.providerID}>
            <span class="text-11-regular text-text-weak truncate">
              {props.config!.providerID}/{props.config!.modelID}
            </span>
          </Show>
          <Show when={hasCustom()}>
            <span class="text-10-regular text-accent bg-accent/10 px-1.5 py-0.5 rounded">Custom</span>
          </Show>
        </div>
        <span class="text-11-regular text-text-weak">{expanded() ? "Hide" : "Show"}</span>
      </button>
      <Show when={expanded()}>
        <div class="flex flex-col gap-3 px-3 pb-3 border-t border-border-weak-base pt-3">
          <p class="text-12-regular text-text-weak">{props.role.description}</p>

          <div class="flex flex-col gap-2">
            <span class="text-12-medium text-text-strong">Provider</span>
            <Select
              options={providerOptions()}
              current={providerOptions().find((o) => o.value === props.config?.providerID)}
              value={(o) => o.value}
              label={(o) => o.label}
              onSelect={(o) => {
                if (o) {
                  const provider = providers.all().find((p) => p.id === o.value)
                  const firstModelId = provider ? Object.keys(provider.models)[0] : undefined
                  props.onConfigChange({
                    ...props.config,
                    providerID: o.value,
                    modelID: firstModelId,
                    customInstruction: props.config?.customInstruction,
                  })
                }
              }}
              variant="secondary"
              size="small"
              triggerVariant="settings"
            />
          </div>

          <div class="flex flex-col gap-2">
            <span class="text-12-medium text-text-strong">Model</span>
            <Select
              options={modelOptions()}
              current={modelOptions().find((o) => o.value === props.config?.modelID)}
              value={(o) => o.value}
              label={(o) => o.label}
              onSelect={(o) => {
                if (o && props.config?.providerID) {
                  props.onConfigChange({
                    ...props.config,
                    providerID: props.config.providerID,
                    modelID: o.value,
                    customInstruction: props.config?.customInstruction,
                  })
                }
              }}
              variant="secondary"
              size="small"
              triggerVariant="settings"
            />
          </div>

          <div class="flex flex-col gap-2">
            <span class="text-12-medium text-text-strong">Custom Instruction</span>
            <textarea
              class="text-12-regular bg-surface-weak border border-border-weak-base rounded px-2 py-1.5 resize-y min-h-[60px]"
              placeholder="Additional instructions appended to the default role prompt..."
              value={instructionValue()}
              onChange={(e) => {
                props.onConfigChange({
                  ...props.config,
                  providerID: props.config?.providerID,
                  modelID: props.config?.modelID,
                  customInstruction: e.currentTarget.value || undefined,
                })
              }}
            />
            <span class="text-11-regular text-text-weak">
              This instruction is appended to the built-in {props.role.label.toLowerCase()} prompt.
            </span>
          </div>

          <button class="text-11-regular text-text-weak hover:text-text-strong self-start" onClick={props.onReset}>
            Reset to default
          </button>
        </div>
      </Show>
    </div>
  )
}

export const SettingsDebate: Component = () => {
  const settings = useSettings()
  const providers = useProviders()

  const workflowOptions = createMemo(() => [
    { value: "standard" as const, label: "Standard" },
    { value: "debate" as const, label: "Debate" },
  ])

  const presetOptions = createMemo(() => [
    { value: "fast" as const, label: "Fast — Quick review, lower cost" },
    { value: "balanced" as const, label: "Balanced — Recommended" },
    { value: "deep" as const, label: "Deep — Strict review, higher quality" },
  ])

  const strictnessOptions = createMemo(() => [
    { value: "lenient" as const, label: "Lenient" },
    { value: "standard" as const, label: "Standard" },
    { value: "strict" as const, label: "Strict" },
  ])

  const repairOptions = createMemo(() => [
    { value: 1 as const, label: "1", key: "1" },
    { value: 2 as const, label: "2", key: "2" },
    { value: 3 as const, label: "3", key: "3" },
    { value: 5 as const, label: "5", key: "5" },
  ])

  return (
    <div class="flex flex-col h-full overflow-y-auto no-scrollbar px-4 pb-10 sm:px-10 sm:pb-10">
      <div class="sticky top-0 z-10 bg-[linear-gradient(to_bottom,var(--surface-stronger-non-alpha)_calc(100%_-_24px),transparent)]">
        <div class="flex flex-col gap-1 pt-6 pb-8">
          <h2 class="text-16-medium text-text-strong">Debate Workflow</h2>
          <span class="text-12-regular text-text-weak">
            Configure the multi-agent debate workflow for planning, review, and verification.
          </span>
        </div>
      </div>

      <div class="flex flex-col gap-8 w-full">
        <div class="flex flex-col gap-1">
          <h3 class="text-14-medium text-text-strong pb-2">Defaults</h3>

          <SettingsList>
            <SettingsRow title="Default Workflow" description="The workflow mode used when creating new sessions.">
              <Select
                data-action="settings-debate-workflow"
                options={workflowOptions()}
                current={workflowOptions().find((o) => o.value === settings.debate.defaultWorkflow())}
                value={(o) => o.value}
                label={(o) => o.label}
                onSelect={(option) => option && settings.debate.setDefaultWorkflow(option.value)}
                variant="secondary"
                size="small"
                triggerVariant="settings"
                triggerStyle={{ "min-width": "140px" }}
              />
            </SettingsRow>

            <SettingsRow title="Default Preset" description="The preset used when Debate workflow is selected.">
              <Select
                data-action="settings-debate-preset"
                options={presetOptions()}
                current={presetOptions().find((o) => o.value === settings.debate.defaultPreset())}
                value={(o) => o.value}
                label={(o) => o.label}
                onSelect={(option) => option && settings.debate.setDefaultPreset(option.value)}
                variant="secondary"
                size="small"
                triggerVariant="settings"
                triggerStyle={{ "min-width": "240px" }}
              />
            </SettingsRow>
          </SettingsList>
        </div>

        <div class="flex flex-col gap-1">
          <h3 class="text-14-medium text-text-strong pb-2">Workflow Behavior</h3>

          <SettingsList>
            <SettingsRow
              title="Verifier"
              description="Run actual typecheck and test commands to validate the implementation."
            >
              <div data-action="settings-debate-verifier">
                <Switch
                  checked={settings.debate.verifierEnabled()}
                  onChange={(checked) => settings.debate.setVerifierEnabled(checked)}
                />
              </div>
            </SettingsRow>

            <SettingsRow
              title="Repair Loop Count"
              description="Maximum number of repair iterations when verification fails."
            >
              <Select
                data-action="settings-debate-repair"
                options={repairOptions()}
                current={repairOptions().find((o) => o.value === settings.debate.repairLoopCount())}
                value={(o) => o.key}
                label={(o) => o.label}
                onSelect={(option) => option && settings.debate.setRepairLoopCount(option.value)}
                variant="secondary"
                size="small"
                triggerVariant="settings"
              />
            </SettingsRow>

            <SettingsRow
              title="Review Strictness"
              description="How strict the reviewer agent should be when evaluating code."
            >
              <Select
                data-action="settings-debate-strictness"
                options={strictnessOptions()}
                current={strictnessOptions().find((o) => o.value === settings.debate.reviewStrictness())}
                value={(o) => o.value}
                label={(o) => o.label}
                onSelect={(option) => option && settings.debate.setReviewStrictness(option.value)}
                variant="secondary"
                size="small"
                triggerVariant="settings"
              />
            </SettingsRow>
          </SettingsList>
        </div>

        <div class="flex flex-col gap-1">
          <h3 class="text-14-medium text-text-strong pb-2">Role Configuration</h3>
          <p class="text-12-regular text-text-weak pb-3">
            Configure which model/provider each debate role uses and what it is told to do. Leave unset to use the
            session default.
          </p>

          <div class="flex flex-col gap-2">
            <For each={ROLES}>
              {(role) => {
                const roleConfig = createMemo(() => settings.debate.roles()[role.name])
                return (
                  <RoleCard
                    role={role}
                    config={roleConfig()}
                    onConfigChange={(config) => settings.debate.setRoleConfig(role.name, config)}
                    onReset={() => settings.debate.resetRoleConfig(role.name)}
                  />
                )
              }}
            </For>
          </div>
        </div>
      </div>
    </div>
  )
}
