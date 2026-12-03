import {
  Activity,
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  CalendarRange,
  CheckSquare,
  ClipboardCheck,
  Code2,
  FileQuestion,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Settings,
  Trophy,
  User,
  Users,
  X,
} from 'lucide-react';
import type { NavItem, NavSection, UserProfile } from '../../shared/types';
import { ROLE_PORTAL_LABELS } from '../../shared/navigation';

const ICON_MAP: Record<NavItem['iconName'], React.ComponentType<{ className?: string }>> = {
  LayoutDashboard,
  Users,
  GraduationCap,
  CalendarRange,
  BookOpen,
  CheckSquare,
  Code2,
  FileQuestion,
  ClipboardCheck,
  Activity,
  BarChart3,
  Award,
  FileText,
  Trophy,
  User,
  Bell,
  Settings,
};

const SECTION_ORDER: NavSection[] = [
  'Overview',
  'Directory',
  'Academics',
  'Assessment',
  'Insights',
  'Community',
  'System',
];

interface SidebarProps {
  user: UserProfile;
  navItems: NavItem[];
  currentPath: string;
  unreadCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onNavigate: (path: string) => void;
}

export function Sidebar({
  user,
  navItems,
  currentPath,
  unreadCount,
  mobileOpen,
  onCloseMobile,
  onNavigate,
}: SidebarProps) {
  const handleSelect = (path: string) => {
    onNavigate(path);
    onCloseMobile();
  };

  const visibleItems = navItems.filter((item) => !item.hiddenInSidebar);

  const grouped = SECTION_ORDER.map((section) => ({
    section,
    items: visibleItems.filter((item) => item.section === section),
  })).filter((group) => group.items.length > 0);

  const renderNavButton = (item: NavItem) => {
    const Icon = ICON_MAP[item.iconName] ?? LayoutDashboard;
    const isActive =
      currentPath === item.path ||
      (item.path === '/faculty/exercises' && currentPath === '/faculty/programming-exams') ||
      (item.path === '/student/exercises' && currentPath === '/student/programming-exams');
    const showUnreadCount = item.moduleKey === 'notifications' && unreadCount > 0;

    return (
      <li key={item.id}>
        <button
          type="button"
          onClick={() => handleSelect(item.path)}
          aria-current={isActive ? 'page' : undefined}
          className={`group flex w-full items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors ${
            isActive
              ? 'bg-blue-50 text-blue-800'
              : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
          }`}
        >
          <span className="flex min-w-0 items-center gap-2.5">
            <Icon
              className={`h-4 w-4 shrink-0 ${
                isActive ? 'text-blue-700' : 'text-slate-400 group-hover:text-slate-600'
              }`}
            />
            <span className="truncate whitespace-nowrap">{item.label}</span>
          </span>
          {showUnreadCount && (
            <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-blue-700">
              {unreadCount}
            </span>
          )}
        </button>
      </li>
    );
  };

  const sidebarBody = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200">
      {/* Institutional Brand Header */}
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 px-5">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white">
              <Building2 className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-bold tracking-tight text-slate-900">
                CMS V1
              </p>
              <p className="truncate text-xs text-slate-500">
                {ROLE_PORTAL_LABELS[user.role]}
              </p>
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Department & Multi-College Context Bar */}
      <div className="border-b border-slate-100 px-5 py-3.5">
        <p className="truncate text-xs font-medium text-slate-900">{user.collegeName}</p>
        <p className="mt-0.5 truncate text-xs text-slate-500">
          Dept. of {user.departmentName} ({user.departmentCode})
        </p>
      </div>

      {/* Role-Based Navigation Links */}
      <nav aria-label="Portal navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {user.role === 'FACULTY' || user.role === 'STUDENT' ? (
          <div>
            <p className="px-3 text-[11px] font-semibold tracking-wide text-slate-400">
              {user.role === 'FACULTY' ? 'Faculty Workspace' : 'Student Workspace'}
            </p>
            <ul className="mt-1.5 space-y-0.5">{visibleItems.map(renderNavButton)}</ul>
          </div>
        ) : (
          grouped.map((group) => (
            <div key={group.section}>
              <p className="px-3 text-[11px] font-semibold tracking-wide text-slate-400">
                {group.section}
              </p>
              <ul className="mt-1.5 space-y-0.5">{group.items.map(renderNavButton)}</ul>
            </div>
          ))
        )}
      </nav>

      {/* Clean Footer Context */}
      <div className="shrink-0 border-t border-slate-200 px-5 py-3.5">
        <p className="text-xs font-medium text-slate-700">Single-Dept Mode · CSE</p>
        <p className="mt-0.5 text-[11px] text-slate-500">
          Development sample data active
        </p>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-[260px]">
        {sidebarBody}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Mobile navigation">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 w-[272px] max-w-[85vw]">{sidebarBody}</div>
        </div>
      )}
    </>
  );
}
