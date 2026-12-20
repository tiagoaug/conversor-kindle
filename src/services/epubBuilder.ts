import * as FileSystem from 'expo-file-system/legacy';
import JSZip from 'jszip';

export interface EpubPageImage {
  uri: string;
  width: number;
  height: number;
}

interface BuildEpubOptions {
  title: string;
  author?: string;
  images: EpubPageImage[];
  outputPath: string;
}

const XML_HEADER = '<?xml version="1.0" encoding="UTF-8"?>';

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function pageFileName(index: number) {
  return `page_${String(index + 1).padStart(4, '0')}`;
}

/** Builds a Kindle/e-reader compatible EPUB2 file out of a sequence of page images. */
export async function buildEpubFromImages({ title, author, images, outputPath }: BuildEpubOptions): Promise<void> {
  if (images.length === 0) {
    throw new Error('Nenhuma página para gerar o EPUB.');
  }

  const zip = new JSZip();
  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' });

  zip.folder('META-INF')!.file(
    'container.xml',
    `${XML_HEADER}
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`
  );

  const oebps = zip.folder('OEBPS')!;
  const imagesFolder = oebps.folder('images')!;
  const textFolder = oebps.folder('text')!;

  const manifestItems: string[] = [];
  const spineItems: string[] = [];
  const navPoints: string[] = [];
  const guideReference = images.length > 0 ? pageFileName(0) : '';

  for (let i = 0; i < images.length; i += 1) {
    const image = images[i];
    const base64 = await FileSystem.readAsStringAsync(image.uri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    const name = pageFileName(i);
    const imageFile = `${name}.jpg`;
    imagesFolder.file(imageFile, base64, { base64: true });

    const pageHtml = `${XML_HEADER}
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml">
<head>
  <title>${escapeXml(title)} - ${i + 1}</title>
  <meta name="viewport" content="width=${image.width}, height=${image.height}"/>
  <style>
    html, body { margin:0; padding:0; background:#fff; text-align:center; }
    img { width:100%; height:auto; }
  </style>
</head>
<body>
  <div><img src="../images/${imageFile}" alt="Página ${i + 1}"/></div>
</body>
</html>`;
    const pageFile = `${name}.xhtml`;
    textFolder.file(pageFile, pageHtml);

    // The first page doubles as the cover. Amazon's Send to Kindle / KFX
    // pipeline looks for the EPUB3 `properties="cover-image"` attribute to
    // pick a library thumbnail — the legacy EPUB2 `meta name="cover"` alone
    // is often ignored by it, which left books without a visible cover.
    const coverAttr = i === 0 ? ' properties="cover-image"' : '';
    manifestItems.push(
      `<item id="img${i}" href="images/${imageFile}" media-type="image/jpeg"${coverAttr}/>`,
      `<item id="page${i}" href="text/${pageFile}" media-type="application/xhtml+xml"/>`
    );
    spineItems.push(`<itemref idref="page${i}"/>`);
    navPoints.push(
      `<navPoint id="navpoint-${i + 1}" playOrder="${i + 1}"><navLabel><text>Página ${i + 1}</text></navLabel><content src="text/${name}.xhtml"/></navPoint>`
    );
  }

  const coverImage = pageFileName(0);

  const contentOpf = `${XML_HEADER}
<package xmlns="http://www.idpf.org/2007/opf" unique-identifier="BookId" version="2.0">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:opf="http://www.idpf.org/2007/opf">
    <dc:title>${escapeXml(title)}</dc:title>
    <dc:language>pt-BR</dc:language>
    <dc:creator opf:role="aut">${escapeXml(author ?? 'Conversor Kindle')}</dc:creator>
    <dc:identifier id="BookId">urn:uuid:${Date.now()}-${Math.round(Math.random() * 1e9)}</dc:identifier>
    <meta name="cover" content="img0"/>
  </metadata>
  <manifest>
    <item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>
    ${manifestItems.join('\n    ')}
  </manifest>
  <spine toc="ncx">
    ${spineItems.join('\n    ')}
  </spine>
  <guide>
    <reference type="cover" title="Capa" href="text/${guideReference}.xhtml"/>
  </guide>
</package>`;

  const tocNcx = `${XML_HEADER}
<!DOCTYPE ncx PUBLIC "-//NISO//DTD ncx 2005-1//EN" "http://www.daisy.org/z3986/2005/ncx-2005-1.dtd">
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
  <head>
    <meta name="dtb:uid" content="urn:uuid:${Date.now()}"/>
    <meta name="dtb:depth" content="1"/>
    <meta name="dtb:totalPageCount" content="${images.length}"/>
    <meta name="dtb:maxPageNumber" content="${images.length}"/>
  </head>
  <docTitle><text>${escapeXml(title)}</text></docTitle>
  <navMap>
    ${navPoints.join('\n    ')}
  </navMap>
</ncx>`;

  oebps.file('content.opf', contentOpf);
  oebps.file('toc.ncx', tocNcx);

  void coverImage;

  const base64Zip = await zip.generateAsync({
    type: 'base64',
    mimeType: 'application/epub+zip',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  await FileSystem.writeAsStringAsync(outputPath, base64Zip, {
    encoding: FileSystem.EncodingType.Base64,
  });
}
