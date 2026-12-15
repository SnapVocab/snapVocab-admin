import React, { useState, lazy, Suspense, useEffect, useRef } from 'react';
import { AdminLayout } from './components/layout/AdminLayout';
import { Loader2 } from 'lucide-react';
import { AuthProvider } from './domains/auth/use-auth';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { matchRoute } from './components/layout/nav';
import { navigate, setLeaveGuard, usePathname } from './lib/router';

// Code-split all feature pages with React.lazy
const DashboardPage = lazy(() => import('./features/dashboard/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const DictionaryPage = lazy(() => import('./features/admin-dictionary/DictionaryPage').then((m) => ({ default: m.DictionaryPage })));
const TopicsPage = lazy(() => import('./features/admin-topics/TopicsPage').then((m) => ({ default: m.TopicsPage })));
const TemplatesPage = lazy(() => import('./features/admin-templates/TemplatesPage').then((m) => ({ default: m.TemplatesPage })));
const ShopEconomyPage = lazy(() => import('./features/shop/ShopEconomyPage').then((m) => ({ default: m.ShopEconomyPage })));
const AdminMissionsPage = lazy(() => import('./features/admin-missions/AdminMissionsPage').then((m) => ({ default: m.AdminMissionsPage })));
// Opt-in P1: the inline flag lets production builds omit the module until staging acceptance.
const AdminBadgesPage = import.meta.env.VITE_ADMIN_BADGES_ENABLED === 'true'
  ? lazy(() => import('./features/admin-badges/AdminBadgesPage').then((m) => ({ default: m.AdminBadgesPage })))
  : null;
const LeaderboardPage = lazy(() => import('./features/admin-leaderboard/LeaderboardPage').then((m) => ({ default: m.LeaderboardPage })));
const NotificationsPage = lazy(() => import('./features/admin-notifications/NotificationsPage').then((m) => ({ default: m.NotificationsPage })));
const LearnersPage = lazy(() => import('./features/admin-learners/LearnersPage').then((m) => ({ default: m.LearnersPage })));
const ActivityLogPage = lazy(() => import('./features/activity-log/ActivityLogPage').then((m) => ({ default: m.ActivityLogPage })));
const AiProvidersPage = lazy(() => import('./features/admin-ai-providers/AiProvidersPage').then((m) => ({ default: m.AiProvidersPage })));

const LEAVE_MESSAGE = 'Trang hiện tại có thay đổi chưa lưu hoặc thao tác đang xử lý. Rời trang sẽ mất nội dung đang nhập. Tiếp tục?';

function PageLoadingFallback() {
  return (
    <div className="h-full w-full flex flex-col items-center justify-center p-8 text-center text-text-muted" role="status" aria-label="Đang tải màn hình">
      <Loader2 size={28} aria-hidden="true" className="animate-spin text-primary-dark mb-3 motion-reduce:animate-none" />
      <span className="text-xs font-semibold">Đang tải…</span>
    </div>
  );
}

export function AdminWorkspace() {
  const pathname = usePathname();
  const { item, rest } = matchRoute(pathname);
  // Set by pages with editors (Missions, Shop, Badges, Mẫu thẻ): unsaved edits or a write in flight.
  const [pageDirty, setPageDirty] = useState(false);
  const dirtyRef = useRef(pageDirty);
  useEffect(() => {
    dirtyRef.current = pageDirty;
  }, [pageDirty]);
  // Browser back/forward asks too.
  useEffect(() => {
    setLeaveGuard(() => !dirtyRef.current || window.confirm(LEAVE_MESSAGE));
    return () => setLeaveGuard(null);
  }, []);

  const go = (path: string) => {
    if (path === pathname) return;
    if (pageDirty && !window.confirm(LEAVE_MESSAGE)) return;
    setPageDirty(false);
    navigate(path);
  };

  const renderCurrentView = () => {
    switch (item.id) {
      case 'missions': return <AdminMissionsPage onDirtyChange={setPageDirty} sub={rest[0]} />;
      case 'shop': return <ShopEconomyPage onDirtyChange={setPageDirty} sub={rest[0]} />;
      case 'badges': return AdminBadgesPage ? <AdminBadgesPage sub={rest[0]} onDirtyChange={setPageDirty} /> : null;
      case 'leaderboard': return <LeaderboardPage />;
      case 'notifications': return <NotificationsPage onDirtyChange={setPageDirty} />;
      case 'learners': return <LearnersPage sub={rest[0]} />;
      case 'dictionary': return <DictionaryPage rest={rest} />;
      case 'topics': return <TopicsPage rest={rest} />;
      case 'templates': return <TemplatesPage sub={rest[0]} onDirtyChange={setPageDirty} />;
      case 'ai-providers': return <AiProvidersPage />;
      // Keyed by path: opening another object's history starts from fresh filters.
      case 'activity-log': return <ActivityLogPage key={rest.join('/')} rest={rest} />;
      default: return <DashboardPage />;
    }
  };

  return (
    <AdminLayout activePath={item.path} onNavigate={go}>
      <Suspense fallback={<PageLoadingFallback />}>{renderCurrentView()}</Suspense>
    </AdminLayout>
  );
}

export function App() {
  return (
    <AuthProvider>
      <ProtectedRoute>
        <AdminWorkspace />
      </ProtectedRoute>
    </AuthProvider>
  );
}

export default App;
