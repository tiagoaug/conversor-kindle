import * as FileSystem from 'expo-file-system/legacy';
import { ResolutionPreset } from '../../types/library';
import { pagesDir, ensureDir } from '../fileUtils';
import { processImage } from '../imageProcessor';
import { buildEpubFromImages, EpubPageImage } from '../epubBuilder';
import type { usePdfRenderer } from '../pdfRendererHost';

type PdfRendererContextValue = ReturnType<typeof usePdfRenderer>;

export async function convertPdfToEpub(
  bookId: string,
  sourceUri: string,
  title: string,
  preset: ResolutionPreset,
  outputPath: string,
  renderPdf: PdfRendererContextValue['renderPdf'],
  onProgress?: (done: number, total: number) => void
): Promise<EpubPageImage[]> {
  const base64 = await FileSystem.readAsStringAsync(sourceUri, {
    encoding: FileSystem.EncodingType.Base64,
  });

  const rawPages = await renderPdf(bookId, base64, (done, total) => onProgress?.(done, total));
  if (rawPages.length === 0) {
    throw new Error('Não foi possível renderizar páginas do PDF.');
  }

  const dir = pagesDir(bookId);
  await ensureDir(dir);

  const images: EpubPageImage[] = [];
  for (let i = 0; i < rawPages.length; i += 1) {
    const processed = await processImage(rawPages[i].uri, preset);
    const finalPath = `${dir}page_${String(i + 1).padStart(4, '0')}.jpg`;
    await FileSystem.copyAsync({ from: processed.uri, to: finalPath });
    images.push({ uri: finalPath, width: processed.width, height: processed.height });
  }

  await buildEpubFromImages({ title, images, outputPath });
  return images;
}
