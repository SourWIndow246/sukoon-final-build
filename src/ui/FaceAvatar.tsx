import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { LeafAvatar, leafHeight } from './art/LeafAvatar';

type FaceAvatarProps = {
  /** Which face, from FACES. Other numbers wrap round. */
  face: number;
  /** Width and height in dp. */
  size: number;
  /** Read out by a screen reader. Leave it out wherever the name is written beside the face. */
  label?: string;
};

/**
 * A `LeafAvatar` in a square box, for places laid out around a round face. New code uses
 * `LeafAvatar` itself.
 */
export const FaceAvatar = memo(function FaceAvatar({ face, size, label }: FaceAvatarProps) {
  return (
    <View style={[styles.box, { width: size, height: size }]} testID="face-avatar">
      <LeafAvatar face={face} size={size / leafHeight(1)} label={label} />
    </View>
  );
});

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center' },
});
