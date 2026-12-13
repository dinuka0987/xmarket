import { ActionPanel } from '../components/ui/ActionPanel';
import { AllocationChart } from '../components/PortfolioOverview';
import { useLiveQuotes } from '../hooks/useLiveMarket';
import { Change } from '../components/common';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, Navigate } from 'react-router-dom';
import {
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Send,
  Sparkles,
  Download,
  Bell,
  Check,
} from 'lucide-react';
import { api, send, ApiError } from '../services/api';
import { Button } from '../components/ui/button';
import { Panel, Empty, ErrorState, Loading, money, StockTable } from '../components/common';
import { PageTitle } from './Market';
import { usePreferences } from '../stores/preferences';
import type { Watchlist, Portfolio, Alert, Quote, User } from '../types';
export function Protected({ children }: { children: React.ReactNode }) {
  const q = useQuery({
    queryKey: ['me'],
    queryFn: () => api<User>('/auth/me'),
    retry: false,
    refetchInterval: 60000,
  });
  if (q.isPending) return <Loading />;
  if (q.error instanceof ApiError && q.error.status === 401) return <Navigate to="/auth" replace />;
  if (q.error) return <ErrorState error={q.error} />;
  return children;
}
function useAction(keys: string[]) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({
      path,
      data = {},
      method = 'POST',
    }: {
      path: string;
      data?: unknown;
      method?: string;
    }) => send(path, data, method),
    onSuccess: () => {
      keys.forEach((k) => client.invalidateQueries({ queryKey: [k] }));
    },
  });
}
function ActionStatus({ action }: { action: ReturnType<typeof useAction> }) {
  return action.error ? (
    <ErrorState error={action.error} />
  ) : action.isSuccess ? (
    <p className="positive" role="status">
      Changes saved.
    </p>
  ) : null;
}
export function Watchlists() {
  const liveQuotes = useLiveQuotes();
  const q = useQuery({ queryKey: ['watchlists'], queryFn: () => api<Watchlist[]>('/watchlists') });
  const action = useAction(['watchlists']);
  const [selected, setSelected] = useState('');
  const list = q.data?.find((w) => w.id === selected) ?? q.data?.[0];
  const [name, setName] = useState('');
  const [symbol, setSymbol] = useState('');
  return (
    <>
      <PageTitle
        title="Your watchlists"
        text="A home for the companies you follow. Saved securely to your account."
      />
      <form
        className="inline-form"
        onSubmit={(e) => {
          e.preventDefault();
          action.mutate({ path: '/watchlists', data: { name } }, { onSuccess: () => setName('') });
        }}
      >
        <input
          placeholder="New watchlist name"
          aria-label="New watchlist name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          maxLength={80}
        />
        <Button disabled={action.isPending}>
          <Plus size={16} />
          Create watchlist
        </Button>
      </form>
      <ActionStatus action={action} />
      {q.isPending ? (
        <Loading />
      ) : q.error ? (
        <ErrorState error={q.error} />
      ) : list ? (
        <Panel
          title="Companies on your radar"
          action={
            <select
              aria-label="Selected watchlist"
              value={list.id}
              onChange={(e) => setSelected(e.target.value)}
            >
              {q.data?.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          }
        >
          <form
            key={list.id}
            className="inline-form"
            onSubmit={(e) => {
              e.preventDefault();
              const name = String(new FormData(e.currentTarget).get('name'));
              action.mutate({ path: '/watchlists/' + list.id, method: 'PUT', data: { name } });
            }}
          >
            <input
              name="name"
              aria-label="Rename watchlist"
              defaultValue={list.name}
              required
              maxLength={80}
            />
            <Button variant="outline">Rename</Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                if (window.confirm('Delete this watchlist?'))
                  action.mutate({ path: '/watchlists/' + list.id, method: 'DELETE' });
              }}
            >
              <Trash2 size={16} />
              Delete
            </Button>
          </form>
          <form
            className="inline-form"
            onSubmit={(e) => {
              e.preventDefault();
              action.mutate(
                { path: `/watchlists/${list.id}/stocks`, data: { symbol } },
                { onSuccess: () => setSymbol('') },
              );
            }}
          >
            <input
              placeholder="Ticker, e.g. AAPL"
              aria-label="Stock ticker"
              value={symbol}
              onChange={(e) => setSymbol(e.target.value.toUpperCase())}
              required
              maxLength={20}
            />
            <Button variant="outline">
              <Plus size={16} />
              Add stock
            </Button>
          </form>
          {list.stocks.length ? (
            list.stocks.map((s, i) => (
              <div className="watch-row" key={s.symbol}>
                <span className="stock-avatar">{s.symbol[0]}</span>
                <Link to={'/stocks/' + s.symbol}>
                  <strong>{s.symbol}</strong>
                </Link>
                <span className="watchlist-live-price">
                  {liveQuotes[s.symbol] ? (
                    <>
                      {money(liveQuotes[s.symbol].price)}
                      <small>
                        <Change value={liveQuotes[s.symbol].changePercent} />
                      </small>
                    </>
                  ) : (
                    <small>Quote unavailable</small>
                  )}
                </span>
                <span className="row-actions">
                  {[-1, 1].map((direction) => (
                    <button
                      className="icon-button"
                      aria-label={(direction === -1 ? 'Move up ' : 'Move down ') + s.symbol}
                      disabled={i + direction < 0 || i + direction >= list.stocks.length}
                      key={direction}
                      onClick={() => {
                        const symbols = list.stocks.map((s) => s.symbol);
                        [symbols[i], symbols[i + direction]] = [symbols[i + direction], symbols[i]];
                        action.mutate({
                          path: `/watchlists/${list.id}/order`,
                          method: 'PUT',
                          data: { symbols },
                        });
                      }}
                    >
                      {direction === -1 ? <ArrowUp size={15} /> : <ArrowDown size={15} />}
                    </button>
                  ))}
                  <button
                    className="icon-button"
                    aria-label={'Remove ' + s.symbol}
                    onClick={() =>
                      action.mutate({
                        path: `/watchlists/${list.id}/stocks/${s.symbol}`,
                        method: 'DELETE',
                      })
                    }
                  >
                    <Trash2 size={15} />
                  </button>
                </span>
              </div>
            ))
          ) : (
            <Empty
              title="Add your first company"
              text="Enter a ticker above, or discover companies in Stocks."
            />
          )}
        </Panel>
      ) : (
        <Empty title="Create your first watchlist" />
      )}
    </>
  );
}
interface Performance {
  complete: boolean;
  positions: {
    symbol: string;
    quantity: string;
    averageCost: string;
    cost: string;
    realized: string;
    value: number | null;
    unrealized: number | null;
  }[];
}
function PortfolioValue({ id }: { id: string }) {
  const q = useQuery({
    queryKey: ['performance', id],
    queryFn: () => api<Performance>(`/portfolios/${id}/performance`),
    retry: false,
    refetchInterval: 60000,
  });
  if (q.isPending) return <Loading />;
  if (q.error) return <ErrorState error={q.error} />;
  return (
    <>
      <div className="metrics-grid">
        <div>
          <small>Estimated market value</small>
          <strong>
            {q.data?.complete
              ? money(q.data.positions.reduce((a, p) => a + (p.value ?? 0), 0))
              : 'Unavailable'}
          </strong>
        </div>
        <div>
          <small>Remaining cost basis</small>
          <strong>{money(q.data?.positions.reduce((a, p) => a + Number(p.cost), 0))}</strong>
        </div>
        <div>
          <small>Realized profit / loss</small>
          <strong>{money(q.data?.positions.reduce((a, p) => a + Number(p.realized), 0))}</strong>
        </div>
        <div>
          <small>Unrealized profit / loss</small>
          <strong>
            {q.data?.complete
              ? money(q.data.positions.reduce((a, p) => a + (p.unrealized ?? 0), 0))
              : 'Unavailable'}
          </strong>
        </div>
      </div>
      <div className="portfolio-allocation-section">
        <h3>Asset allocation</h3>
        <AllocationChart positions={q.data?.positions ?? []} complete={q.data?.complete ?? false} />
      </div>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Holding</th>
              <th>Shares</th>
              <th>Average cost</th>
              <th>Estimated value</th>
              <th>Unrealized P/L</th>
            </tr>
          </thead>
          <tbody>
            {q.data?.positions.map((p) => (
              <tr key={p.symbol}>
                <td>
                  <Link to={'/stocks/' + p.symbol}>{p.symbol}</Link>
                </td>
                <td>{p.quantity}</td>
                <td>{money(p.averageCost)}</td>
                <td>{p.value === null ? 'Unavailable' : money(p.value)}</td>
                <td>{p.unrealized === null ? 'Unavailable' : money(p.unrealized)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
export function Portfolios() {
  const q = useQuery({ queryKey: ['portfolios'], queryFn: () => api<Portfolio[]>('/portfolios') });
  const action = useAction(['portfolios', 'performance']);
  const [selected, setSelected] = useState('');
  const p = q.data?.find((p) => p.id === selected) ?? q.data?.[0];
  return (
    <>
      <PageTitle
        title="Your portfolio"
        text="Record your investments and understand your positions. This application does not execute trades."
      />
      <div className="notice">
        Values are estimates in US dollars and may differ from your brokerage balances. Currency
        conversion and corporate actions are not included.
      </div>
      <form
        className="inline-form"
        onSubmit={(e) => {
          e.preventDefault();
          const f = e.currentTarget;
          const submittedPath = window.location.pathname;
          action.mutate(
            { path: '/portfolios', data: { name: new FormData(f).get('name') } },
            {
              onSuccess: () => {
                if (f.isConnected && window.location.pathname === submittedPath) f.reset();
              },
            },
          );
        }}
      >
        <input
          name="name"
          placeholder="Portfolio name"
          aria-label="Portfolio name"
          required
          maxLength={80}
        />
        <Button>
          <Plus size={16} />
          Create portfolio
        </Button>
      </form>
      <ActionStatus action={action} />
      {q.error ? (
        <ErrorState error={q.error} />
      ) : q.isPending ? (
        <Loading />
      ) : p ? (
        <>
          <Panel
            title={p.name}
            action={
              <select
                aria-label="Selected portfolio"
                value={p.id}
                onChange={(e) => setSelected(e.target.value)}
              >
                {q.data?.map((p) => (
                  <option value={p.id} key={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            }
          >
            <PortfolioValue id={p.id} />
          </Panel>
          <ActionPanel
            title="Record a transaction"
            sub="Fees are included in average cost and realized returns."
          >
            <form
              className="form-grid"
              onSubmit={(e) => {
                e.preventDefault();
                const f = e.currentTarget;
                const submittedPath = window.location.pathname;
                action.mutate(
                  {
                    path: `/portfolios/${p.id}/transactions`,
                    data: Object.fromEntries(new FormData(f)),
                  },
                  {
                    onSuccess: () => {
                      if (f.isConnected && window.location.pathname === submittedPath) f.reset();
                    },
                  },
                );
              }}
            >
              <label>
                Symbol
                <input name="symbol" placeholder="AAPL" required />
              </label>
              <label>
                Type
                <select name="transactionType">
                  <option>BUY</option>
                  <option>SELL</option>
                </select>
              </label>
              <label>
                Quantity
                <input name="quantity" type="number" min="0.0000000001" step="any" required />
              </label>
              <label>
                Price (USD)
                <input name="price" type="number" min="0.0000000001" step="any" required />
              </label>
              <label>
                Fees (USD)
                <input name="fees" type="number" min="0" step="any" defaultValue="0" required />
              </label>
              <label>
                Transaction date
                <input
                  name="transactionDate"
                  type="date"
                  max={new Date().toISOString().slice(0, 10)}
                  defaultValue={new Date().toISOString().slice(0, 10)}
                  required
                />
              </label>
              <Button disabled={action.isPending}>
                <Plus size={16} />
                Record transaction
              </Button>
            </form>
            {action.variables?.path.endsWith('/transactions') && <ActionStatus action={action} />}
          </ActionPanel>
          <Panel title="Transaction history">
            {p.transactions.length ? (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Symbol</th>
                      <th>Type</th>
                      <th>Quantity</th>
                      <th>Price</th>
                      <th>Fees</th>
                      <th>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...p.transactions].reverse().map((t) => (
                      <tr key={t.id}>
                        <td>{t.symbol}</td>
                        <td>{t.transactionType}</td>
                        <td>{t.quantity}</td>
                        <td>{money(t.price)}</td>
                        <td>{money(t.fees)}</td>
                        <td>{new Date(t.transactionDate).toLocaleDateString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <Empty title="No transactions recorded" />
            )}
          </Panel>
        </>
      ) : (
        <Empty
          title="Start your investment journal"
          text="Create a portfolio to record holdings and track your cost basis."
        />
      )}
    </>
  );
}
export function Alerts() {
  const q = useQuery({ queryKey: ['alerts'], queryFn: () => api<Alert[]>('/alerts') });
  const notifications = useQuery({
    queryKey: ['notifications'],
    queryFn: () =>
      api<{ id: string; title: string; message: string; isRead: boolean; createdAt: string }[]>(
        '/notifications',
      ),
    refetchInterval: 60000,
  });
  const action = useAction(['alerts', 'notifications']);
  return (
    <>
      <PageTitle
        title="Alerts & notifications"
        text="Keep track of price levels that matter with your personal price alerts."
      />
      <ActionPanel
        title="Create a price alert"
        sub="Alerts are checked every minute using the latest available prices. Delivery may be delayed."
      >
        <form
          className="form-grid"
          onSubmit={(e) => {
            e.preventDefault();
            const f = e.currentTarget;
            const submittedPath = window.location.pathname;
            action.mutate(
              { path: '/alerts', data: Object.fromEntries(new FormData(f)) },
              {
                onSuccess: () => {
                  if (f.isConnected && window.location.pathname === submittedPath) f.reset();
                },
              },
            );
          }}
        >
          <label>
            Symbol
            <input name="symbol" required placeholder="AAPL" />
          </label>
          <label>
            Condition
            <select name="condition">
              <option value="ABOVE">Price rises above</option>
              <option value="BELOW">Price falls below</option>
              <option value="PERCENT_UP">Daily gain reaches %</option>
              <option value="PERCENT_DOWN">Daily decline reaches %</option>
            </select>
          </label>
          <label>
            Threshold
            <input name="targetPrice" type="number" step="any" min="0.0001" required />
          </label>
          <Button disabled={action.isPending}>
            <Bell size={16} />
            Create alert
          </Button>
        </form>
        <ActionStatus action={action} />
      </ActionPanel>
      <Panel title="Your alerts">
        {q.error ? (
          <ErrorState error={q.error} />
        ) : q.data?.length ? (
          q.data.map((a) => (
            <div className="watch-row" key={a.id}>
              <strong>{a.symbol}</strong>
              <span>
                {a.condition.replaceAll('_', ' ')} {a.targetPrice}
              </span>
              <Button
                variant="outline"
                onClick={() =>
                  action.mutate({
                    path: '/alerts/' + a.id,
                    method: 'PUT',
                    data: { enabled: !a.enabled },
                  })
                }
              >
                {a.enabled ? 'Enabled' : 'Disabled'}
              </Button>
              <button
                className="icon-button"
                aria-label={'Delete ' + a.symbol + ' alert'}
                onClick={() => action.mutate({ path: '/alerts/' + a.id, method: 'DELETE' })}
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))
        ) : (
          <Empty title="No alerts yet" />
        )}
      </Panel>
      <Panel title="Notification history">
        {notifications.error ? (
          <ErrorState error={notifications.error} />
        ) : notifications.data?.length ? (
          notifications.data.map((n) => (
            <div className="notification" key={n.id}>
              <Bell size={18} />
              <div>
                <strong>{n.title}</strong>
                <p>{n.message}</p>
                <small>{new Date(n.createdAt).toLocaleString()}</small>
              </div>
              {!n.isRead && (
                <button
                  className="icon-button"
                  aria-label="Mark as read"
                  onClick={() =>
                    action.mutate({ path: `/notifications/${n.id}/read`, method: 'PUT' })
                  }
                >
                  <Check size={18} />
                </button>
              )}
            </div>
          ))
        ) : (
          <Empty title="You’re all caught up" />
        )}
      </Panel>
    </>
  );
}
export function Screener() {
  const liveQuotes = useLiveQuotes();
  const [filters, setFilters] = useState({
    minPrice: '',
    maxPrice: '',
    minChange: '',
    sort: 'symbol',
    direction: 'asc',
  });
  const query = new URLSearchParams(
    Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== '')),
  );
  const q = useQuery({
    queryKey: ['screener', filters],
    queryFn: () => api<Quote[]>('/screener?' + query),
    retry: false,
  });
  const action = useAction(['saved-screeners']);
  const saved = useQuery({
    queryKey: ['saved-screeners'],
    queryFn: () => api<{ id: string; name: string; filters: typeof filters }[]>('/screener/saved'),
    retry: false,
  });
  return (
    <>
      <PageTitle
        title="Stock screener"
        text="Compare a selection of major US stocks and index-tracking ETFs."
      />
      <Panel
        title="Find your focus"
        sub="Find stocks by price and daily change, then save your filters."
      >
        <div className="form-grid">
          {[
            ['minPrice', 'Minimum price'],
            ['maxPrice', 'Maximum price'],
            ['minChange', 'Minimum daily change (%)'],
          ].map(([key, label]) => (
            <label key={key}>
              {label}
              <input
                type="number"
                step="any"
                value={filters[key as keyof typeof filters]}
                onChange={(e) => setFilters({ ...filters, [key]: e.target.value })}
              />
            </label>
          ))}
          <label>
            Sort by
            <select
              value={filters.sort}
              onChange={(e) => setFilters({ ...filters, sort: e.target.value })}
            >
              <option value="symbol">Symbol</option>
              <option value="price">Price</option>
              <option value="changePercent">Daily change</option>
            </select>
          </label>
          <label>
            Order
            <select
              value={filters.direction}
              onChange={(e) => setFilters({ ...filters, direction: e.target.value })}
            >
              <option value="asc">Ascending</option>
              <option value="desc">Descending</option>
            </select>
          </label>
        </div>
        <form
          className="inline-form"
          onSubmit={(e) => {
            e.preventDefault();
            action.mutate({
              path: '/screener/saved',
              data: { name: new FormData(e.currentTarget).get('name'), filters },
            });
          }}
        >
          <input
            name="name"
            required
            placeholder="Name this screen"
            aria-label="Saved screen name"
          />
          <Button variant="outline">Save screen</Button>
          <select
            aria-label="Load saved screen"
            defaultValue=""
            onChange={(e) => {
              const s = saved.data?.find((s) => s.id === e.target.value);
              if (s) setFilters(s.filters);
            }}
          >
            <option value="">Load saved screen</option>
            {saved.data?.map((s) => (
              <option value={s.id} key={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </form>
        <ActionStatus action={action} />
      </Panel>
      <Panel
        title="Results"
        action={
          <Button
            disabled={!q.data?.length}
            variant="outline"
            onClick={() => {
              const csv = [
                'Symbol,Price,Daily change (%)',
                ...(q.data ?? []).map((r) => [r.symbol, r.price, r.changePercent].join(',')),
              ].join('\n');
              const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
              const a = document.createElement('a');
              a.href = url;
              a.download = 'xmarket-screen.csv';
              a.click();
              URL.revokeObjectURL(url);
            }}
          >
            <Download size={16} />
            Export CSV
          </Button>
        }
      >
        {q.isPending ? (
          <Loading />
        ) : q.error ? (
          <ErrorState error={q.error} />
        ) : q.data?.length ? (
          <StockTable
            quotes={q.data.map((quote) =>
              liveQuotes[quote.symbol] &&
              Date.parse(liveQuotes[quote.symbol].timestamp) >= Date.parse(quote.timestamp)
                ? liveQuotes[quote.symbol]
                : quote,
            )}
          />
        ) : (
          <Empty title="No matching stocks" />
        )}
      </Panel>
    </>
  );
}
export function AI() {
  const client = useQueryClient();
  const [messages, setMessages] = useState<{ role: string; content: string }[]>([]);
  const [conversationId, setConversationId] = useState<string>();
  const [text, setText] = useState('');
  const [symbols, setSymbols] = useState('');
  const [portfolio, setPortfolio] = useState(false);
  const chat = useMutation({
    mutationFn: (message: string) =>
      send<{ content: string; conversationId: string }>('/ai/chat', {
        message,
        symbols: symbols
          .split(',')
          .map((s) => s.trim().toUpperCase())
          .filter(Boolean),
        conversationId,
        includePortfolio: portfolio,
      }),
    onSuccess: (r) => {
      setConversationId(r.conversationId);
      setMessages((m) => [...m, { role: 'assistant', content: r.content }]);
      void client.invalidateQueries({ queryKey: ['conversations'] });
    },
  });
  const history = useQuery({
    queryKey: ['conversations'],
    queryFn: () =>
      api<{ id: string; title: string; messages: { role: string; content: string }[] }[]>(
        '/ai/conversations',
      ),
  });
  return (
    <>
      <PageTitle
        title="XMarket Intelligence"
        text="Understand market movements with AI-powered insights."
      />
      <div className="notice">
        AI-generated insights may contain mistakes. Verify information before making investment
        decisions.
      </div>
      <Panel
        title="Your research conversation"
        action={
          <Button
            variant="outline"
            disabled={chat.isPending}
            onClick={() => {
              setConversationId(undefined);
              setMessages([]);
              chat.reset();
            }}
          >
            New conversation
          </Button>
        }
      >
        <div className="inline-form">
          <select
            aria-label="Conversation history"
            disabled={chat.isPending}
            value={conversationId ?? ''}
            onChange={(e) => {
              const c = history.data?.find((c) => c.id === e.target.value);
              if (c) {
                setConversationId(c.id);
                setMessages(c.messages);
                chat.reset();
              }
            }}
          >
            <option value="">Previous conversations</option>
            {history.data?.map((c) => (
              <option value={c.id} key={c.id}>
                {c.title}
              </option>
            ))}
          </select>
          <input
            aria-label="Symbols for research context"
            placeholder="Context symbols: AAPL, MSFT"
            value={symbols}
            onChange={(e) => setSymbols(e.target.value)}
          />
          <label className="checkbox">
            <input
              type="checkbox"
              checked={portfolio}
              onChange={(e) => setPortfolio(e.target.checked)}
            />
            Include my portfolio
          </label>
        </div>
        <div className="chat-messages" aria-live="polite">
          {messages.length ? (
            messages.map((m, i) => (
              <div className={'chat-message ' + m.role} key={i}>
                <strong>{m.role === 'assistant' ? 'Market AI' : 'You'}</strong>
                <p>{m.content}</p>
              </div>
            ))
          ) : (
            <div className="ai-welcome">
              <Sparkles size={38} />
              <h2>A little context goes a long way.</h2>
              <p>Add stock symbols above so your answer can use retrieved quotes and news.</p>
              <div className="suggestions">
                {[
                  'What does a P/E ratio mean?',
                  'How do I assess portfolio concentration?',
                  'Explain the difference between price and value.',
                ].map((s) => (
                  <button key={s} onClick={() => setText(s)}>
                    {s} ↗
                  </button>
                ))}
              </div>
            </div>
          )}
          {chat.isPending && (
            <p className="muted">Retrieving context and preparing an explanation…</p>
          )}
        </div>
        {chat.error && <ErrorState error={chat.error} />}
        <form
          className="chat-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!text.trim() || chat.isPending) return;
            setMessages((m) => [...m, { role: 'user', content: text }]);
            chat.mutate(text);
            setText('');
          }}
        >
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            aria-label="Ask Market AI"
            placeholder="Ask a market question…"
            required
            maxLength={4000}
          />
          <Button disabled={chat.isPending} aria-label="Send message">
            <Send size={18} />
          </Button>
        </form>
      </Panel>
    </>
  );
}
export function Settings() {
  const { theme, setTheme } = usePreferences();
  const user = useQuery({ queryKey: ['me'], queryFn: () => api<User>('/auth/me') });
  const action = useAction(['me', 'settings']);
  return (
    <>
      <PageTitle title="Your settings" text="Make this workspace feel like yours." />
      <Panel title="Profile">
        <form
          className="form-grid"
          key={user.data?.id}
          onSubmit={(e) => {
            e.preventDefault();
            action.mutate({
              path: '/auth/profile',
              method: 'PUT',
              data: { name: new FormData(e.currentTarget).get('name') },
            });
          }}
        >
          <label>
            Display name
            <input
              name="name"
              defaultValue={user.data?.name}
              required
              minLength={2}
              maxLength={80}
            />
          </label>
          <label>
            Email
            <input value={user.data?.email ?? ''} disabled />
          </label>
          <Button>Save profile</Button>
        </form>
        <p className="muted">Email {user.data?.emailVerified ? 'verified' : 'not verified'}</p>
        {!user.data?.emailVerified && (
          <Button
            variant="outline"
            onClick={() => action.mutate({ path: '/auth/send-verification' })}
          >
            Send verification email
          </Button>
        )}
      </Panel>
      <Panel title="Preferences">
        <div className="form-grid">
          <label>
            Appearance
            <select
              value={theme}
              onChange={(e) => {
                const value = e.target.value as 'dark' | 'light';
                setTheme(value);
                action.mutate({ path: '/settings', method: 'PUT', data: { theme: value } });
              }}
            >
              <option value="dark">Dark</option>
              <option value="light">Light</option>
            </select>
          </label>
          <label>
            Base currency
            <input value="USD — US dollar" readOnly />
          </label>
        </div>
        <p className="muted">Portfolio values and market prices are shown in US dollars.</p>
      </Panel>
      <ActionStatus action={action} />
    </>
  );
}
