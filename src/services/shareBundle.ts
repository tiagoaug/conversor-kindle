import * as FileSystem from 'expo-file-system/legacy';
import JSZip from 'jszip';
import { LibraryBook } from '../types/library';
import { ROOT_DIR, ensureDir, sanitizeFileName } from './fileUtils';

const BUNDLES_DIR = `${ROOT_DIR}bundles/`;

/**
 * Bundles several books' .epub files into a single .zip so a batch selection
 * can be shared through one share-sheet action instead of one per file.
 */
export async function buildShareBundle(books: LibraryBook[]): Promise<string> {
  await ensureDir(BUNDLES_DIR);

  const zip = new JSZip();
  const usedNames = new Set<string>();

  for (const book of books) {
    const base64 = await FileSystem.readAsStringAsync(book.outputUri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    let name = `${sanitizeFileName(book.title)}.epub`;
    let suffix = 2;
    while (usedNames.has(name)) {
      name = `${sanitizeFileName(book.title)} (${suffix}).epub`;
      suffix += 1;
    }
    usedNames.add(name);
    zip.file(name, base64, { base64: true });
  }

  const base64Zip = await zip.generateAsync({
    type: 'base64',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  const outputPath = `${BUNDLES_DIR}${books.length}_livros_${Date.now()}.zip`;
  await FileSystem.writeAsStringAsync(outputPath, base64Zip, {
    encoding: FileSystem.EncodingType.Base64,
  });
  return outputPath;
}
