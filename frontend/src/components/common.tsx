import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowUpRight, Database, RefreshCw, Search } from 'lucide-react';
import { api } from '../services/api';
import type { Quote } from '../types';
import { useState } from 'react';
export const money = (n: number | string | undefined) =>
  n === undefined
    ? '—'
    : new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        maximumFractionDigits: 2,
      }).format(Number(n));
export function Change({ value }: { value: number }) {
  return (
    <span className={value >= 0 ? 'positive' : 'negative'}>
      {value >= 0 ? '+' : ''}
      {value.toFixed(2)}%
    </span>
  );
}
export function Empty({
  title = 'Nothing here yet',
  text = 'Your saved information will appear here.',
}: {
  title?: string;
  text?: string;
}) {
  return (
    <div className="empty">
      <Database size={28} />
      <h3>{title}</h3>
      <p>{text}</p>
    </div>
  );
}
export function ErrorState({ error, retry }: { error: unknown; retry?: () => void }) {
  return (
    <div className="error-state" role="alert">
      <AlertCircle size={19} />
      <div>
        <strong>Unable to load this information</strong>
        <p>{error instanceof Error ? error.message : 'Something went wrong.'}</p>
      </div>
      {retry && (
        <button className="icon-button" aria-label="Retry" onClick={retry}>
          <RefreshCw size={16} />
        </button>
      )}
    </div>
  );
}
export function Loading() {
  return <div className="skeleton" aria-label="Loading information" />;
}
export function Panel({
  title,
  sub,
  children,
  action,
  className = '',
}: {
  title: string;
  sub?: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={'panel ' + className}>
      <div className="panel-heading">
        <div>
          <h2>{title}</h2>
          {sub && <p>{sub}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
export function StockTable({ quotes }: { quotes: Quote[] }) {
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>Company / Symbol</th>
            <th>Last price</th>
            <th>Change</th>
            <th>Day high</th>
            <th>As of</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {quotes.map((q) => (
            <tr key={q.symbol}>
              <td>
                <Link className="symbol-cell" to={'/stocks/' + q.symbol}>
                  <span className="stock-avatar">{q.symbol.slice(0, 1)}</span>
                  <span>
                    <strong>{q.symbol}</strong>
                    <small>
                      {q.currency} ·{' '}
                      {q.freshness === 'streaming' ? 'Trade stream' : 'Latest available'}
                    </small>
                  </span>
                </Link>
              </td>
              <td>{money(q.price)}</td>
              <td>
                <Change value={q.changePercent} />
              </td>
              <td>{money(q.high)}</td>
              <td className="muted" title={new Date(q.timestamp).toLocaleString()}>
                {new Date(q.timestamp).toLocaleString([], {
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </td>
              <td>
                <Link aria-label={'View ' + q.symbol} to={'/stocks/' + q.symbol}>
                  <ArrowUpRight size={17} />
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function StockSearch() {
  const [q, setQ] = useState('');
  const result = useQuery({
    queryKey: ['search', q],
    queryFn: () =>
      api<{ symbol: string; description: string }[]>('/stocks/search?q=' + encodeURIComponent(q)),
    enabled: q.length >= 2,
    staleTime: 60000,
  });
  return (
    <div className="search">
      <Search size={17} />
      <input
        aria-label="Search stocks"
        placeholder="Search stocks, companies, symbols…"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      <kbd>⌕</kbd>
      {q.length >= 2 && (
        <div className="search-results">
          {result.isPending ? (
            <Loading />
          ) : result.error ? (
            <ErrorState error={result.error} />
          ) : result.data?.length ? (
            result.data.map((s) => (
              <Link
                key={s.symbol}
                onClick={() => setQ('')}
                to={'/stocks/' + encodeURIComponent(s.symbol)}
              >
                <strong>{s.symbol}</strong>
                <span>{s.description}</span>
              </Link>
            ))
          ) : (
            <p>No matching stocks.</p>
          )}
        </div>
      )}
    </div>
  );
}
