import { useEffect, useRef } from 'react';
import {
  createChart,
  AreaSeries,
  CandlestickSeries,
  LineSeries,
  HistogramSeries,
  ColorType,
  type UTCTimestamp,
} from 'lightweight-charts';
export interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}
export function PriceChart({
  data,
  type = 'area',
  light = false,
}: {
  data: Candle[];
  type?: string;
  light?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const applyData = useRef<((data: Candle[]) => void) | null>(null);
  const latestData = useRef(data);
  latestData.current = data;
  useEffect(() => {
    if (!ref.current) return;
    const chart = createChart(ref.current, {
      autoSize: true,
      height: 360,
      layout: {
        background: { type: ColorType.Solid, color: 'transparent' },
        textColor: light ? '#6c6b72' : '#919198',
        fontFamily: 'Inter, Arial, sans-serif',
      },
      grid: {
        vertLines: { color: light ? '#eeeae5' : '#ffffff05' },
        horzLines: { color: light ? '#eeeae5' : '#ffffff08' },
      },
      rightPriceScale: { borderVisible: false },
      timeScale: {
        borderVisible: false,
        timeVisible: true,
        // Together these also limit zoom-out to the loaded history, including after resize.
        fixLeftEdge: true,
        fixRightEdge: true,
      },
      crosshair: { vertLine: { color: '#ff8a3d55' }, horzLine: { color: '#ff8a3d55' } },
    });
    if (type === 'candlestick') {
      const series = chart.addSeries(CandlestickSeries, {
        upColor: '#22c55e',
        downColor: '#ef5350',
        borderVisible: false,
        wickUpColor: '#22c55e',
        wickDownColor: '#ef5350',
      });
      applyData.current = (values) =>
        series.setData(values.map((d) => ({ ...d, time: d.time as UTCTimestamp })));
    } else if (type === 'volume') {
      const series = chart.addSeries(HistogramSeries, {
        color: '#ffc07888',
        priceFormat: { type: 'volume' },
      });
      applyData.current = (values) =>
        series.setData(
          values
            .filter((d) => d.volume !== undefined)
            .map((d) => ({ time: d.time as UTCTimestamp, value: d.volume! })),
        );
    } else {
      const series =
        type === 'line'
          ? chart.addSeries(LineSeries, { color: '#ff8a3d', lineWidth: 2 })
          : chart.addSeries(AreaSeries, {
              lineColor: '#ff8a3d',
              topColor: '#ff8a3d30',
              bottomColor: '#ff8a3d00',
              lineWidth: 2,
            });
      applyData.current = (values) =>
        series.setData(values.map((d) => ({ time: d.time as UTCTimestamp, value: d.close })));
    }
    applyData.current?.(
      [...new Map(latestData.current.map((d) => [d.time, d])).values()].sort(
        (a, b) => a.time - b.time,
      ),
    );
    chart.timeScale().fitContent();
    return () => {
      applyData.current = null;
      chart.remove();
    };
  }, [type, light]);
  useEffect(() => {
    applyData.current?.(
      [...new Map(data.map((d) => [d.time, d])).values()].sort((a, b) => a.time - b.time),
    );
  }, [data]);
  return <div ref={ref} className="price-chart" aria-label="Historical stock price chart" />;
}
