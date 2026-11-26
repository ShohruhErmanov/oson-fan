import { useEffect, useMemo } from 'react';
import { useThree, type ThreeEvent } from '@react-three/fiber';
import { Html, useBounds, useGLTF } from '@react-three/drei';
import type { ModelComponent } from '@osonfan/shared';
import { applyVisualState, componentIdOf, prepareModel } from './prepareModel';
import { useViewerStore } from './viewerStore';

interface Props {
  url: string;
  components: ModelComponent[];
}

export function ModelScene({ url, components }: Props) {
  const { scene } = useGLTF(url);
  const model = useMemo(() => prepareModel(scene), [scene]);
  const invalidate = useThree((s) => s.invalidate);
  const gl = useThree((s) => s.gl);

  const selectedId = useViewerStore((s) => s.selectedId);
  const hoveredId = useViewerStore((s) => s.hoveredId);
  const transparent = useViewerStore((s) => s.transparent);
  const explode = useViewerStore((s) => s.explode);
  const labels = useViewerStore((s) => s.labels);
  const select = useViewerStore((s) => s.select);
  const hover = useViewerStore((s) => s.hover);

  const known = useMemo(() => new Set(components.map((c) => c.id)), [components]);

  useEffect(() => {
    applyVisualState(model, { selectedId, hoveredId, transparent, explode });
    invalidate();
  }, [model, selectedId, hoveredId, transparent, explode, invalidate]);

  // Re-frame the camera once the explode slider settles, so separated parts stay in view.
  const bounds = useBounds();
  useEffect(() => {
    const t = setTimeout(() => bounds.refresh(model.root).clip().fit(), 250);
    return () => clearTimeout(t);
  }, [bounds, model, explode]);

  // Free cloned materials when the topic changes (geometry is owned by the glTF cache).
  useEffect(
    () => () => {
      model.meshes.forEach((m) => (m.object.material as { dispose?: () => void }).dispose?.());
    },
    [model],
  );

  const pick = (e: ThreeEvent<PointerEvent | MouseEvent>) => {
    const id = componentIdOf(e.object);
    return id && known.has(id) ? id : null;
  };

  return (
    <group>
      <primitive
        object={model.root}
        onClick={(e: ThreeEvent<MouseEvent>) => {
          if (e.delta > 6) return; // a drag to rotate, not a tap
          const id = pick(e);
          if (id) {
            e.stopPropagation();
            select(id);
          }
        }}
        onPointerOver={(e: ThreeEvent<PointerEvent>) => {
          const id = pick(e);
          if (id) {
            e.stopPropagation();
            hover(id);
            gl.domElement.style.cursor = 'pointer';
          }
        }}
        onPointerOut={() => {
          hover(null);
          gl.domElement.style.cursor = '';
        }}
      />
      {labels &&
        components.map((c) => {
          const p = model.componentCenters.get(c.id);
          if (!p) return null;
          return (
            <Html key={c.id} position={[p.x, p.y, p.z]} center zIndexRange={[20, 0]}>
              <button
                type="button"
                onClick={() => select(c.id)}
                className="whitespace-nowrap rounded-full border border-line bg-white/95 px-2 py-0.5 text-[11px] font-medium text-ink-900 shadow-card"
              >
                <span className="mr-1 inline-block size-2 rounded-full align-middle" style={{ background: c.color }} />
                {c.name}
              </button>
            </Html>
          );
        })}
    </group>
  );
}
