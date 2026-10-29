// Keeps screens that need an account (and so the on-phone database) from ever rendering
// without one. Without this, losing the session after start-up (a manual sign-out, or Supabase
// finding the refresh token dead and emitting SIGNED_OUT) would leave a screen on show that
// calls useDb() with no database, and it would throw.

import type { ReactNode } from 'react';
import { Redirect } from 'expo-router';

import { useSession } from './SessionProvider';

/** The only routes that work with no account: the start-up gate and the two screens it leads to. */
const PUBLIC_ROUTES: ReadonlySet<string> = new Set(['index', 'consent', 'sign-in']);

/**
 * Wrap one screen of the root navigator. Public screens, and any screen once someone is signed
 * in, show as normal. Any other screen with nobody signed in shows nothing, and then sends the
 * user to "/", where the gate decides between the disclaimer and sign-in.
 *
 * The redirect is a rendered element, not a call to the router: it runs from inside the screen,
 * so the navigator is certain to be mounted (the database provider unmounts the whole navigator
 * while it opens, and an imperative `router.replace` then throws). While the saved session is
 * still being looked up it shows nothing and waits, so a deep link is not thrown out early.
 */
export function RouteGuard({ routeName, children }: { routeName: string; children: ReactNode }) {
  const { userId, loading } = useSession();

  if (userId !== null || PUBLIC_ROUTES.has(routeName)) return <>{children}</>;
  return loading ? null : <Redirect href="/" />;
}
