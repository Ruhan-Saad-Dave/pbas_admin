import { Suspense, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import AIBox from '../components/AIBox';
import MaintenanceControlBar from '../components/MaintenanceControlBar';
import { Loading } from '../components/LoadingState';
import { findNavMeta } from '../constants/nav';

export default function MainLayout() {
  const { pathname } = useLocation();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    return localStorage.getItem('sidebar_collapsed') === 'true';
  });

  const toggleSidebar = () => {
    setSidebarCollapsed(prev => {
      const next = !prev;
      localStorage.setItem('sidebar_collapsed', String(next));
      return next;
    });
  };

  const pageMeta = findNavMeta(pathname);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden' }}>
      <MaintenanceControlBar />
      <div style={{ display: 'flex', flex: 1, minHeight: 0, overflow: 'hidden' }}>
        <Sidebar collapsed={sidebarCollapsed} onToggle={toggleSidebar} />
        <main style={{ flex: 1, overflowY: 'auto', padding: '24px 32px 48px', scrollbarGutter: 'stable' }}>
          {pageMeta?.desc && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '9px 14px',
                marginBottom: 18,
                borderRadius: 10,
                background: 'rgba(59, 130, 246, 0.06)',
                border: '1px solid rgba(59, 130, 246, 0.16)',
                fontSize: 12.5,
                lineHeight: 1.4,
                color: 'var(--c-text-muted, #94a3b8)',
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  width: 20, height: 20, borderRadius: '50%', flexShrink: 0,
                  display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                  background: 'rgba(59, 130, 246, 0.14)', color: '#60a5fa',
                  fontSize: 11, fontWeight: 800,
                }}
              >
                i
              </span>
              <span>
                <strong style={{ color: 'var(--c-text, #e2e8f0)', fontWeight: 700 }}>
                  {pageMeta.section} / {pageMeta.label}:
                </strong>{' '}
                {pageMeta.desc}
              </span>
            </div>
          )}
          {/* key re-mounts the page on navigation, triggering fresh page-enter animations */}
          <Suspense fallback={<Loading />}>
            <div key={pathname}>
              <Outlet />
            </div>
          </Suspense>
        </main>
        <AIBox />
      </div>
    </div>
  );
}
