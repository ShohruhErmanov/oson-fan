import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { Bounds, Environment, Lightformer, OrbitControls, useBounds, useGLTF, useProgress } from '@react-three/drei';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import type { Topic } from '@osonfan/shared';
import { Button } from '@/components/ui/button';
import { ArButton } from '@/features/augmented-reality/ArButton';
import { ModelScene } from './ModelScene';
import { NetScene } from './NetScene';
import { ViewerErrorBoundary } from './ViewerErrorBoundary';
import { ViewerToolbar } from './ViewerToolbar';
import { useViewerStore } from './viewerStore';
import type { ModelType } from './procedural/generators';
import { useActiveModel } from './variants';

// Realistic models are Draco-compressed; the decoder is served from our own origin (public/draco),
// never from a third-party CDN.
useGLTF.setDecoderPath('/draco/');

function hasWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

/**
 * Plain DOM overlay outside the canvas. (drei <Html> as a Suspense fallback triggers a
 * React 19 root-unmount race, so progress is read from the global loading manager instead.)
 */
function LoadingOverlay() {
  const { active, progress } = useProgress();
  if (!active) return null;
  return (
    <div className="pointer-events-none absolute inset-0 grid place-items-center">
      <div className="flex w-44 flex-col items-center gap-2 text-sm text-ink-700" role="status" aria-live="polite">
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-ink-950/10">
          <div className="h-full rounded-full bg-brand-600 transition-[width]" style={{ width: `${Math.max(8, progress)}%` }} />
        </div>
        <span>Model yuklanmoqda… {Math.round(progress)}%</span>
      </div>
    </div>
  );
}

/** Re-fits the camera whenever the store's fitToken changes (reset button, topic or mode change). */
function FitOnRequest() {
  const bounds = useBounds();
  const fitToken = useViewerStore((s) => s.fitToken);
  useEffect(() => {
    const id = requestAnimationFrame(() => bounds.refresh().clip().fit());
    return () => cancelAnimationFrame(id);
  }, [bounds, fitToken]);
  return null;
}

function ViewerFallback({ title, message, onRetry }: { title: string; message: string; onRetry?: () => void }) {
  return (
    <div className="absolute inset-0 grid place-items-center p-6 text-center">
      <div className="max-w-sm space-y-3">
        <AlertTriangle className="mx-auto size-8 text-warning-700" aria-hidden />
        <p className="font-semibold text-ink-950">{title}</p>
        <p className="text-sm text-ink-700">{message}</p>
        {onRetry && (
          <Button variant="secondary" size="sm" onClick={onRetry}>
            <RefreshCw /> Qayta urinish
          </Button>
        )}
      </div>
    </div>
  );
}

export default function Viewer3D({ topic }: { topic: Topic }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [webgl] = useState(hasWebGL);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const mode = useViewerStore((s) => s.mode);
  const autoRotate = useViewerStore((s) => s.autoRotate);
  const select = useViewerStore((s) => s.select);
  const setVariant = useViewerStore((s) => s.setVariant);
  const { options, active } = useActiveModel(topic);
  const canFullscreen = typeof document !== 'undefined' && Boolean(document.fullscreenEnabled);

  useEffect(() => {
    const onChange = () => setIsFullscreen(document.fullscreenElement === containerRef.current);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void containerRef.current?.requestFullscreen?.();
  }, []);

  const ar = <ArButton slug={topic.slug} title={topic.title} modelUrl={active.url} />;

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full overflow-hidden bg-[radial-gradient(ellipse_at_center,#ffffff_0%,#eef1f7_70%,#e3e7ef_100%)]"
    >
      {!webgl ? (
        <ViewerFallback
          title="3D ko‘rinish mavjud emas"
          message="Brauzeringiz WebGL’ni qo‘llab-quvvatlamaydi. Quyidagi tushuntirish, tarkibiy qismlar va test to‘liq ishlaydi."
        />
      ) : (
        <ViewerErrorBoundary
          fallback={(retry) => (
            <ViewerFallback
              title="3D modelni yuklab bo‘lmadi"
              message="Internet aloqasini tekshiring. Darsni davom ettirishingiz mumkin — matn va test ishlayveradi."
              onRetry={() => {
                useGLTF.clear(active.url);
                retry();
              }}
            />
          )}
        >
          <Canvas
            dpr={[1, 1.75]}
            frameloop={autoRotate ? 'always' : 'demand'}
            camera={{ position: [0.6, 0.45, 0.75], fov: 40, near: 0.005, far: 100 }}
            gl={{ antialias: true, powerPreference: 'default' }}
            onPointerMissed={(e) => e.type === 'click' && select(null)}
            aria-label={`${topic.title} — interaktiv 3D model`}
          >
            <ambientLight intensity={0.5} />
            <directionalLight position={[4, 8, 5]} intensity={1.2} />
            <directionalLight position={[-4, -2, -3]} intensity={0.35} />
            {/* Studio reflections for glossy (clear-coated) surfaces, rendered locally from light panels: no HDR download. */}
            <Environment resolution={128} frames={1}>
              <Lightformer form="rect" intensity={2.2} position={[0, 4, 3]} scale={[8, 3, 1]} />
              <Lightformer form="rect" intensity={1.2} position={[-5, 1, -2]} rotation-y={Math.PI / 2} scale={[6, 3, 1]} />
              <Lightformer form="rect" intensity={0.9} position={[5, 0, 1]} rotation-y={-Math.PI / 2} scale={[6, 3, 1]} />
              <Lightformer form="circle" intensity={0.6} position={[0, -4, 0]} rotation-x={Math.PI / 2} scale={4} />
            </Environment>
            <Suspense fallback={null}>
              <Bounds fit clip observe margin={1.25}>
                <FitOnRequest />
                {mode === 'net' && topic.model.hasNet && active.schematic ? (
                  <NetScene type={topic.model.type as ModelType} />
                ) : (
                  <ModelScene url={active.url} components={topic.components} />
                )}
              </Bounds>
            </Suspense>
            <OrbitControls makeDefault enableDamping dampingFactor={0.12} autoRotate={autoRotate} autoRotateSpeed={1.1} />
          </Canvas>
          <LoadingOverlay />
        </ViewerErrorBoundary>
      )}

      {webgl && (
        <ViewerToolbar
          hasNet={topic.model.hasNet && active.schematic}
          explodable={active.explodable}
          variants={options}
          activeVariantId={active.id}
          onSelectVariant={setVariant}
          components={topic.components}
          isFullscreen={isFullscreen}
          canFullscreen={canFullscreen}
          onToggleFullscreen={toggleFullscreen}
          arSlot={ar}
        />
      )}
      {!webgl && <div className="absolute bottom-3 right-3 z-10">{ar}</div>}
    </div>
  );
}
