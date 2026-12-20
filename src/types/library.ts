export type SourceFormat = 'pdf' | 'epub' | 'cbz' | 'image' | 'unknown';

export type ResolutionPresetId = 'original' | 'high' | 'medium' | 'low';

export interface ResolutionPreset {
  id: ResolutionPresetId;
  label: string;
  description: string;
  maxWidth?: number;
  quality: number;
}

export const RESOLUTION_PRESETS: Record<ResolutionPresetId, ResolutionPreset> = {
  original: {
    id: 'original',
    label: 'Original',
    description: 'Mantém a resolução das imagens de origem',
    quality: 0.95,
  },
  high: {
    id: 'high',
    label: 'Alta (1600px)',
    description: 'Boa nitidez, arquivo maior',
    maxWidth: 1600,
    quality: 0.9,
  },
  medium: {
    id: 'medium',
    label: 'Kindle E-ink (1200px)',
    description: 'Recomendado para a maioria dos Kindles',
    maxWidth: 1200,
    quality: 0.85,
  },
  low: {
    id: 'low',
    label: 'Economia (800px)',
    description: 'Arquivo leve, ideal para pouco espaço',
    maxWidth: 800,
    quality: 0.72,
  },
};

export type BookStatus = 'queued' | 'converting' | 'ready' | 'error';

export interface LibraryBook {
  id: string;
  title: string;
  sourceName: string;
  sourceFormat: SourceFormat;
  resolution: ResolutionPresetId;
  outputUri: string;
  coverUri?: string;
  pageUris: string[];
  pageCount: number;
  sizeBytes: number;
  status: BookStatus;
  progress: number;
  errorMessage?: string;
  createdAt: number;
  updatedAt: number;
}
