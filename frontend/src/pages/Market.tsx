import { useQuoteStream } from '../hooks/useQuoteStream';
import { useState, useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowUpRight, ArrowRight, Bookmark, Sparkles, TrendingUp, Clock3 } from 'lucide-react';
import { api, send } from '../services/api';
import {
  Change,
  Empty,
  ErrorState,
  Loading,
  money,
  Panel,
  StockTable,
  StockSearch,
} from '../components/common';
import { Button } from '../components/ui/button';
import { PriceChart, type Candle } from '../charts/PriceChart';
import { usePreferences } from '../stores/preferences';
import type { Quote, Watchlist, News } from '../types';
import { PortfolioSummary, PortfolioAllocation } from '../components/PortfolioOverview';
import { MarketDataStatus } from '../components/MarketDataStatus';
import { useLiveQuotes } from '../hooks/useLiveMarket';
import { mergeHistoryQuote } from '../services/live-history';
export function useOverview() {
  return useQuery({
    queryKey: ['overview'],
    queryFn: () => api<Quote[]>('/stocks/market-overview'),
    refetchInterval: 60000,
    retry: false,
  });
}
export function ChartPanel({ symbol = 'SPY' }: { symbol?: string }) {
  const quotes = useLiveQuotes();
  const [range, setRange] = useState('1Y');
  const [type, setType] = useState('area');
  const { theme } = usePreferences();
  const result = useQuery({
    queryKey: ['history', symbol, range],
    queryFn: () => api<Candle[]>(`/stocks/${symbol}/history?range=${range}`),
    retry: false,
    refetchInterval: 60000,
  });
  const chartData = useMemo(
    () => mergeHistoryQuote(result.data ?? [], quotes[symbol], range, type),
    [result.data, quotes, symbol, range, type],
  );
  return (
    <Panel
      title={symbol === 'SPY' ? 'Market performance' : symbol + ' price history'}
      sub={
        symbol === 'SPY'
          ? 'S&P 500 · SPY ETF proxy · Historical prices'
          : 'Twelve Data · Historical prices in USD'
      }
      action={
        <select aria-label="Chart type" value={type} onChange={(e) => setType(e.target.value)}>
          {['area', 'line', 'candlestick', 'volume'].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      }
    >
      <div className="chart-toolbar">
        <div className="legend">
          <span /> {symbol}
          <small>USD</small>
        </div>
        <div className="segmented">
          {['1D', '1W', '1M', '3M', '6M', '1Y', '5Y', 'MAX'].map((r) => (
            <button className={range === r ? 'selected' : ''} key={r} onClick={() => setRange(r)}>
              {r}
            </button>
          ))}
        </div>
      </div>
      {result.isPending ? (
        <Loading />
      ) : result.error ? (
        <div className="chart-empty">
          <ChartPlaceholder />
          <ErrorState error={result.error} retry={() => result.refetch()} />
        </div>
      ) : result.data?.length ? (
        <PriceChart data={chartData} type={type} light={theme === 'light'} />
      ) : (
        <Empty title="No history available" />
      )}
      <div className="chart-foot">
        <Clock3 size={13} /> Historical data{quotes[symbol] ? ' + latest observed quote' : ''} ·
        Provider timestamps apply
      </div>
    </Panel>
  );
}
function ChartPlaceholder() {
  return (
    <div className="chart-grid">
      <div>
        <ChartNoData />
        <span>Chart data is temporarily unavailable.</span>
        <small>Try another symbol or time range.</small>
      </div>
    </div>
  );
}
function ChartNoData() {
  return <TrendingUp size={34} strokeWidth={1.3} />;
}
export function Dashboard() {
  const liveQuotes = useLiveQuotes();
  const overview = useOverview();
  const news = useQuery({ queryKey: ['news'], queryFn: () => api<News[]>('/news'), retry: false });
  const watch = useQuery({
    queryKey: ['watchlists'],
    queryFn: () => api<Watchlist[]>('/watchlists'),
    retry: false,
  });
  const [tab, setTab] = useState('All stocks');
  const rows = overview.data ?? [];
  const sorted = [...rows].sort((a, b) =>
    tab === 'Top gainers'
      ? b.changePercent - a.changePercent
      : tab === 'Top losers'
        ? a.changePercent - b.changePercent
        : 0,
  );
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">YOUR DAILY MARKET PERSPECTIVE</div>
          <h1>
            Market overview<span className="heading-dot">.</span>
          </h1>
          <p>Track the markets, monitor your investments, and discover opportunities.</p>
        </div>
        <div className="heading-actions">
          <span className="date">
            {new Date().toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            })}
          </span>
        </div>
      </div>
      <PortfolioSummary />
      <MarketDataStatus connected={rows.length > 0} />
      <div className="index-grid">
        {[
          ['SPY', 'S&P 500', 'SPY · ETF proxy'],
          ['QQQ', 'NASDAQ 100', 'QQQ · ETF proxy'],
          ['DIA', 'Dow Jones', 'DIA · ETF proxy'],
          ['NVDA', 'NVIDIA', 'NASDAQ · Equity'],
        ].map(([symbol, label, desc]) => {
          const q = rows.find((q) => q.symbol === symbol);
          return (
            <Link to={'/stocks/' + symbol} className="index-card" key={symbol}>
              <div>
                <span>{label}</span>
                <ArrowUpRight size={17} />
              </div>
              <strong key={q ? q.timestamp + q.price : symbol} className="price-update">
                {q ? money(q.price) : '—'}
              </strong>
              <div>
                {q ? (
                  <Change value={q.changePercent} />
                ) : (
                  <span className="muted">Data unavailable</span>
                )}
                <small>{desc}</small>
              </div>
              {q && (
                <small className="quote-timestamp">
                  As of{' '}
                  {new Date(q.timestamp).toLocaleString(undefined, {
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </small>
              )}
              <div className="index-rule" />
            </Link>
          );
        })}
      </div>
      {overview.error && <ErrorState error={overview.error} />}
      <div className="dashboard-grid">
        <ChartPanel />
        <Panel
          title="Your watchlist"
          sub="The companies on your radar"
          action={
            <Link className="text-link" to="/watchlist">
              <ArrowUpRight size={18} />
            </Link>
          }
        >
          {watch.data?.some((w) => w.stocks.length) ? (
            watch.data
              .flatMap((w) => w.stocks)
              .slice(0, 6)
              .map((s) => {
                const q = liveQuotes[s.symbol] ?? rows.find((q) => q.symbol === s.symbol);
                return (
                  <Link className="watch-row" to={'/stocks/' + s.symbol} key={s.symbol}>
                    <span className="stock-avatar">{s.symbol[0]}</span>
                    <strong>{s.symbol}</strong>
                    <span>
                      {q ? money(q.price) : '—'}
                      <small>{q ? <Change value={q.changePercent} /> : 'No quote'}</small>
                    </span>
                  </Link>
                );
              })
          ) : (
            <div className="watch-empty">
              <span className="empty-icon">
                <Bookmark size={24} />
              </span>
              <h3>A market that’s yours.</h3>
              <p>Keep the companies you care about together in one place.</p>
              <Button asChild variant="outline">
                <Link to="/watchlist">
                  Build your watchlist <ArrowRight size={15} />
                </Link>
              </Button>
            </div>
          )}
          <Link className="panel-bottom-link" to="/watchlist">
            View watchlists <ArrowRight size={14} />
          </Link>
        </Panel>
        <Panel
          title="Market movers"
          sub="A focused view of our tracked US stock universe"
          className="movers"
          action={
            <Link to="/markets" className="text-link">
              Explore markets <ArrowUpRight size={15} />
            </Link>
          }
        >
          <div className="tabs">
            {['All stocks', 'Top gainers', 'Top losers'].map((t) => (
              <button key={t} className={tab === t ? 'active' : ''} onClick={() => setTab(t)}>
                {t}
              </button>
            ))}
          </div>
          {overview.isPending ? (
            <Loading />
          ) : sorted.length ? (
            <StockTable quotes={sorted.slice(0, 6)} />
          ) : (
            <Empty
              title="Market movers will appear here"
              text="Connect Finnhub to view available quotes and daily price changes."
            />
          )}
        </Panel>
        <PortfolioAllocation />
        <Panel title="A broader perspective" sub="Research with Market AI" className="ai-card">
          <div className="ai-orb">
            <Sparkles size={29} />
          </div>
          <h3>
            Less noise. <br />
            More understanding.
          </h3>
          <p>
            Explore company fundamentals, understand market news, and put your portfolio into
            perspective.
          </p>
          <Link to="/ai">
            Ask Market AI <ArrowUpRight size={17} />
          </Link>
          <small>AI interpretations are educational, not investment advice.</small>
        </Panel>
      </div>
      <Panel
        title="The market briefing"
        sub="Headlines and context from original sources"
        action={
          <Link className="text-link" to="/news">
            All news <ArrowUpRight size={15} />
          </Link>
        }
      >
        {news.data?.length ? (
          <div className="news-grid">
            {news.data.slice(0, 3).map((n) => (
              <NewsCard key={n.id} item={n} />
            ))}
          </div>
        ) : news.error ? (
          <ErrorState error={news.error} />
        ) : (
          <Loading />
        )}
      </Panel>
    </>
  );
}
export function NewsCard({ item: n }: { item: News }) {
  return (
    <a className="news-card" href={n.url} target="_blank" rel="noopener noreferrer">
      <div className="news-meta">
        <span>{n.source}</span>
        <small>{new Date(n.datetime * 1000).toLocaleDateString()}</small>
      </div>
      <h3>{n.headline}</h3>
      <p>
        {n.summary.slice(0, 160)}
        {n.summary.length > 160 ? '…' : ''}
      </p>
      <span className="text-link">
        Read original article <ArrowUpRight size={15} />
      </span>
    </a>
  );
}
export function Markets() {
  const q = useOverview();
  return (
    <>
      <PageTitle
        title="Markets"
        text="Latest available quotes across our tracked US stock universe."
      />
      <Panel
        title="Tracked stocks & index ETFs"
        sub="SPY, QQQ, and DIA represent ETFs rather than index values."
      >
        {q.isPending ? (
          <Loading />
        ) : q.error ? (
          <ErrorState error={q.error} retry={() => q.refetch()} />
        ) : q.data?.length ? (
          <StockTable quotes={q.data} />
        ) : (
          <Empty />
        )}
      </Panel>
    </>
  );
}
export function PageTitle({ title, text }: { title: string; text: string }) {
  return (
    <div className="page-heading">
      <div>
        <span className="eyebrow">XMARKET WORKSPACE</span>
        <h1>
          {title}
          <span className="heading-dot">.</span>
        </h1>
        <p>{text}</p>
      </div>
    </div>
  );
}
export function Stocks() {
  return (
    <>
      <PageTitle
        title="Discover stocks"
        text="Find your next research subject by company name or ticker."
      />
      <Panel title="Stock search" sub="Find companies and ETFs by name or ticker symbol.">
        <StockSearch />
        <div className="stock-discover">
          {['AAPL', 'MSFT', 'NVDA', 'AMZN', 'GOOGL', 'META', 'TSLA'].map((s) => (
            <Link to={'/stocks/' + s} key={s}>
              <span className="stock-avatar">{s[0]}</span>
              <strong>{s}</strong>
              <ArrowUpRight size={18} />
            </Link>
          ))}
        </div>
      </Panel>
    </>
  );
}
export function StockDetails() {
  const { symbol = 'AAPL' } = useParams();
  useQuoteStream(symbol);
  const result = useQuery({
    queryKey: ['stock', symbol],
    queryFn: () =>
      api<{
        quote: Quote;
        profile: {
          name?: string;
          exchange?: string;
          finnhubIndustry?: string;
          marketCapitalization?: number;
          currency?: string;
        } | null;
      }>('/stocks/' + symbol),
    retry: false,
    refetchInterval: 60000,
  });
  const lists = useQuery({
    queryKey: ['watchlists'],
    queryFn: () => api<Watchlist[]>('/watchlists'),
    retry: false,
  });
  const [message, setMessage] = useState('');
  const client = useQueryClient();
  const q = result.data?.quote;
  return (
    <>
      <PageTitle
        title={result.data?.profile?.name ?? symbol}
        text={
          result.data?.profile?.exchange ??
          'Company research and latest available market information'
        }
      />
      {result.error && <ErrorState error={result.error} />}
      <div className="detail-header">
        <div>
          <span className="ticker-label">{symbol}</span>
          <strong>{q ? money(q.price) : '—'}</strong>
          {q && <Change value={q.changePercent} />}
        </div>
        <select
          aria-label="Add to watchlist"
          value=""
          onChange={async (e) => {
            if (!e.target.value) return;
            try {
              await send(`/watchlists/${e.target.value}/stocks`, { symbol });
              setMessage('Added to watchlist');
              client.invalidateQueries({ queryKey: ['watchlists'] });
            } catch (e) {
              setMessage((e as Error).message);
            }
          }}
        >
          <option value="">Add to watchlist</option>
          {lists.data?.map((l) => (
            <option value={l.id} key={l.id}>
              {l.name}
            </option>
          ))}
        </select>
        <Link className="text-link" to="/watchlist">
          Manage watchlists
        </Link>
      </div>
      {message && <p role="status">{message}</p>}
      <ChartPanel symbol={symbol} />
      <Panel
        title="Company snapshot"
        sub={
          q
            ? `${q.source} · As of ${new Date(q.timestamp).toLocaleString()} · Latest available`
            : 'No verified quote available'
        }
      >
        <div className="metrics-grid">
          {[
            ['Previous close', q ? money(q.previousClose) : '—'],
            ['Day high', q ? money(q.high) : '—'],
            ['Day low', q ? money(q.low) : '—'],
            [
              'Market cap',
              result.data?.profile?.marketCapitalization
                ? money(result.data.profile.marketCapitalization * 1e6)
                : 'Unavailable',
            ],
            ['Sector', result.data?.profile?.finnhubIndustry ?? 'Unavailable'],
            ['Currency', result.data?.profile?.currency ?? 'USD'],
            ['P/E ratio', 'Provider unavailable'],
            ['52-week range', 'Provider unavailable'],
          ].map(([k, v]) => (
            <div key={k}>
              <small>{k}</small>
              <strong>{v}</strong>
            </div>
          ))}
        </div>
      </Panel>
      <NewsPage symbol={symbol} compact />
    </>
  );
}
export function NewsPage({ symbol, compact = false }: { symbol?: string; compact?: boolean }) {
  const [search, setSearch] = useState('');
  const q = useQuery({
    queryKey: ['news', symbol],
    queryFn: () => api<News[]>('/news' + (symbol ? '/' + symbol : '')),
    retry: false,
  });
  return (
    <>
      {!compact && (
        <PageTitle
          title="Market briefing"
          text="Financial news with source attribution and links to the original reporting."
        />
      )}
      <Panel
        title={symbol ? symbol + ' in the news' : 'Latest headlines'}
        action={
          <input
            aria-label="Filter news"
            placeholder="Filter headlines…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        }
      >
        {q.isPending ? (
          <Loading />
        ) : q.error ? (
          <ErrorState error={q.error} />
        ) : (
          <div className="news-grid">
            {q.data
              ?.filter((n) =>
                (n.headline + ' ' + n.source).toLowerCase().includes(search.toLowerCase()),
              )
              .slice(0, compact ? 3 : 30)
              .map((n) => (
                <NewsCard item={n} key={n.id} />
              ))}
          </div>
        )}
      </Panel>
    </>
  );
}
