# SEO Magpie API

Cloudflare Workers backend for SEO Magpie.

## Setup

### 1. Install Wrangler

```bash
npm install -g wrangler
wrangler login
```

### 2. Create Resources

```bash
# Create D1 database
npm run db:create
# Note the database_id and update wrangler.toml

# Create KV namespace for caching
npm run kv:create
# Note the id and update wrangler.toml

# Create R2 bucket for reports
npm run r2:create
```

### 3. Update wrangler.toml

Replace placeholder IDs with actual values from step 2.

### 4. Set Secrets

```bash
# Required
npm run secret:jwt
# Enter a secure random string

# Optional (for full functionality)
npm run secret:firecrawl
npm run secret:seranking
npm run secret:pagespeed
```

### 5. Initialize Database

```bash
npm run db:migrate
```

### 6. Deploy

```bash
npm run deploy
```

## Local Development

```bash
# Run migrations locally
npm run db:migrate:local

# Start dev server
npm run dev
```

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login and get JWT

### Sites
- `GET /api/sites` - List user's sites
- `POST /api/sites` - Add a site
- `GET /api/sites/:id` - Get site details
- `DELETE /api/sites/:id` - Remove site

### Audits
- `POST /api/sites/:id/audit` - Trigger site audit
- `GET /api/sites/:id/audits` - Get audit history
- `GET /api/audits/:id` - Get audit details

### PageSpeed
- `GET /api/pagespeed?url=...` - Get PageSpeed data

### Crawl (Firecrawl)
- `POST /api/crawl` - Start crawl job
- `GET /api/crawl/:id` - Get crawl status/results

### SERP (SE Ranking)
- `GET /api/serp?keyword=...&domain=...` - Check SERP position
- `GET /api/backlinks?domain=...` - Get backlinks data

## Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| JWT_SECRET | Secret for JWT signing | Yes |
| FIRECRAWL_API_KEY | Firecrawl API key | No |
| SE_RANKING_API_KEY | SE Ranking API key | No |
| PAGESPEED_API_KEY | Google PageSpeed API key | No |
