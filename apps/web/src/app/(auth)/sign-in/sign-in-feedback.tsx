import { AuthMessage } from "../_components/auth-ui";

export async function SignInFeedback({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  const { error } = await searchParams;
  return <AuthMessage error={error} />;
}
