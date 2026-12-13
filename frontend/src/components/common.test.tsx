import React from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Change, Empty, ErrorState, StockTable } from './common';
import { Auth } from '../pages/Auth';
import { ErrorBoundary } from './ErrorBoundary';
afterEach(cleanup);
describe('financial UI', () => {
  it('offers recovery after an unexpected render failure without showing internal details', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    function BrokenView(): React.ReactNode {
      throw new Error('Internal provider credentials stack');
    }
    try {
      render(
        <ErrorBoundary>
          <BrokenView />
        </ErrorBoundary>,
      );
      expect(screen.getByRole('button', { name: 'Reload XMarket' })).toBeVisible();
      expect(screen.queryByText(/credentials stack/)).not.toBeInTheDocument();
    } finally {
      consoleError.mockRestore();
    }
  });
  it('shows signed percentage changes', () => {
    render(<Change value={-1.25} />);
    expect(screen.getByText('-1.25%')).toHaveClass('negative');
  });
  it('shows actionable empty states', () => {
    render(<Empty title="Create a watchlist" />);
    expect(screen.getByText('Create a watchlist')).toBeInTheDocument();
  });
  it('announces provider errors', () => {
    render(<ErrorState error={new Error('Provider not configured')} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Provider not configured');
  });
  it('links stocks to detail pages', () => {
    render(
      <MemoryRouter>
        <StockTable
          quotes={[
            {
              symbol: 'TEST',
              price: 10,
              change: 1,
              changePercent: 10,
              high: 11,
              low: 9,
              previousClose: 9,
              timestamp: '2025-01-01T12:00:00Z',
              source: 'Test fixture',
              freshness: 'latest-available',
              currency: 'USD',
            },
          ]}
        />
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: 'View TEST' })).toHaveAttribute('href', '/stocks/TEST');
  });
  it('renders login and recovery controls', () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <Auth />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(screen.getByLabelText('Email address')).toHaveAttribute('type', 'email');
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'password');
    expect(screen.queryByRole('button', { name: 'Continue with Google' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Forgot password?' })).toHaveAttribute(
      'href',
      '/auth?mode=forgot',
    );
  });
});
