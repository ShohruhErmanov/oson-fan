import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Camera, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { QrImage } from '@/features/qr-codes/QrImage';
import { topicUrl } from '@/lib/utils';
import { absoluteModelUrl, detectArSupport, isAndroid, isIOS, type ArSupport } from './arSupport';
import { verifyNativeAsset, type ArModel } from './arModel';
import { DeskControls, type DeskControlHandle } from './DeskControls';
import type { DeskPlacement, DeskState } from './deskPlacement';
import type { ModelViewerElement } from './model-viewer.d';

interface Props {
  slug: string;
  title: string;
  model: ArModel | null;
}

const deskMessages: Record<DeskState, string> = {
  loading: 'Model yuklanmoqda…',
  searching: 'Telefoningizni stol yuzasiga yo‘naltiring va sekin harakatlantiring.',
  target: 'Tekis sirt topildi. Halqani kerakli joyga yo‘naltirib, ekranda «Shu yerga qo‘yish»ni bosing.',
  placed: 'Model joylashtirildi.',
  'tracking-lost': 'Kamera kuzatuvi uzildi. Partani yana sekin skanerlang.',
};

export function ArButton(props: Props) {
  return <ArLauncher key={props.model?.id} {...props} />;
}

function ArLauncher({ slug, title, model }: Props) {
  const [support, setSupport] = useState<ArSupport | null>(null);
  const [dialog, setDialog] = useState<'help' | 'failed' | 'native' | null>(null);
  const [nativeStatus, setNativeStatus] = useState<'idle' | 'loading' | 'ready' | 'failed'>('idle');
  const [nativeAttempt, setNativeAttempt] = useState(0);
  const [nativeRequested, setNativeRequested] = useState(false);
  const [deskState, setDeskState] = useState<DeskState | null>(null);
  const [progress, setProgress] = useState(0);
  const [parts, setParts] = useState<ArModel['components']>([]);
  const [explodable, setExplodable] = useState(false);
  const [launching, setLaunching] = useState(false);
  const entryRef = useRef<HTMLButtonElement>(null);
  const wasActive = useRef(false);
  const overlayRef = useRef<HTMLDivElement>(null);
  const sessionRef = useRef<XRSession | null>(null);
  const deskRef = useRef<DeskPlacement | null>(null);
  const controls = useRef<DeskControlHandle>(null);
  const mounted = useRef(false);
  const mvRef = useRef<ModelViewerElement>(null);
  const src = model ? absoluteModelUrl(model.glb) : null;
  const iosSrc = model?.usdz ? absoluteModelUrl(model.usdz) : null;

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      void sessionRef.current?.end().catch(() => {});
    };
  }, []);

  useEffect(() => {
    let alive = true;
    void detectArSupport(src, iosSrc).then((capabilities) => {
      if (alive) setSupport(capabilities);
    });
    return () => { alive = false; };
  }, [src, iosSrc]);

  useEffect(() => {
    const overlay = overlayRef.current;
    if (!overlay) return;
    const preventWorldSelection = (event: Event) => event.preventDefault();
    overlay.addEventListener('beforexrselect', preventWorldSelection);
    return () => overlay.removeEventListener('beforexrselect', preventWorldSelection);
  }, [support?.webxr]);

  const arActive = deskState !== null;
  useEffect(() => {
    if (arActive) {
      overlayRef.current?.querySelector<HTMLButtonElement>('[data-ar-exit]')?.focus({ preventScroll: true });
    } else if (wasActive.current) {
      entryRef.current?.focus({ preventScroll: true });
    }
    wasActive.current = arActive;
  }, [arActive]);

  const nativeUrl = support?.quickLook ? iosSrc : src;
  const quickLook = Boolean(support?.quickLook);
  useEffect(() => {
    if (!nativeRequested || !nativeUrl) return;
    const request = new AbortController();
    setNativeStatus('loading');
    void Promise.all([
      verifyNativeAsset(nativeUrl, quickLook, request.signal),
      import('@google/model-viewer'),
    ]).then(
      () => { if (!request.signal.aborted) setNativeStatus('ready'); },
      () => { if (!request.signal.aborted) setNativeStatus('failed'); },
    );
    return () => request.abort();
  }, [nativeRequested, nativeUrl, quickLook, nativeAttempt]);

  useLayoutEffect(() => {
    const viewer = mvRef.current;
    if (!viewer) return;
    const status = (event: Event) => {
      if ((event as CustomEvent<{ status: string }>).detail?.status === 'failed') setDialog('failed');
    };
    viewer.addEventListener('ar-status', status);
    return () => viewer.removeEventListener('ar-status', status);
  }, [nativeStatus]);

  function showNative() {
    setNativeRequested(true);
    setDialog('native');
  }

  function webxrFailed() {
    if (!mounted.current) return;
    if (support?.sceneViewer) showNative();
    else setDialog('failed');
  }

  async function launchWebXR(overlay: HTMLDivElement, url: string, config: ArModel) {
    let session: XRSession | undefined;
    try {
      session = await navigator.xr!.requestSession('immersive-ar', {
        requiredFeatures: ['hit-test', 'dom-overlay'],
        domOverlay: { root: overlay },
      });
      if (!mounted.current) {
        await session.end();
        return;
      }
      sessionRef.current = session;
      session.addEventListener('end', () => {
        sessionRef.current = null;
        deskRef.current = null;
        if (mounted.current) setDeskState(null);
      }, { once: true });
      setProgress(0);
      setParts([]);
      setExplodable(false);
      setDeskState('loading');
      const { startDeskPlacement } = await import('./deskPlacement');
      if (!mounted.current || sessionRef.current !== session) return;
      deskRef.current = startDeskPlacement(session, url, config, setDeskState, () => {
        void session?.end().catch(() => {});
        webxrFailed();
      }, (availableParts, canExplode) => {
        setParts(availableParts);
        setExplodable(canExplode);
      }, (frame) => controls.current?.renderLabels(frame), setProgress);
    } catch {
      void session?.end().catch(() => {});
      webxrFailed();
    }
  }

  const launch = async () => {
    if (!model) {
      setDialog('failed');
    } else if (!support?.any) {
      setDialog('help');
    } else if (support.webxr && overlayRef.current && src) {
      setLaunching(true);
      try {
        await launchWebXR(overlayRef.current, src, model);
      } finally {
        if (mounted.current) setLaunching(false);
      }
    } else {
      showNative();
    }
  };

  const launchNative = () => {
    const viewer = mvRef.current;
    if (!viewer?.canActivateAR) {
      setDialog('failed');
      return;
    }
    void viewer.activateAR().catch(() => setDialog('failed'));
  };

  return (
    <>
      {nativeStatus === 'ready' && src && (
        <model-viewer
          ref={mvRef}
          src={src}
          ios-src={quickLook ? iosSrc ?? undefined : undefined}
          alt={title}
          ar
          ar-modes={quickLook ? 'quick-look' : 'scene-viewer'}
          ar-scale="auto"
          ar-placement="floor"
          reveal="manual"
          aria-hidden="true"
          className="pointer-events-none absolute size-px opacity-0"
        />
      )}
      {support?.webxr && model && (
        <div
          ref={overlayRef}
          aria-hidden={!deskState}
          className={`pointer-events-none fixed inset-0 z-50 bg-transparent ${deskState ? '' : 'opacity-0'}`}
        >
          {deskState && (
            <>
              <DeskControls ref={controls} enabled={deskState === 'placed'} config={model} parts={parts} explodable={explodable} inspection={() => deskRef.current?.inspection()} />
              <div className="pointer-events-auto absolute inset-x-3 top-[max(0.75rem,env(safe-area-inset-top))] flex justify-end gap-2">
                {deskState === 'placed' && <Button variant="overlay" onClick={() => deskRef.current?.reposition()}>Qayta joylashtirish</Button>}
                <Button data-ar-exit variant="overlay" size="icon" className="size-11" onClick={() => void sessionRef.current?.end().catch(() => {})} aria-label="AR’dan chiqish"><X /></Button>
              </div>
              {deskState !== 'placed' ? (
                <div className="absolute inset-x-4 bottom-10 mx-auto flex max-w-sm flex-col items-center gap-3">
                  <p role="status" className="rounded-xl bg-black/80 px-4 py-2 text-center text-sm text-white">{deskState === 'loading' && progress === 100 ? 'Model tayyorlanmoqda…' : deskMessages[deskState]}{deskState === 'loading' && progress > 0 && progress < 100 ? ` ${progress}%` : ''}</p>
                  <Button className="pointer-events-auto" size="lg" disabled={deskState !== 'target'} onClick={() => deskRef.current?.place()}>Shu yerga qo‘yish</Button>
                </div>
              ) : <p role="status" className="sr-only">{deskMessages.placed}</p>}
            </>
          )}
        </div>
      )}
      <Button
        ref={entryRef}
        onClick={launch}
        disabled={!support || launching || Boolean(deskState)}
        className="shadow-raised"
        aria-label="Kamera orqali partaga joylashtirish (AR)"
      >
        <Camera aria-hidden />
        <span>{!support || launching ? 'AR tayyorlanmoqda…' : support.any ? 'AR orqali ko‘rish' : 'AR orqali ko‘rish · telefon uchun'}</span>
      </Button>

      <Dialog open={dialog === 'native'} onClose={() => setDialog(null)} title="Telefon AR rejimi">
        <div className="space-y-3 text-sm text-ink-700">
          <p>Joylashtirish, aylantirish va o‘lcham qurilmaning AR boshqaruvi orqali bajariladi. Qismlar nomi, izohi va ajratish boshqaruvi darsdagi 3D ko‘rinishda mavjud.</p>
          {nativeStatus === 'failed' && (
            <>
              <p role="alert">AR model faylini ochib bo‘lmadi. Darsdagi 3D modeldan foydalanishingiz mumkin.</p>
              <Button variant="secondary" onClick={() => setNativeAttempt((attempt) => attempt + 1)}>Qayta tekshirish</Button>
            </>
          )}
          <Button disabled={nativeStatus !== 'ready'} onClick={launchNative}>
            {nativeStatus === 'loading' ? 'AR fayli tekshirilmoqda…' : 'Kamerada ochish'}
          </Button>
          <a href="#mavzu-3d" onClick={() => setDialog(null)} className="block w-fit py-2 text-brand-700 underline">Darsdagi 3D modelga o‘tish</a>
        </div>
      </Dialog>

      <Dialog open={dialog === 'help'} onClose={() => setDialog(null)} title="AR’ni telefonda ochish">
        <div className="space-y-4 text-sm text-ink-700">
          {!window.isSecureContext && <p>AR uchun darsning HTTPS havolasini oching.</p>}
          <p>Bu brauzerda AR mavjud emas. QR kodni skanerlab, darsni Android’da Chrome yoki iPhone va iPad’da Safari orqali oching. Bu yerda 3D darsni davom ettirishingiz mumkin.</p>
          <div className="flex justify-center">
            <QrImage value={topicUrl(slug, { qr: true })} size={196} label={`${title} — QR kod`} />
          </div>
        </div>
      </Dialog>

      <Dialog open={dialog === 'failed'} onClose={() => setDialog(null)} title="AR ishga tushmadi">
        <div className="space-y-3 text-sm text-ink-700">
          <p>Modelni 3D darsda ko‘rishingiz mumkin.</p>
          {isIOS() && <p>iPhone yoki iPad’da sahifani Safari orqali oching.</p>}
          {isAndroid() && <p>Chrome, Google Play Services for AR va kamera ruxsatini tekshiring.</p>}
        </div>
      </Dialog>
    </>
  );
}
