// delete-account: deletes the caller's own Sukoon account. Checks who is calling with their own
// token, then removes that user through Supabase's admin API with the project's secret key, which
// never leaves the server. The daily AI count goes with the account (on delete cascade). Everything
// else Sukoon holds is on the person's phone, and the app deletes that itself once this succeeds.
//
// Privacy: never log the token, the key or the user id. Only short status reasons are logged.
import { adminDeleteRequest } from '../_shared/account.ts';

const TIMEOUT_MS = 8000;

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

function publishableKey(): string | undefined {
  try {
    const key = JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS') ?? '{}')?.default;
    if (typeof key === 'string' && key) return key;
  } catch {
    // Not valid JSON: fall back to the anon key below.
  }
  return Deno.env.get('SUPABASE_ANON_KEY') || undefined;
}

// The project's secret key, for the one call the caller must not make themselves.
function secretKey(): string | undefined {
  try {
    const key = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}')?.default;
    if (typeof key === 'string' && key) return key;
  } catch {
    // Not valid JSON: fall back to the service role key below.
  }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || undefined;
}

// The caller's user id when Supabase accepts their own Authorization header as a signed-in user.
async function signedInUser(authorization: string | null): Promise<string | null> {
  if (!authorization || !/^Bearer\s+\S+/i.test(authorization)) return null;
  const url = Deno.env.get('SUPABASE_URL');
  const key = publishableKey();
  if (!url || !key) {
    console.error('auth config missing');
    return null;
  }
  try {
    const res = await fetch(`${url}/auth/v1/user`, {
      headers: { Authorization: authorization, apikey: key },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (res.status !== 200) {
      await res.body?.cancel();
      return null;
    }
    const id = (await res.json())?.id;
    return typeof id === 'string' && id ? id : null;
  } catch {
    return null;
  }
}

Deno.serve(async (request: Request): Promise<Response> => {
  if (request.method !== 'POST') return json(405, { error: 'method not allowed' });
  try {
    const userId = await signedInUser(request.headers.get('Authorization'));
    if (userId === null) return json(401, { error: 'not signed in' });

    const url = Deno.env.get('SUPABASE_URL');
    const key = secretKey();
    if (!url || !key) {
      console.error('delete config missing');
      return json(503, { error: 'not configured' });
    }

    const { url: target, init } = adminDeleteRequest(url, key, userId);
    const res = await fetch(target, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
    await res.body?.cancel();
    // Already gone counts as done: the person asked for it not to exist.
    if (!res.ok && res.status !== 404) {
      console.error(`delete ${res.status}`);
      return json(502, { error: 'could not delete' });
    }
    return json(200, { deleted: true });
  } catch {
    console.error('delete request failed');
    return json(502, { error: 'could not delete' });
  }
});
