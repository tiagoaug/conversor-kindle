import * as FileSystem from 'expo-file-system/legacy';
import JSZip from 'jszip';
import { ResolutionPreset } from '../../types/library';
import { naturalCompare, pagesDir, ensureDir } from '../fileUtils';
import { processImage } from '../imageProcessor';
import { EpubPageImage } from '../epubBuilder';
import { ConvertCallbacks } from './cbzConverter';

const IMAGE_EXT = /\.(jpe?g|png|webp|gif|bmp)$/i;

/**
 * Re-packages an existing EPUB, recompressing its internal images to the chosen
 * resolution preset. Text/structure (OPF, NCX, XHTML) is preserved as-is since
 * Kindle already reflows text content; only raster images benefit from resizing.
 */
export async function convertEpubToEpub(
  bookId: string,
  sourceUri: string,
  title: string,
  preset: ResolutionPreset,
  outputPath: string,
  { onProgress }: ConvertCallbacks = {}
): Promise<EpubPageImage[]> {
  const base64 = await FileSystem.readAsStringAsync(sourceUri, {
    encoding: FileSystem.EncodingType.Base64,
  });
  const zip = await JSZip.loadAsync(base64, { base64: true });

  const imageEntries = Object.values(zip.files)
    .filter((f) => !f.dir && IMAGE_EXT.test(f.name))
    .sort((a, b) => naturalCompare(a.name, b.name));

  const dir = pagesDir(bookId);
  await ensureDir(dir);

  const previewImages: EpubPageImage[] = [];

  if (preset.id !== 'original' && imageEntries.length > 0) {
    for (let i = 0; i < imageEntries.length; i += 1) {
      const entry = imageEntries[i];
      const entryBase64 = await entry.async('base64');
      const rawPath = `${dir}raw_${i}.img`;
      await FileSystem.writeAsStringAsync(rawPath, entryBase64, {
        encoding: FileSystem.EncodingType.Base64,
      });
      const processed = await processImage(rawPath, preset);
      const processedBase64 = await FileSystem.readAsStringAsync(processed.uri, {
        encoding: FileSystem.EncodingType.Base64,
      });
      zip.file(entry.name, processedBase64, { base64: true });

      const previewPath = `${dir}page_${String(i + 1).padStart(4, '0')}.jpg`;
      await FileSystem.copyAsync({ from: processed.uri, to: previewPath });
      previewImages.push({ uri: previewPath, width: processed.width, height: processed.height });
      onProgress?.(i + 1, imageEntries.length);
    }
  } else {
    for (let i = 0; i < imageEntries.length; i += 1) {
      const entry = imageEntries[i];
      const entryBase64 = await entry.async('base64');
      const previewPath = `${dir}page_${String(i + 1).padStart(4, '0')}.jpg`;
      await FileSystem.writeAsStringAsync(previewPath, entryBase64, {
        encoding: FileSystem.EncodingType.Base64,
      });
      previewImages.push({ uri: previewPath, width: 0, height: 0 });
      onProgress?.(i + 1, imageEntries.length);
    }
  }

  const finalBase64 = await zip.generateAsync({
    type: 'base64',
    mimeType: 'application/epub+zip',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  await FileSystem.writeAsStringAsync(outputPath, finalBase64, {
    encoding: FileSystem.EncodingType.Base64,
  });

  return previewImages;
}
