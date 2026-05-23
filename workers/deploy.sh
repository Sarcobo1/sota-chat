#!/bin/bash

# Deploy Cloudflare Workers Setup Script
# This script automates the deployment process

set -e

echo "🚀 SOTA Chat - Cloudflare Workers Deployment"
echo "==========================================="
echo ""

# Check prerequisites
echo "✓ Checking prerequisites..."

if ! command -v wrangler &> /dev/null; then
    echo "❌ wrangler not found. Install with: npm install -g wrangler"
    exit 1
fi

if ! command -v npm &> /dev/null; then
    echo "❌ npm not found. Please install Node.js and npm"
    exit 1
fi

echo "✓ Prerequisites OK"
echo ""

# Check .env file
echo "📋 Checking environment..."

if [ ! -f .env ]; then
    echo "⚠️  .env file not found. Creating from .env.example..."
    cp .env.example .env
    echo "📝 Please edit .env with your credentials"
    exit 0
fi

echo "✓ .env file found"
echo ""

# Install dependencies
echo "📦 Installing dependencies..."
npm install

echo ""
echo "🔧 Setting up Cloudflare..."

# Check if user is logged in
if ! wrangler whoami &> /dev/null; then
    echo "🔐 Please log in to Cloudflare..."
    wrangler login
fi

echo ""
echo "📚 Creating KV namespaces..."

# Create KV namespaces
KV_ID=$(wrangler kv:namespace create "KV" 2>&1 | grep -o '"id": "[^"]*"' | head -1 | cut -d'"' -f4)
KV_PREVIEW_ID=$(wrangler kv:namespace create "KV" --preview 2>&1 | grep -o '"id": "[^"]*"' | cut -d'"' -f4)

echo "✓ KV Namespaces created:"
echo "  Production: $KV_ID"
echo "  Preview: $KV_PREVIEW_ID"
echo ""

# Update wrangler.toml
echo "🔄 Updating configuration..."
sed -i.bak "s/YOUR_KV_ID/$KV_ID/" wrangler.toml
sed -i.bak "s/YOUR_KV_PREVIEW_ID/$KV_PREVIEW_ID/" wrangler.toml
rm -f wrangler.toml.bak

echo "✓ Configuration updated"
echo ""

# Build
echo "🔨 Building worker..."
npm run build

echo ""
echo "🚀 Deploying to Cloudflare..."
npm run deploy

echo ""
echo "✅ Deployment complete!"
echo ""
echo "📊 Next steps:"
echo "  1. Visit: https://dash.cloudflare.com/workers"
echo "  2. Find your 'sota-chat-api' worker"
echo "  3. Set environment variables in Settings"
echo "  4. Test health check: curl https://YOUR-WORKER.workers.dev/health"
echo ""
echo "🧪 Test the deployment:"
echo "  curl https://YOUR-WORKER.workers.dev/api/news?sort=latest"
echo ""
