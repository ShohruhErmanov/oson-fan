import { expect, it, vi } from 'vitest';
import { Group, Matrix4 } from 'three';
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
  GLTFLoader: class { setDRACOLoader() { return this; } loadAsync = mock.load; },
}));

it('rejects walls, places at the current surface coordinates and keeps the model there as hits change', async () => {
  const model = new Group();
  mock.load.mockResolvedValueOnce({ scene: model });
  const cancel = vi.fn();
  const session = new EventTarget() as XRSession;
  session.requestReferenceSpace = vi.fn(async () => ({} as XRReferenceSpace));
  session.requestHitTestSource = vi.fn(async () => ({ cancel }));
  let state: DeskState = 'loading';
  const onError = vi.fn();
  const placement = startDeskPlacement(session, '/models/pyramid.glb', (next) => { state = next; }, onError);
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
  expect(model.visible).toBe(false);

  frame([wall, desk]);
  expect(state).toBe('target');
  expect(model.visible).toBe(false);
  frame([]);
  placement.place();
  expect(state).toBe('searching');

  frame([desk]);
  placement.place();
  frame([other]);
  expect(state).toBe('placed');
  expect(model.visible).toBe(true);
  expect(model.position.toArray()).toEqual([0.35, -0.45, -0.8]);

  frame([], false);
  expect(state).toBe('tracking-lost');
  expect(model.visible).toBe(false);
  frame([]);
  expect(state).toBe('placed');
  expect(model.visible).toBe(true);

  placement.reposition();
  frame([other]);
  placement.place();
  expect(model.position.toArray()).toEqual([0.9, -0.46, -1.25]);

  session.dispatchEvent(new Event('end'));
  await vi.waitFor(() => expect(mock.dispose).toHaveBeenCalledOnce());
  expect(cancel).toHaveBeenCalledOnce();
  expect(onError).not.toHaveBeenCalled();
});
