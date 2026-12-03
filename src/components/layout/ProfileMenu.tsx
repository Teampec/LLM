import { useEffect, useRef, useState } from 'react';
import { Bell, ChevronDown, LogOut, Settings, User } from 'lucide-react';
import { ROLE_LABELS } from '../../shared/navigation';
import type { UserProfile } from '../../shared/types';

interface ProfileMenuProps {
  user: UserProfile;
  onNavigate: (path: string) => void;
  onLogout: () => Promise<void>;
}

export function ProfileMenu({ user, onNavigate, onLogout }: ProfileMenuProps) {
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await onLogout();
    } finally {
      setSigningOut(false);
      setOpen(false);
    }
  };

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Account menu for ${user.fullName}`}
        className="flex h-10 items-center gap-2.5 rounded-lg border border-slate-200 bg-white pl-1.5 pr-3 text-left transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
      >
        <div className="h-7 w-7 shrink-0 overflow-hidden rounded-md bg-slate-200">
          <img
            src={user.avatarUrl}
            alt={user.fullName}
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
        </div>
        <div className="hidden md:block min-w-0">
          <p className="max-w-[140px] truncate text-xs font-semibold text-slate-900">
            {user.fullName}
          </p>
          <p className="max-w-[140px] truncate text-[11px] text-slate-500">
            {ROLE_LABELS[user.role]}
          </p>
        </div>
        <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="User profile actions"
          className="absolute right-0 z-40 mt-2 w-64 rounded-xl border border-slate-200 bg-white py-1.5 shadow-lg"
        >
          <div className="border-b border-slate-100 px-4 py-3">
            <p className="truncate text-sm font-semibold text-slate-900">{user.fullName}</p>
            <p className="truncate text-xs text-slate-500">{user.email}</p>
            <p className="mt-1.5 font-mono text-[11px] text-slate-500">
              {user.employeeOrRollCode} · {user.departmentCode}
            </p>
          </div>

          <div className="py-1">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onNavigate('/settings');
              }}
              className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 hover:text-slate-900"
            >
              <User className="h-4 w-4 text-slate-400" />
              <span>Profile & Preferences</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onNavigate('/notifications');
              }}
              className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 hover:text-slate-900"
            >
              <Bell className="h-4 w-4 text-slate-400" />
              <span>Notification Center</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onNavigate('/settings');
              }}
              className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 hover:text-slate-900"
            >
              <Settings className="h-4 w-4 text-slate-400" />
              <span>Portal Settings</span>
            </button>
          </div>

          <div className="border-t border-slate-100 pt-1">
            <button
              type="button"
              role="menuitem"
              disabled={signingOut}
              onClick={handleSignOut}
              className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
            >
              <LogOut className="h-4 w-4" />
              <span>{signingOut ? 'Signing out...' : 'Sign Out'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
