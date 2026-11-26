import { useState } from 'react';
import { Link } from 'react-router';
import { Copy, Download, Printer, QrCode } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { downloadBlob, topicUrl } from '@/lib/utils';
import { dataUrlToBlob, qrPngDataUrl, qrSvg } from './qr';
import { QrImage } from './QrImage';

export function QrDialogButton({ slug, title }: { slug: string; title: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const url = topicUrl(slug, { qr: true });

  const downloadPng = async () => downloadBlob(`osonfan-${slug}.png`, dataUrlToBlob(await qrPngDataUrl(url)));
  const downloadSvg = async () => downloadBlob(`osonfan-${slug}.svg`, new Blob([await qrSvg(url)], { type: 'image/svg+xml' }));
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(topicUrl(slug));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
        <QrCode />
        QR kod
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Mavzu QR kodi">
        <div className="flex flex-col items-center gap-4">
          <QrImage value={url} size={220} label={`${title} — QR kod`} />
          <p className="text-center text-sm text-ink-700">
            Skanerlanganda <b className="font-medium text-ink-950">“{title}”</b> mavzusi to‘g‘ridan-to‘g‘ri ochiladi. Ro‘yxatdan
            o‘tish shart emas.
          </p>
          <div className="grid w-full grid-cols-2 gap-2">
            <Button variant="secondary" onClick={downloadPng}>
              <Download /> PNG
            </Button>
            <Button variant="secondary" onClick={downloadSvg}>
              <Download /> SVG
            </Button>
            <Button variant="secondary" onClick={copy}>
              <Copy /> {copied ? 'Nusxalandi' : 'Havolani nusxalash'}
            </Button>
            <Link to={`/qr?mavzular=${slug}`} className={buttonVariants({ variant: 'secondary' })}>
              <Printer /> Chop etish
            </Link>
          </div>
        </div>
      </Dialog>
    </>
  );
}
