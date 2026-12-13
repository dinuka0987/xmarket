import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, BriefcaseBusiness, Layers, TrendingUp, Wallet } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import type { Portfolio } from '../types';
import { Empty, Loading, money, Panel } from './common';
import { Button } from './ui/button';

export interface AllocationPosition {
  symbol: string;
  value: number | null;
}
interface PortfolioPerformance {
  complete: boolean;
  positions: (AllocationPosition & { cost: string; realized: string; unrealized: number | null })[];
}
function usePortfolioOverview() {
  const portfolios = useQuery({
    queryKey: ['portfolios'],
    queryFn: () => api<Portfolio[]>('/portfolios'),
    retry: false,
    refetchInterval: 60000,
  });
  const id = portfolios.data?.[0]?.id;
  const performance = useQuery({
    queryKey: ['performance', id],
    queryFn: () => api<PortfolioPerformance>(`/portfolios/${id}/performance`),
    enabled: !!id,
    retry: false,
    refetchInterval: 60000,
  });
  return {
    performance,
    selected: portfolios.data?.[0],
    empty: portfolios.isSuccess && portfolios.data.length === 0,
  };
}
export function PortfolioSummary() {
  const { selected, performance, empty } = usePortfolioOverview();
  const data = performance.data;
  const sum = (key: 'value' | 'cost' | 'realized' | 'unrealized') =>
    data?.positions.reduce((total, p) => total + Number(p[key] ?? 0), 0);
  const metrics = [
    {
      label: 'Portfolio value',
      value: data?.complete ? sum('value') : undefined,
      icon: Wallet,
      note: 'Estimated · latest quotes',
    },
    {
      label: 'Remaining cost basis',
      value: sum('cost'),
      icon: Layers,
      note: 'Includes recorded buy fees',
    },
    {
      label: 'Realized profit / loss',
      value: sum('realized'),
      icon: TrendingUp,
      note: 'From recorded sales',
      financial: true,
    },
    {
      label: 'Unrealized profit / loss',
      value: data?.complete ? sum('unrealized') : undefined,
      icon: BriefcaseBusiness,
      note: 'Open positions · estimated',
      financial: true,
    },
  ];
  return (
    <>
      <div className="summary-grid" aria-label="Portfolio summary">
        {metrics.map(({ label, value, icon: Icon, note, financial }) => (
          <section className="summary-card" key={label}>
            <div className="summary-card-label">
              <span>{label}</span>
              <span className="summary-icon">
                <Icon size={17} />
              </span>
            </div>
            <strong
              className={
                financial && value !== undefined ? (value >= 0 ? 'positive' : 'negative') : ''
              }
            >
              {money(value)}
            </strong>
            <div className="summary-card-foot">
              <span>
                {selected
                  ? performance.error
                    ? 'Quote data unavailable'
                    : note
                  : 'Create a portfolio to get started'}
              </span>
              <Link to="/portfolio" aria-label={'View ' + label}>
                <ArrowUpRight size={15} />
              </Link>
            </div>
          </section>
        ))}
      </div>
      {empty && (
        <div className="portfolio-setup">
          <Wallet size={22} />
          <div>
            <strong>Connect these numbers to your investments.</strong>
            <p>
              Create a portfolio and record your holdings. Estimated value and unrealized profit
              then update with available market prices.
            </p>
          </div>
          <Button asChild variant="outline">
            <Link to="/portfolio">
              Create a portfolio <ArrowUpRight size={15} />
            </Link>
          </Button>
        </div>
      )}
    </>
  );
}
const palette = ['#ff8a3d', '#ffc078', '#e95735', '#94a3b8', '#d6c5b4', '#875943'];
export function AllocationChart({
  positions,
  complete,
}: {
  positions: AllocationPosition[];
  complete: boolean;
}) {
  const held = positions.filter((p) => p.value !== null && p.value > 0);
  const total = held.reduce((sum, p) => sum + (p.value ?? 0), 0);
  if (!complete || !total)
    return (
      <Empty
        title="Your allocation, in focus"
        text={
          !complete
            ? 'Available market quotes are needed to estimate your portfolio allocation.'
            : 'Record your holdings to see how your portfolio is distributed.'
        }
      />
    );
  let offset = 0;
  return (
    <div className="allocation-content">
      <div className="allocation-donut">
        <svg
          viewBox="0 0 160 160"
          role="img"
          aria-label="Portfolio allocation by estimated market value"
        >
          <circle cx="80" cy="80" r="62" fill="none" stroke="var(--raised)" strokeWidth="17" />
          {held.map((p, i) => {
            const share = ((p.value ?? 0) / total) * 100;
            const start = offset;
            offset += share;
            return (
              <circle
                key={p.symbol}
                cx="80"
                cy="80"
                r="62"
                pathLength="100"
                stroke={palette[i % palette.length]}
                strokeWidth="17"
                fill="none"
                strokeDasharray={`${Math.max(0, share - 0.6)} ${100 - Math.max(0, share - 0.6)}`}
                strokeDashoffset={-start}
                transform="rotate(-90 80 80)"
              >
                <title>
                  {p.symbol}: {share.toFixed(1)}%
                </title>
              </circle>
            );
          })}
        </svg>
        <div>
          <small>Estimated value</small>
          <strong>{money(total)}</strong>
          <span>{held.length} assets</span>
        </div>
      </div>
      <div className="allocation-legend">
        {held.map((p, i) => (
          <Link key={p.symbol} to={'/stocks/' + p.symbol}>
            <i style={{ background: palette[i % palette.length] }} />
            <strong>{p.symbol}</strong>
            <span>{(((p.value ?? 0) / total) * 100).toFixed(1)}%</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
export function PortfolioAllocation() {
  const { selected, performance } = usePortfolioOverview();
  return (
    <Panel
      title="Portfolio allocation"
      sub={selected ? selected.name + ' · Estimated market value' : 'A view of the bigger picture'}
      className="allocation-panel"
      action={
        <Link to="/portfolio" className="text-link" aria-label="Open portfolio">
          <ArrowUpRight size={17} />
        </Link>
      }
    >
      {selected && performance.isPending ? (
        <Loading />
      ) : (
        <AllocationChart
          positions={performance.data?.positions ?? []}
          complete={!selected || !!performance.data?.complete}
        />
      )}
    </Panel>
  );
}
