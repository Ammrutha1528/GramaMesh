@echo off
setlocal enabledelayedexpansion
cd /d "%~dp0"

echo ============================================
echo   GramaMesh VMS - Automatic Project Setup
echo ============================================
echo.

:: 1. Check Node.js
where node >nul 2>nul
if errorlevel 1 (
    echo [!] Node.js not found. Attempting to install Node.js LTS via winget...
    where winget >nul 2>nul
    if errorlevel 1 (
        echo [ERROR] winget is not available. Please install Node.js 20+ manually from https://nodejs.org
        pause
        exit /b 1
    )
    winget install --id OpenJS.NodeJS.LTS -e --accept-package-agreements --accept-source-agreements
    if errorlevel 1 (
        echo [ERROR] Failed to install Node.js automatically. Please install from https://nodejs.org
        pause
        exit /b 1
    )
    echo [OK] Node.js installed. Please close and re-run setup.bat so PATH refreshes.
    pause
    exit /b 0
)

for /f "tokens=*" %%v in ('node -v') do set NODE_VER=%%v
echo [OK] Node.js detected: %NODE_VER%

:: 2. Check .env.local
if not exist ".env.local" (
    echo [!] .env.local not found. Creating template .env.local...
    (
        echo NEXT_PUBLIC_SUPABASE_URL=
        echo NEXT_PUBLIC_SUPABASE_ANON_KEY=
        echo SUPABASE_SERVICE_ROLE_KEY=
        echo APP_URL=http://localhost:3000
        echo DISPATCH_SECRET=
        echo BREVO_SMTP_HOST=smtp-relay.brevo.com
        echo BREVO_SMTP_PORT=587
        echo BREVO_SMTP_USER=
        echo BREVO_SMTP_PASS=
        echo BREVO_SENDER_EMAIL=
        echo VONAGE_API_KEY=
        echo VONAGE_API_SECRET=
        echo VONAGE_FROM=GramaMesh
    ) > .env.local
    echo [ACTION REQUIRED] Created .env.local template. Please paste your keys into .env.local before running start.bat.
) else (
    echo [OK] .env.local found.
)

:: 3. Install npm dependencies
echo.
echo [1/2] Installing project dependencies (npm install)...
call npm install
if errorlevel 1 (
    echo [ERROR] npm install failed. Check your internet connection and try again.
    pause
    exit /b 1
)

:: 4. Verify TypeScript
echo.
echo [2/2] Running TypeScript verification (npm run typecheck)...
call npm run typecheck
if errorlevel 1 (
    echo [WARN] Typecheck reported issues. Check the output above.
) else (
    echo [OK] Typecheck passed!
)

echo.
echo ============================================
echo   Setup Complete! Double-click start.bat
echo   to launch GramaMesh on http://localhost:3000
echo ============================================
pause
