import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/** Public origin used inside QR codes. Must be the production HTTPS origin in deployed builds. */
export function publicBaseUrl(): string {
  const configured = import.meta.env.VITE_PUBLIC_BASE_URL as string | undefined;
  return (configured && configured.trim() ? configured : window.location.origin).replace(/\/+$/, '');
}

/** Stable, shareable topic URL. `src=qr` lets the server count scans without personal data. */
export function topicUrl(slug: string, opts: { qr?: boolean } = {}): string {
  return `${publicBaseUrl()}/t/${slug}${opts.qr ? '?src=qr' : ''}`;
}

export function downloadBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
