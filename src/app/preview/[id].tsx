import React, { useLayoutEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useNavigation } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useLibrary } from '../../state/LibraryContext';
import { PageGrid } from '../../components/PageGrid';
import { PageViewerModal } from '../../components/PageViewerModal';
import { EmptyState } from '../../components/EmptyState';
import { RenameModal } from '../../components/RenameModal';
import { PrimaryButton } from '../../components/PrimaryButton';
import { SectionCard } from '../../components/SectionCard';
import { RESOLUTION_PRESETS } from '../../types/library';
import { formatBytes } from '../../services/fileUtils';
import { colors, spacing, typography } from '../../theme/colors';

export default function PreviewScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const navigation = useNavigation();
  const { getBook, renameBook, removeBook } = useLibrary();
  const book = getBook(id);

  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [renaming, setRenaming] = useState(false);

  useLayoutEffect(() => {
    navigation.setOptions({ title: book?.title ?? 'Páginas' });
  }, [navigation, book?.title]);

  if (!book) {
    return <EmptyState icon="❓" title="Arquivo não encontrado" subtitle="Ele pode ter sido removido." />;
  }

  const handleShare = async () => {
    const available = await Sharing.isAvailableAsync();
    if (!available) {
      Alert.alert('Compartilhamento indisponível', 'Este dispositivo não suporta compartilhamento de arquivos.');
      return;
    }
    await Sharing.shareAsync(book.outputUri, { mimeType: 'application/epub+zip', dialogTitle: book.title });
  };

  const handleDelete = () => {
    Alert.alert('Excluir arquivo', `Remover "${book.title}" da biblioteca?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: async () => {
          await removeBook(book.id);
          navigation.goBack();
        },
      },
    ]);
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <SectionCard label="Detalhes">
          <Text style={styles.detailRow}>
            Origem: <Text style={styles.detailValue}>{book.sourceName}</Text>
          </Text>
          <Text style={styles.detailRow}>
            Resolução: <Text style={styles.detailValue}>{RESOLUTION_PRESETS[book.resolution].label}</Text>
          </Text>
          <Text style={styles.detailRow}>
            Tamanho: <Text style={styles.detailValue}>{formatBytes(book.sizeBytes)}</Text> · Páginas:{' '}
            <Text style={styles.detailValue}>{book.pageCount}</Text>
          </Text>
        </SectionCard>

        <Text style={styles.sectionTitle}>Páginas convertidas</Text>
        {book.pageUris.length === 0 ? (
          <EmptyState icon="🖼️" title="Sem prévia de páginas" />
        ) : (
          <PageGrid pages={book.pageUris} onPressPage={setViewerIndex} />
        )}
      </ScrollView>

      <View style={styles.footer}>
        <PrimaryButton label="Compartilhar" onPress={handleShare} style={styles.footerButton} />
        <PrimaryButton label="Renomear" variant="secondary" onPress={() => setRenaming(true)} style={styles.footerButton} />
        <PrimaryButton label="Excluir" variant="danger" onPress={handleDelete} style={styles.footerButton} />
      </View>

      <PageViewerModal
        visible={viewerIndex !== null}
        pages={book.pageUris}
        initialIndex={viewerIndex ?? 0}
        onClose={() => setViewerIndex(null)}
      />

      <RenameModal
        visible={renaming}
        initialValue={book.title}
        onCancel={() => setRenaming(false)}
        onConfirm={(value) => {
          renameBook(book.id, value);
          setRenaming(false);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xl * 3,
  },
  detailRow: {
    ...typography.caption,
    marginBottom: 2,
  },
  detailValue: {
    color: colors.ink,
    fontWeight: '700',
  },
  sectionTitle: {
    ...typography.heading,
    marginBottom: spacing.md,
  },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.lg,
    backgroundColor: colors.background,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  footerButton: {
    flex: 1,
    paddingHorizontal: spacing.sm,
  },
});
