import React, { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { useLibrary } from '../state/LibraryContext';
import { usePdfRenderer } from '../services/pdfRendererHost';
import {
  checkUnsupported,
  createBookId,
  resolveSourceFormat,
  runConversion,
} from '../services/convertManager';
import { ensureDir, safLeafName, sanitizeFileName } from '../services/fileUtils';
import { setPendingBatch } from '../services/pendingBatch';
import { LibraryBook, RESOLUTION_PRESETS, ResolutionPresetId, SourceFormat } from '../types/library';
import { SectionCard } from '../components/SectionCard';
import { Chip } from '../components/Chip';
import { PrimaryButton } from '../components/PrimaryButton';
import { colors, radii, spacing, typography } from '../theme/colors';

const IMAGE_EXT = /\.(jpe?g|png|webp|gif|bmp)$/i;
const DOCUMENT_EXT = /\.(pdf|epub|cbz|zip|cbr)$/i;

interface SelectedSource {
  uris: string[];
  sourceName: string;
  format: SourceFormat;
}

interface BatchFile {
  uri: string;
  name: string;
}

export default function ConvertScreen() {
  const { upsertBook } = useLibrary();
  const { renderPdf } = usePdfRenderer();

  const [source, setSource] = useState<SelectedSource | null>(null);
  const [batchFiles, setBatchFiles] = useState<BatchFile[] | null>(null);
  const [title, setTitle] = useState('');
  const [resolution, setResolution] = useState<ResolutionPresetId>('medium');
  const [converting, setConverting] = useState(false);

  const pickDocument = async () => {
    const result = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf', 'application/epub+zip', 'application/zip', 'application/x-cbz', '*/*'],
      copyToCacheDirectory: true,
      multiple: false,
    });
    if (result.canceled || result.assets.length === 0) return;
    const asset = result.assets[0];
    const unsupported = checkUnsupported(asset.name);
    if (unsupported) {
      Alert.alert('Formato não suportado', unsupported);
      return;
    }
    setBatchFiles(null);
    setSource({ uris: [asset.uri], sourceName: asset.name, format: resolveSourceFormat(asset.name) });
    setTitle(asset.name.replace(/\.[a-zA-Z0-9]+$/, ''));
  };

  const pickImages = async () => {
    const result = await DocumentPicker.getDocumentAsync({
      type: 'image/*',
      copyToCacheDirectory: true,
      multiple: true,
    });
    if (result.canceled || result.assets.length === 0) return;
    const sorted = [...result.assets].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    setBatchFiles(null);
    setSource({
      uris: sorted.map((a) => a.uri),
      sourceName: sorted.length === 1 ? sorted[0].name : `${sorted.length} imagens selecionadas`,
      format: 'image',
    });
    setTitle(sorted.length === 1 ? sorted[0].name.replace(/\.[a-zA-Z0-9]+$/, '') : 'Minhas páginas');
  };

  const pickFolder = async () => {
    try {
      const perm = await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
      if (!perm.granted) return;
      const files = await FileSystem.StorageAccessFramework.readDirectoryAsync(perm.directoryUri);
      const documentFiles = files.filter((f) => DOCUMENT_EXT.test(f));
      const imageFiles = files.filter((f) => IMAGE_EXT.test(f));

      if (documentFiles.length === 0 && imageFiles.length === 0) {
        Alert.alert('Pasta vazia', 'Nenhum arquivo convertível encontrado nessa pasta.');
        return;
      }

      const tmpDir = `${FileSystem.cacheDirectory}folder_import_${Date.now()}/`;
      await ensureDir(tmpDir);

      if (documentFiles.length > 0) {
        // Folder contains separate documents (PDF/EPUB/CBZ/...): convert each
        // one into its own book, in batch, instead of merging them together.
        documentFiles.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
        const batch: BatchFile[] = [];
        const skipped: string[] = [];
        for (let i = 0; i < documentFiles.length; i += 1) {
          const fileUri = documentFiles[i];
          const originalName = safLeafName(fileUri) || `arquivo_${i}`;
          try {
            const base64 = await FileSystem.StorageAccessFramework.readAsStringAsync(fileUri, {
              encoding: FileSystem.EncodingType.Base64,
            });
            const localPath = `${tmpDir}${String(i).padStart(4, '0')}_${sanitizeFileName(originalName)}`;
            await FileSystem.writeAsStringAsync(localPath, base64, { encoding: FileSystem.EncodingType.Base64 });
            batch.push({ uri: localPath, name: originalName });
          } catch {
            skipped.push(originalName);
          }
        }
        if (batch.length === 0) {
          Alert.alert('Falha ao importar', 'Nenhum arquivo da pasta pôde ser lido.');
          return;
        }
        setSource(null);
        setBatchFiles(batch);
        setTitle('');
        if (skipped.length > 0) {
          Alert.alert('Alguns arquivos foram ignorados', skipped.join(', '));
        }
        return;
      }

      // Folder with only loose images: treat them as the pages of one book.
      imageFiles.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
      const localUris: string[] = [];
      let skippedImages = 0;
      for (let i = 0; i < imageFiles.length; i += 1) {
        const fileUri = imageFiles[i];
        try {
          const base64 = await FileSystem.StorageAccessFramework.readAsStringAsync(fileUri, {
            encoding: FileSystem.EncodingType.Base64,
          });
          const name = safLeafName(fileUri);
          const ext = name.split('.').pop() || 'jpg';
          const localPath = `${tmpDir}img_${String(i).padStart(4, '0')}.${ext}`;
          await FileSystem.writeAsStringAsync(localPath, base64, { encoding: FileSystem.EncodingType.Base64 });
          localUris.push(localPath);
        } catch {
          skippedImages += 1;
        }
      }

      if (localUris.length === 0) {
        Alert.alert('Falha ao importar', 'Nenhuma imagem da pasta pôde ser lida.');
        return;
      }

      const folderName = safLeafName(perm.directoryUri).replace(/^primary:/, '') || 'Pasta';
      setBatchFiles(null);
      setSource({ uris: localUris, sourceName: `${folderName} (${localUris.length} imagens)`, format: 'image' });
      setTitle(folderName.replace(/.*\//, '') || 'Minhas páginas');
      if (skippedImages > 0) {
        Alert.alert('Algumas imagens foram ignoradas', `${skippedImages} arquivo(s) não puderam ser lidos.`);
      }
    } catch (err) {
      Alert.alert('Erro ao abrir pasta', err instanceof Error ? err.message : String(err));
    }
  };

  const convertOne = async (
    bookId: string,
    placeholder: LibraryBook,
    uris: string[],
    sourceName: string,
    bookTitle: string
  ) => {
    upsertBook({ ...placeholder, status: 'converting', updatedAt: Date.now() });
    try {
      const result = await runConversion(
        bookId,
        { uris, sourceName },
        bookTitle,
        resolution,
        renderPdf,
        (done, total) => {
          const pct = total > 0 ? done / total : 0;
          upsertBook({ ...placeholder, progress: pct, status: 'converting', updatedAt: Date.now() });
        }
      );

      upsertBook({
        ...placeholder,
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
        ...placeholder,
        status: 'error',
        progress: 0,
        errorMessage: err instanceof Error ? err.message : String(err),
        updatedAt: Date.now(),
      });
    }
  };

  const handleConvert = async () => {
    if (!source && !batchFiles) {
      Alert.alert('Selecione um arquivo', 'Escolha um documento, imagens ou uma pasta para converter.');
      return;
    }

    if (batchFiles) {
      setPendingBatch({ files: batchFiles, resolution });
      router.replace('/batch');
      return;
    }

    if (!source) return;
    const finalTitle = title.trim() || 'Sem título';
    const bookId = await createBookId();

    const placeholder: LibraryBook = {
      id: bookId,
      title: finalTitle,
      sourceName: source.sourceName,
      sourceFormat: source.format,
      resolution,
      outputUri: '',
      pageUris: [],
      pageCount: 0,
      sizeBytes: 0,
      status: 'converting',
      progress: 0,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    upsertBook(placeholder);
    setConverting(true);
    router.back();
    await convertOne(bookId, placeholder, source.uris, source.sourceName, finalTitle);
    setConverting(false);
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <SectionCard label="Arquivo de origem">
        <View style={styles.pickerRow}>
          <PickerButton icon="📄" label="Documento" subtitle="PDF · EPUB · CBZ" onPress={pickDocument} />
          <PickerButton icon="🖼️" label="Imagens" subtitle="Selecionar várias" onPress={pickImages} />
          <PickerButton icon="📁" label="Pasta" subtitle="Álbum de páginas" onPress={pickFolder} />
        </View>

        {batchFiles ? (
          <View style={styles.batchList}>
            <View style={styles.sourcePreviewHeader}>
              <Text style={styles.sourceName}>{batchFiles.length} arquivos selecionados (lote)</Text>
              <Pressable onPress={() => setBatchFiles(null)}>
                <Text style={styles.sourceClear}>Remover</Text>
              </Pressable>
            </View>
            {batchFiles.map((f) => (
              <Text key={f.uri} style={styles.batchFileName} numberOfLines={1}>
                • {f.name}
              </Text>
            ))}
          </View>
        ) : source ? (
          <View style={styles.sourcePreview}>
            <Text style={styles.sourceName} numberOfLines={2}>
              {source.sourceName}
            </Text>
            <Pressable onPress={() => setSource(null)}>
              <Text style={styles.sourceClear}>Remover</Text>
            </Pressable>
          </View>
        ) : (
          <Text style={styles.hint}>Nenhum arquivo selecionado ainda.</Text>
        )}
      </SectionCard>

      {batchFiles ? (
        <Text style={styles.hint}>
          Cada arquivo vira um livro separado, nomeado automaticamente — sem precisar selecionar um por um.
        </Text>
      ) : (
        <SectionCard label="Nome do arquivo convertido">
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="Digite um nome"
            placeholderTextColor={colors.muted}
            style={styles.titleInput}
          />
        </SectionCard>
      )}

      <SectionCard label="Resolução de saída">
        <View style={styles.chipsRow}>
          {Object.values(RESOLUTION_PRESETS).map((preset) => (
            <Chip
              key={preset.id}
              label={preset.label}
              selected={resolution === preset.id}
              onPress={() => setResolution(preset.id)}
            />
          ))}
        </View>
        <Text style={styles.hint}>{RESOLUTION_PRESETS[resolution].description}</Text>
      </SectionCard>

      <PrimaryButton
        label={batchFiles ? `Converter ${batchFiles.length} arquivos` : converting ? 'Convertendo…' : 'Converter'}
        onPress={handleConvert}
        disabled={(!source && !batchFiles) || converting}
        loading={converting}
        style={styles.convertButton}
      />
    </ScrollView>
  );
}

function PickerButton({
  icon,
  label,
  subtitle,
  onPress,
}: {
  icon: string;
  label: string;
  subtitle: string;
  onPress: () => void;
}) {
  return (
    <Pressable style={styles.pickerButton} onPress={onPress}>
      <Text style={styles.pickerIcon}>{icon}</Text>
      <Text style={styles.pickerLabel}>{label}</Text>
      <Text style={styles.pickerSubtitle}>{subtitle}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xl * 2,
  },
  pickerRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  pickerButton: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: spacing.md,
    alignItems: 'center',
  },
  pickerIcon: {
    fontSize: 22,
    marginBottom: 4,
  },
  pickerLabel: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.ink,
  },
  pickerSubtitle: {
    ...typography.small,
    textAlign: 'center',
    marginTop: 2,
  },
  sourcePreview: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  batchList: {
    marginTop: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sourcePreviewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  batchFileName: {
    ...typography.small,
    color: colors.inkSoft,
    marginTop: 2,
  },
  sourceName: {
    ...typography.caption,
    flex: 1,
    marginRight: spacing.sm,
  },
  sourceClear: {
    ...typography.small,
    color: colors.danger,
    fontWeight: '700',
  },
  hint: {
    ...typography.small,
    marginTop: spacing.sm,
  },
  titleInput: {
    ...typography.body,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  convertButton: {
    marginTop: spacing.md,
  },
});
