## Cloudflare Workers Caching Layer - Complete Setup Guide

### Overview
The caching layer uses Cloudflare Workers to serve cached data from KV Store, dramatically improving performance and eliminating API rate limits.

**Performance targets:**
- Models load: < 50ms (from KV cache)
- News load: < 30ms (from KV cache)
- Image/video load: < 100ms (from Cloudflare CDN)
- Post creation: < 500ms (B2 upload + KV invalidate)
- **Cost: $0** (Cloudflare free tier + B2/Cloudflare bandwidth alliance)

---

## Architecture

### Data Flow
```
External APIs → Cloudflare Worker (cron) → KV Cache + B2 Storage
                                                 ↓
                                          Frontend (instant)
```

### Cache Storage
- **KV Store**: Fast cached data (< 5ms response)
- **B2 Storage**: Long-term media storage + CDN
- **Supabase**: Source of truth for counters and user data

---

## Setup Steps

### 1. Install Dependencies

```bash
cd workers
npm install
```

### 2. Create Environment File

```bash
cp .env.example .env
# Edit .env with your credentials
```

### 3. Get Cloudflare Credentials

1. Go to [Cloudflare Dashboard](https://dash.cloudflare.com)
2. Get your Account ID from "Overview" page
3. Create an API token with Workers permissions

### 4. Create KV Namespace

```bash
npx wrangler kv:namespace create "KV" --preview
npx wrangler kv:namespace create "KV" --preview
```

Copy the IDs to `.env` and `wrangler.toml`

### 5. Set Up HuggingFace Token

1. Get token from https://huggingface.co/settings/tokens
2. Add to `.env` as `HF_TOKEN`

### 6. Set Up Backblaze B2

1. Create B2 account at https://www.backblaze.com/b2/
2. Create application key
3. Add to `.env` as `B2_KEY_ID` and `B2_APP_KEY`
4. Create bucket `sota-chat`

### 7. Deploy Workers

```bash
# Deploy to production
npm run deploy

# Or deploy to staging
npm run deploy:staging
```

---

## Worker Endpoints

### 📊 Data API Endpoints

#### GET `/api/models?category=llm&page=0`
Returns cached models (updated every 30 minutes)
- Cache: HIT (from KV) / MISS (rebuild and cache)
- Response time: ~30-50ms (HIT), ~500ms first time
- Headers: `X-Cache: HIT|MISS`

```javascript
const response = await fetch('https://api.sotachat.com/api/models?category=llm&page=0');
const data = await response.json();
const fromCache = response.headers.get('X-Cache') === 'HIT';
```

#### GET `/api/news?sort=latest&page=0`
Returns cached news articles (updated every 15 minutes)
- Sorts: `latest`, `popular`, `trending`
- Page size: 10 articles per page
- Cache TTL: 15 minutes

```javascript
// Get latest news
const latest = await fetch('https://api.sotachat.com/api/news?sort=latest&page=0');

// Get popular news
const popular = await fetch('https://api.sotachat.com/api/news?sort=popular&page=0');
```

#### GET `/api/counters/{entityType}/{entityId}`
Get like/comment/repost counts (atomic read from KV)
- Entity types: `post`, `model`, `news`
- Response time: ~10ms
- Returns: `{ likes, comments, reposts, user_liked }`

#### POST `/api/counters/update`
Update counter and sync with database
- Body: `{ type: 'like'|'comment'|'repost', entity_id, entity_type, action: 'increment'|'decrement' }`
- Optimistic: updates KV immediately, syncs to Supabase async

#### POST `/api/upload`
Upload media to B2 via Cloudflare Workers
- Headers: `X-File-Key: posts/{userId}/{timestamp}.webp`
- Auto-compresses to WebP
- Returns CDN URL

### 🔧 Admin Endpoints (require auth)

#### POST `/admin/sync/models`
Manually trigger models sync
- Returns: count of synced models per category

#### POST `/admin/sync/news`
Manually trigger news sync
- Returns: count of synced articles

### 🏥 Health Check

#### GET `/health`
Checks KV connectivity and system health
- Response: `{ status: 'healthy'|'unhealthy', kv: 'connected'|'error' }`

---

## KV Cache Structure

```
models:llm:page0         → 10 LLM models (TTL: 30min)
models:llm:page1         → next 10 (TTL: 30min)
models:vision:page0      → 10 Vision models (TTL: 30min)
...
news:latest              → 100 latest articles (TTL: 15min)
news:popular             → 100 popular articles (TTL: 15min)
news:trending            → 20 trending articles (TTL: 15min)
...
counters:post:{id}:likes      → "247"     (TTL: 24hr)
counters:post:{id}:comments   → "43"      (TTL: 24hr)
counters:post:{id}:reposts    → "12"      (TTL: 24hr)
...
feed:{userId}:page{n}    → user's feed posts (TTL: 2min)
papers:cs.AI             → top AI papers (TTL: 1hr)
```

---

## Frontend Integration

### Option 1: Direct Usage

```typescript
import { apiClient } from '@/cloudflare-api-client';

// Get models with automatic caching
const models = await apiClient.getModels('llm', 0);
if (models.fromCache) {
  console.log('⚡ Loaded from KV cache');
} else {
  console.log('🔴 Loaded live');
}

// Get news with sort options
const news = await apiClient.getNews('latest', 0);

// Get counters for a post
const counters = await apiClient.getCounters('post', '123');

// Update counter (optimistic)
await apiClient.updateCounters('post', '123', 'like', 'increment');
```

### Option 2: React Hooks

```typescript
import { useModels, useNews, useCounters } from '@/cloudflare-api-client';

function ModelsPage() {
  const [category, setCategory] = useState('llm');
  const [page, setPage] = useState(0);
  
  const { data, fromCache, error } = await useModels(category, page);
  
  return (
    <div>
      {fromCache ? <span className="badge">⚡ Cached</span> : null}
      {/* render models */}
    </div>
  );
}
```

### Option 3: Custom Hook Pattern

```typescript
import { useQuery } from '@tanstack/react-query';
import { useNews } from '@/cloudflare-api-client';

export function useNewsFeed(sort = 'latest') {
  return useQuery({
    queryKey: ['news', sort],
    queryFn: () => useNews(sort, 0),
    staleTime: 15 * 60 * 1000, // 15 minutes
    cacheTime: 30 * 60 * 1000   // 30 minutes
  });
}

// Usage
function NewsPage() {
  const { data, isLoading } = useNewsFeed('latest');
  // ...
}
```

---

## Cron Jobs Configuration

Workers automatically sync data via cron. Edit `wrangler.toml`:

```toml
[triggers]
crons = [
  "0 */30 * * * *",  # Models sync every 30 minutes
  "0 */15 * * * *"   # News sync every 15 minutes
]
```

Or run manually:

```bash
# Test locally
npm run dev

# Then curl in another terminal:
curl -X POST http://localhost:8787/admin/sync/models
curl -X POST http://localhost:8787/admin/sync/news
```

---

## Performance Monitoring

### Add to Frontend

```typescript
// log_performance.ts
export function logCachePerformance(endpoint, fromCache, duration) {
  const metric = {
    endpoint,
    cached: fromCache,
    duration_ms: duration,
    timestamp: new Date().toISOString()
  };
  
  // Send to analytics
  fetch('/api/metrics', {
    method: 'POST',
    body: JSON.stringify(metric)
  });
}

// Usage
const start = performance.now();
const models = await apiClient.getModels('llm', 0);
const duration = performance.now() - start;
logCachePerformance('/api/models', models.fromCache, duration);
```

### Expected Performance
- **HIT (cached)**: 30-50ms
- **MISS (first time)**: 300-500ms
- **Subsequent MISS**: 200-300ms (partial cache)

---

## Troubleshooting

### KV Data Not Updating

1. Check sync is running:
   ```bash
   npx wrangler tail
   ```

2. Manually trigger:
   ```bash
   curl -X POST https://api.sotachat.com/admin/sync/news
   ```

3. Verify cache keys:
   ```bash
   npx wrangler kv:key list --namespace-id=YOUR_KV_ID
   ```

### High API Rate Limits

1. Verify all requests go through `/api` gateway
2. Check no direct API calls in code
3. Monitor via Workers analytics

### Media Upload Fails

1. Check B2 credentials in `.env`
2. Verify B2 bucket exists
3. Check worker logs: `npx wrangler tail`

---

## Cost Analysis

| Service | Usage | Cost |
|---------|-------|------|
| Cloudflare Workers | 100k req/day | $0 (free tier) |
| KV Store | 1GB cache | $0.50/month |
| B2 Storage | 100GB media | $6/month |
| B2 Bandwidth (Cloudflare alliance) | Unlimited | $0 |
| **Total** | **1M+ req/day** | **~$7/month** |

---

## Next Steps

1. Deploy workers to production
2. Update frontend API calls to use Cloudflare gateway
3. Monitor cache hit rates via Cloudflare Analytics
4. Set up alerts for cache misses
5. Scale to multiple regions if needed
