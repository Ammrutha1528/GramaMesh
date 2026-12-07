@echo off
cd /d "%~dp0"

echo ============================================
echo   GramaMesh VMS - Starting Local Server
echo ============================================
echo.

where node >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Node.js is not installed. Please run setup.bat first.
    pause
    exit /b 1
)

if not exist "node_modules" (
    echo [!] node_modules missing. Running npm install first...
    call npm install
    if errorlevel 1 (
        echo [ERROR] npm install failed.
        pause
        exit /b 1
    )
)

if not exist ".env.local" (
    echo [WARNING] .env.local not found! Run setup.bat and add your Supabase/Brevo/Vonage keys.
    echo.
)

echo Opening http://localhost:3000 in your browser shortly...
start "" cmd /c "timeout /t 4 /nobreak >nul && start http://localhost:3000"

call npm run dev
pause
