import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import { LibraryBook } from '../types/library';
import { ensureRootDirs, removeBookDir, sanitizeFileName } from '../services/fileUtils';

const STORAGE_KEY = 'conversorkindle.library.v1';

interface LibraryContextValue {
  books: LibraryBook[];
  loading: boolean;
  upsertBook: (book: LibraryBook) => void;
  removeBook: (id: string) => Promise<void>;
  renameBook: (id: string, newTitle: string) => Promise<void>;
  getBook: (id: string) => LibraryBook | undefined;
}

const LibraryContext = createContext<LibraryContextValue | null>(null);

export function useLibrary(): LibraryContextValue {
  const ctx = useContext(LibraryContext);
  if (!ctx) throw new Error('LibraryProvider ausente na árvore de componentes.');
  return ctx;
}

export function LibraryProvider({ children }: { children: React.ReactNode }) {
  const [books, setBooks] = useState<LibraryBook[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      await ensureRootDirs();
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed: LibraryBook[] = JSON.parse(raw);
          setBooks(parsed.sort((a, b) => b.updatedAt - a.updatedAt));
        }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const persist = useCallback((next: LibraryBook[]) => {
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
  }, []);

  const upsertBook = useCallback(
    (book: LibraryBook) => {
      setBooks((prev) => {
        const idx = prev.findIndex((b) => b.id === book.id);
        const next = idx >= 0 ? [...prev] : [book, ...prev];
        if (idx >= 0) next[idx] = book;
        next.sort((a, b) => b.updatedAt - a.updatedAt);
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const removeBook = useCallback(
    async (id: string) => {
      await removeBookDir(id);
      setBooks((prev) => {
        const next = prev.filter((b) => b.id !== id);
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const renameBook = useCallback(
    async (id: string, newTitle: string) => {
      const book = books.find((b) => b.id === id);
      if (!book) return;
      const safeTitle = sanitizeFileName(newTitle);
      let newOutputUri = book.outputUri;
      try {
        const dir = book.outputUri.slice(0, book.outputUri.lastIndexOf('/') + 1);
        const target = `${dir}${safeTitle}.epub`;
        if (target !== book.outputUri) {
          const info = await FileSystem.getInfoAsync(book.outputUri);
          if (info.exists) {
            await FileSystem.moveAsync({ from: book.outputUri, to: target });
            newOutputUri = target;
          }
        }
      } catch {
        // keep original file path if rename on disk fails
      }
      upsertBook({ ...book, title: newTitle, outputUri: newOutputUri, updatedAt: Date.now() });
    },
    [books, upsertBook]
  );

  const getBook = useCallback((id: string) => books.find((b) => b.id === id), [books]);

  const value = useMemo<LibraryContextValue>(
    () => ({ books, loading, upsertBook, removeBook, renameBook, getBook }),
    [books, loading, upsertBook, removeBook, renameBook, getBook]
  );

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
}
