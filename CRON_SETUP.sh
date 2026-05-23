#!/bin/bash

# Background Cron Job - Refresh News from RSS Feeds
# Run every 15 minutes via cron:
# */15 * * * * curl -X POST http://localhost:3000/api/news/refresh

# Background Cron Job - Refresh Papers from ArXiv API
# Run every 60 minutes via cron:
# 0 * * * * curl -X POST http://localhost:3000/api/papers/refresh

# Add these to your crontab with: crontab -e

# Example: Complete crontab setup
# */15 * * * * curl -s -X POST http://localhost:3000/api/news/refresh >> /var/log/sota-news-refresh.log 2>&1
# 0 * * * * curl -s -X POST http://localhost:3000/api/papers/refresh >> /var/log/sota-papers-refresh.log 2>&1

# For Docker/Kubernetes, use your container orchestration platform's scheduler
# For Vercel/serverless, use external cron service like EasyCron or cron.io
