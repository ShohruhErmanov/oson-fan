import * as THREE from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createDeskModel } from './deskModel';
import type { ArModel } from './arModel';

export interface DeskFrame {
  model: ReturnType<typeof createDeskModel>;
  camera: THREE.PerspectiveCamera;
}

export type DeskState = 'loading' | 'searching' | 'target' | 'placed' | 'tracking-lost';

export function isHorizontalHit(matrix: ArrayLike<number>): boolean {
  // A hit pose's local Y axis is the surface normal. Reject walls and undersides.
  return matrix[5] >= 0.9;
}

export interface DeskPlacement {
  place: () => void;
  reposition: () => void;
  inspection: () => DeskFrame | undefined;
}

export function startDeskPlacement(
  session: XRSession,
  src: string,
  config: ArModel,
  onState: (state: DeskState) => void,
  onError: () => void,
  onReady: (parts: ArModel['components'], explodable: boolean) => void,
  onFrame: (frame: DeskFrame | undefined) => void,
  onProgress?: (percent: number) => void,
): DeskPlacement {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.xr.enabled = true;
  renderer.xr.setReferenceSpaceType('local');
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x888888, 2));
  const keyLight = new THREE.DirectionalLight(0xffffff, 2);
  keyLight.position.set(1, 3, 2);
  scene.add(keyLight);
  const camera = new THREE.PerspectiveCamera(60, 1, 0.01, 20);
  const reticle = new THREE.Mesh(
    new THREE.RingGeometry(0.036, 0.044, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x4ade80, side: THREE.DoubleSide }),
  );
  reticle.visible = false;
  scene.add(reticle);

  const draco = new DRACOLoader().setDecoderPath('/draco/');
  const loader = new GLTFLoader().setDRACOLoader(draco);
  const request = new AbortController();
  let sourceModel: THREE.Group | undefined;
  let model: ReturnType<typeof createDeskModel> | undefined;
  let inspection: DeskFrame | undefined;
  let eye: THREE.PerspectiveCamera | undefined;
  let lastTime: number | undefined;
  let hits: XRHitTestSource | undefined;
  let ended = false;
  let decoding = false;
  let placed = false;
  let state: DeskState = 'loading';

  function update(next: DeskState) {
    if (state === next || ended) return;
    state = next;
    onState(next);
  }

  function release() {
    ended = true;
    inspection = undefined;
    request.abort();
    try { hits?.cancel(); } catch { /* The browser also cancels sources when the session ends. */ }
    // Let Three restore its framebuffer and detach its XR handlers first.
    queueMicrotask(() => {
      renderer.xr.setAnimationLoop(null);
      renderer.setAnimationLoop(null);
      renderer.dispose();
      renderer.forceContextLoss();
      reticle.geometry.dispose();
      reticle.material.dispose();
      disposeModels(sourceModel, model?.root);
      if (!decoding) draco.dispose();
    });
  }

  session.addEventListener('end', release, { once: true });

  void (async () => {
    try {
      await renderer.xr.setSession(session);
      if (ended) return;
      const viewer = await session.requestReferenceSpace('viewer');
      if (ended) return;
      const source = await session.requestHitTestSource?.({ space: viewer });
      if (ended) { source?.cancel(); return; }
      if (!source) throw Error('WebXR hit testing is unavailable');
      hits = source;

      // Use the XR frame loop only. The regular renderer loop has no hit-test frame.
      renderer.xr.setAnimationLoop((time, frame) => {
        if (ended) return;
        inspection = undefined;
        const delta = Math.min(0.05, (time - (lastTime ?? time)) / 1000);
        lastTime = time;
        const space = renderer.xr.getReferenceSpace();
        reticle.visible = false;
        if (frame && space && model) {
          const pose = frame.getViewerPose(space);
          model.anchor.visible = placed && Boolean(pose);
          if (!pose) {
            update('tracking-lost');
          } else if (placed) {
            model.update(delta);
            update('placed');
          } else {
            for (const hit of frame.getHitTestResults(source)) {
              const matrix = hit.getPose(space)?.transform.matrix;
              if (!matrix || !isHorizontalHit(matrix)) continue;
              reticle.position.set(matrix[12], matrix[13] + 0.002, matrix[14]);
              reticle.visible = true;
              break;
            }
            update(reticle.visible ? 'target' : 'searching');
          }
        }
        renderer.render(scene, camera);
        eye = renderer.xr.getCamera().cameras[0];
        if (model?.anchor.visible && eye) inspection = { model, camera: eye };
        onFrame(inspection);
      });

      const response = await fetch(src, { signal: request.signal });
      if (!response.ok) throw new Error('AR model unavailable');
      const bytes = await readGlb(response, onProgress);
      if (ended) return;
      decoding = true;
      const { scene: loadedModel } = await loader.parseAsync(bytes, new URL('.', src).href).finally(() => {
        decoding = false;
        if (ended) draco.dispose();
      });
      if (ended) {
        disposeModels(loadedModel);
        return;
      }
      sourceModel = loadedModel;
      model = createDeskModel(loadedModel, config, window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      model.anchor.visible = false;
      scene.add(model.anchor);
      onReady(model.parts, model.mayExplode);
      update('searching');
    } catch {
      if (!ended) onError();
    }
  })();

  return {
    inspection: () => inspection,
    place() {
      if (!model || !reticle.visible || ended) return;
      model.anchor.position.copy(reticle.position);
      model.anchor.position.y -= 0.002;
      model.anchor.visible = true;
      placed = true;
      if (eye) inspection = { model, camera: eye };
      reticle.visible = false;
      update('placed');
    },
    reposition() {
      if (!model || ended || !placed) return;
      placed = false;
      inspection = undefined;
      model.anchor.visible = false;
      update('searching');
    },
  };
}

async function readGlb(response: Response, onProgress?: (percent: number) => void) {
  const size = Number(response.headers.get('content-length'));
  if (!onProgress || !response.body || !size || size > 32 * 1024 * 1024 || response.headers.has('content-encoding')) {
    return response.arrayBuffer();
  }
  const reader = response.body.getReader();
  const buffer = new Uint8Array(size);
  let offset = 0;
  let progress = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer.set(value, offset);
      offset += value.length;
      const next = Math.floor(offset / size * 20) * 5;
      if (next !== progress) onProgress(progress = next);
    }
    if (offset !== size) throw new Error('Model download incomplete');
    return buffer.buffer;
  } finally {
    await reader.cancel().catch(() => {});
  }
}

function disposeModels(...models: (THREE.Object3D | undefined)[]) {
  const resources = new Set<THREE.BufferGeometry | THREE.Material | THREE.Texture>();
  for (const model of models) model?.traverse((part) => {
    if (!(part instanceof THREE.Mesh)) return;
    resources.add(part.geometry);
    const materials: THREE.Material[] = Array.isArray(part.material) ? part.material : [part.material];
    for (const material of materials) {
      resources.add(material);
      for (const value of Object.values(material)) {
        if (value instanceof THREE.Texture) resources.add(value);
      }
    }
  });
  const images = new Set<ImageBitmap>();
  for (const resource of resources) {
    if (resource instanceof THREE.Texture && typeof ImageBitmap !== 'undefined' && resource.source.data instanceof ImageBitmap) {
      images.add(resource.source.data);
    }
    resource.dispose();
  }
  for (const image of images) image.close();
}
