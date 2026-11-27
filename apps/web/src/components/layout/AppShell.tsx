import { NavLink, Link, Outlet } from 'react-router';
import { BookOpen, QrCode, Trophy } from 'lucide-react';
import { cn } from '@/lib/utils';

const nav = [
  { to: '/', label: 'Mavzular', icon: BookOpen, end: true },
  { to: '/natijalarim', label: 'Natijalarim', icon: Trophy, end: false },
  { to: '/qr', label: 'QR kodlar', icon: QrCode, end: false },
];

export function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2 font-semibold tracking-tight text-ink-950" aria-label="OSON FAN — bosh sahifa">
      <img src="/favicon.svg" alt="" className="size-7" />
      <span>OSON FAN</span>
    </Link>
  );
}

export function AppShell() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="no-print sticky top-0 z-30 border-b border-line bg-surface/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4">
          <Logo />
          <nav aria-label="Asosiy menyu" className="flex items-center gap-1">
            {nav.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  cn(
                    'inline-flex h-9 items-center gap-2 rounded-lg px-2.5 text-sm font-medium text-ink-700 hover:bg-ink-950/5 sm:px-3',
                    isActive && 'bg-brand-50 text-brand-700 hover:bg-brand-50',
                  )
                }
              >
                <Icon className="size-4" aria-hidden />
                <span className="hidden sm:inline">{label}</span>
                <span className="sr-only sm:hidden">{label}</span>
              </NavLink>
            ))}
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="no-print border-t border-line bg-surface">
        <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-6 text-sm text-ink-500 sm:flex-row sm:items-center sm:justify-between">
          <p>OSON FAN — 3D va AR asosidagi interaktiv ta’lim platformasi</p>
          <p>
            Sayxunobod tumani, 23-maktab · «Raqamli avlod qizlari» tanlovi uchun ishlab chiqilgan ·{' '}
            <Link to="/mualliflar" className="underline hover:text-ink-900">
              Mualliflar va manbalar
            </Link>
          </p>
        </div>
      </footer>
    </div>
  );
}
