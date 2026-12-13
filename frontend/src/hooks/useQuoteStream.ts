import { useEffect } from 'react';
import { useMarketConnection } from '../stores/market';
export function useQuoteStream(symbol: string) {
  useEffect(() => {
    useMarketConnection.getState().setActiveSymbol(symbol);
    return () => useMarketConnection.getState().setActiveSymbol(null);
  }, [symbol]);
}
