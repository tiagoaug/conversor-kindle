import React, { createContext, useCallback, useContext, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import WebViewImpl from 'react-native-webview';

// react-native-webview's bundled types are not yet aligned with React 19's
// component typings, which makes the overload resolver reject valid props.
const WebView = WebViewImpl as unknown as React.ComponentType<any>;
import * as FileSystem from 'expo-file-system/legacy';
import { pagesDir, ensureDir } from './fileUtils';
import type { WebViewMessageEvent } from 'react-native-webview';

const PDF_JS_VERSION = '3.11.174';

const HTML = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8"/>
<script src="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${PDF_JS_VERSION}/pdf.min.js"></script>
</head>
<body style="margin:0;background:#fff;">
<canvas id="c" style="display:none;"></canvas>
<script>
  function post(msg) {
    window.ReactNativeWebView.postMessage(JSON.stringify(msg));
  }

  window.renderPdf = async function (base64, scale) {
    try {
      pdfjsLib.GlobalWorkerOptions.workerSrc =
        'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${PDF_JS_VERSION}/pdf.worker.min.js';
      const raw = atob(base64);
      const bytes = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
      const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
      const total = pdf.numPages;
      post({ type: 'START', total });
      const canvas = document.getElementById('c');
      const ctx = canvas.getContext('2d');
      for (let i = 1; i <= total; i++) {
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({ scale });
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        await page.render({ canvasContext: ctx, viewport }).promise;
        const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
        post({ type: 'PAGE', index: i, total, dataUrl, width: viewport.width, height: viewport.height });
      }
      post({ type: 'DONE', total });
    } catch (err) {
      post({ type: 'ERROR', message: String(err && err.message ? err.message : err) });
    }
  };
  post({ type: 'READY' });
</script>
</body>
</html>`;

interface RenderResult {
  uri: string;
  width: number;
  height: number;
}

interface PdfRendererContextValue {
  renderPdf: (
    bookId: string,
    base64Pdf: string,
    onProgress?: (done: number, total: number) => void
  ) => Promise<RenderResult[]>;
}

const PdfRendererContext = createContext<PdfRendererContextValue | null>(null);

export function usePdfRenderer(): PdfRendererContextValue {
  const ctx = useContext(PdfRendererContext);
  if (!ctx) throw new Error('PdfRendererProvider ausente na árvore de componentes.');
  return ctx;
}

type PendingJob = {
  resolve: (pages: RenderResult[]) => void;
  reject: (err: Error) => void;
  onProgress?: (done: number, total: number) => void;
  bookId: string;
  pages: RenderResult[];
  dir: string;
};

export function PdfRendererProvider({ children }: { children: React.ReactNode }) {
  const webviewRef = useRef<{ injectJavaScript: (script: string) => void } | null>(null);
  const readyRef = useRef(false);
  const readyWaiters = useRef<(() => void)[]>([]);
  const jobRef = useRef<PendingJob | null>(null);

  const waitForReady = useCallback(() => {
    if (readyRef.current) return Promise.resolve();
    return new Promise<void>((resolve) => readyWaiters.current.push(resolve));
  }, []);

  const handleMessage = useCallback((event: WebViewMessageEvent) => {
    let data: any;
    try {
      data = JSON.parse(event.nativeEvent.data);
    } catch {
      return;
    }

    if (data.type === 'READY') {
      readyRef.current = true;
      readyWaiters.current.forEach((w) => w());
      readyWaiters.current = [];
      return;
    }

    const job = jobRef.current;
    if (!job) return;

    if (data.type === 'PAGE') {
      const base64 = String(data.dataUrl).split(',')[1] ?? '';
      const path = `${job.dir}pdf_raw_${String(data.index).padStart(4, '0')}.jpg`;
      FileSystem.writeAsStringAsync(path, base64, { encoding: FileSystem.EncodingType.Base64 })
        .then(() => {
          job.pages.push({ uri: path, width: data.width, height: data.height });
          job.onProgress?.(data.index, data.total);
        })
        .catch((err) => {
          jobRef.current = null;
          job.reject(err instanceof Error ? err : new Error(String(err)));
        });
      return;
    }

    if (data.type === 'DONE') {
      jobRef.current = null;
      job.pages.sort((a, b) => a.uri.localeCompare(b.uri));
      job.resolve(job.pages);
      return;
    }

    if (data.type === 'ERROR') {
      jobRef.current = null;
      job.reject(new Error(data.message || 'Falha ao processar o PDF.'));
    }
  }, []);

  const renderPdf = useCallback<PdfRendererContextValue['renderPdf']>(
    async (bookId, base64Pdf, onProgress) => {
      if (jobRef.current) {
        throw new Error('Já existe uma conversão de PDF em andamento.');
      }
      await waitForReady();
      const dir = pagesDir(bookId);
      await ensureDir(dir);

      return new Promise<RenderResult[]>((resolve, reject) => {
        jobRef.current = { resolve, reject, onProgress, bookId, pages: [], dir };
        const scale = 2.0;
        const script = `window.renderPdf(${JSON.stringify(base64Pdf)}, ${scale}); true;`;
        webviewRef.current?.injectJavaScript(script);
      });
    },
    [waitForReady]
  );

  const value = useMemo<PdfRendererContextValue>(() => ({ renderPdf }), [renderPdf]);

  return (
    <PdfRendererContext.Provider value={value}>
      {children}
      <View style={styles.hidden} pointerEvents="none">
        <WebView
          ref={webviewRef}
          originWhitelist={['*']}
          source={{ html: HTML }}
          onMessage={handleMessage}
          javaScriptEnabled
          domStorageEnabled
        />
      </View>
    </PdfRendererContext.Provider>
  );
}

const styles = StyleSheet.create({
  hidden: {
    position: 'absolute',
    width: 1,
    height: 1,
    opacity: 0,
    top: -1000,
  },
});
