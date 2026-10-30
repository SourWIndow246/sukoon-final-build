import { gateRoute } from '../../src/auth/gate';

describe('gateRoute', () => {
  it('sends someone who has not agreed to the disclaimer to the consent screen', () => {
    expect(gateRoute({ consented: false, userId: null })).toBe('/consent');
  });

  it('asks for consent first even when an account is already signed in', () => {
    expect(gateRoute({ consented: false, userId: 'user-1' })).toBe('/consent');
  });

  it('sends a consented visitor with no account to sign in', () => {
    expect(gateRoute({ consented: true, userId: null })).toBe('/sign-in');
  });

  it('sends a consented, signed-in user to the family screen', () => {
    expect(gateRoute({ consented: true, userId: 'user-1' })).toBe('/(tabs)/family');
  });
});
