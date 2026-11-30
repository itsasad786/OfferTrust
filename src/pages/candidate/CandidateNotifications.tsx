import React, { useMemo, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { useWorkspaceNavigate } from '../../hooks/useWorkspaceNavigate';
import { useOfferTrust } from '../../store/offerTrustContext';
import { formatDateTime } from '../../utils/formatters';

export const CandidateNotifications: React.FC = () => {
  const { state, markNotificationRead, markAllNotificationsRead } = useOfferTrust();
  const navigate = useWorkspaceNavigate();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const items = useMemo(() => {
    return state.notifications.filter((n) => {
      if (n.targetRole !== 'candidate') return false;
      if (filter === 'unread' && n.read) return false;
      return true;
    });
  }, [state.notifications, filter]);

  return (
    <DashboardShell
      role="candidate"
      title="Notifications"
      subtitle="Stay updated on passport lookups, consent expirations, and offer attestations."
      actions={
        <Button
          variant="outline"
          size="sm"
          leftIcon={<CheckCheck className="h-4 w-4" />}
          onClick={() => markAllNotificationsRead('candidate')}
        >
          Mark all as read
        </Button>
      }
    >
      <div className="mb-4 flex gap-2">
        <button
          type="button"
          onClick={() => setFilter('all')}
          className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
            filter === 'all'
              ? 'border-blue-600 bg-blue-50 text-blue-700'
              : 'border-slate-200 bg-white text-slate-600'
          }`}
        >
          All
        </button>
        <button
          type="button"
          onClick={() => setFilter('unread')}
          className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
            filter === 'unread'
              ? 'border-blue-600 bg-blue-50 text-blue-700'
              : 'border-slate-200 bg-white text-slate-600'
          }`}
        >
          Unread
        </button>
      </div>

      <Card padding="none">
        {items.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            <Bell className="mx-auto mb-2 h-6 w-6 text-slate-300" />
            No notifications in this filter.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {items.map((n) => (
              <div
                key={n.id}
                className={`flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between ${
                  !n.read ? 'bg-blue-50/35' : ''
                }`}
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-slate-900">{n.title}</p>
                    {!n.read && <Badge tone="blue">Unread</Badge>}
                    <Badge tone="slate">{n.category}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">{n.message}</p>
                  <p className="mt-1 text-[11px] text-slate-400">{formatDateTime(n.timestamp)}</p>
                </div>
                <div className="flex shrink-0 gap-2">
                  {!n.read && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => markNotificationRead(n.id)}
                    >
                      Mark read
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      markNotificationRead(n.id);
                      navigate(n.linkTo);
                    }}
                  >
                    Inspect
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </DashboardShell>
  );
};
