import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';

function waitForFontsAndImages(root: HTMLElement): Promise<void> {
  const fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();
  const imgs = Array.from(root.querySelectorAll('img'));
  const imgsReady = Promise.all(
    imgs.map((img) => {
      if (img.complete && img.naturalWidth > 0) return Promise.resolve();
      return new Promise<void>((resolve) => {
        img.onload = () => resolve();
        img.onerror = () => resolve();
      });
    })
  );
  return Promise.all([fontsReady, imgsReady]).then(
    () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())))
  );
}

export function sanitizeMenuFilename(raw: string): string {
  return (
    raw
      .trim()
      .replace(/[^a-zA-Z0-9\u0D00-\u0D7F\-_ ]+/g, '')
      .replace(/\s+/g, '-')
      .slice(0, 56) || 'menu-card'
  );
}

export async function renderNodeToPngDataUrl(node: HTMLElement, backgroundColor: string): Promise<string> {
  await waitForFontsAndImages(node);
  return toPng(node, {
    cacheBust: true,
    pixelRatio: 2.5,
    width: 560,
    backgroundColor,
    style: {
      transform: 'none',
      margin: '0',
      boxShadow: 'none',
    },
  });
}

export async function downloadMenuCardPng(
  node: HTMLElement,
  backgroundColor: string,
  title: string
): Promise<string> {
  const dataUrl = await renderNodeToPngDataUrl(node, backgroundColor);
  const filename = `${sanitizeMenuFilename(title)}.png`;
  const a = document.createElement('a');
  a.download = filename;
  a.href = dataUrl;
  a.click();
  return filename;
}

export async function shareMenuCardPng(
  node: HTMLElement,
  backgroundColor: string,
  title: string
): Promise<'shared' | 'downloaded'> {
  const dataUrl = await renderNodeToPngDataUrl(node, backgroundColor);
  const filename = `${sanitizeMenuFilename(title)}.png`;
  const blob = await (await fetch(dataUrl)).blob();
  const file = new File([blob], filename, { type: 'image/png' });

  if (typeof navigator !== 'undefined' && navigator.canShare?.({ files: [file] })) {
    await navigator.share({
      files: [file],
      title,
    });
    return 'shared';
  }

  const a = document.createElement('a');
  a.download = filename;
  a.href = dataUrl;
  a.click();
  return 'downloaded';
}

export async function exportMenuCardsPdf(
  entries: Array<{ dataUrl: string }>,
  title: string
): Promise<string> {
  if (entries.length === 0) throw new Error('No menu cards to export.');
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const margin = 6;
  const maxW = pageW - margin * 2;
  const maxH = pageH - margin * 2;

  for (let i = 0; i < entries.length; i++) {
    if (i > 0) pdf.addPage();
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Could not load rendered menu card image.'));
      img.src = entries[i].dataUrl;
    });
    const ratio = img.width / img.height;
    let drawW = maxW;
    let drawH = drawW / ratio;
    if (drawH > maxH) {
      drawH = maxH;
      drawW = drawH * ratio;
    }
    const offsetX = (pageW - drawW) / 2;
    const offsetY = (pageH - drawH) / 2;
    pdf.addImage(entries[i].dataUrl, 'PNG', offsetX, offsetY, drawW, drawH, undefined, 'FAST');
  }

  const filename = `${sanitizeMenuFilename(title)}.pdf`;
  pdf.save(filename);
  return filename;
}
