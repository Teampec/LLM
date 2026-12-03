import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { countUnreadNotifications } from '../../shared/navigation';
import { Sidebar } from './Sidebar';
import { TopNav } from './TopNav';

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    user,
    allowedNavigation,
    activeTerm,
    notifications,
    currentPath,
    navigate,
    markNotificationRead,
    markAllNotificationsRead,
    logout,
  } = useAuth();

  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  if (!user) return null;

  const unreadCount = countUnreadNotifications(notifications);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Sidebar
        user={user}
        navItems={allowedNavigation}
        currentPath={currentPath}
        unreadCount={unreadCount}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
        onNavigate={navigate}
      />

      <div className="flex min-h-screen flex-col lg:pl-[260px]">
        <TopNav
          user={user}
          currentPath={currentPath}
          activeTerm={activeTerm}
          notifications={notifications}
          onOpenMobileNav={() => setMobileNavOpen(true)}
          onNavigate={navigate}
          onMarkNotificationRead={markNotificationRead}
          onMarkAllNotificationsRead={markAllNotificationsRead}
          onLogout={logout}
        />

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-[1320px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
