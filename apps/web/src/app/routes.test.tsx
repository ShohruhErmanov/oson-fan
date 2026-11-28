import { TOPICS } from '@osonfan/shared';
import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import { AppRoutes } from './routes';
import { renderAt } from '@/test/render';

// WebGL is not available in jsdom; the lesson must still render around the viewer.
vi.mock('@/features/viewer-3d/Viewer3D', () => ({
  default: ({ topic }: { topic: { title: string } }) => <div data-testid="viewer">3D: {topic.title}</div>,
}));

describe('QR routing', () => {
  it('opens the exact topic from a QR URL without login', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 204 }));
    const { unmount } = renderAt('/t/odam-yuragi?src=qr', <AppRoutes />);
    await waitFor(() => expect(fetch).toHaveBeenCalledExactlyOnceWith('/api/v1/qr-scans/odam-yuragi', expect.objectContaining({
      method: 'POST', credentials: 'omit',
    })));
    unmount();
    fetch.mockClear();
    renderAt('/t/odam-yuragi', <AppRoutes />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Odam Yuragining 4 Kamerali Tuzilishi' })).toBeInTheDocument();
    expect(await screen.findByTestId('viewer')).toHaveTextContent('Odam Yuragining');
    expect(screen.getByText('Tezkor bilim sinovi')).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
    fetch.mockRestore();
  });

  it('redirects legacy QR links (?mavzu=N) to the same topic as the original app', async () => {
    renderAt('/?mavzu=12', <AppRoutes />);
    expect(await screen.findByRole('heading', { level: 1, name: /Suv \(H₂O\) Molekulasining/ })).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('/t/suv-molekulasi?src=qr');
  });

  it('sends invalid legacy links to the home page', async () => {
    renderAt('/?mavzu=999', <AppRoutes />);
    expect(await screen.findByRole('heading', { level: 1, name: /Murakkab mavzular/ })).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/$/);
  });

  it('supports the /topic/:slug alias', async () => {
    renderAt('/topic/piramida', <AppRoutes />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Muntazam To‘rtburchakli Piramida' })).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('/t/piramida');
  });

  it('shows a helpful 404 for unknown topics instead of crashing', async () => {
    renderAt('/t/mavjud-emas', <AppRoutes />);
    expect(await screen.findByText(/Bunday mavzu topilmadi/)).toBeInTheDocument();
  });

  it('lists all 20 topics on the home page', async () => {
    renderAt('/', <AppRoutes />);
    expect(await screen.findByRole('button', { name: /Barchasi\s*20/ })).toBeInTheDocument();
    expect(screen.getAllByRole('link').filter((a) => a.getAttribute('href')?.startsWith('/t/'))).toHaveLength(20);
  });

  it('lists third-party model credits on /mualliflar', async () => {
    renderAt('/mualliflar', <AppRoutes />);
    expect(await screen.findByRole('heading', { name: 'Mualliflar va manbalar' })).toBeInTheDocument();
    expect(screen.getAllByText(/NASA/).length).toBeGreaterThan(0);
  });
});

describe('Topic AR entry point', () => {
  it.each(TOPICS)('exposes one AR action for $slug independently of the 3D viewer', async ({ slug, title }) => {
    renderAt(`/t/${slug}`, <AppRoutes />);
    await screen.findByRole('heading', { level: 1, name: title });
    const button = await screen.findByRole('button', { name: 'Kamera orqali partaga joylashtirish (AR)' });
    expect(button).toHaveTextContent(/AR/);
    expect(await screen.findByTestId('viewer')).not.toContainElement(button);
  });
});
