export interface User {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  role: string;
}
export interface Quote {
  symbol: string;
  price: number;
  change: number;
  changePercent: number;
  high: number;
  low: number;
  previousClose: number;
  timestamp: string;
  source: string;
  freshness: string;
  currency: string;
}
export interface Watchlist {
  id: string;
  name: string;
  stocks: { symbol: string; position: number }[];
}
export interface Transaction {
  id: string;
  symbol: string;
  transactionType: string;
  quantity: string;
  price: string;
  fees: string;
  transactionDate: string;
}
export interface Portfolio {
  id: string;
  name: string;
  baseCurrency: string;
  transactions: Transaction[];
}
export interface News {
  id: number;
  headline: string;
  summary: string;
  source: string;
  url: string;
  datetime: number;
  image?: string;
  category?: string;
}
export interface Alert {
  id: string;
  symbol: string;
  condition: string;
  targetPrice: string;
  enabled: boolean;
}
