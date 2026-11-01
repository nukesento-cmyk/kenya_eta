// A query that errors is easy to handle; one that never answers isn't: postgres.js
// waits forever, and a "use cache" function that waits 50 seconds fails the whole
// build. Cached reads with a safe fallback use this to give up early. The query
// itself isn't cancelled, so don't use this around writes.
export const DB_READ_DEADLINE_MS = 5000;

export async function withDbDeadline<T>(
  query: PromiseLike<T>,
  label: string,
  ms = DB_READ_DEADLINE_MS,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      console.warn(`Database read "${label}" gave no answer in ${ms}ms; using the fallback.`);
      reject(new Error(`Database read "${label}" timed out`));
    }, ms);
  });
  try {
    return await Promise.race([query, deadline]);
  } finally {
    clearTimeout(timer);
  }
}
