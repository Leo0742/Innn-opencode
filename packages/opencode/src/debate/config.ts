import z from "zod"

export const DebatePreset = z.enum(["fast", "balanced", "deep"])
export type DebatePreset = z.infer<typeof DebatePreset>

export const ROLE_NAMES = ["planner", "critic", "judge", "implementer", "reviewer", "verifier", "repair"] as const
export type RoleName = (typeof ROLE_NAMES)[number]

export const ROLE_LABELS: Record<RoleName, string> = {
  planner: "Planner",
  critic: "Critic",
  judge: "Judge",
  implementer: "Implementer",
  reviewer: "Reviewer",
  verifier: "Verifier",
  repair: "Repair",
}

export const ROLE_DESCRIPTIONS: Record<RoleName, string> = {
  planner: "Analyzes the task and creates an implementation plan",
  critic: "Reviews the plan for issues, risks, and improvements",
  judge: "Combines plan and critique into a final plan",
  implementer: "Executes the plan by making code changes",
  reviewer: "Reviews the implementation for bugs and issues",
  verifier: "Validates the implementation with real commands",
  repair: "Fixes issues found during verification",
}

export const ROLE_REQUIRED: Record<RoleName, boolean> = {
  planner: true,
  critic: true,
  judge: true,
  implementer: true,
  reviewer: false,
  verifier: false,
  repair: false,
}

export const DebateRoleConfig = z.object({
  providerID: z.string().optional(),
  modelID: z.string().optional(),
  customInstruction: z.string().optional(),
  enabled: z.boolean().optional(),
})
export type DebateRoleConfig = z.infer<typeof DebateRoleConfig>

export const DEFAULT_ROLE_CONFIG: DebateRoleConfig = {
  providerID: undefined,
  modelID: undefined,
  customInstruction: undefined,
  enabled: true,
}

export const DebateRolesConfig = z.object({
  planner: DebateRoleConfig.optional(),
  critic: DebateRoleConfig.optional(),
  judge: DebateRoleConfig.optional(),
  implementer: DebateRoleConfig.optional(),
  reviewer: DebateRoleConfig.optional(),
  verifier: DebateRoleConfig.optional(),
  repair: DebateRoleConfig.optional(),
})
export type DebateRolesConfig = z.infer<typeof DebateRolesConfig>

export const DebateConfig = z.object({
  preset: DebatePreset.optional(),
  plannerCount: z.number().int().min(1).max(3).optional(),
  critiqueRounds: z.number().int().min(1).max(3).optional(),
  reviewerCount: z.number().int().min(1).max(3).optional(),
  verifierEnabled: z.boolean().optional(),
  repairLoopCount: z.number().int().min(0).max(5).optional(),
  reviewStrictness: z.enum(["lenient", "standard", "strict"]).optional(),
  roles: DebateRolesConfig.optional(),
})
export type DebateConfig = z.infer<typeof DebateConfig>

export const PRESET_DEFAULTS: Record<
  DebatePreset,
  {
    plannerCount: number
    critiqueRounds: number
    reviewerCount: number
    verifierEnabled: boolean
    repairLoopCount: number
    reviewStrictness: "lenient" | "standard" | "strict"
  }
> = {
  fast: {
    plannerCount: 1,
    critiqueRounds: 1,
    reviewerCount: 1,
    verifierEnabled: false,
    repairLoopCount: 1,
    reviewStrictness: "lenient",
  },
  balanced: {
    plannerCount: 1,
    critiqueRounds: 1,
    reviewerCount: 1,
    verifierEnabled: true,
    repairLoopCount: 3,
    reviewStrictness: "standard",
  },
  deep: {
    plannerCount: 1,
    critiqueRounds: 2,
    reviewerCount: 1,
    verifierEnabled: true,
    repairLoopCount: 5,
    reviewStrictness: "strict",
  },
}

export const PRESET_DESCRIPTIONS: Record<DebatePreset, string> = {
  fast: "Quick review with minimal verification. Lower cost, faster results.",
  balanced: "Recommended. Thorough planning with verification and repair.",
  deep: "Strict review with multiple critique rounds. Higher cost, best quality.",
}

export const WorkflowType = z.enum(["standard", "debate"])
export type WorkflowType = z.infer<typeof WorkflowType>

export const WorkflowConfig = z.object({
  type: WorkflowType,
  config: DebateConfig.optional(),
})
export type WorkflowConfig = z.infer<typeof WorkflowConfig>

export type ResolvedDebateConfig = {
  preset: DebatePreset
  plannerCount: number
  critiqueRounds: number
  reviewerCount: number
  verifierEnabled: boolean
  repairLoopCount: number
  reviewStrictness: "lenient" | "standard" | "strict"
  roles: Record<RoleName, DebateRoleConfig>
}

export function resolveDebateConfig(preset: DebatePreset, overrides?: DebateConfig): ResolvedDebateConfig {
  const base = PRESET_DEFAULTS[preset]
  const makeRole = (role: RoleName): DebateRoleConfig => ({
    providerID: overrides?.roles?.[role]?.providerID,
    modelID: overrides?.roles?.[role]?.modelID,
    customInstruction: overrides?.roles?.[role]?.customInstruction,
    enabled: ROLE_REQUIRED[role] ? true : (overrides?.roles?.[role]?.enabled ?? true),
  })
  return {
    preset,
    plannerCount: overrides?.plannerCount ?? base.plannerCount,
    critiqueRounds: overrides?.critiqueRounds ?? base.critiqueRounds,
    reviewerCount: overrides?.reviewerCount ?? base.reviewerCount,
    verifierEnabled: overrides?.verifierEnabled ?? base.verifierEnabled,
    repairLoopCount: overrides?.repairLoopCount ?? base.repairLoopCount,
    reviewStrictness: overrides?.reviewStrictness ?? base.reviewStrictness,
    roles: {
      planner: makeRole("planner"),
      critic: makeRole("critic"),
      judge: makeRole("judge"),
      implementer: makeRole("implementer"),
      reviewer: makeRole("reviewer"),
      verifier: makeRole("verifier"),
      repair: makeRole("repair"),
    },
  }
}

export function resolveRoleModel(
  role: RoleName,
  config: ResolvedDebateConfig,
  fallback: { providerID: string; modelID: string },
): { providerID: string; modelID: string } {
  const r = config.roles[role]
  if (r?.providerID && r?.modelID) {
    return { providerID: r.providerID, modelID: r.modelID }
  }
  return fallback
}
