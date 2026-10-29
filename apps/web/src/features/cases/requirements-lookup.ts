import type {
    RequirementDefinition,
    RequirementQuestion,
  } from "@etahelp/validation";
  
  export function getQuestionById(
    definition: RequirementDefinition,
    questionId: string,
  ): RequirementQuestion | null {
    return definition.questions.find((q) => q.id === questionId) ?? null;
  }