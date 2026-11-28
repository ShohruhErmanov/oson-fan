import { Navigate, Route, Routes, useLocation, useParams, useSearchParams } from 'react-router';
import { legacyMavzuToSlug } from '@osonfan/shared';
import { AppShell } from '@/components/layout/AppShell';
import { HomePage } from '@/features/subjects/HomePage';
import { SubjectPage } from '@/features/subjects/SubjectPage';
import { TopicPage } from '@/features/topics/TopicPage';
import { QrSheetPage } from '@/features/qr-codes/QrSheetPage';
import { ProgressPage } from '@/features/student/ProgressPage';
import { CreditsPage } from '@/features/credits/CreditsPage';
import { NotFoundPage } from './NotFoundPage';

/**
 * QR codes printed for the original app open `/?mavzu=N`. They must keep
 * opening the same topic, so they are redirected to the stable slug URL.
 */
function HomeOrLegacyRedirect() {
  const [params] = useSearchParams();
  const mavzu = params.get('mavzu');
  if (mavzu !== null) {
    const slug = legacyMavzuToSlug(mavzu);
    return <Navigate to={slug ? `/t/${slug}?src=qr` : '/'} replace />;
  }
  return <HomePage />;
}

function TopicAlias() {
  const { slug = '' } = useParams();
  const { search } = useLocation();
  return <Navigate to={`/t/${slug}${search}`} replace />;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<HomeOrLegacyRedirect />} />
        <Route path="fan/:subjectSlug" element={<SubjectPage />} />
        {/* Canonical QR target. Never change: printed codes depend on it. */}
        <Route path="t/:slug" element={<TopicPage />} />
        <Route path="topic/:slug" element={<TopicAlias />} />
        <Route path="qr" element={<QrSheetPage />} />
        <Route path="natijalarim" element={<ProgressPage />} />
        <Route path="mualliflar" element={<CreditsPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
