import { useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck, ChevronRight } from 'lucide-react';
import { countUnreadNotifications } from '../../shared/navigation';
import type { NotificationItem } from '../../shared/types';

interface NotificationPopoverProps {
  notifications: NotificationItem[];
  onMarkRead: (id: string) => Promise<void>;
  onMarkAllRead: () => Promise<void>;
  onNavigate: (path: string) => void;
}

function formatRelativeDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function NotificationPopover({
  notifications,
  onMarkRead,
  onMarkAllRead,
  onNavigate,
}: NotificationPopoverProps) {
  const [open, setOpen] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const unreadCount = countUnreadNotifications(notifications);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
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

  const handleMarkAll = async () => {
    setMarkingAll(true);
    try {
      await onMarkAllRead();
    } finally {
      setMarkingAll(false);
    }
  };

  const handleOpenItem = async (item: NotificationItem) => {
    if (!item.read) {
      await onMarkRead(item.id);
    }
    setOpen(false);
    onNavigate(item.targetPath);
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={
          unreadCount > 0
            ? `Notifications, ${unreadCount} unread`
            : 'Notifications, no unread items'
        }
        className="relative flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
      >
        <Bell className="h-4 w-4 text-slate-600" />
        <span className="hidden sm:inline whitespace-nowrap">Alerts</span>
        {unreadCount > 0 && (
          <span className="font-mono text-xs font-semibold tabular-nums text-blue-700">
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Recent notifications"
          className="absolute right-0 z-40 mt-2 w-[340px] max-w-[90vw] rounded-xl border border-slate-200 bg-white shadow-lg"
        >
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Notifications</h2>
              <p className="text-xs text-slate-500 tabular-nums">
                {unreadCount} unread across your portal
              </p>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                disabled={markingAll}
                onClick={handleMarkAll}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-800 disabled:opacity-50"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="px-4 py-8 text-center text-sm text-slate-500">
                No notifications for this portal yet.
              </div>
            ) : (
              notifications.slice(0, 5).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleOpenItem(item)}
                  className={`block w-full px-4 py-3 text-left transition-colors hover:bg-slate-50 ${
                    item.read ? 'bg-white' : 'bg-blue-50/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span>
                      {item.category} · {formatRelativeDate(item.createdAt)}
                    </span>
                    {!item.read && (
                      <span className="font-medium text-blue-700">Unread</span>
                    )}
                  </div>
                  <p className="mt-1 text-sm font-medium text-slate-900 line-clamp-1">
                    {item.title}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600 line-clamp-2">
                    {item.message}
                  </p>
                </button>
              ))
            )}
          </div>

          <div className="border-t border-slate-200 px-4 py-2.5">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onNavigate('/notifications');
              }}
              className="flex w-full items-center justify-between text-xs font-medium text-slate-700 hover:text-blue-700"
            >
              <span>View all notifications</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
