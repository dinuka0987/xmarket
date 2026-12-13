import { Component, type ReactNode } from 'react';
import { Button } from './ui/button';

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="empty" style={{ minHeight: '100dvh' }}>
        <h1>Let’s get you back to XMarket.</h1>
        <p>Something interrupted your workspace. Reload the page to continue.</p>
        <Button onClick={() => window.location.reload()}>Reload XMarket</Button>
        <a className="text-link" href="/">
          Return to dashboard
        </a>
      </main>
    );
  }
}
