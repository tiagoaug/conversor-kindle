import React from 'react';
import { Stack } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { LibraryProvider } from '../state/LibraryContext';
import { PdfRendererProvider } from '../services/pdfRendererHost';
import { colors } from '../theme/colors';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <LibraryProvider>
        <PdfRendererProvider>
          <StatusBar style="dark" />
          <Stack
            screenOptions={{
              headerStyle: { backgroundColor: colors.background },
              headerShadowVisible: false,
              headerTintColor: colors.ink,
              headerTitleStyle: { fontWeight: '700' },
              contentStyle: { backgroundColor: colors.background },
            }}
          >
            <Stack.Screen name="index" options={{ title: 'Conversor Kindle' }} />
            <Stack.Screen name="convert" options={{ title: 'Nova conversão', presentation: 'modal' }} />
            <Stack.Screen name="batch" options={{ title: 'Conversão em lote', headerBackVisible: false }} />
            <Stack.Screen name="preview/[id]" options={{ title: 'Páginas' }} />
          </Stack>
        </PdfRendererProvider>
      </LibraryProvider>
    </SafeAreaProvider>
  );
}
