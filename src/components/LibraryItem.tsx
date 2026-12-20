import React from 'react';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { LibraryBook, RESOLUTION_PRESETS } from '../types/library';
import { colors, radii, shadows, spacing, typography } from '../theme/colors';
import { formatBytes } from '../services/fileUtils';
import { ProgressBar } from './ProgressBar';

interface Props {
  book: LibraryBook;
  onPress: () => void;
  onLongPress?: () => void;
  onShare: () => void;
  onRename: () => void;
  onDelete: () => void;
  selectionMode?: boolean;
  selected?: boolean;
}

const STATUS_LABEL: Record<LibraryBook['status'], string> = {
  queued: 'Na fila',
  converting: 'Convertendo…',
  ready: 'Pronto',
  error: 'Erro',
};

export function LibraryItem({
  book,
  onPress,
  onLongPress,
  onShare,
  onRename,
  onDelete,
  selectionMode,
  selected,
}: Props) {
  const isBusy = book.status === 'converting' || book.status === 'queued';

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={isBusy && !selectionMode}
      style={({ pressed }) => [
        styles.card,
        selected && styles.cardSelected,
        pressed && !isBusy && styles.pressed,
      ]}
    >
      <View style={styles.topRow}>
        <View style={styles.cover}>
          {book.coverUri ? (
            <Image source={{ uri: book.coverUri }} style={styles.coverImg} contentFit="cover" />
          ) : (
            <Text style={styles.coverFallback}>📖</Text>
          )}
          {selectionMode ? (
            <View style={[styles.checkBadge, selected && styles.checkBadgeSelected]}>
              {selected ? <Text style={styles.checkMark}>✓</Text> : null}
            </View>
          ) : null}
        </View>

        <View style={styles.info}>
          <Text style={styles.title} numberOfLines={2}>
            {book.title}
          </Text>
          <Text style={styles.meta}>
            {RESOLUTION_PRESETS[book.resolution].label} · {book.pageCount} pág. · {formatBytes(book.sizeBytes)}
          </Text>

          {isBusy ? (
            <View style={styles.progressRow}>
              <ProgressBar progress={book.progress} />
              <Text style={styles.statusBusy}>
                {STATUS_LABEL[book.status]} {Math.round(book.progress * 100)}%
              </Text>
            </View>
          ) : null}

          {book.status === 'error' ? (
            <Text style={styles.errorText} numberOfLines={2}>
              {book.errorMessage ?? 'Falha na conversão.'}
            </Text>
          ) : null}
        </View>
      </View>

      {!isBusy && !selectionMode ? (
        <View style={styles.actionsRow}>
          <ActionButton icon="↗" label="Compartilhar" onPress={onShare} />
          <ActionButton icon="✎" label="Renomear" onPress={onRename} />
          <ActionButton icon="🗑" label="Excluir" onPress={onDelete} danger />
        </View>
      ) : null}
    </Pressable>
  );
}

function ActionButton({
  icon,
  label,
  onPress,
  danger,
}: {
  icon: string;
  label: string;
  onPress: () => void;
  danger?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [styles.actionButton, pressed && styles.actionButtonPressed]}
    >
      <Text style={[styles.actionIcon, danger && styles.actionIconDanger]}>{icon}</Text>
      <Text style={[styles.actionLabel, danger && styles.actionLabelDanger]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.sm,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.card,
  },
  cardSelected: {
    borderColor: colors.ink,
    backgroundColor: colors.surfaceSelected,
  },
  pressed: {
    opacity: 0.85,
  },
  topRow: {
    flexDirection: 'row',
  },
  cover: {
    width: 64,
    height: 88,
    borderRadius: radii.sm,
    backgroundColor: colors.kindlePaper,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
    overflow: 'visible',
    borderWidth: 1,
    borderColor: colors.border,
  },
  coverImg: {
    width: '100%',
    height: '100%',
    borderRadius: radii.sm,
  },
  coverFallback: {
    fontSize: 24,
    opacity: 0.5,
  },
  checkBadge: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.button,
  },
  checkBadgeSelected: {
    backgroundColor: colors.ink,
    borderColor: colors.ink,
  },
  checkMark: {
    color: colors.surface,
    fontSize: 12,
    fontWeight: '700',
  },
  info: {
    flex: 1,
    justifyContent: 'center',
  },
  title: {
    ...typography.body,
    fontWeight: '700',
    marginBottom: 2,
  },
  meta: {
    ...typography.small,
    marginBottom: spacing.xs,
  },
  progressRow: {
    marginTop: spacing.xs,
  },
  statusBusy: {
    ...typography.small,
    marginTop: 4,
  },
  actionsRow: {
    flexDirection: 'row',
    marginTop: spacing.sm,
    gap: spacing.sm,
  },
  actionButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: 4,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radii.md,
    ...shadows.button,
  },
  actionButtonPressed: {
    backgroundColor: colors.surfaceSelected,
    ...shadows.buttonPressed,
  },
  actionIcon: {
    fontSize: 16,
    marginBottom: 2,
    color: colors.inkSoft,
  },
  actionIconDanger: {
    color: colors.danger,
  },
  actionLabel: {
    ...typography.small,
  },
  actionLabelDanger: {
    color: colors.danger,
  },
  errorText: {
    ...typography.small,
    color: colors.danger,
    marginTop: 4,
  },
});
