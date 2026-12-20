import React from 'react';
import { Image } from 'expo-image';
import { Dimensions, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radii, spacing, typography } from '../theme/colors';

const NUM_COLUMNS = 3;
const GAP = spacing.sm;
const SCREEN_WIDTH = Dimensions.get('window').width;
const ITEM_WIDTH = (SCREEN_WIDTH - spacing.lg * 2 - GAP * (NUM_COLUMNS - 1)) / NUM_COLUMNS;

interface Props {
  pages: string[];
  onPressPage: (index: number) => void;
}

export function PageGrid({ pages, onPressPage }: Props) {
  return (
    <View style={styles.grid}>
      {pages.map((uri, index) => (
        <Pressable key={uri + index} onPress={() => onPressPage(index)} style={styles.item}>
          <Image source={{ uri }} style={styles.thumb} contentFit="cover" />
          <Text style={styles.pageNumber}>{index + 1}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export const PAGE_GRID_COLUMNS = NUM_COLUMNS;

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  item: {
    width: ITEM_WIDTH,
    marginBottom: spacing.md,
  },
  thumb: {
    width: ITEM_WIDTH,
    height: ITEM_WIDTH * 1.4,
    borderRadius: radii.sm,
    backgroundColor: colors.kindlePaper,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pageNumber: {
    ...typography.small,
    textAlign: 'center',
    marginTop: 4,
  },
});
