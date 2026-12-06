/** A Supabase result: the data, or an error. */
type Result<T> = { data: T; error: { message: string } | null };

/** For writes that must succeed: returns the data, or throws with what failed (so the caller's error path runs). */
export function must<T>(result: Result<T>, what: string): T {
  if (result.error) throw new Error(`${what}: ${result.error.message}`);
  return result.data;
}
