# Debate Orchestration

## What It Does

A multi-agent debate workflow that plans, implements, and verifies tasks through
sequential phases, each producing typed JSON artifacts via structured output.

## Balanced Flow

```
planner -> critic -> judge -> implementer -> reviewer -> verifier
                                                      |
                                     repair (max 3x) <-+ if failed
                                       |
                                       +-> post-verification (actual commands)
```

## Role Configuration

Each debate role can be configured with:

- **Provider/Model**: Which AI provider and model to use
- **Custom Instruction**: Additional guidance appended to the default role prompt
- **Enabled**: Whether the role is active (optional roles only)

### Roles

| Role        | Required | Description                                |
| ----------- | -------- | ------------------------------------------ |
| planner     | Yes      | Creates the implementation plan            |
| critic      | Yes      | Reviews the plan for issues                |
| judge       | Yes      | Combines plan and critique into final plan |
| implementer | Yes      | Executes the plan                          |
| reviewer    | No       | Reviews implementation for bugs            |
| verifier    | No       | Validates with real commands               |
| repair      | No       | Fixes issues found during verification     |

### How Role Models Work

If a role has `providerID` and `modelID` set, that model is used.
Otherwise, the session's default model is used.

### How Role Instructions Work

Default prompts are in `src/debate/prompts.ts`. Custom instructions are appended:

```
<default role prompt>

Additional instructions:
<user's custom instruction>
```

### Config Structure

```typescript
{
  preset: "balanced",
  verifierEnabled: true,
  repairLoopCount: 3,
  reviewStrictness: "standard",
  roles: {
    planner: {
      providerID: "anthropic",
      modelID: "claude-sonnet-4-20250514",
      customInstruction: "Focus on minimal file changes",
    },
    critic: {
      providerID: "openai",
      modelID: "gpt-4o",
      customInstruction: "Be aggressive about edge cases",
    },
    verifier: {
      enabled: false,  // Disable verification
    },
  },
}
```

## Verification Levels

### Structurally Verified

| Component                    | Evidence                            |
| ---------------------------- | ----------------------------------- |
| Role config schema validates | test/debate/types.test.ts           |
| Per-role model resolution    | orchestrator.ts resolvePhaseModel() |
| Custom instruction merging   | orchestrator.ts buildPhaseSystem()  |
| Config validation            | resolveDebateConfig()               |
| UI renders role cards        | settings-debate.tsx                 |
| Settings persistence         | settings.tsx roles config           |
| API accepts role config      | session.ts debate route             |

### Runtime-Proven

| Component                 | What Needs Real LLM                         |
| ------------------------- | ------------------------------------------- |
| Per-role model execution  | Model actually uses the configured provider |
| Custom instruction effect | Prompt influences the model's behavior      |
| Enabled/disabled roles    | Skip behavior works correctly               |

## Artifacts

| Phase       | Artifact          | Purpose                     |
| ----------- | ----------------- | --------------------------- |
| planner     | CandidatePlan     | Steps, risks, assumptions   |
| critic      | CritiqueResult    | Issues and strengths        |
| judge       | FinalPlan         | Synthesized plan            |
| implementer | (free text)       | Code execution              |
| reviewer    | ReviewFinding[]   | Bug/style/security findings |
| verifier    | ValidationSummary | Pass/fail checks            |
| repair      | RepairResult      | Fixed issues                |

## Invocation

From the primary agent via the `debate` tool:

```
debate({
  description: "Add dark mode",
  prompt: "Implement a dark mode toggle in the settings page"
})
```

With role configuration:

```
debate({
  description: "Add dark mode",
  prompt: "Implement a dark mode toggle",
  config: {
    roles: {
      planner: { customInstruction: "Focus on minimal changes" },
      verifier: { enabled: false },
    }
  }
})
```

## Retry Handling

- Structured output phases retry up to 3 times if `result.info.structured` is missing
- Repair loop bounded at 3 iterations
- Post-verification overrides false positives

## Commands

```bash
# Typecheck
cd packages/opencode && ./node_modules/.bin/tsgo --noEmit
cd packages/app && ./node_modules/.bin/tsgo -b

# Tests
cd packages/opencode && bun test test/debate/ --timeout 30000

# Run the app
cd packages/opencode && bun run dev
```
