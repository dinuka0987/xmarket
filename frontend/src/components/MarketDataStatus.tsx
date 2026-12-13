import { useQuery } from '@tanstack/react-query';
import { Globe2 } from 'lucide-react';
import { api } from '../services/api';
import { useMarketConnection } from '../stores/market';
export function MarketDataStatus({ connected }: { connected: boolean }) {
  const mode = useMarketConnection((state) => state.mode);
  const status = useQuery({
    queryKey: ['market-status'],
    queryFn: () =>
      api<{ isOpen: boolean; timestamp: string; source: string }>('/stocks/market-status'),
    refetchInterval: 60000,
    retry: false,
  });
  const market =
    status.data?.isOpen === false
      ? 'US market closed · Latest session prices'
      : status.data?.isOpen
        ? 'US market open'
        : 'Exchange status unavailable';
  return (
    <div className="connection-strip" aria-live="polite">
      <span>
        <Globe2 size={15} />
        {connected ? market : 'Your market workspace is ready'}
      </span>
      <small>
        {mode === 'streaming'
          ? 'Finnhub trade stream connected'
          : 'Automatic refresh every 60s · Quotes may be delayed'}
      </small>
      <span className={'status-chip ' + (mode === 'streaming' ? 'connected' : '')}>
        {mode === 'streaming'
          ? 'Trade stream connected'
          : connected
            ? 'Auto-refresh enabled'
            : 'Awaiting connection'}
      </span>
    </div>
  );
}
