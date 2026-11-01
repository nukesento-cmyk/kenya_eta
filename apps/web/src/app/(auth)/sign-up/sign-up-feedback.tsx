import { AuthMessage } from "../_components/auth-ui";

export async function SignUpFeedback({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; message?: string }>;
}) {
  const { error, message } = await searchParams;
  return <AuthMessage error={error} message={message} />;
}
