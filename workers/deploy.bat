# REM Deploy Cloudflare Workers Setup Script for Windows
# This script automates the deployment process on Windows

@echo off
setlocal enabledelayedexpansion

echo.
echo 🚀 SOTA Chat - Cloudflare Workers Deployment (Windows)
echo ===========================================================
echo.

REM Check prerequisites
echo ✓ Checking prerequisites...

where wrangler >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo ❌ wrangler not found. Install with: npm install -g wrangler
    exit /b 1
)

where npm >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo ❌ npm not found. Please install Node.js and npm
    exit /b 1
)

echo ✓ Prerequisites OK
echo.

REM Check .env file
echo 📋 Checking environment...

if not exist .env (
    echo ⚠️  .env file not found. Creating from .env.example...
    copy .env.example .env
    echo 📝 Please edit .env with your credentials
    exit /b 0
)

echo ✓ .env file found
echo.

REM Install dependencies
echo 📦 Installing dependencies...
call npm install

echo.
echo 🔧 Setting up Cloudflare...

REM Check if user is logged in
wrangler whoami >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo 🔐 Please log in to Cloudflare...
    call wrangler login
)

echo.
echo 📚 Creating KV namespaces...

REM Create KV namespaces
for /f "delims=" %%i in ('wrangler kv:namespace create "KV" 2^>^&1 ^| findstr "id"') do set KV_ID=%%i
for /f "delims=" %%i in ('wrangler kv:namespace create "KV" --preview 2^>^&1 ^| findstr "id"') do set KV_PREVIEW_ID=%%i

echo ✓ KV Namespaces created
echo.

REM Build
echo 🔨 Building worker...
call npm run build

echo.
echo 🚀 Deploying to Cloudflare...
call npm run deploy

echo.
echo ✅ Deployment complete!
echo.
echo 📊 Next steps:
echo   1. Visit: https://dash.cloudflare.com/workers
echo   2. Find your 'sota-chat-api' worker
echo   3. Set environment variables in Settings
echo   4. Test health check: curl https://YOUR-WORKER.workers.dev/health
echo.
echo 🧪 Test the deployment:
echo   curl https://YOUR-WORKER.workers.dev/api/news?sort=latest
echo.
