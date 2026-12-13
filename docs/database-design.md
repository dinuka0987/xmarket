# Database design

`backend/prisma/schema.prisma` is the source of truth. The initial SQL migration is committed.

| Parent         | Child                                       | Relationship                               |
| -------------- | ------------------------------------------- | ------------------------------------------ |
| User           | UserSettings                                | One-to-one, unique user ID                 |
| User           | Session, AuthToken                          | One-to-many; hashed unique secrets         |
| User           | Portfolio, Watchlist, PriceAlert            | One-to-many; indexed ownership             |
| User           | Notification, SavedScreener, AIConversation | One-to-many                                |
| Portfolio      | Transaction                                 | One-to-many; indexed portfolio/date        |
| Watchlist      | WatchlistStock                              | Unique watchlist/symbol, explicit position |
| AIConversation | AIMessage                                   | One-to-many; indexed conversation/date     |

Owned relationships cascade on deletion. AuditLog retains an optional scalar user ID without a cascade relation, so security events can survive account deletion. Prices, quantities, fees and alert thresholds use Decimal(24,10). Portfolio currency is explicit. User email is unique and normalized to lowercase. Roles and transaction/alert types are currently validated by API Zod schemas rather than PostgreSQL enum types.

Migration commands are in the root package. Never use `db push` to change a production schema. Create reviewed migrations with Prisma migrate dev against a disposable development database and deploy with migrate deploy.
