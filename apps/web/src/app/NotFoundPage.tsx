import { Link } from 'react-router';
import { buttonVariants } from '@/components/ui/button';

export function NotFoundPage({ message = 'Sahifa topilmadi.' }: { message?: string }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-4 py-20 text-center">
      <p className="text-sm font-semibold text-brand-600">404</p>
      <h1 className="mt-2 text-2xl font-semibold">Topilmadi</h1>
      <p className="mt-2 text-ink-700">{message}</p>
      <Link to="/" className={buttonVariants({ className: 'mt-6' })}>
        Barcha mavzular
      </Link>
    </div>
  );
}
