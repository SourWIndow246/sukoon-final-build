import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Redirect } from 'expo-router';

import { hasConsented } from '../src/auth/consent';
import { gateRoute } from '../src/auth/gate';
import { useSession } from '../src/auth/SessionProvider';
import { useTheme } from '../src/theme/ThemeProvider';

// The start-up gate. Every launch, and every navigation to "/", lands here and is sent on:
// disclaimer first, then sign-in, then the family screen. The screens that take the
// disclaimer or sign in finish by going back to "/", so this is the only place that decides.
export default function Index() {
  const { c } = useTheme();
  const { userId, loading } = useSession();
  const [consented, setConsented] = useState<boolean | null>(null);

  useEffect(() => {
    let cancelled = false;
    void hasConsented().then((agreed) => {
      if (!cancelled) setConsented(agreed);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Both answers come from the phone itself and take a moment: a blank screen in the app's
  // own background colour avoids a flash of the wrong screen.
  if (loading || consented === null) return <View style={[styles.root, { backgroundColor: c.bg }]} />;

  return <Redirect href={gateRoute({ consented, userId })} />;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
