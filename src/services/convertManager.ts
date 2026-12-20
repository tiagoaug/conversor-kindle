import * as Crypto from 'expo-crypto';
import { RESOLUTION_PRESETS, ResolutionPresetId, SourceFormat } from '../types/library';
import { bookDir, detectFormat, ensureDir, getFileSize, sanitizeFileName } from './fileUtils';
import { EpubPageImage } from './epubBuilder';
import { convertCbzToEpub } from './converters/cbzConverter';
import { convertImagesToEpub } from './converters/imageConverter';
import { convertEpubToEpub } from './converters/epubConverter';
import { convertPdfToEpub } from './converters/pdfConverter';
import type { usePdfRenderer } from './pdfRendererHost';

export interface ConvertInput {
  /** A single file (pdf, epub, cbz) or a batch of images. */
  uris: string[];
  /** Original display name, used to detect format and suggest a title. */
  sourceName: string;
}

export interface ConvertResult {
  outputUri: string;
  sizeBytes: number;
  pages: EpubPageImage[];
}

const UNSUPPORTED_FORMATS: Record<string, string> = {
  cbr: 'Arquivos CBR (RAR) ainda não são suportados. Converta para CBZ antes de importar.',
  rar: 'Arquivos RAR ainda não são suportados. Converta para CBZ/ZIP antes de importar.',
  mobi: 'Arquivos MOBI não podem ser reconvertidos. Envie o arquivo original (PDF/EPUB/CBZ).',
  azw3: 'Arquivos AZW3 não podem ser reconvertidos. Envie o arquivo original (PDF/EPUB/CBZ).',
  docx: 'Arquivos DOCX ainda não são suportados nesta versão.',
};

export function resolveSourceFormat(name: string): SourceFormat {
  return detectFormat(name);
}

export function checkUnsupported(name: string): string | null {
  const ext = name.split('.').pop()?.toLowerCase() ?? '';
  return UNSUPPORTED_FORMATS[ext] ?? null;
}

export async function createBookId(): Promise<string> {
  return Crypto.randomUUID();
}

export async function runConversion(
  bookId: string,
  input: ConvertInput,
  title: string,
  resolution: ResolutionPresetId,
  renderPdf: ReturnType<typeof usePdfRenderer>['renderPdf'],
  onProgress?: (done: number, total: number) => void
): Promise<ConvertResult> {
  const dir = bookDir(bookId);
  await ensureDir(dir);
  const preset = RESOLUTION_PRESETS[resolution];
  const safeTitle = sanitizeFileName(title);
  const outputPath = `${dir}${safeTitle}.epub`;

  const format = input.uris.length > 1 ? 'image' : resolveSourceFormat(input.sourceName);
  const unsupportedMessage = input.uris.length === 1 ? checkUnsupported(input.sourceName) : null;
  if (unsupportedMessage) {
    throw new Error(unsupportedMessage);
  }

  let pages: EpubPageImage[];

  switch (format) {
    case 'cbz':
      pages = await convertCbzToEpub(bookId, input.uris[0], title, preset, outputPath, { onProgress });
      break;
    case 'image':
      pages = await convertImagesToEpub(bookId, input.uris, title, preset, outputPath, { onProgress });
      break;
    case 'epub':
      pages = await convertEpubToEpub(bookId, input.uris[0], title, preset, outputPath, { onProgress });
      break;
    case 'pdf':
      pages = await convertPdfToEpub(bookId, input.uris[0], title, preset, outputPath, renderPdf, onProgress);
      break;
    default:
      throw new Error('Formato de arquivo não reconhecido.');
  }

  const sizeBytes = await getFileSize(outputPath);
  return { outputUri: outputPath, sizeBytes, pages };
}
