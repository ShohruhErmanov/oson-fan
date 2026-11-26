import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { absoluteModelUrl, detectArSupport, isAndroid, isIOS } from './arSupport';
import { ArButton } from './ArButton';

describe('AR capability detection', () => {
  it('reports no AR on a desktop browser without WebXR', async () => {
    expect(await detectArSupport()).toMatchObject({ webxr: false, quickLook: false, any: false });
  });

  it('recognises iOS and Android user agents', () => {
    expect(isIOS('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)', 5)).toBe(true);
    expect(isIOS('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5)).toBe(true); // iPadOS
    expect(isIOS('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0)).toBe(false);
    expect(isAndroid('Mozilla/5.0 (Linux; Android 14; SM-A145F)')).toBe(true);
  });

  it('builds absolute model URLs and refuses blob/data URLs', () => {
    expect(absoluteModelUrl('/models/heart.glb', 'https://osonfan.uz')).toBe('https://osonfan.uz/models/heart.glb');
    expect(absoluteModelUrl('blob:https://osonfan.uz/123')).toBeNull();
    expect(absoluteModelUrl('data:model/gltf-binary;base64,AA')).toBeNull();
  });
});

describe('ArButton fallback', () => {
  it('explains how to continue on a phone when AR is unavailable (3D lesson stays usable)', async () => {
    const user = userEvent.setup();
    render(<ArButton slug="odam-yuragi" title="Odam yuragi" modelUrl="/models/heart.glb" />);
    const btn = await screen.findByRole('button', { name: /AR/ });
    await screen.findByText('Partada ko‘rish (AR)');
    expect(btn).toBeEnabled();
    await user.click(btn);
    expect(await screen.findByText(/Bu qurilmada to‘ldirilgan reallik \(AR\) mavjud emas/)).toBeInTheDocument();
  });
});
