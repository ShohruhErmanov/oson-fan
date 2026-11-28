import { afterEach, expect, it, vi } from 'vitest';
import { Group, Matrix4, PerspectiveCamera } from 'three';
import { startDeskPlacement, type DeskState } from './deskPlacement';

const mock = vi.hoisted(() => ({
  animate: vi.fn(), render: vi.fn(), load: vi.fn(), dispose: vi.fn(),
}));

vi.mock('three', async (importOriginal) => ({
  ...await importOriginal<typeof import('three')>(),
  WebGLRenderer: class {
    xr = {
      enabled: false,
      setReferenceSpaceType() {},
      setSession: async () => {},
      getReferenceSpace: () => ({}),
      getCamera: () => ({ cameras: [new PerspectiveCamera()] }),
      setAnimationLoop: mock.animate,
    };
    setAnimationLoop() {}
    render = mock.render;
    dispose = mock.dispose;
    forceContextLoss() {}
  },
}));

vi.mock('three/addons/loaders/DRACOLoader.js', () => ({
  DRACOLoader: class { setDecoderPath() { return this; } dispose() {} },
}));

vi.mock('three/addons/loaders/GLTFLoader.js', () => ({
  GLTFLoader: class { setDRACOLoader() { return this; } parseAsync = mock.load; },
}));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it('rejects walls, places at the current surface coordinates and keeps the model there as hits change', async () => {
  const source = new Group();
  mock.load.mockResolvedValueOnce({ scene: source });
  vi.stubGlobal('fetch', vi.fn(async () => new Response(new Uint8Array([1]))));
  const cancel = vi.fn();
  const session = new EventTarget() as XRSession;
  session.requestReferenceSpace = vi.fn(async () => ({} as XRReferenceSpace));
  session.requestHitTestSource = vi.fn(async () => ({ cancel }));
  let state: DeskState = 'loading';
  const onError = vi.fn();
  const placement = startDeskPlacement(session, 'https://osonfan.uz/models/pyramid.glb', {
    id: 'pyramid', glb: '/models/pyramid.glb', scale: { min: 0.25, initial: 1, max: 3 }, components: [],
    rotation: true, explodable: false,
  }, (next) => { state = next; }, onError, vi.fn(), vi.fn());
  await vi.waitFor(() => expect(state).toBe('searching'));

  const nextFrame = mock.animate.mock.calls[0][0];
  const wall = new Matrix4().makeRotationZ(Math.PI / 2).setPosition(1, -0.5, -2);
  const desk = new Matrix4().makeTranslation(0.35, -0.45, -0.8);
  const other = new Matrix4().makeTranslation(0.9, -0.46, -1.25);
  const frame = (matrices: Matrix4[], tracking = true) => nextFrame(0, {
    getViewerPose: () => tracking ? {} : null,
    getHitTestResults: () => matrices.map(({ elements }) => ({
      getPose: () => ({ transform: { matrix: elements } }),
    })),
  });

  frame([wall]);
  placement.place();
  expect(state).toBe('searching');
  expect(placement.inspection()).toBeUndefined();

  frame([wall, desk]);
  expect(state).toBe('target');
  expect(placement.inspection()).toBeUndefined();
  frame([]);
  placement.place();
  expect(state).toBe('searching');

  frame([desk]);
  placement.place();
  frame([other]);
  expect(state).toBe('placed');
  expect(placement.inspection()?.model.anchor.visible).toBe(true);
  expect(placement.inspection()?.model.anchor.position.toArray()).toEqual([0.35, -0.45, -0.8]);

  frame([], false);
  expect(state).toBe('tracking-lost');
  expect(placement.inspection()).toBeUndefined();
  frame([]);
  expect(state).toBe('placed');
  expect(placement.inspection()?.model.anchor.visible).toBe(true);

  placement.reposition();
  frame([other]);
  placement.place();
  frame([other]);
  expect(placement.inspection()?.model.anchor.position.toArray()).toEqual([0.9, -0.46, -1.25]);

  session.dispatchEvent(new Event('end'));
  await vi.waitFor(() => expect(mock.dispose).toHaveBeenCalledOnce());
  expect(cancel).toHaveBeenCalledOnce();
  expect(onError).not.toHaveBeenCalled();
});

it('aborts a slow GLB request on exit and releases the hit source', async () => {
  const session = new EventTarget() as XRSession;
  const cancel = vi.fn();
  session.requestReferenceSpace = vi.fn(async () => ({} as XRReferenceSpace));
  session.requestHitTestSource = vi.fn(async () => ({ cancel }));
  let signal: AbortSignal | undefined;
  vi.stubGlobal('fetch', vi.fn((_url: string, init: { signal: AbortSignal }) => {
    signal = init.signal;
    return new Promise((_resolve, reject) => signal!.addEventListener('abort', () => reject(new Error('aborted'))));
  }));
  const fail = vi.fn();
  startDeskPlacement(session, 'https://osonfan.uz/models/pyramid.glb', {
    id: 'pyramid', glb: '/models/pyramid.glb', scale: { min: 0.25, initial: 1, max: 3 }, components: [],
    rotation: true, explodable: false,
  }, vi.fn(), fail, vi.fn(), vi.fn());
  await vi.waitFor(() => expect(signal).toBeDefined());
  session.dispatchEvent(new Event('end'));
  await vi.waitFor(() => expect(mock.dispose).toHaveBeenCalledOnce());
  expect(signal?.aborted).toBe(true);
  expect(cancel).toHaveBeenCalledOnce();
  expect(mock.load).not.toHaveBeenCalled();
  expect(fail).not.toHaveBeenCalled();
});
