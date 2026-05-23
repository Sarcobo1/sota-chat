# Quick Start Guide - Cloudflare Workers Caching Layer

## 5-Minute Setup

### Step 1: Prerequisites
```bash
# Install Node.js 16+ from https://nodejs.org/
# Then install Cloudflare Wrangler globally:
npm install -g wrangler

# Verify installation:
wrangler --version
npm --version
```

### Step 2: Clone & Setup
```bash
cd sota-chat-main/workers

# Copy environment template
cp .env.example .env

# Get required API keys:
# 1. HuggingFace token: https://huggingface.co/settings/tokens
# 2. Backblaze B2: https://www.backblaze.com/b2/
# 3. Cloudflare Account ID: https://dash.cloudflare.com/
```

### Step 3: Configure Environment
Edit `.env` with your credentials:
```bash
ACCOUNT_ID=your_account_id
HF_TOKEN=hf_xxxxxxxxxxxxx
B2_KEY_ID=your_key_id
B2_APP_KEY=your_app_key
B2_BUCKET=sota-chat
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_KEY=your_service_key
```

### Step 4: Deploy
```bash
# Install dependencies
npm install

# Login to Cloudflare (one time)
wrangler login

# Deploy to production
npm run deploy

# Or use the setup script:
# Windows: .\deploy.bat
# Mac/Linux: chmod +x deploy.sh && ./deploy.sh
```

### Step 5: Test Deployment
```bash
# Check health
curl https://YOUR_WORKER.workers.dev/health

# Test news API
curl https://YOUR_WORKER.workers.dev/api/news?sort=latest

# Manually trigger sync
curl -X POST https://YOUR_WORKER.workers.dev/admin/sync/news

# View logs
wrangler tail
```

## Performance Check

After deployment, you should see:
- ✅ Models API: ~50ms response time (cached)
- ✅ News API: ~30ms response time (cached)
- ✅ Counters: ~10ms response time
- ✅ Health check: ~20ms response time

If slower, check:
1. KV namespace connectivity: `wrangler kv:namespace list`
2. Worker logs: `wrangler tail`
3. Cloudflare dashboard for errors

## Common Issues

### "KV namespace not found"
```bash
# List your KV namespaces
wrangler kv:namespace list

# Create if missing
wrangler kv:namespace create "KV"
```

### "401 Unauthorized" on HuggingFace
```bash
# Verify token is valid
curl -H "Authorization: Bearer YOUR_HF_TOKEN" \
  https://huggingface.co/api/models?limit=1
```

### "B2 upload failed"
1. Check B2 credentials in `.env`
2. Verify bucket exists: `B2_BUCKET=sota-chat`
3. Check B2 API access is enabled

### "Cache hits are low"
- Wait for first cron job to run (check wrangler tail)
- Or manually trigger: `curl -X POST YOUR_WORKER/admin/sync/news`
- Check cache duration settings in code

## Next Steps

1. ✅ **Monitor Performance**: Check X-Cache headers in response
2. ✅ **Update Frontend**: Use `cloudflare-api-client.ts`
3. ✅ **Set Alerts**: Monitor cache miss rates
4. ✅ **Scale to Regions**: Deploy to multiple Cloudflare locations

## Useful Commands

```bash
# Local development
npm run dev

# Deploy to staging
npm run deploy:staging

# Deploy to production
npm run deploy

# View live logs
wrangler tail

# List KV data
wrangler kv:key list

# Get specific KV value
wrangler kv:key get models:llm:page0 --namespace-id=YOUR_KV_ID

# Delete KV value
wrangler kv:key delete models:llm:page0 --namespace-id=YOUR_KV_ID

# Sync KV between environments
wrangler kv:key put models:llm:page0 --path=data.json --env production
```

## Architecture Summary

```
┌─────────────┐
│   Browser   │
└──────┬──────┘
       │ fetch()
       ▼
┌──────────────────────────────────┐
│  Cloudflare Workers (Workers.dev) │
│  - /api/models                    │
│  - /api/news                      │
│  - /api/counters                  │
│  - /api/upload                    │
└──────┬──────┬──────────┬──────────┘
       │      │          │
       ▼      ▼          ▼
    ┌─KV─┐ ┌─B2──┐  ┌─Supabase─┐
    │Cache│ │Media│  │Database  │
    │ <5ms │ │CDN  │  │(sync)    │
    └──────┘ └─────┘  └──────────┘

Cron Jobs (every 15-30min):
- Fetch from HuggingFace API
- Fetch from RSS feeds
- Store in KV Cache
- Sync counters from Supabase
```

## Cost per Month
- **Cloudflare Workers**: FREE (100k requests/day)
- **KV Store**: $0.50
- **B2 Storage**: $6.00 (100GB)
- **B2 Egress**: FREE (Cloudflare alliance)
- **Total**: ~$7/month for unlimited scale 🚀

---

For detailed documentation, see [SETUP.md](./SETUP.md) and [INTEGRATION_GUIDE.md](./INTEGRATION_GUIDE.md)
