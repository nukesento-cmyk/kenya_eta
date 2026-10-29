import {
  evaluateCondition,
  type RequirementDefinition,
  type RequirementQuestion,
  type ValidationIssue,
} from "@etahelp/validation";
import {
  DOCUMENTS_ID,
  OTHER_ID,
  REVIEW_ID,
  REVIEW_QUESTION_IDS,
  type WorkflowConfig,
  type WorkflowSectionConfig,
} from "./config";

export type SectionStatus = "complete" | "pending" | "error";

export interface SectionState {
  id: string;
  title: string;
  description?: string;
  /** Visible questions, in questionnaire order. Empty for parent sections. */
  questions: RequirementQuestion[];
  children: SectionState[];
  status: SectionStatus;
  /** Number of required-but-missing or invalid answers. */
  problems: number;
}

export interface WorkflowState {
  sections: SectionState[];
  /** Sections the traveler fills in, in order (parents expanded to children). */
  steps: SectionState[];
  review: SectionState;
  completedSteps: number;
  totalSteps: number;
  /** True when every answer is present and valid. */
  allComplete: boolean;
}

function statusOf(questions: RequirementQuestion[], issues: Map<string, ValidationIssue>) {
  let missing = 0;
  let invalid = 0;
  for (const q of questions) {
    const issue = issues.get(q.id);
    if (!issue) continue;
    if (issue.code === "REQUIRED") missing++;
    else invalid++;
  }
  const status: SectionStatus = invalid ? "error" : missing ? "pending" : "complete";
  return { status, problems: missing + invalid };
}

function aggregate(children: SectionState[]): Pick<SectionState, "status" | "problems"> {
  const problems = children.reduce((n, c) => n + c.problems, 0);
  const status: SectionStatus = children.some((c) => c.status === "error")
    ? "error"
    : children.every((c) => c.status === "complete")
      ? "complete"
      : "pending";
  return { status, problems };
}

/**
 * Works out every section's questions and status from the answers and the
 * validation issues. Completion comes from validation, never from clicks:
 * a section is complete when none of its visible questions has an issue.
 */
export function computeWorkflow(
  config: WorkflowConfig,
  definition: RequirementDefinition,
  answers: Record<string, unknown>,
  issueList: ValidationIssue[],
): WorkflowState {
  const issues = new Map<string, ValidationIssue>();
  for (const i of issueList) if (!issues.has(i.field)) issues.set(i.field, i);

  const visible = definition.questions.filter((q) =>
    q.visibleWhen ? evaluateCondition(q.visibleWhen, answers) : true,
  );
  const visibleById = new Map(visible.map((q) => [q.id, q]));
  const order = new Map(definition.questions.map((q, i) => [q.id, i]));

  const claimed = new Set<string>(REVIEW_QUESTION_IDS);
  const collect = (s: WorkflowSectionConfig) => {
    s.questionIds?.forEach((id) => claimed.add(id));
    s.children?.forEach(collect);
  };
  config.sections.forEach(collect);

  // Questions no section names still get asked somewhere.
  const unclaimed = definition.questions.filter((q) => !claimed.has(q.id));
  const extraFiles = unclaimed.filter((q) => q.type === "file").map((q) => q.id);
  const extraOther = unclaimed.filter((q) => q.type !== "file").map((q) => q.id);

  const pick = (ids: string[]) =>
    ids
      .map((id) => visibleById.get(id))
      .filter((q): q is RequirementQuestion => !!q)
      .sort((a, b) => order.get(a.id)! - order.get(b.id)!);

  const build = (s: WorkflowSectionConfig): SectionState | null => {
    if (s.children?.length) {
      const children = s.children.map(build).filter((c): c is SectionState => !!c);
      if (!children.length) return null;
      return { id: s.id, title: s.title, description: s.description, questions: [], children, ...aggregate(children) };
    }
    const ids = [...(s.questionIds ?? []), ...(s.id === DOCUMENTS_ID ? extraFiles : [])];
    const questions = pick(ids);
    if (!questions.length) return null; // conditional: nothing to ask here
    return { id: s.id, title: s.title, description: s.description, questions, children: [], ...statusOf(questions, issues) };
  };

  const configured = [
    ...config.sections,
    ...(extraOther.length ? [{ id: OTHER_ID, title: "Other details", questionIds: extraOther }] : []),
  ];
  const sections = configured.map(build).filter((s): s is SectionState => !!s);
  const steps = sections.flatMap((s) => (s.children.length ? s.children : [s]));

  const reviewQuestions = pick(REVIEW_QUESTION_IDS);
  const reviewOwn = statusOf(reviewQuestions, issues);
  const allComplete = issueList.length === 0;
  const review: SectionState = {
    id: REVIEW_ID,
    title: "Review & confirmation",
    questions: reviewQuestions,
    children: [],
    status: allComplete ? "complete" : reviewOwn.status === "error" ? "error" : "pending",
    problems: reviewOwn.problems,
  };

  return {
    sections,
    steps,
    review,
    completedSteps: steps.filter((s) => s.status === "complete").length,
    totalSteps: steps.length,
    allComplete,
  };
}

/** The first step that still needs something, or the review step. */
export function firstIncompleteStep(state: WorkflowState): string {
  return state.steps.find((s) => s.status !== "complete")?.id ?? REVIEW_ID;
}
