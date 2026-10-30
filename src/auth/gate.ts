// Where the app opens, decided by two facts: has the disclaimer been accepted, and who is signed in.

export type GateRoute = '/consent' | '/sign-in' | '/(tabs)/family';

export function gateRoute(state: { consented: boolean; userId: string | null }): GateRoute {
  if (!state.consented) return '/consent';
  if (state.userId === null) return '/sign-in';
  return '/(tabs)/family';
}
