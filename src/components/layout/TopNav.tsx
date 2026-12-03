import { ChevronRight, Menu } from 'lucide-react';
import { getBreadcrumbs } from '../../shared/navigation';
import type { AcademicTerm, NotificationItem, UserProfile } from '../../shared/types';
import { NotificationPopover } from './NotificationPopover';
import { ProfileMenu } from './ProfileMenu';

interface TopNavProps {
  user: UserProfile;
  currentPath: string;
  activeTerm: AcademicTerm | null;
  notifications: NotificationItem[];
  onOpenMobileNav: () => void;
  onNavigate: (path: string) => void;
  onMarkNotificationRead: (id: string) => Promise<void>;
  onMarkAllNotificationsRead: () => Promise<void>;
  onLogout: () => Promise<void>;
}

export function TopNav({
  user,
  currentPath,
  activeTerm,
  notifications,
  onOpenMobileNav,
  onNavigate,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  onLogout,
}: TopNavProps) {
  const breadcrumbs = getBreadcrumbs(currentPath, user.role);

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
      {/* Left Zone: Mobile Toggle + Breadcrumb Trail */}
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileNav}
          aria-label="Open navigation menu"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>

        <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-sm">
          {breadcrumbs.map((crumb, index) => {
            const isLast = index === breadcrumbs.length - 1;
            return (
              <div
                key={`${crumb.label}-${index}`}
                className={`min-w-0 items-center gap-1.5 ${
                  isLast ? 'flex' : 'hidden sm:flex'
                }`}
              >
                {index > 0 && (
                  <ChevronRight className="hidden h-3.5 w-3.5 shrink-0 text-slate-400 sm:block" />
                )}
                {crumb.path && !isLast ? (
                  <button
                    type="button"
                    onClick={() => onNavigate(crumb.path!)}
                    className="whitespace-nowrap text-slate-500 transition-colors hover:text-slate-900"
                  >
                    {crumb.label}
                  </button>
                ) : (
                  <span
                    className={`truncate whitespace-nowrap ${
                      isLast ? 'font-semibold text-slate-900' : 'text-slate-500'
                    }`}
                  >
                    {crumb.label}
                  </span>
                )}
              </div>
            );
          })}
        </nav>
      </div>

      {/* Right Zone: Term Context + Alerts + Profile */}
      <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
        {activeTerm && (
          <span className="hidden xl:inline-block whitespace-nowrap text-xs text-slate-500 tabular-nums">
            AY {activeTerm.academicYear} · {activeTerm.semesterName}
          </span>
        )}
        <NotificationPopover
          notifications={notifications}
          onMarkRead={onMarkNotificationRead}
          onMarkAllRead={onMarkAllNotificationsRead}
          onNavigate={onNavigate}
        />
        <ProfileMenu user={user} onNavigate={onNavigate} onLogout={onLogout} />
      </div>
    </header>
  );
}
