import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLibrary } from '../state/LibraryContext';
import { LibraryItem } from '../components/LibraryItem';
import { EmptyState } from '../components/EmptyState';
import { RenameModal } from '../components/RenameModal';
import { buildShareBundle } from '../services/shareBundle';
import { colors, radii, shadows, spacing, typography } from '../theme/colors';

export default function LibraryScreen() {
  const { books, loading, removeBook, renameBook } = useLibrary();
  const [query, setQuery] = useState('');
  const [renameTarget, setRenameTarget] = useState<string | null>(null);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [sharingBatch, setSharingBatch] = useState(false);
  const insets = useSafeAreaInsets();

  const filtered = useMemo(() => {
    if (!query.trim()) return books;
    const q = query.trim().toLowerCase();
    return books.filter((b) => b.title.toLowerCase().includes(q) || b.sourceName.toLowerCase().includes(q));
  }, [books, query]);

  const renameBookData = renameTarget ? books.find((b) => b.id === renameTarget) : undefined;

  const handleShare = async (id: string) => {
    const book = books.find((b) => b.id === id);
    if (!book) return;
    const available = await Sharing.isAvailableAsync();
    if (!available) {
      Alert.alert('Compartilhamento indisponível', 'Este dispositivo não suporta compartilhamento de arquivos.');
      return;
    }
    await Sharing.shareAsync(book.outputUri, {
      mimeType: 'application/epub+zip',
      dialogTitle: book.title,
    });
  };

  const handleDelete = (id: string) => {
    const book = books.find((b) => b.id === id);
    Alert.alert('Excluir arquivo', `Remover "${book?.title ?? ''}" da biblioteca?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Excluir', style: 'destructive', onPress: () => removeBook(id) },
    ]);
  };

  const enterSelectionMode = (id: string) => {
    setSelectionMode(true);
    setSelectedIds(new Set([id]));
  };

  const toggleSelected = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const cancelSelection = () => {
    setSelectionMode(false);
    setSelectedIds(new Set());
  };

  const handleShareSelected = async () => {
    const selectedBooks = books.filter((b) => selectedIds.has(b.id) && b.status === 'ready');
    if (selectedBooks.length === 0) return;

    const available = await Sharing.isAvailableAsync();
    if (!available) {
      Alert.alert('Compartilhamento indisponível', 'Este dispositivo não suporta compartilhamento de arquivos.');
      return;
    }

    setSharingBatch(true);
    try {
      if (selectedBooks.length === 1) {
        await Sharing.shareAsync(selectedBooks[0].outputUri, {
          mimeType: 'application/epub+zip',
          dialogTitle: selectedBooks[0].title,
        });
      } else {
        const zipPath = await buildShareBundle(selectedBooks);
        await Sharing.shareAsync(zipPath, {
          mimeType: 'application/zip',
          dialogTitle: `${selectedBooks.length} livros convertidos`,
        });
      }
      cancelSelection();
    } catch (err) {
      Alert.alert('Erro ao compartilhar', err instanceof Error ? err.message : String(err));
    } finally {
      setSharingBatch(false);
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top > 0 ? spacing.sm : spacing.md }]}>
      {selectionMode ? (
        <View style={styles.selectionBar}>
          <Pressable onPress={cancelSelection} hitSlop={8}>
            <Text style={styles.selectionCancel}>Cancelar</Text>
          </Pressable>
          <Text style={styles.selectionCount}>{selectedIds.size} selecionado(s)</Text>
        </View>
      ) : (
        <View style={styles.searchAndSelectRow}>
          <View style={styles.searchRow}>
            <Text style={styles.searchIcon}>🔎</Text>
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Buscar na biblioteca"
              placeholderTextColor={colors.muted}
              style={styles.searchInput}
            />
          </View>
          {books.length > 0 ? (
            <Pressable
              style={styles.selectModeButton}
              onPress={() => setSelectionMode(true)}
              hitSlop={8}
            >
              <Text style={styles.selectModeIcon}>☑</Text>
            </Pressable>
          ) : null}
        </View>
      )}

      {loading ? (
        <EmptyState icon="⏳" title="Carregando biblioteca…" />
      ) : filtered.length === 0 ? (
        books.length === 0 ? (
          <EmptyState
            icon="📚"
            title="Sua biblioteca está vazia"
            subtitle="Toque em “Nova conversão” para importar um PDF, EPUB, CBZ ou imagens."
          />
        ) : (
          <EmptyState icon="🔎" title="Nenhum resultado" subtitle={`Nada encontrado para "${query}"`} />
        )
      ) : null}

      <FlatList
        data={filtered}
        keyExtractor={(b) => b.id}
        contentContainerStyle={[styles.list, selectionMode && styles.listWithSelectionBar]}
        renderItem={({ item }) => (
          <LibraryItem
            book={item}
            selectionMode={selectionMode}
            selected={selectedIds.has(item.id)}
            onPress={() => (selectionMode ? toggleSelected(item.id) : router.push(`/preview/${item.id}`))}
            onLongPress={() => (selectionMode ? toggleSelected(item.id) : enterSelectionMode(item.id))}
            onShare={() => handleShare(item.id)}
            onRename={() => setRenameTarget(item.id)}
            onDelete={() => handleDelete(item.id)}
          />
        )}
      />

      {selectionMode ? (
        <Pressable
          style={[styles.fab, selectedIds.size === 0 && styles.fabDisabled]}
          onPress={handleShareSelected}
          disabled={selectedIds.size === 0 || sharingBatch}
        >
          {sharingBatch ? (
            <ActivityIndicator color={colors.surface} />
          ) : (
            <>
              <Text style={styles.fabIcon}>↗</Text>
              <Text style={styles.fabLabel}>Compartilhar ({selectedIds.size})</Text>
            </>
          )}
        </Pressable>
      ) : (
        <Pressable style={styles.fab} onPress={() => router.push('/convert')}>
          <Text style={styles.fabIcon}>＋</Text>
          <Text style={styles.fabLabel}>Nova conversão</Text>
        </Pressable>
      )}

      <RenameModal
        visible={!!renameTarget}
        initialValue={renameBookData?.title ?? ''}
        onCancel={() => setRenameTarget(null)}
        onConfirm={(value) => {
          if (renameTarget) renameBook(renameTarget, value);
          setRenameTarget(null);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.lg,
  },
  searchAndSelectRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  searchRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
  },
  selectModeButton: {
    width: 44,
    height: 44,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.button,
  },
  selectModeIcon: {
    fontSize: 18,
    color: colors.inkSoft,
  },
  searchIcon: {
    marginRight: spacing.sm,
    opacity: 0.6,
  },
  searchInput: {
    ...typography.body,
    flex: 1,
    paddingVertical: spacing.sm + 2,
    color: colors.ink,
  },
  selectionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    marginBottom: spacing.md,
    ...shadows.card,
  },
  selectionCancel: {
    ...typography.body,
    color: colors.inkSoft,
    fontWeight: '600',
  },
  selectionCount: {
    ...typography.body,
    fontWeight: '700',
  },
  list: {
    paddingBottom: 100,
  },
  listWithSelectionBar: {
    paddingBottom: 100,
  },
  fab: {
    position: 'absolute',
    right: spacing.lg,
    bottom: spacing.lg,
    backgroundColor: colors.primary,
    borderRadius: radii.pill,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    ...shadows.fab,
  },
  fabDisabled: {
    opacity: 0.45,
  },
  fabIcon: {
    color: colors.surface,
    fontSize: 18,
    marginRight: spacing.xs,
    fontWeight: '700',
  },
  fabLabel: {
    ...typography.body,
    color: colors.surface,
    fontWeight: '700',
  },
});
