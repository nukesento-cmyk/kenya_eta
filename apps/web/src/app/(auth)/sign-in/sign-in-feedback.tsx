export async function SignInFeedback({
    searchParams,
  }: {
    searchParams: Promise<{ error?: string; next?: string }>;
  }) {
    const { error } = await searchParams;
    if (!error) return null;
    return (
      <p className="mt-4 p-3 rounded-md bg-red-50 text-red-700 text-sm">
        {error}
      </p>
    );
  }