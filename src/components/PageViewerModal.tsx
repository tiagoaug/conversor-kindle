import React, { useRef } from 'react';
import { Image } from 'expo-image';
import { Dimensions, FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, spacing, typography } from '../theme/colors';

const { width, height } = Dimensions.get('window');

interface Props {
  visible: boolean;
  pages: string[];
  initialIndex: number;
  onClose: () => void;
}

export function PageViewerModal({ visible, pages, initialIndex, onClose }: Props) {
  const listRef = useRef<FlatList<string>>(null);

  return (
    <Modal visible={visible} animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.container}>
        <FlatList
          ref={listRef}
          data={pages}
          horizontal
          pagingEnabled
          initialScrollIndex={initialIndex}
          getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
          keyExtractor={(uri, index) => uri + index}
          renderItem={({ item }) => (
            <View style={styles.page}>
              <Image source={{ uri: item }} style={styles.image} contentFit="contain" />
            </View>
          )}
          showsHorizontalScrollIndicator={false}
        />
        <Pressable style={styles.closeButton} onPress={onClose} hitSlop={12}>
          <Text style={styles.closeLabel}>✕</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.ink,
  },
  page: {
    width,
    height,
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: {
    width: width - spacing.lg,
    height: height - spacing.xl * 2,
  },
  closeButton: {
    position: 'absolute',
    top: spacing.xl,
    right: spacing.lg,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeLabel: {
    ...typography.heading,
    color: colors.surface,
  },
});
