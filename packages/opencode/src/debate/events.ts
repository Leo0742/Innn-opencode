import z from "zod"
import { BusEvent } from "../bus/bus-event"

export namespace DebateEvent {
  export const PhaseStart = BusEvent.define(
    "debate.phase.start",
    z.object({
      sessionID: z.string(),
      phase: z.string(),
      iteration: z.number().optional(),
    }),
  )

  export const PhaseComplete = BusEvent.define(
    "debate.phase.complete",
    z.object({
      sessionID: z.string(),
      phase: z.string(),
      iteration: z.number().optional(),
      artifactSummary: z.string().optional(),
    }),
  )

  export const PhaseRetry = BusEvent.define(
    "debate.phase.retry",
    z.object({
      sessionID: z.string(),
      phase: z.string(),
      attempt: z.number(),
    }),
  )

  export const Complete = BusEvent.define(
    "debate.complete",
    z.object({
      sessionID: z.string(),
      phases: z.array(z.string()),
      validationPassed: z.boolean(),
    }),
  )

  export const Error = BusEvent.define(
    "debate.error",
    z.object({
      sessionID: z.string(),
      phase: z.string(),
      message: z.string(),
    }),
  )
}
