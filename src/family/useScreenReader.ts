import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** Whether a screen reader such as TalkBack is on. It follows it being switched on or off. */
export function useScreenReader(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let live = true;
    AccessibilityInfo.isScreenReaderEnabled().then(
      (enabled) => live && setOn(enabled === true),
      () => undefined,
    );
    const listener = AccessibilityInfo.addEventListener('screenReaderChanged', setOn);
    return () => {
      live = false;
      listener.remove();
    };
  }, []);
  return on;
}
