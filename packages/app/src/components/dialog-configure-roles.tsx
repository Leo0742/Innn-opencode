import { Component, createMemo, createSignal, For, Show } from "solid-js"
import { Dialog } from "@opencode-ai/ui/dialog"
import { Select } from "@opencode-ai/ui/select"
import { Button } from "@opencode-ai/ui/button"
import { useDialog } from "@opencode-ai/ui/context/dialog"
import { useProviders } from "@/hooks/use-providers"

export type RoleOverrides = Record<
  string,
  {
    providerID?: string
    modelID?: string
    customInstruction?: string
  }
>

const ROLES = [
  { name: "planner", label: "Planner", required: true },
  { name: "critic", label: "Critic", required: true },
  { name: "judge", label: "Judge", required: true },
  { name: "implementer", label: "Implementer", required: true },
  { name: "reviewer", label: "Reviewer", required: false },
  { name: "verifier", label: "Verifier", required: false },
  { name: "repair", label: "Repair", required: false },
] as const

const RoleSection: Component<{
  role: (typeof ROLES)[number]
  config: { providerID?: string; modelID?: string; customInstruction?: string }
  globalConfig: { providerID?: string; modelID?: string; customInstruction?: string } | undefined
  onChange: (config: { providerID?: string; modelID?: string; customInstruction?: string }) => void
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

  const isOverridden = createMemo(() => {
    const c = props.config
    const g = props.globalConfig
    if (!c && !g) return false
    if (c?.providerID !== g?.providerID) return true
    if (c?.modelID !== g?.modelID) return true
    if (c?.customInstruction !== g?.customInstruction) return true
    return false
  })

  return (
    <div class="border border-border-weak-base rounded-lg">
      <button
        class="flex items-center gap-2 w-full px-3 py-2 text-left hover:bg-surface-weak"
        onClick={() => setExpanded(!expanded())}
      >
        <span class="text-13-medium text-text-strong flex-1">{props.role.label}</span>
        <Show when={props.role.required}>
          <span class="text-10-regular text-text-weak bg-surface-weak px-1.5 py-0.5 rounded">Required</span>
        </Show>
        <Show when={isOverridden()}>
          <span class="text-10-regular text-warning bg-warning/10 px-1.5 py-0.5 rounded">Overridden</span>
        </Show>
        <span class="text-11-regular text-text-weak">{expanded() ? "Hide" : "Show"}</span>
      </button>
      <Show when={expanded()}>
        <div class="flex flex-col gap-3 px-3 pb-3 border-t border-border-weak-base pt-3">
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
                  props.onChange({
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
                  props.onChange({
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
              placeholder="Additional instructions for this role..."
              value={props.config?.customInstruction ?? ""}
              onChange={(e) => {
                props.onChange({
                  ...props.config,
                  providerID: props.config?.providerID,
                  modelID: props.config?.modelID,
                  customInstruction: e.currentTarget.value || undefined,
                })
              }}
            />
          </div>

          <button
            class="text-11-regular text-text-weak hover:text-text-strong self-start"
            onClick={() => {
              const g = props.globalConfig
              props.onChange({
                providerID: g?.providerID,
                modelID: g?.modelID,
                customInstruction: g?.customInstruction,
              })
            }}
          >
            Reset to global default
          </button>
        </div>
      </Show>
    </div>
  )
}

interface ConfigureRolesDialogProps {
  globalDefaults: RoleOverrides
  currentOverrides: RoleOverrides
  onApply: (overrides: RoleOverrides) => void
}

export const ConfigureRolesDialog: Component<ConfigureRolesDialogProps> = (props) => {
  const dialog = useDialog()

  // Local copy of overrides that we edit in the dialog
  const [localOverrides, setLocalOverrides] = createSignal<RoleOverrides>({ ...props.currentOverrides })

  const handleApply = () => {
    props.onApply(localOverrides())
    dialog.close()
  }

  const handleResetAll = () => {
    setLocalOverrides({})
  }

  const hasAnyOverrides = createMemo(() => Object.keys(localOverrides()).length > 0)

  return (
    <Dialog
      title="Configure Roles"
      description="Override role models and instructions for this session only. These changes are temporary and will not be saved to global settings."
    >
      <div class="flex flex-col gap-4 max-h-[60vh] overflow-y-auto px-1">
        <div class="flex items-center justify-between">
          <span class="text-12-regular text-text-weak">
            {hasAnyOverrides() ? "Session overrides active" : "Using global defaults"}
          </span>
          <button class="text-11-regular text-text-weak hover:text-text-strong" onClick={handleResetAll}>
            Reset all to global
          </button>
        </div>

        <div class="flex flex-col gap-2">
          <For each={ROLES}>
            {(role) => {
              const config = createMemo(() => {
                const o = localOverrides()[role.name]
                const g = props.globalDefaults[role.name]
                return {
                  providerID: o?.providerID ?? g?.providerID,
                  modelID: o?.modelID ?? g?.modelID,
                  customInstruction: o?.customInstruction ?? g?.customInstruction,
                }
              })

              return (
                <RoleSection
                  role={role}
                  config={config()}
                  globalConfig={props.globalDefaults[role.name]}
                  onChange={(c) => {
                    setLocalOverrides((prev) => ({
                      ...prev,
                      [role.name]: c,
                    }))
                  }}
                />
              )
            }}
          </For>
        </div>

        <div class="flex gap-2 justify-end pt-2 border-t border-border-weak-base">
          <Button variant="ghost" size="small" onClick={() => dialog.close()}>
            Cancel
          </Button>
          <Button variant="primary" size="small" onClick={handleApply}>
            Apply to session
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
