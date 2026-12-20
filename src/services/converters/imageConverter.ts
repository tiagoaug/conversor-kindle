import * as FileSystem from 'expo-file-system/legacy';
import { ResolutionPreset } from '../../types/library';
import { pagesDir, ensureDir } from '../fileUtils';
import { processImage } from '../imageProcessor';
import { buildEpubFromImages, EpubPageImage } from '../epubBuilder';
import { ConvertCallbacks } from './cbzConverter';

export async function convertImagesToEpub(
  bookId: string,
  sourceUris: string[],
  title: string,
  preset: ResolutionPreset,
  outputPath: string,
  { onProgress }: ConvertCallbacks = {}
): Promise<EpubPageImage[]> {
  if (sourceUris.length === 0) {
    throw new Error('Nenhuma imagem selecionada.');
  }

  const dir = pagesDir(bookId);
  await ensureDir(dir);

  const images: EpubPageImage[] = [];
  for (let i = 0; i < sourceUris.length; i += 1) {
    const processed = await processImage(sourceUris[i], preset);
    const finalPath = `${dir}page_${String(i + 1).padStart(4, '0')}.jpg`;
    await FileSystem.copyAsync({ from: processed.uri, to: finalPath });
    images.push({ uri: finalPath, width: processed.width, height: processed.height });
    onProgress?.(i + 1, sourceUris.length);
  }

  await buildEpubFromImages({ title, images, outputPath });
  return images;
}
