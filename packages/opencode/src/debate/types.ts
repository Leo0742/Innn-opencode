import z from "zod"

const Step = z.object({
  action: z.string().describe("What to do"),
  files: z.array(z.string()).describe("Files involved"),
  rationale: z.string().describe("Why this step is needed"),
})

export const CandidatePlan = z.object({
  title: z.string().describe("Plan title"),
  summary: z.string().describe("Brief summary of the approach"),
  steps: z.array(Step).describe("Implementation steps"),
  risks: z.array(z.string()).describe("Identified risks"),
  assumptions: z.array(z.string()).describe("Assumptions made"),
})
export type CandidatePlan = z.infer<typeof CandidatePlan>

const Issue = z.object({
  severity: z.enum(["critical", "major", "minor"]),
  location: z.string().describe("Where the issue is"),
  description: z.string().describe("What the issue is"),
  suggestion: z.string().describe("How to fix it"),
})

export const CritiqueResult = z.object({
  overallAssessment: z.string().describe("Overall assessment of the plan"),
  issues: z.array(Issue).describe("Issues found"),
  strengths: z.array(z.string()).describe("Strengths of the plan"),
})
export type CritiqueResult = z.infer<typeof CritiqueResult>

const Modification = z.object({
  originalStep: z.string().describe("The step being changed"),
  change: z.string().describe("What changed"),
  reason: z.string().describe("Why the change was made"),
})

export const FinalPlan = z.object({
  title: z.string().describe("Final plan title"),
  summary: z.string().describe("Brief summary of the final approach"),
  steps: z.array(Step).describe("Final implementation steps"),
  modifications: z.array(Modification).describe("Changes made from the original plan"),
  rationale: z.string().describe("Overall rationale for decisions"),
})
export type FinalPlan = z.infer<typeof FinalPlan>

export const ReviewFinding = z.object({
  type: z.enum(["bug", "improvement", "style", "security"]),
  severity: z.enum(["critical", "major", "minor"]),
  file: z.string().describe("File with the issue"),
  line: z.number().optional().describe("Line number if known"),
  description: z.string().describe("What the issue is"),
  suggestion: z.string().describe("How to fix it"),
})
export type ReviewFinding = z.infer<typeof ReviewFinding>
export const ReviewFindings = z.array(ReviewFinding)

const Check = z.object({
  name: z.string().describe("Check name"),
  passed: z.boolean(),
  details: z.string().describe("Details about the check result"),
})

export const ValidationSummary = z.object({
  passed: z.boolean().describe("Whether all checks passed"),
  checks: z.array(Check).describe("Individual check results"),
  issues: z.array(z.string()).describe("Remaining issues"),
  recommendations: z.array(z.string()).describe("Recommendations"),
})
export type ValidationSummary = z.infer<typeof ValidationSummary>

const FixedItem = z.object({
  finding: z.string().describe("The finding that was fixed"),
  action: z.string().describe("What was done to fix it"),
  files: z.array(z.string()).describe("Files modified"),
})

export const RepairResult = z.object({
  fixed: z.array(FixedItem).describe("Issues that were fixed"),
  remaining: z.array(z.string()).describe("Issues that could not be fixed"),
  summary: z.string().describe("Summary of repair actions"),
})
export type RepairResult = z.infer<typeof RepairResult>
