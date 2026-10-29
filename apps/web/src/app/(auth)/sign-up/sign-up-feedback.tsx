export async function SignUpFeedback({
    searchParams,
  }: {
    searchParams: Promise<{ error?: string; message?: string }>;
  }) {
    const { error, message } = await searchParams;
    if (!error && !message) return null;
    return (
      <>
        {error && <p className="mt-4 p-3 rounded-md bg-red-50 text-red-700 text-sm">{error}</p>}
        {message && <p className="mt-4 p-3 rounded-md bg-green-50 text-green-700 text-sm">{message}</p>}
      </>
    );
  }