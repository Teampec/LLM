import { useState } from 'react';
import { CheckCheck, ExternalLink } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { countUnreadNotifications } from '../../shared/navigation';
import { EmptyState } from '../common/StateViews';

export function NotificationsPage() {
  const {
    notifications,
    notificationsLoading,
    markNotificationRead,
    markAllNotificationsRead,
    navigate,
  } = useAuth();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);

  const unreadCount = countUnreadNotifications(notifications);
  const visibleItems =
    filter === 'unread' ? notifications.filter((n) => !n.read) : notifications;

  const handleMarkOne = async (id: string) => {
    setBusyId(id);
    try {
      await markNotificationRead(id);
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkAll = async () => {
    setMarkingAll(true);
    try {
      await markAllNotificationsRead();
    } finally {
      setMarkingAll(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-slate-500">System · Alerts &amp; Circulars</p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900">
            Notifications
          </h1>
          <p className="mt-1 text-sm text-slate-600 tabular-nums">
            {unreadCount} unread across {notifications.length} total portal notifications.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                filter === 'all'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All ({notifications.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('unread')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                filter === 'unread'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Unread ({unreadCount})
            </button>
          </div>

          {unreadCount > 0 && (
            <button
              type="button"
              disabled={markingAll}
              onClick={handleMarkAll}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Mark all as read
            </button>
          )}
        </div>
      </div>

      {notificationsLoading && notifications.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
          Loading notifications...
        </div>
      ) : visibleItems.length === 0 ? (
        <EmptyState
          title={filter === 'unread' ? 'All caught up' : 'No notifications found'}
          description={
            filter === 'unread'
              ? 'You have no unread alerts in your portal inbox.'
              : 'Department announcements and exam deadlines will appear here.'
          }
          actionLabel={filter === 'unread' ? 'Show all notifications' : undefined}
          onAction={filter === 'unread' ? () => setFilter('all') : undefined}
        />
      ) : (
        <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
          {visibleItems.map((item) => (
            <article
              key={item.id}
              className={`flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center ${
                item.read ? 'bg-white' : 'bg-blue-50/35'
              }`}
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="font-medium text-slate-700">{item.category}</span>
                  <span aria-hidden="true">·</span>
                  <time dateTime={item.createdAt}>
                    {new Date(item.createdAt).toLocaleString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </time>
                  {!item.read && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-blue-700">Unread</span>
                    </>
                  )}
                </div>

                <h2 className="mt-1.5 text-base font-semibold text-slate-900">
                  {item.title}
                </h2>
                <p className="mt-1 text-sm text-slate-600">{item.message}</p>
              </div>

              <div className="flex shrink-0 items-center gap-2.5">
                {!item.read && (
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => handleMarkOne(item.id)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
                  >
                    Mark read
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => navigate(item.targetPath)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
                >
                  Open Module
                  <ExternalLink className="h-3.5 w-3.5" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
