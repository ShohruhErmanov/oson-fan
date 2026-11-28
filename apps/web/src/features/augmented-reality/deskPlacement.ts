import * as THREE from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export type DeskState = 'loading' | 'searching' | 'target' | 'placed' | 'tracking-lost';

export function isHorizontalHit(matrix: ArrayLike<number>): boolean {
  // A hit pose's local Y axis is the surface normal. Reject walls and undersides.
  return matrix[5] >= 0.9;
}

export interface DeskPlacement {
  place: () => void;
  reposition: () => void;
}

export function startDeskPlacement(
  session: XRSession,
  src: string,
  onState: (state: DeskState) => void,
  onError: () => void,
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
  let model: THREE.Group | undefined;
  let hits: XRHitTestSource | undefined;
  let ended = false;
  let placed = false;
  let state: DeskState = 'loading';

  function update(next: DeskState) {
    if (state === next || ended) return;
    state = next;
    onState(next);
  }

  function release() {
    ended = true;
    try { hits?.cancel(); } catch { /* The browser also cancels sources when the session ends. */ }
    // Let Three restore its framebuffer and detach its XR handlers first.
    queueMicrotask(() => {
      renderer.xr.setAnimationLoop(null);
      renderer.setAnimationLoop(null);
      renderer.dispose();
      renderer.forceContextLoss();
      reticle.geometry.dispose();
      reticle.material.dispose();
      if (model) disposeModel(model);
      draco.dispose();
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
      if (ended) return;
      if (!source) throw Error('WebXR hit testing is unavailable');
      hits = source;

      // Use the XR frame loop only. The regular renderer loop has no hit-test frame.
      renderer.xr.setAnimationLoop((_time, frame) => {
        const space = renderer.xr.getReferenceSpace();
        reticle.visible = false;
        if (frame && space && model) {
          const pose = frame.getViewerPose(space);
          model.visible = placed && Boolean(pose);
          if (!pose) {
            update('tracking-lost');
          } else if (placed) {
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
      });

      const { scene: loadedModel } = await loader.loadAsync(src);
      if (ended) {
        disposeModel(loadedModel);
        return;
      }
      model = loadedModel;
      model.visible = false;
      scene.add(model);
      update('searching');
    } catch {
      if (!ended) onError();
    }
  })();

  return {
    place() {
      if (!model || !reticle.visible || ended) return;
      model.position.copy(reticle.position);
      model.position.y -= 0.002;
      model.visible = true;
      placed = true;
      reticle.visible = false;
      update('placed');
    },
    reposition() {
      if (!model || ended || !placed) return;
      placed = false;
      model.visible = false;
      update('searching');
    },
  };
}

function disposeModel(model: THREE.Group) {
  const resources = new Set<THREE.BufferGeometry | THREE.Material | THREE.Texture>();
  model.traverse((part) => {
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
  for (const resource of resources) resource.dispose();
}
