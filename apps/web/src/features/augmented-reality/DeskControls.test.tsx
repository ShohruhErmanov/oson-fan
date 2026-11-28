import { fireEvent, render } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { createRef } from 'react';
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, PerspectiveCamera } from 'three';
import { DeskControls, type DeskControlHandle } from './DeskControls';
import { createDeskModel } from './deskModel';
import type { ArModel } from './arModel';

it('inspects real tagged components and resets WebXR controls', () => {
  const config: ArModel = {
    id: 'heart', glb: '/models/heart.glb', scale: { min: 0.25, initial: 1, max: 1.1 },
    rotation: true, explodable: false,
    components: [
      { id: 'aorta', name: 'Aorta', description: 'Darsdagi izoh', color: '#ff0000' },
      { id: 'right', name: 'O‘ng qism', description: null, color: '#0000ff' },
    ],
  };
  const source = new Group();
  for (const { id } of config.components) {
    const mesh = new Mesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial());
    mesh.name = `cmp__${id}`;
    source.add(mesh);
  }
  const model = createDeskModel(source, config, true);
  const camera = new PerspectiveCamera();
  const { getByRole, queryByText } = render(
    <DeskControls ref={createRef<DeskControlHandle>()} enabled config={config} parts={model.parts} explodable={model.mayExplode} inspection={() => ({ model, camera })} />,
  );
  expect(queryByText('Qismlarni ajratish')).not.toBeInTheDocument();
  fireEvent.click(getByRole('button', { name: 'Modelni kattalashtirish' }));
  expect(getByRole('status', { name: 'Model o‘lchami' })).toHaveTextContent('110%');
  expect(getByRole('button', { name: 'Modelni kattalashtirish' })).toBeDisabled();
  fireEvent.click(getByRole('button', { name: 'O‘ngga aylantirish' }));
  model.update(0.016);
  expect(model.anchor.rotation.y).toBeCloseTo(Math.PI / 6);
  fireEvent.click(getByRole('button', { name: 'Ma’lumot' }));
  expect(getByRole('heading', { name: 'Aorta' })).toBeInTheDocument();
  expect(queryByText('Darsdagi izoh')).toBeInTheDocument();
  fireEvent.click(getByRole('button', { name: 'Keyingi' }));
  expect(getByRole('heading', { name: 'O‘ng qism' })).toBeInTheDocument();
  expect(queryByText('Bu qism uchun izoh hali qo‘shilmagan.')).toBeInTheDocument();
  const reset = vi.spyOn(model, 'reset');
  fireEvent.click(getByRole('button', { name: 'Modelni tiklash' }));
  expect(reset).toHaveBeenCalledOnce();
  expect(queryByText('Darsdagi izoh')).not.toBeInTheDocument();
  expect(getByRole('status', { name: 'Model o‘lchami' })).toHaveTextContent('100%');
});
