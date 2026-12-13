import { Bell, ArrowUpRight, CheckCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, send } from '../services/api';
import { Empty, ErrorState, Loading } from './common';
import { useState } from 'react';

interface Notification {
  id: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}
export function NotificationMenu() {
  const client = useQueryClient();
  const [error, setError] = useState<unknown>();
  const notifications = useQuery({
    queryKey: ['notifications'],
    queryFn: () => api<Notification[]>('/notifications'),
    retry: false,
    staleTime: 60000,
    refetchInterval: 60000,
  });
  const unread = notifications.data?.filter((n) => !n.isRead).length ?? 0;
  return (
    <details
      className="notification-menu"
      onKeyDown={(event) => {
        if (event.key === 'Escape') event.currentTarget.open = false;
      }}
    >
      <summary className="icon-button" aria-label="Notifications">
        <Bell size={18} />
        {unread > 0 && <span className="notification-dot" />}
      </summary>
      <div className="notification-popover">
        <div className="popover-heading">
          <h3>Notifications</h3>
          <span>{unread} unread</span>
        </div>
        {notifications.isPending ? (
          <Loading />
        ) : notifications.error ? (
          <ErrorState error={notifications.error} />
        ) : notifications.data?.length ? (
          notifications.data.slice(0, 4).map((n) => (
            <div className={'notification-preview' + (!n.isRead ? ' unread' : '')} key={n.id}>
              <Bell size={15} />
              <div>
                <strong>{n.title}</strong>
                <p>{n.message}</p>
                <small>{new Date(n.createdAt).toLocaleString()}</small>
              </div>
            </div>
          ))
        ) : (
          <Empty title="All caught up" text="Price alerts and updates will appear here." />
        )}
        <Link
          className="panel-bottom-link"
          to="/alerts"
          onClick={(event) => {
            event.currentTarget.closest('details')?.removeAttribute('open');
          }}
        >
          View all alerts <ArrowUpRight size={14} />
        </Link>
        {error !== undefined && <ErrorState error={error} />}
        {unread > 0 && (
          <button
            className="mark-read"
            onClick={async () => {
              try {
                setError(undefined);
                await Promise.all(
                  (notifications.data ?? [])
                    .filter((n) => !n.isRead)
                    .map((n) => send(`/notifications/${n.id}/read`, {}, 'PUT')),
                );
                await client.invalidateQueries({ queryKey: ['notifications'] });
              } catch (error) {
                setError(error);
              }
            }}
          >
            <CheckCheck size={15} />
            Mark all as read
          </button>
        )}
      </div>
    </details>
  );
}
