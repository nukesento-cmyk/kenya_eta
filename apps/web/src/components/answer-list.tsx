import type { RequirementDefinition } from "@etahelp/validation";

type Question = RequirementDefinition["questions"][number];

function formatValue(question: Question, value: unknown): string {
  if (value === undefined || value === null || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if ("options" in question && Array.isArray(question.options)) {
    const label = (v: unknown) =>
      question.options.find((o) => o.value === v)?.label ?? String(v);
    return Array.isArray(value) ? value.map(label).join(", ") : label(value);
  }
  if (question.type === "file") {
    const n = Array.isArray(value) ? value.length : 1;
    return `${n} file${n === 1 ? "" : "s"} (see Documents)`;
  }
  return Array.isArray(value) ? value.join(", ") : String(value);
}

/** Read-only list of a case's answers, in questionnaire order. */
export function AnswerList({
  definition,
  answers,
}: {
  definition: RequirementDefinition;
  answers: Record<string, unknown>;
}) {
  const answered = definition.questions.filter((q) => q.id in answers);
  if (answered.length === 0) {
    return <p className="text-sm text-[var(--color-muted)]">No answers yet.</p>;
  }
  return (
    <dl className="grid grid-cols-1 sm:grid-cols-3 gap-x-4 gap-y-2 text-sm">
      {answered.map((q) => (
        <div key={q.id} className="contents">
          <dt className="text-[var(--color-muted)]">{q.label}</dt>
          <dd className="sm:col-span-2 break-words">{formatValue(q, answers[q.id])}</dd>
        </div>
      ))}
    </dl>
  );
}
