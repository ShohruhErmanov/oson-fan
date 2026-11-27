import { useEffect, useRef, useState } from 'react';
import { Smartphone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { QrImage } from '@/features/qr-codes/QrImage';
import { topicUrl } from '@/lib/utils';
import { absoluteModelUrl, detectArSupport, isIOS, type ArSupport } from './arSupport';
import type { ModelViewerElement } from './model-viewer.d';

interface Props {
  slug: string;
  title: string;
  modelUrl: string;
}

type ArState = 'detecting' | 'unsupported' | 'loading' | 'ready' | 'failed';

/**
 * "Partada ko'rish (AR)" button. model-viewer is only downloaded on devices that
 * can actually start AR; everywhere else the button explains how to open the
 * lesson on a phone. AR failure never blocks the 3D lesson.
 */
export function ArButton({ slug, title, modelUrl }: Props) {
  const [support, setSupport] = useState<ArSupport | null>(null);
  const [state, setState] = useState<ArState>('detecting');
  const [dialog, setDialog] = useState<'help' | 'failed' | null>(null);
  const mvRef = useRef<ModelViewerElement | null>(null);
  const src = absoluteModelUrl(modelUrl);

  useEffect(() => {
    let alive = true;
    void detectArSupport().then(async (s) => {
      if (!alive) return;
      setSupport(s);
      if (!s.any || !src) {
        setState('unsupported');
        return;
      }
      setState('loading');
      try {
        await import('@google/model-viewer');
        // Realistic models are Draco-compressed: decode with our own copy, not model-viewer's CDN default.
        const mvClass = customElements.get('model-viewer') as unknown as { dracoDecoderLocation?: string } | undefined;
        if (mvClass) mvClass.dracoDecoderLocation = new URL('/draco/', window.location.href).href;
        if (alive) setState('ready');
      } catch {
        if (alive) setState('unsupported');
      }
    });
    return () => {
      alive = false;
    };
  }, [src]);

  useEffect(() => {
    const mv = mvRef.current;
    if (!mv) return;
    const onStatus = (e: Event) => {
      if ((e as CustomEvent<{ status: string }>).detail?.status === 'failed') setDialog('failed');
    };
    mv.addEventListener('ar-status', onStatus);
    return () => mv.removeEventListener('ar-status', onStatus);
  }, [state]);

  const launch = async () => {
    const mv = mvRef.current;
    if (state !== 'ready' || !mv) {
      setDialog('help');
      return;
    }
    if (!mv.canActivateAR) {
      setDialog('failed');
      return;
    }
    try {
      await mv.activateAR();
    } catch {
      setDialog('failed');
    }
  };

  return (
    <>
      {state === 'ready' && src && (
        // Invisible but laid out, so model-viewer loads the model and AR can start inside the tap gesture.
        <model-viewer
          ref={mvRef}
          src={src}
          alt={title}
          ar
          ar-modes="webxr scene-viewer quick-look"
          ar-scale="auto"
          ar-placement="floor"
          loading="eager"
          aria-hidden="true"
          style={{ position: 'absolute', inset: 0, opacity: 0, pointerEvents: 'none', zIndex: -1 }}
        />
      )}
      <Button
        onClick={launch}
        disabled={state === 'detecting' || state === 'loading'}
        className="shadow-raised"
        aria-label="Modelni real muhitda ko‘rish (AR)"
      >
        <Smartphone />
        <span>{state === 'loading' ? 'AR tayyorlanmoqda…' : 'Partada ko‘rish (AR)'}</span>
      </Button>

      <Dialog open={dialog === 'help'} onClose={() => setDialog(null)} title="AR telefonda ishlaydi">
        <div className="space-y-4 text-sm text-ink-700">
          <p>
            Bu qurilmada to‘ldirilgan reallik (AR) mavjud emas. QR kodni telefon kamerasi bilan skanerlang — xuddi shu mavzu
            telefoningizda ochiladi va modelni partaga joylashtirishingiz mumkin.
          </p>
          <div className="flex justify-center">
            <QrImage value={topicUrl(slug, { qr: true })} size={196} label={`${title} — QR kod`} />
          </div>
          <p className="text-xs text-ink-500">
            AR Android (ARCore) va iPhone/iPad (Safari) qurilmalarida ishlaydi. Qolgan barcha qurilmalarda 3D model to‘liq
            ishlaydi.
          </p>
        </div>
      </Dialog>

      <Dialog open={dialog === 'failed'} onClose={() => setDialog(null)} title="AR ishga tushmadi">
        <div className="space-y-3 text-sm text-ink-700">
          <p>Qurilmangiz AR rejimini ochmadi. Darsni 3D rejimda davom ettirishingiz mumkin — barcha imkoniyatlar ishlaydi.</p>
          <ul className="list-disc space-y-1 pl-5">
            {isIOS() ? (
              <li>iPhone/iPad’da sahifani Safari brauzerida oching.</li>
            ) : (
              <li>Android’da Chrome brauzeri va “Google Play Services for AR” o‘rnatilganini tekshiring.</li>
            )}
            <li>Yorug‘ joyda telefonni stol ustida sekin aylantiring, sirt topilgach model paydo bo‘ladi.</li>
            {support && !support.webxr && support.sceneViewer && <li>Internet aloqasi barqaror bo‘lishi kerak.</li>}
          </ul>
        </div>
      </Dialog>
    </>
  );
}
