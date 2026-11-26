import { useEffect, useState } from 'react';
import { qrSvg, svgToDataUrl } from './qr';

/** Renders a QR code as an SVG image (crisp at any size, prints well). */
export function QrImage({ value, size = 160, label }: { value: string; size?: number; label: string }) {
  const [src, setSrc] = useState<string | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let alive = true;
    qrSvg(value)
      .then((svg) => alive && setSrc(svgToDataUrl(svg)))
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, [value]);

  if (error) return <p className="text-sm text-danger-600">QR kodni yaratib bo‘lmadi.</p>;
  if (!src) return <div className="animate-pulse rounded-lg bg-ink-950/5" style={{ width: size, height: size }} aria-hidden />;
  return <img src={src} width={size} height={size} alt={label} className="rounded-lg" />;
}
