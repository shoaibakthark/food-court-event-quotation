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
  return Promise.all([fontsReady, imgsReady]).then(() => new Promise((r) => requestAnimationFrame(() => r())));
}

function sanitizeFileName(raw: string): string {
  return raw
    .trim()
    .replace(/[^a-zA-Z0-9\u0D00-\u0D7F\-_ ]+/g, '')
    .replace(/\s+/g, '-')
    .slice(0, 60);
}

function buildExportFilter(node: HTMLElement): boolean {
  if (!(node instanceof HTMLElement)) return true;
  if (node.dataset && node.dataset.exportIgnore === 'true') return false;
  return true;
}

export async function exportQuotationAsPng(
  element: HTMLElement,
  quotationNo: string,
  clientName: string
): Promise<string> {
  await waitForFontsAndImages(element);
  const dataUrl = await toPng(element, {
    cacheBust: true,
    pixelRatio: 2.5,
    backgroundColor: '#FAF6EE',
    filter: buildExportFilter,
    style: {
      transform: 'none',
      boxShadow: 'none',
      margin: '0',
    },
  });

  const parts = ['Food-Court-Quotation', sanitizeFileName(quotationNo), sanitizeFileName(clientName)].filter(Boolean);
  const filename = `${parts.join('_')}.png`;

  const link = document.createElement('a');
  link.download = filename;
  link.href = dataUrl;
  link.click();
  return filename;
}

export async function exportQuotationAsPdf(
  element: HTMLElement,
  quotationNo: string,
  clientName: string
): Promise<string> {
  await waitForFontsAndImages(element);
  const dataUrl = await toPng(element, {
    cacheBust: true,
    pixelRatio: 2.5,
    backgroundColor: '#FAF6EE',
    filter: buildExportFilter,
    style: {
      transform: 'none',
      boxShadow: 'none',
      margin: '0',
    },
  });

  // Load image to measure exact dimensions
  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Could not prepare PDF image.'));
    img.src = dataUrl;
  });

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageW = pdf.internal.pageSize.getWidth(); // 210mm
  const pageH = pdf.internal.pageSize.getHeight(); // 297mm
  const margin = 4;
  const maxW = pageW - margin * 2;
  const maxH = pageH - margin * 2;
  const ratio = img.width / img.height;

  let drawW = maxW;
  let drawH = drawW / ratio;
  if (drawH > maxH) {
    drawH = maxH;
    drawW = drawH * ratio;
  }

  // If the user added lots of rows making it taller, still keep sharp fit on 1 page cleanly
  const offsetX = (pageW - drawW) / 2;
  const offsetY = (pageH - drawH) / 2;

  pdf.addImage(dataUrl, 'PNG', offsetX, offsetY, drawW, drawH, undefined, 'FAST');

  const parts = ['Food-Court-Quotation', sanitizeFileName(quotationNo), sanitizeFileName(clientName)].filter(Boolean);
  const filename = `${parts.join('_')}.pdf`;
  pdf.save(filename);
  return filename;
}

export async function exportReceiptAsPng(
  element: HTMLElement,
  receiptRef: string,
  clientName: string
): Promise<string> {
  await waitForFontsAndImages(element);
  const dataUrl = await toPng(element, {
    cacheBust: true,
    pixelRatio: 2.5,
    backgroundColor: '#FAF6EE',
    filter: buildExportFilter,
    style: {
      transform: 'none',
      boxShadow: 'none',
      margin: '0',
    },
  });

  const parts = [
    'Food-Court-Receipt',
    sanitizeFileName(receiptRef),
    sanitizeFileName(clientName),
  ].filter(Boolean);
  const filename = `${parts.join('_')}.png`;

  const link = document.createElement('a');
  link.download = filename;
  link.href = dataUrl;
  link.click();
  return filename;
}

export async function exportReceiptAsPdf(
  element: HTMLElement,
  receiptRef: string,
  clientName: string
): Promise<string> {
  await waitForFontsAndImages(element);
  const dataUrl = await toPng(element, {
    cacheBust: true,
    pixelRatio: 2.5,
    backgroundColor: '#FAF6EE',
    filter: buildExportFilter,
    style: {
      transform: 'none',
      boxShadow: 'none',
      margin: '0',
    },
  });

  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Could not prepare receipt PDF image.'));
    img.src = dataUrl;
  });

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
  const ratio = img.width / img.height;

  let drawW = maxW;
  let drawH = drawW / ratio;
  if (drawH > maxH) {
    drawH = maxH;
    drawW = drawH * ratio;
  }

  const offsetX = (pageW - drawW) / 2;
  const offsetY = margin + 2;

  pdf.addImage(dataUrl, 'PNG', offsetX, offsetY, drawW, drawH, undefined, 'FAST');

  const parts = [
    'Food-Court-Receipt',
    sanitizeFileName(receiptRef),
    sanitizeFileName(clientName),
  ].filter(Boolean);
  const filename = `${parts.join('_')}.pdf`;
  pdf.save(filename);
  return filename;
}
