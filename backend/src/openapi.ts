type Schema = Record<string, unknown>;
const string = { type: 'string' },
  number = { type: 'number' },
  boolean = { type: 'boolean' };
const bodies: Record<string, Schema> = {
  '/auth/firebase': { idToken: string },
  '/auth/register': {
    name: string,
    email: { type: 'string', format: 'email' },
    password: { type: 'string', minLength: 12, maxLength: 128 },
  },
  '/auth/login': { email: string, password: string },
  '/auth/forgot-password': { email: string },
  '/auth/reset-password': { token: string, password: { type: 'string', minLength: 12 } },
  '/auth/verify-email': { token: string },
  '/auth/profile': { name: string },
  '/watchlists': { name: string },
  '/watchlists/{id}': { name: string },
  '/watchlists/{id}/stocks': { symbol: string },
  '/watchlists/{id}/order': { symbols: { type: 'array', items: string } },
  '/portfolios': { name: string, baseCurrency: { type: 'string', enum: ['USD'] } },
  '/portfolios/{id}/transactions': {
    symbol: string,
    transactionType: { type: 'string', enum: ['BUY', 'SELL'] },
    quantity: number,
    price: number,
    fees: number,
    currency: { type: 'string', enum: ['USD'] },
    transactionDate: { type: 'string', format: 'date-time' },
  },
  '/alerts': {
    symbol: string,
    condition: { type: 'string', enum: ['ABOVE', 'BELOW', 'PERCENT_UP', 'PERCENT_DOWN'] },
    targetPrice: number,
    enabled: boolean,
  },
  '/settings': {
    theme: { type: 'string', enum: ['dark', 'light'] },
    preferredCurrency: { type: 'string', enum: ['USD'] },
    notificationPreferences: { type: 'object', additionalProperties: boolean },
  },
  '/screener/saved': { name: string, filters: { type: 'object' } },
  '/ai/chat': {
    message: string,
    symbols: { type: 'array', maxItems: 5, items: string },
    conversationId: string,
    includePortfolio: boolean,
  },
};
const endpoints: Record<string, string[]> = {
  '/stocks/market-status': ['get'],
  '/stocks/quotes': ['get'],
  '/auth/firebase': ['post'],
  '/health': ['get'],
  '/ready': ['get'],
  '/auth/register': ['post'],
  '/auth/login': ['post'],
  '/auth/logout': ['post'],
  '/auth/refresh': ['post'],
  '/auth/forgot-password': ['post'],
  '/auth/reset-password': ['post'],
  '/auth/verify-email': ['post'],
  '/auth/send-verification': ['post'],
  '/auth/me': ['get'],
  '/auth/profile': ['put'],
  '/stocks/search': ['get'],
  '/stocks/market-overview': ['get'],
  '/stocks/top-gainers': ['get'],
  '/stocks/top-losers': ['get'],
  '/stocks/most-active': ['get'],
  '/stocks/{symbol}': ['get'],
  '/stocks/{symbol}/history': ['get'],
  '/news': ['get'],
  '/news/{symbol}': ['get'],
  '/watchlists': ['get', 'post'],
  '/watchlists/{id}': ['put', 'delete'],
  '/watchlists/{id}/stocks': ['post'],
  '/watchlists/{id}/stocks/{symbol}': ['delete'],
  '/watchlists/{id}/order': ['put'],
  '/portfolios': ['get', 'post'],
  '/portfolios/{id}': ['get'],
  '/portfolios/{id}/transactions': ['post'],
  '/portfolios/{id}/performance': ['get'],
  '/screener': ['get'],
  '/screener/saved': ['get', 'post'],
  '/alerts': ['get', 'post'],
  '/alerts/{id}': ['put', 'delete'],
  '/notifications': ['get'],
  '/notifications/{id}/read': ['put'],
  '/settings': ['get', 'put'],
  '/ai/conversations': ['get'],
  '/ai/chat': ['post'],
  '/ai/stock-analysis': ['post'],
  '/ai/compare': ['post'],
};
const paths: Record<string, unknown> = {};
for (const [path, methods] of Object.entries(endpoints)) {
  const operations: Record<string, unknown> = {};
  for (const method of methods) {
    const body =
      bodies[path] ??
      (path.startsWith('/ai/')
        ? bodies['/ai/chat']
        : path === '/alerts/{id}'
          ? bodies['/alerts']
          : undefined);
    const parameters: unknown[] = [...path.matchAll(/\{(\w+)\}/g)].map((m) => ({
      name: m[1],
      in: 'path',
      required: true,
      schema: string,
    }));
    if (path === '/stocks/search')
      parameters.push({ name: 'q', in: 'query', required: true, schema: string });
      if (path === '/stocks/quotes')
        parameters.push({ name: 'symbols', in: 'query', required: true, schema: string, description: 'Comma-separated symbols, maximum 40' });
    if (path.endsWith('/history'))
      parameters.push({
        name: 'range',
        in: 'query',
        schema: { type: 'string', enum: ['1D', '1W', '1M', '3M', '6M', '1Y', '5Y', 'MAX'] },
      });
    if (path === '/screener')
      for (const name of ['minPrice', 'maxPrice', 'minChange', 'sort', 'direction', 'page'])
        parameters.push({ name, in: 'query', schema: string });
    operations[method] = {
      summary: method.toUpperCase() + ' ' + path,
      tags: [path.split('/')[1]],
      parameters,
      security:
        path.startsWith('/stocks') ||
        path.startsWith('/news') ||
        [
          '/health',
          '/ready',
          '/auth/register',
          '/auth/firebase',
          '/auth/login',
          '/auth/forgot-password',
          '/auth/reset-password',
          '/auth/verify-email',
        ].includes(path)
          ? []
          : [{ cookieAuth: [] }],
      ...(['post', 'put'].includes(method) && body
        ? {
            requestBody: {
              required: true,
              content: { 'application/json': { schema: { type: 'object', properties: body } } },
            },
          }
        : {}),
      responses: {
        '200': { description: 'Successful response: { data: ... }; collections may include meta' },
        '201': { description: 'Created: { data: ... }' },
        '400': { description: 'Invalid input' },
        '401': { description: 'Authentication required' },
        '403': { description: 'Origin rejected' },
        '404': { description: 'Resource not found or not owned' },
        '409': { description: 'Conflict; retry concurrent changes' },
        '422': { description: 'Unsupported provider capability' },
        '429': { description: 'Rate limited' },
        '502': { description: 'Upstream provider error' },
        '503': { description: 'Integration not configured' },
      },
    };
  }
  paths[path] = operations;
}
export const openapi = {
  openapi: '3.0.3',
  info: {
    title: 'xmarket API',
    version: '1.0.0',
    description:
      'Cookie-authenticated stock research API. Writes require an Origin matching APP_ORIGIN. Market data may be delayed. Most-active is explicitly unsupported by the current provider.',
  },
  servers: [{ url: '/api' }],
  components: { securitySchemes: { cookieAuth: { type: 'apiKey', in: 'cookie', name: 'access' } } },
  paths,
};
