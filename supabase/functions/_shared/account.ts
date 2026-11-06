// The one request delete-account makes: Supabase's admin API deleting the caller's own sign-in
// account. The account's row in ai_usage goes with it (on delete cascade); nothing else about the
// person is kept on the server.
// Loaded by the Deno function and by Jest, so it has NO imports and uses no Deno APIs.

/** What a Supabase user id (a UUID) is made of. */
const USER_ID = /^[0-9a-fA-F-]{1,64}$/;

/**
 * The admin API's delete for `userId`. A new secret key (sb_secret_...) goes in `apikey` alone; an
 * older service role key is a JWT and also goes in as the bearer token. Throws for an id that is not
 * a user id, so it can never change the address asked for.
 */
export function adminDeleteRequest(
  supabaseUrl: string,
  secretKey: string,
  userId: string,
): { url: string; init: { method: 'DELETE'; headers: Record<string, string> } } {
  if (!USER_ID.test(userId)) throw new Error('not a user id');
  const headers: Record<string, string> = { apikey: secretKey };
  if (!secretKey.startsWith('sb_secret_')) headers.Authorization = `Bearer ${secretKey}`;
  return { url: `${supabaseUrl}/auth/v1/admin/users/${userId}`, init: { method: 'DELETE', headers } };
}
