import * as FileSystem from 'expo-file-system/legacy';
import JSZip from 'jszip';
import { ResolutionPreset } from '../../types/library';
import { naturalCompare, pagesDir, ensureDir } from '../fileUtils';
import { processImage } from '../imageProcessor';
import { buildEpubFromImages, EpubPageImage } from '../epubBuilder';

const IMAGE_EXT = /\.(jpe?g|png|webp|gif|bmp)$/i;

export interface ConvertCallbacks {
  onProgress?: (done: number, total: number) => void;
}

export async function convertCbzToEpub(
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

  const entries = Object.values(zip.files)
    .filter((f) => !f.dir && IMAGE_EXT.test(f.name))
    .sort((a, b) => naturalCompare(a.name, b.name));

  if (entries.length === 0) {
    throw new Error('Nenhuma imagem encontrada dentro do arquivo CBZ/ZIP.');
  }

  const dir = pagesDir(bookId);
  await ensureDir(dir);

  const images: EpubPageImage[] = [];
  for (let i = 0; i < entries.length; i += 1) {
    const entry = entries[i];
    const entryBase64 = await entry.async('base64');
    const rawPath = `${dir}raw_${i}.img`;
    await FileSystem.writeAsStringAsync(rawPath, entryBase64, {
      encoding: FileSystem.EncodingType.Base64,
    });
    const processed = await processImage(rawPath, preset);
    const finalPath = `${dir}page_${String(i + 1).padStart(4, '0')}.jpg`;
    await FileSystem.copyAsync({ from: processed.uri, to: finalPath });
    images.push({ uri: finalPath, width: processed.width, height: processed.height });
    onProgress?.(i + 1, entries.length);
  }

  await buildEpubFromImages({ title, images, outputPath });
  return images;
}
