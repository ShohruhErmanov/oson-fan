import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { applyNetPose, buildNet, disposeObject } from './procedural/nets';
import type { ModelType } from './procedural/generators';
import { useViewerStore } from './viewerStore';

/** Animated unfolding of a solid into its net. Rendered by the shared viewer canvas. */
export function NetScene({ type }: { type: ModelType }) {
  const net = useMemo(() => buildNet(type), [type]);
  const progress = useRef(0);
  const target = useViewerStore((s) => s.netTarget);
  const invalidate = useThree((s) => s.invalidate);

  // frameloop is 'demand': wake the render loop whenever the target changes.
  useEffect(() => invalidate(), [target, invalidate]);

  useEffect(() => {
    if (!net) return;
    progress.current = 0;
    applyNetPose(net, 0);
    return () => disposeObject(net.root);
  }, [net]);

  useFrame((state, delta) => {
    if (!net) return;
    const diff = target - progress.current;
    if (Math.abs(diff) < 0.001) return;
    progress.current += diff * Math.min(1, delta * 6);
    if (Math.abs(target - progress.current) < 0.001) progress.current = target;
    applyNetPose(net, progress.current);
    state.invalidate();
  });

  if (!net) return null;
  return <primitive object={net.root} />;
}
