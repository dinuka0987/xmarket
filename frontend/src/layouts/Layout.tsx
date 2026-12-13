import { NavLink, Outlet, Link, useLocation } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  LayoutDashboard,
  ChartNoAxesCombined,
  Search,
  Bookmark,
  BriefcaseBusiness,
  SlidersHorizontal,
  Newspaper,
  Sparkles,
  Bell,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  CircleHelp,
  ArrowUpRight,
  Sun,
  Moon,
  Menu,
  LogOut,
  X,
} from 'lucide-react';
import { useEffect, useState, useRef } from 'react';
import { api, send } from '../services/api';
import { StockSearch } from '../components/common';
import { usePreferences } from '../stores/preferences';
import type { User } from '../types';
import { Brand } from '../components/Brand';
import { NotificationMenu } from '../components/NotificationMenu';
import { useLiveMarket } from '../hooks/useLiveMarket';
const links = [
  ['/', 'Dashboard', LayoutDashboard],
  ['/markets', 'Markets', ChartNoAxesCombined],
  ['/stocks', 'Stocks', Search],
  ['/watchlist', 'Watchlist', Bookmark],
  ['/portfolio', 'Portfolio', BriefcaseBusiness],
  ['/screener', 'Stock screener', SlidersHorizontal],
  ['/news', 'Market news', Newspaper],
  ['/ai', 'AI insights', Sparkles],
  ['/alerts', 'Alerts', Bell],
  ['/settings', 'Settings', Settings],
] as const;
export function Layout() {
  useLiveMarket();
  const { theme, setTheme } = usePreferences();
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const sidebar = useRef<HTMLElement>(null);
  const location = useLocation();
  const client = useQueryClient();
  const { data: user } = useQuery({
    queryKey: ['me'],
    queryFn: () => api<User>('/auth/me'),
    retry: false,
    staleTime: 60000,
  });
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  useEffect(() => setOpen(false), [location.pathname]);
  useEffect(() => {
    sidebar.current?.scrollTo({ top: 0 });
  }, [collapsed]);
  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        setHelpOpen(false);
      }
    };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, []);
  return (
    <div className={'app-layout' + (collapsed ? ' sidebar-collapsed' : '')}>
      {open && (
        <button
          className="nav-backdrop"
          aria-label="Dismiss navigation"
          onClick={() => setOpen(false)}
        />
      )}
      <aside ref={sidebar} className={'sidebar ' + (open ? 'open' : '')}>
        <div className="sidebar-brand-row">
          <Link className="brand" to="/" aria-label="XMarket home">
            <Brand compact={collapsed} />
          </Link>
          <button
            className="sidebar-toggle icon-button"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed}
            onClick={() => setCollapsed(!collapsed)}
          >
            {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          </button>
        </div>
        <button
          className="mobile-close icon-button"
          aria-label="Close navigation"
          onClick={() => setOpen(false)}
        >
          <X />
        </button>
        <nav>
          {links.map(([path, label, Icon], index) => (
            <div key={path}>
              {[0, 6, 9].includes(index) && (
                <span className="nav-caption">
                  {index === 0 ? 'WORKSPACE' : index === 6 ? 'INTELLIGENCE' : 'PREFERENCES'}
                </span>
              )}
              <NavLink
                end={path === '/'}
                to={path}
                title={collapsed ? label : undefined}
                aria-label={label}
              >
                <Icon size={18} />
                <span>{label}</span>
                {path === '/ai' && <span className="new-badge">NEW</span>}
              </NavLink>
            </div>
          ))}
          <button
            className="help-link"
            title={collapsed ? 'Help & support' : undefined}
            onClick={() => setHelpOpen(!helpOpen)}
            aria-expanded={helpOpen}
          >
            <CircleHelp size={18} />
            <span>Help & support</span>
          </button>
          {helpOpen && (
            <div className="help-popover">
              <h3>Your research workspace</h3>
              <p>
                Search companies in Stocks, organize a watchlist, or record investments in
                Portfolio.
              </p>
              <p>
                Prices may be delayed. This workspace records investments and does not execute
                trades.
              </p>
              <button onClick={() => setHelpOpen(false)}>Got it</button>
            </div>
          )}
        </nav>
        <div className="sidebar-bottom">
          <div className="research-card">
            <Sparkles size={20} />
            <h3>Your next perspective.</h3>
            <p>Turn market questions into a little more clarity.</p>
            <Link to="/ai">
              Explore Market AI <ArrowUpRight size={16} />
            </Link>
          </div>
          {user ? (
            <div className="profile">
              <span className="avatar">{user.name.slice(0, 2).toUpperCase()}</span>
              <span>
                <strong>{user.name}</strong>
                <small>Personal account</small>
              </span>
              <button
                className="icon-button"
                aria-label="Sign out"
                onClick={async () => {
                  await send('/auth/logout');
                  client.clear();
                  window.location.assign('/');
                }}
              >
                <LogOut size={16} />
              </button>
            </div>
          ) : (
            <Link className="sign-in" to="/auth">
              Sign in to your workspace <ArrowUpRight size={16} />
            </Link>
          )}
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <button
            className="mobile-menu icon-button"
            aria-label="Open navigation"
            onClick={() => setOpen(true)}
          >
            <Menu />
          </button>
          <div className="breadcrumb">
            <span className="breadcrumb-workspace">Workspace</span> <span>/</span>{' '}
            <strong>{links.find(([p]) => p === location.pathname)?.[1] ?? 'Stock details'}</strong>
          </div>
          <div className="topbar-actions">
            <StockSearch />
            <span className="header-status">
              <i />
              Research workspace
            </span>
            <button
              className="icon-button"
              aria-label="Toggle theme"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            >
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <NotificationMenu />
            <Link className="avatar small" to={user ? '/settings' : '/auth'}>
              {user ? user.name.slice(0, 2).toUpperCase() : '↗'}
            </Link>
          </div>
        </header>
        <main className="main-content">
          <Outlet />
        </main>
        <footer>
          <span>© {new Date().getFullYear()} XMarket</span>
          <span>Research only · Investing involves risk · Data may be delayed</span>
          <span className="footer-dot">
            ● <span>Built for perspective</span>
          </span>
        </footer>
      </div>
    </div>
  );
}
