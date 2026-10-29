import type {
  Condition,
  ConditionOperator,
  RequirementDefinition,
  QuestionType,
} from "../requirements";
import { isOperatorCompatible } from "../requirements";

// ─── Issue shape ────────────────────────────────────────────────
//
// Kept local to this module (rather than reusing ValidationIssue
// from requirements.ts) because these are definition-time
// (schema-authoring) errors, not answer-time errors. Same
// `field`/`code`/`message` shape as the rest of the codebase.

export type ConditionRefIssueCode =
  | "MISSING_FIELD"
  | "FORWARD_REF"
  | "CYCLE"
  | "INCOMPATIBLE_OPERATOR"
  | "MALFORMED_LEAF";

export type ConditionRefIssue = {
  field: string;
  code: ConditionRefIssueCode;
  message: string;
};

// ─── Internal helpers ───────────────────────────────────────────

type LeafRef = {
  /** The referenced question id. */
  field: string;
  /** The operator used at this leaf. */
  operator: ConditionOperator;
  /** Path to the leaf inside the question's visibleWhen tree. */
  path: (string | number)[];
};

type MalformedLeaf = {
  path: (string | number)[];
};

/**
 * Recursively walk a Condition tree, invoking `visit` for every
 * well-formed leaf (a node with both `field` and `operator`) and
 * `visitMalformed` for any leaf that has one but not the other.
 *
 * Leaves missing both `field` and `operator` are groups and are not
 * reported; the schema's superRefine already rejects empty groups.
 */
function walk(
  condition: Condition,
  visit: (leaf: LeafRef) => void,
  visitMalformed: (leaf: MalformedLeaf) => void,
  path: (string | number)[] = [],
): void {
  if (condition.all) {
    condition.all.forEach((child, i) =>
      walk(child, visit, visitMalformed, [...path, "all", i]),
    );
  }
  if (condition.any) {
    condition.any.forEach((child, i) =>
      walk(child, visit, visitMalformed, [...path, "any", i]),
    );
  }
  if (condition.field && condition.operator) {
    visit({
      field: condition.field,
      operator: condition.operator,
      path,
    });
  } else if (condition.field || condition.operator) {
    visitMalformed({ path });
  }
}

// ─── Public validator ───────────────────────────────────────────

/**
 * Validates that every `visibleWhen` condition on a
 * RequirementDefinition:
 *   - references an id present in the definition   → MISSING_FIELD
 *   - references a question declared strictly
 *     earlier in the array                          → FORWARD_REF
 *   - uses an operator compatible with the
 *     referenced question's type                    → INCOMPATIBLE_OPERATOR
 *   - has both `field` and `operator`               → MALFORMED_LEAF
 * and that the resulting reference graph is acyclic → CYCLE
 *
 * This is the authoritative reference / ordering / compatibility /
 * acyclicity check. The parse-time check inside
 * `requirementDefinitionSchema.superRefine` overlaps on existence,
 * ordering, and compatibility, but does not do cycle detection;
 * that pass exists so a definition can never be loaded in a state
 * where `evaluateCondition` would misbehave on `in`/`not_in`.
 */
export function validateConditionReferences(
  definition: RequirementDefinition,
): ConditionRefIssue[] {
  const issues: ConditionRefIssue[] = [];

  // Index every question by id and remember declaration order.
  // Duplicate ids are rejected by the schema; first wins here.
  const indexById = new Map<string, number>();
  const typeById = new Map<string, QuestionType>();
  definition.questions.forEach((q, i) => {
    if (!indexById.has(q.id)) {
      indexById.set(q.id, i);
      typeById.set(q.id, q.type);
    }
  });

  // Directed edge list: question -> referenced questions.
  const edges = new Map<string, Set<string>>();
  for (const q of definition.questions) edges.set(q.id, new Set());

  for (const [i, question] of definition.questions.entries()) {
    if (!question.visibleWhen) continue;

    walk(
      question.visibleWhen,
      (leaf) => {
        const ref = leaf.field;
        const op = leaf.operator;

        const targetIndex = indexById.get(ref);

        if (targetIndex === undefined) {
          issues.push({
            field: question.id,
            code: "MISSING_FIELD",
            message: `visibleWhen references unknown question '${ref}'.`,
          });
          return;
        }

        const targetType = typeById.get(ref)!;
        if (!isOperatorCompatible(op, targetType)) {
          issues.push({
            field: question.id,
            code: "INCOMPATIBLE_OPERATOR",
            message: `Operator '${op}' is not valid for question '${ref}' of type '${targetType}'.`,
          });
        }

        // Forward / self reference: a condition may only depend on a
        // question declared strictly before it. Recorded as an issue
        // but still added to the graph, so cycle detection can see it.
        if (targetIndex >= i) {
          issues.push({
            field: question.id,
            code: "FORWARD_REF",
            message: `visibleWhen on '${question.id}' references '${ref}', which is not declared before it.`,
          });
        }

        edges.get(question.id)!.add(ref);
      },
      (malformed) => {
        issues.push({
          field: question.id,
          code: "MALFORMED_LEAF",
          message: `visibleWhen on '${question.id}' has a leaf at '${malformed.path.join(".")}' missing ${
            malformed.path.length ? "a field or operator" : "a field or operator"
          }.`,
        });
      },
    );
  }

  // Cycle detection: DFS with three-color marking. A cycle yields
  // one CYCLE issue per participating node (de-duplicated). Nodes
  // that merely point *into* a cycle are not themselves flagged;
  // the cycle members are the actionable signal.
  const WHITE = 0;
  const GRAY = 1;
  const BLACK = 2;
  const color = new Map<string, number>();
  for (const id of edges.keys()) color.set(id, WHITE);

  const reported = new Set<string>();

  const visit = (id: string, stack: string[]): void => {
    color.set(id, GRAY);
    stack.push(id);

    for (const next of edges.get(id) ?? []) {
      const c = color.get(next);
      if (c === GRAY) {
        const cycleStart = stack.indexOf(next);
        const cycle = stack.slice(cycleStart);
        const rendered = [...cycle, next].join(" -> ");
        for (const node of cycle) {
          if (reported.has(node)) continue;
          reported.add(node);
          issues.push({
            field: node,
            code: "CYCLE",
            message: `Question '${node}' is part of a circular visibleWhen dependency: ${rendered}.`,
          });
        }
      } else if (c === WHITE) {
        visit(next, stack);
      }
    }

    stack.pop();
    color.set(id, BLACK);
  };

  for (const id of edges.keys()) {
    if (color.get(id) === WHITE) visit(id, []);
  }

  return issues;
}