import QRCode from 'qrcode';

/** Error correction "M" survives typical print wear on textbook pages while staying easy to scan. */
const OPTIONS = { errorCorrectionLevel: 'M' as const, margin: 2, color: { dark: '#0b1533', light: '#ffffff' } };

export function qrSvg(value: string): Promise<string> {
  return QRCode.toString(value, { ...OPTIONS, type: 'svg' });
}

export function qrPngDataUrl(value: string, width = 1024): Promise<string> {
  return QRCode.toDataURL(value, { ...OPTIONS, width });
}

export function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const [head, body] = dataUrl.split(',');
  const mime = /data:([^;]+)/.exec(head)?.[1] ?? 'application/octet-stream';
  const bytes = atob(body);
  const arr = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i);
  return new Blob([arr], { type: mime });
}
