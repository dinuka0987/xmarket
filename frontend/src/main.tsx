import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Routes, Route, Link } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Layout } from './layouts/Layout';
import { Dashboard, Markets, Stocks, StockDetails, NewsPage } from './pages/Market';
import {
  AI,
  Alerts,
  Portfolios,
  Protected,
  Screener,
  Settings,
  Watchlists,
} from './pages/Workspace';
import { Auth } from './pages/Auth';
import { ErrorBoundary } from './components/ErrorBoundary';
import './styles.css';
import './auth.css';
const client = new QueryClient({
  defaultOptions: { queries: { staleTime: 30000, retry: 1, refetchOnWindowFocus: false } },
});
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <QueryClientProvider client={client}>
        <BrowserRouter>
          <Routes>
            <Route path="/auth" element={<Auth />} />
            <Route
              element={
                <Protected>
                  <Layout />
                </Protected>
              }
            >
              <Route index element={<Dashboard />} />
              <Route path="markets" element={<Markets />} />
              <Route path="stocks" element={<Stocks />} />
              <Route path="stocks/:symbol" element={<StockDetails />} />
              <Route path="news" element={<NewsPage />} />
              {[
                ['watchlist', <Watchlists />],
                ['portfolio', <Portfolios />],
                ['screener', <Screener />],
                ['ai', <AI />],
                ['alerts', <Alerts />],
                ['settings', <Settings />],
              ].map(([path, element]) => (
                <Route key={String(path)} path={String(path)} element={element} />
              ))}
              <Route
                path="*"
                element={
                  <div className="empty">
                    <h1>Page not found</h1>
                    <Link to="/">Return to dashboard</Link>
                  </div>
                }
              />
            </Route>
          </Routes>
        </BrowserRouter>
      </QueryClientProvider>
    </ErrorBoundary>
  </React.StrictMode>,
);
