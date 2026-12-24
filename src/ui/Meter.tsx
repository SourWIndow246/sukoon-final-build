import { View } from 'react-native';

import { lightHeadline } from '../domain/lightWords';
import type { Lang, Light } from '../domain/types';
import { LanternRow } from './art/LanternRow';

type MeterProps = {
  light: Light;
  /** Not used any more: words and lamp are there from the first frame. Kept until its screen moves on. */
  delayMs?: number;
  /** The language its words are in: the chat's, on a result. */
  lang?: Lang;
  /** Show the light coming on: only for a result that has just come, not one opened again. */
  play?: boolean;
};

/**
 * The result as three lanterns, the chosen one lit. The dial with a needle that used to be here said
 * the same thing with less in it, so this is now only `LanternRow` with a spoken headline. New code
 * uses `LanternRow` itself.
 */
export function Meter({ light, lang = 'English', play = false }: MeterProps) {
  return (
    <View
      accessible
      accessibilityLabel={`Meter: ${lightHeadline(light, lang).toLowerCase()}`}
      style={{ alignSelf: 'stretch' }}
      testID="meter"
    >
      <LanternRow light={light} lang={lang} play={play} decorative />
    </View>
  );
}
