# Conversor Kindle

App Android (Expo + React Native) para converter PDF, EPUB, CBZ/ZIP e imagens em
EPUB — o formato que o Send to Kindle/Kindle usa hoje (a Amazon aposentou o MOBI
em 2022). As imagens são sempre processadas em cores (nenhuma etapa aplica
escala de cinza), ideal para Kindles coloridos como o Colorsoft.

## Funcionalidades

- **Buscar arquivos para converter**: documento (PDF/EPUB/CBZ), múltiplas
  imagens ou uma pasta inteira de páginas (via Storage Access Framework).
- **Resolução de saída**: Original, Alta (1600px), Kindle E-ink (1200px) ou
  Economia (800px) — redimensiona e comprime mantendo as cores.
- **Prévia de todas as páginas convertidas**: grade de miniaturas com
  visualizador em tela cheia (deslizar entre páginas).
- **Renomear**: antes de converter (nome do arquivo de saída) ou depois,
  direto na biblioteca.
- **Compartilhar**: envia o `.epub` gerado por qualquer app (e-mail para o
  Send to Kindle, Bluetooth, Drive, etc.).
- **Biblioteca com busca** por título ou nome do arquivo de origem.

## Formatos de entrada

| Formato         | Suporte                                                   |
|-----------------|------------------------------------------------------------|
| PDF             | Sim — renderizado via pdf.js dentro de um WebView oculto   |
| EPUB            | Sim — reempacotado, recomprimindo as imagens internas      |
| CBZ / ZIP       | Sim — extrai as imagens e monta um EPUB                    |
| Imagens (várias)| Sim — cada imagem vira uma página                          |
| Pasta de imagens| Sim — importa todas as imagens de uma pasta do dispositivo |
| CBR / RAR       | Não — converta para CBZ antes                              |
| MOBI / AZW3     | Não — não há como reabrir esses formatos para reconverter   |

## Como rodar

O app usa `react-native-webview` (necessário para o PDF), que **não vem
incluído no Expo Go**. Para testar no celular Android, gere um dev client:

```bash
npm install
npx expo run:android      # primeira vez: compila e instala um dev client
npx expo start             # nas próximas vezes, só inicia o Metro
```

Alternativamente, gere um APK de desenvolvimento na nuvem com EAS:

```bash
npx eas-cli@latest build --platform android --profile development
```

> A conversão de PDF carrega a biblioteca pdf.js de um CDN dentro do WebView,
> então é necessário ter internet no momento da conversão de arquivos PDF.
> Os demais formatos (EPUB, CBZ, imagens) funcionam totalmente offline.

## Estrutura do projeto

```
src/
  app/                 Telas (Expo Router): biblioteca, nova conversão, prévia
  components/          Componentes de UI reutilizáveis
  services/            Lógica de conversão (PDF, EPUB, CBZ, imagens, EPUB builder)
  state/                Biblioteca persistida (AsyncStorage)
  theme/                Paleta de cores neutra (cinza) e tipografia
  types/                Tipos e presets de resolução
```
