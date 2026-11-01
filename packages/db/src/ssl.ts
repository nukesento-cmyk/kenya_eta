// Supabase (hosted) requires encrypted connections ("SSL connection is required");
// the local Supabase in Docker doesn't offer them. Use with postgres(url, { ssl: sslFor(url) }).
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]", "host.docker.internal"]);

export function isLocalDatabase(url: string): boolean {
  try {
    return LOCAL_HOSTS.has(new URL(url).hostname);
  } catch {
    // Unparseable (e.g. an unencoded password): treat as remote, i.e. require SSL.
    return false;
  }
}

export function sslFor(url: string): false | "require" {
  return isLocalDatabase(url) ? false : "require";
}
