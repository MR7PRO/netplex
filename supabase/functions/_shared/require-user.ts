/** Verify with the Auth server; do not depend on SDK-version-specific getClaims. */
export async function requireUser(
  req: Request,
  verify: (token: string) => Promise<{ data: { user: { id: string } | null }; error: unknown }>,
): Promise<string | null> {
  const match = req.headers.get("Authorization")?.match(/^Bearer\s+(\S+)$/i);
  if (!match) return null;
  try {
    const { data, error } = await verify(match[1]);
    return error ? null : data.user?.id ?? null;
  } catch {
    // Invalid tokens or an unavailable verifier must fail closed, never escape the handler.
    return null;
  }
}