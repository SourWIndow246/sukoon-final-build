import { Image, Modal, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';

import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { Button } from '../ui/Button';
import { CLOSE_PHOTO, PHOTO_VIEWER } from './prescriptionCopy';

type PhotoViewerProps = {
  /** The photo to show, as an address an Image can show; null keeps the viewer closed. */
  uri: string | null;
  onClose: () => void;
};

/** One prescription photo, full screen, with a Close button. Android's back button closes it too. */
export function PhotoViewer({ uri, onClose }: PhotoViewerProps) {
  const { c } = useTheme();
  if (uri === null) return null;

  return (
    <Modal animationType="fade" onRequestClose={onClose} statusBarTranslucent visible>
      <SafeAreaView style={[styles.root, { backgroundColor: c.bg }]}>
        <View style={styles.bar}>
          <Button icon={X} label={CLOSE_PHOTO} onPress={onClose} testID="photo-viewer-close" variant="secondary" />
        </View>
        <Image
          accessibilityLabel={PHOTO_VIEWER}
          accessibilityRole="image"
          resizeMode="contain"
          source={{ uri }}
          style={styles.image}
          testID="photo-viewer-image"
        />
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, padding: tokens.space[3], gap: tokens.space[3] },
  bar: { alignItems: 'flex-end' },
  image: { flex: 1, width: '100%' },
});
