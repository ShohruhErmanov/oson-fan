import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Camera, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { QrImage } from '@/features/qr-codes/QrImage';
import { topicUrl } from '@/lib/utils';
import { absoluteModelUrl, detectArSupport, isAndroid, isIOS, type ArSupport } from './arSupport';
import type { DeskPlacement, DeskState } from './deskPlacement';
import type { ModelViewerElement } from './model-viewer.d';

interface Props {
  slug: string;
  title: string;
  modelUrl: string;
}

type ArState = 'checking' | 'preparing' | 'ready' | 'unsupported' | 'failed';

function configureModelViewer() {
  // model-viewer reads this configuration in each element's constructor.
  const globals = window as Window & { ModelViewerElement?: { dracoDecoderLocation?: string } };
  globals.ModelViewerElement ??= {};
  globals.ModelViewerElement.dracoDecoderLocation = new URL('/draco/', window.location.origin).href;
  return import('@google/model-viewer');
}

export function ArButton(props: Props) {
  // A different variant needs its own model load and, on iOS, its own USDZ.
  return <ArLauncher key={props.modelUrl} {...props} />;
}

function ArLauncher({ slug, title, modelUrl }: Props) {
  const [support, setSupport] = useState<ArSupport | null>(null);
  const [state, setState] = useState<ArState>('checking');
  const [dialog, setDialog] = useState<'help' | 'failed' | null>(null);
  const [deskState, setDeskState] = useState<DeskState | null>(null);
  const [useNativeFallback, setUseNativeFallback] = useState(false);
  const overlayRef = useRef<HTMLDivElement>(null);
  const sessionRef = useRef<XRSession | null>(null);
  const deskRef = useRef<DeskPlacement | null>(null);
  const mounted = useRef(false);
  const [launching, setLaunching] = useState(false);
  const mvRef = useRef<ModelViewerElement>(null);
  const src = absoluteModelUrl(modelUrl);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      void sessionRef.current?.end().catch(() => {});
    };
  }, []);

  useEffect(() => {
    let alive = true;
    void detectArSupport(src).then((capabilities) => {
      if (!alive) return;
      if (!capabilities.any) {
        setState('unsupported');
        return;
      }
      setSupport(capabilities);
      setState(capabilities.webxr ? 'ready' : 'preparing');
    });
    return () => { alive = false; };
  }, [src]);

  const needsNative = Boolean(support && (!support.webxr || useNativeFallback));
  const [nativeLoaded, setNativeLoaded] = useState(false);

  useEffect(() => {
    if (!needsNative) return;
    let alive = true;
    void configureModelViewer().then(
      () => { if (alive) setNativeLoaded(true); },
      () => { if (alive) setState('failed'); },
    );
    return () => { alive = false; };
  }, [needsNative]);

  useLayoutEffect(() => {
    const mv = mvRef.current;
    if (!mv || !support) return;

    let disposed = false;
    let preparing = false;
    let usdz: string | undefined;
    const onLoad = async () => {
      if (preparing) return;
      preparing = true;

      try {
        if (support.quickLook) {
          const url = await mv.prepareUSDZ();
          if (!url) throw new Error('USDZ export returned no model');
          if (disposed) {
            URL.revokeObjectURL(url);
            return;
          }
          usdz = url;
          // Quick Look must receive the file directly from the user's tap.
          mv.iosSrc = usdz;
        }
        if (!disposed) setState('ready');
      } catch {
        if (!disposed) setState('failed');
      }
    };

    const onError = () => {
      if (support.sceneViewer) {
        // Scene Viewer fetches the GLB itself and can still open without a browser-side model.
        mv.arModes = 'scene-viewer';
        setState('ready');
      } else {
        setState('failed');
      }
    };

    const onStatus = (event: Event) => {
      if ((event as CustomEvent<{ status: string }>).detail.status === 'failed') setDialog('failed');
    };

    mv.addEventListener('before-render', onLoad);
    mv.addEventListener('load', onLoad);
    mv.addEventListener('error', onError);
    mv.addEventListener('ar-status', onStatus);

    if (!support.quickLook || mv.loaded) void onLoad();

    return () => {
      disposed = true;
      mv.removeEventListener('before-render', onLoad);
      mv.removeEventListener('load', onLoad);
      mv.removeEventListener('error', onError);
      mv.removeEventListener('ar-status', onStatus);
      if (usdz) {
        mv.iosSrc = null;
        URL.revokeObjectURL(usdz);
      }
    };
  }, [support, nativeLoaded]);

  function webxrFailed() {
    if (!mounted.current) return;
    if (support?.sceneViewer) {
      setUseNativeFallback(true);
      setState('preparing');
    }
    setDialog('failed');
  }

  async function launchWebXR(overlay: HTMLDivElement, url: string) {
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
      setDeskState('loading');
      const { startDeskPlacement } = await import('./deskPlacement');
      if (!mounted.current || sessionRef.current !== session) return;
      deskRef.current = startDeskPlacement(session, url, setDeskState, () => {
        void session?.end().catch(() => {});
        webxrFailed();
      });
    } catch {
      void session?.end().catch(() => {});
      webxrFailed();
    }
  }

  const launch = async () => {
    if (state === 'unsupported') {
      setDialog('help');
      return;
    }
    if (state === 'ready' && support?.webxr && !useNativeFallback && overlayRef.current && src) {
      setLaunching(true);
      try {
        await launchWebXR(overlayRef.current, src);
      } finally {
        if (mounted.current) setLaunching(false);
      }
      return;
    }
    const mv = mvRef.current;
    if (state !== 'ready' || !mv?.canActivateAR) {
      setDialog('failed');
      return;
    }
    setLaunching(true);

    try {
      await mv.activateAR();
    } catch {
      setDialog('failed');
    } finally {
      setLaunching(false);
    }
  };

  const loading = state === 'checking' || state === 'preparing';
  const deskMessages: Record<DeskState, string> = {
    loading: 'Model yuklanmoqda…',
    searching: 'Kamerani tekis, yorug‘ partaga qarating va telefonni sekin harakatlantiring.',
    target: 'Yashil halqani partadagi kerakli joyga qarating va «Shu yerga qo‘yish» tugmasini bosing.',
    placed: 'Model tanlangan joyga qo‘yildi. Uni boshqa joyga qo‘yish uchun «Qayta joylashtirish»ni bosing.',
    'tracking-lost': 'Kamera kuzatuvi uzildi. Partani yana sekin skanerlang.',
  };

  return (
    <>
      {needsNative && nativeLoaded && support && src && (
        <model-viewer
          ref={mvRef}
          src={src}
          alt={title}
          ar
          ar-modes={[
            support.sceneViewer && 'scene-viewer',
            support.quickLook && 'quick-look',
          ].filter(Boolean).join(' ')}
          ar-scale="auto"
          ar-placement="floor"
          ar-usdz-max-texture-size="1024"
          loading={support.quickLook ? 'eager' : 'auto'}
          reveal="manual"
          aria-hidden="true"
          className="pointer-events-none absolute left-0 top-0 -z-10 size-px opacity-0"
        />
      )}
      {support?.webxr && (
        <div
          ref={overlayRef}
          aria-hidden={!deskState}
          className={`fixed inset-0 z-50 bg-transparent ${deskState ? '' : 'pointer-events-none opacity-0'}`}
        >
          {deskState && (
            <>
              <button
                type="button"
                onClick={() => void sessionRef.current?.end().catch(() => {})}
                aria-label="AR’dan chiqish"
                className="absolute right-4 top-4 grid size-11 place-items-center rounded-full bg-black/75 text-white"
              >
                <X aria-hidden />
              </button>
              <div className="absolute inset-x-4 bottom-10 mx-auto flex max-w-sm flex-col items-center gap-3">
                <p role="status" className="rounded-lg bg-black/75 px-4 py-2 text-center text-sm text-white">
                  {deskMessages[deskState]}
                </p>
                {deskState === 'placed' ? (
                  <Button onClick={() => deskRef.current?.reposition()}>Qayta joylashtirish</Button>
                ) : (
                  <Button disabled={deskState !== 'target'} onClick={() => deskRef.current?.place()}>Shu yerga qo‘yish</Button>
                )}
              </div>
            </>
          )}
        </div>
      )}
      <Button
        onClick={launch}
        disabled={loading || launching || Boolean(deskState)}
        className="shadow-raised"
        aria-label="Kamera orqali partaga joylashtirish (AR)"
      >
        <Camera aria-hidden />
        <span>{loading ? 'AR tayyorlanmoqda…' : 'Partaga joylashtirish (AR)'}</span>
      </Button>

      <Dialog open={dialog === 'help'} onClose={() => setDialog(null)} title="AR’ni telefonda ochish">
        <div className="space-y-4 text-sm text-ink-700">
          {!window.isSecureContext && <p>AR uchun darsning HTTPS havolasini oching.</p>}
          <p>
            Bu brauzerda AR mavjud emas. QR kodni telefon kamerasi bilan skanerlang va darsni Android’da Chrome,
            iPhone yoki iPad’da Safari orqali oching.
          </p>
          <div className="flex justify-center">
            <QrImage value={topicUrl(slug, { qr: true })} size={196} label={`${title} — QR kod`} />
          </div>
        </div>
      </Dialog>

      <Dialog open={dialog === 'failed'} onClose={() => setDialog(null)} title="AR ishga tushmadi">
        <div className="space-y-3 text-sm text-ink-700">
          <p>Darsni 3D rejimda davom ettirishingiz mumkin.</p>
          <ul className="list-disc space-y-1 pl-5">
            {isIOS() && <li>iPhone yoki iPad’da sahifani Safari brauzerida oching.</li>}
            {isAndroid() && <li>Chrome va Google Play Services for AR yangilanganini hamda kamera ruxsatini tekshiring.</li>}
            {useNativeFallback
              ? <li>Android AR ilovasida davom etish uchun oynani yoping va AR tugmasini qayta bosing.</li>
              : <li>Internet aloqasini tekshiring va AR tugmasini qayta bosing.</li>}
          </ul>
        </div>
      </Dialog>
    </>
  );
}
