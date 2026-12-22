// A smaller JPEG of a photo, made on the phone.

import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

/**
 * The photo as a JPEG at most `longSide` pixels on a side, in base64. It is decoded that small (the
 * full 12 MP photo never sits in memory), and the smaller copy the phone writes is deleted at once:
 * it shows the patient's name, and nothing else knows it is there.
 */
export async function smallerJpeg(uri: string, longSide: number, quality: number): Promise<string> {
  const image = await (await ImageManipulator.manipulate(uri, { maxWidth: longSide, maxHeight: longSide }).renderAsync()).saveAsync({
    compress: quality,
    format: SaveFormat.JPEG,
    base64: true,
  });
  try {
    if (!image.base64) throw new Error('The photo could not be made smaller.');
    return image.base64;
  } finally {
    try {
      const copy = new File(image.uri);
      if (copy.exists) copy.delete();
    } catch {
      // The cache is the phone's to clear in the end; a copy that will not go is not worth failing over.
    }
  }
}
