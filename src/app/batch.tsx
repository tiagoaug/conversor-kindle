import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useLibrary } from '../state/LibraryContext';
import { usePdfRenderer } from '../services/pdfRendererHost';
import { takePendingBatch } from '../services/pendingBatch';
import { checkUnsupported, createBookId, resolveSourceFormat, runConversion } from '../services/convertManager';
import { stripExtension } from '../services/fileUtils';
import { LibraryBook, ResolutionPresetId } from '../types/library';
import { ProgressBar } from '../components/ProgressBar';
import { PrimaryButton } from '../components/PrimaryButton';
import { EmptyState } from '../components/EmptyState';
import { colors, radii, spacing, typography } from '../theme/colors';

interface BatchJob {
  bookId: string;
  name: string;
  uri: string;
  placeholder: LibraryBook;
}

const STATUS_LABEL: Record<LibraryBook['status'], string> = {
  queued: 'Na fila',
  converting: 'Convertendo…',
  ready: 'Concluído',
  error: 'Erro',
};

export default function BatchScreen() {
  const { books, upsertBook } = useLibrary();
  const { renderPdf } = usePdfRenderer();

  const [jobs, setJobs] = useState<BatchJob[] | null>(null);
  const [skippedNames, setSkippedNames] = useState<string[]>([]);
  const [done, setDone] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    (async () => {
      const batch = takePendingBatch();
      if (!batch || batch.files.length === 0) {
        router.replace('/');
        return;
      }

      const createdJobs: BatchJob[] = [];
      const skipped: string[] = [];

      for (const file of batch.files) {
        const unsupported = checkUnsupported(file.name);
        if (unsupported) {
          skipped.push(file.name);
          continue;
        }
        // eslint-disable-next-line no-await-in-loop
        const bookId = await createBookId();
        const placeholder: LibraryBook = {
          id: bookId,
          title: stripExtension(file.name),
          sourceName: file.name,
          sourceFormat: resolveSourceFormat(file.name),
          resolution: batch.resolution,
          outputUri: '',
          pageUris: [],
          pageCount: 0,
          sizeBytes: 0,
          status: 'queued',
          progress: 0,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
        upsertBook(placeholder);
        createdJobs.push({ bookId, name: file.name, uri: file.uri, placeholder });
      }

      setSkippedNames(skipped);
      setJobs(createdJobs);

      for (const job of createdJobs) {
        // eslint-disable-next-line no-await-in-loop
        await convertOne(job, batch.resolution, upsertBook, renderPdf);
      }

      setDone(true);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const items = useMemo(
    () => (jobs ?? []).map((job) => ({ job, book: books.find((b) => b.id === job.bookId) })),
    [jobs, books]
  );

  const totalProgress = useMemo(() => {
    if (items.length === 0) return 0;
    const sum = items.reduce((acc, { book }) => acc + (book?.progress ?? 0), 0);
    return sum / items.length;
  }, [items]);

  const completedCount = items.filter(({ book }) => book?.status === 'ready' || book?.status === 'error').length;

  if (!jobs) {
    return <EmptyState icon="⏳" title="Preparando conversão em lote…" />;
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>
          {completedCount} de {items.length} concluídos
        </Text>
        <ProgressBar progress={totalProgress} />
        <Text style={styles.headerHint}>{Math.round(totalProgress * 100)}% do lote processado</Text>
        {skippedNames.length > 0 ? (
          <Text style={styles.skippedHint}>
            {skippedNames.length} arquivo(s) ignorado(s): {skippedNames.join(', ')}
          </Text>
        ) : null}
      </View>

      <ScrollView contentContainerStyle={styles.list}>
        {items.map(({ job, book }) => (
          <View key={job.bookId} style={styles.row}>
            <View style={styles.rowInfo}>
              <Text style={styles.rowName} numberOfLines={1}>
                {job.name}
              </Text>
              <Text style={[styles.rowStatus, book?.status === 'error' && styles.rowStatusError]}>
                {book ? STATUS_LABEL[book.status] : 'Na fila'}
                {book?.status === 'converting' ? ` · ${Math.round((book.progress ?? 0) * 100)}%` : ''}
              </Text>
            </View>
            <ProgressBar progress={book?.progress ?? 0} />
            {book?.status === 'error' && book.errorMessage ? (
              <Text style={styles.rowError} numberOfLines={2}>
                {book.errorMessage}
              </Text>
            ) : null}
          </View>
        ))}
      </ScrollView>

      {done ? (
        <PrimaryButton
          label="Voltar para a biblioteca"
          onPress={() => router.replace('/')}
          style={styles.doneButton}
        />
      ) : null}
    </View>
  );
}

async function convertOne(
  job: BatchJob,
  resolution: ResolutionPresetId,
  upsertBook: (b: LibraryBook) => void,
  renderPdf: ReturnType<typeof usePdfRenderer>['renderPdf']
) {
  upsertBook({ ...job.placeholder, status: 'converting', updatedAt: Date.now() });

  try {
    const result = await runConversion(
      job.bookId,
      { uris: [job.uri], sourceName: job.name },
      job.placeholder.title,
      resolution,
      renderPdf,
      (done, total) => {
        const pct = total > 0 ? done / total : 0;
        upsertBook({ ...job.placeholder, progress: pct, status: 'converting', updatedAt: Date.now() });
      }
    );

    upsertBook({
      ...job.placeholder,
      outputUri: result.outputUri,
      sizeBytes: result.sizeBytes,
      pageCount: result.pages.length,
      pageUris: result.pages.map((p) => p.uri),
      coverUri: result.pages[0]?.uri,
      status: 'ready',
      progress: 1,
      updatedAt: Date.now(),
    });
  } catch (err) {
    upsertBook({
      ...job.placeholder,
      status: 'error',
      progress: 0,
      errorMessage: err instanceof Error ? err.message : String(err),
      updatedAt: Date.now(),
    });
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    padding: spacing.lg,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerTitle: {
    ...typography.heading,
    marginBottom: spacing.sm,
  },
  headerHint: {
    ...typography.small,
    marginTop: spacing.xs,
  },
  skippedHint: {
    ...typography.small,
    color: colors.danger,
    marginTop: spacing.sm,
  },
  list: {
    padding: spacing.lg,
    paddingBottom: spacing.xl * 2,
  },
  row: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  rowInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  rowName: {
    ...typography.caption,
    fontWeight: '700',
    flex: 1,
    marginRight: spacing.sm,
  },
  rowStatus: {
    ...typography.small,
  },
  rowStatusError: {
    color: colors.danger,
  },
  rowError: {
    ...typography.small,
    color: colors.danger,
    marginTop: spacing.xs,
  },
  doneButton: {
    margin: spacing.lg,
  },
});
