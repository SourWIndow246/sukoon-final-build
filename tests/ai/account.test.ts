/** @jest-environment node */
// delete-account removes the caller's own sign-in account through Supabase's admin API. This is the
// pure part: the exact request, so the secret key goes where Supabase expects it and nowhere else.

import { adminDeleteRequest } from '../../supabase/functions/_shared/account';

const USER = '6f1c2a9e-1b2c-4d3e-8f90-123456789abc';

describe('adminDeleteRequest', () => {
  it("asks Supabase's admin API to delete exactly this user", () => {
    const { url, init } = adminDeleteRequest('https://example.supabase.co', 'sb_secret_abc', USER);

    expect(url).toBe(`https://example.supabase.co/auth/v1/admin/users/${USER}`);
    expect(init.method).toBe('DELETE');
  });

  it('sends a new secret key as apikey only, as Supabase requires', () => {
    const { init } = adminDeleteRequest('https://example.supabase.co', 'sb_secret_abc', USER);

    expect(init.headers).toEqual({ apikey: 'sb_secret_abc' });
  });

  it('sends an older service role key (a JWT) as apikey and as the bearer token', () => {
    const { init } = adminDeleteRequest('https://example.supabase.co', 'eyJhbGciOi.jwt.key', USER);

    expect(init.headers).toEqual({ apikey: 'eyJhbGciOi.jwt.key', Authorization: 'Bearer eyJhbGciOi.jwt.key' });
  });

  it('refuses an id that is not a user id, so it can never change the address', () => {
    expect(() => adminDeleteRequest('https://example.supabase.co', 'k', '../users')).toThrow();
    expect(() => adminDeleteRequest('https://example.supabase.co', 'k', '')).toThrow();
  });
});
