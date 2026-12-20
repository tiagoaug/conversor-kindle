import * as ImageManipulator from 'expo-image-manipulator';
import { Image } from 'react-native';
import { ResolutionPreset } from '../types/library';

export interface ProcessedImage {
  uri: string;
  width: number;
  height: number;
}

function getImageSize(uri: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    Image.getSize(
      uri,
      (width, height) => resolve({ width, height }),
      (error) => reject(error)
    );
  });
}

/** Resizes/compresses an image according to the chosen resolution preset. */
export async function processImage(uri: string, preset: ResolutionPreset): Promise<ProcessedImage> {
  const actions: ImageManipulator.Action[] = [];

  if (preset.maxWidth) {
    try {
      const size = await getImageSize(uri);
      if (size.width > preset.maxWidth) {
        actions.push({ resize: { width: preset.maxWidth } });
      }
    } catch {
      actions.push({ resize: { width: preset.maxWidth } });
    }
  }

  const result = await ImageManipulator.manipulateAsync(uri, actions, {
    compress: preset.quality,
    format: ImageManipulator.SaveFormat.JPEG,
  });

  return { uri: result.uri, width: result.width, height: result.height };
}
