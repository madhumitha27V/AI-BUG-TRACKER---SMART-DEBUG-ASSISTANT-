@echo off
echo Setting up Intelligent Log Analyzer...
echo.

echo [1/4] Installing root dependencies...
call npm install
if errorlevel 1 (
    echo ERROR: Failed to install root dependencies
    exit /b 1
)

echo.
echo [2/4] Installing backend dependencies...
cd backend
call npm install
if errorlevel 1 (
    echo ERROR: Failed to install backend dependencies
    exit /b 1
)

echo.
echo [3/4] Installing frontend dependencies...
cd ..\frontend
call npm install
if errorlevel 1 (
    echo ERROR: Failed to install frontend dependencies
    exit /b 1
)

echo.
echo [4/4] Initializing database...
cd ..\backend
call npm run init-db
if errorlevel 1 (
    echo ERROR: Failed to initialize database
    exit /b 1
)

cd ..
echo.
echo ✅ Setup completed successfully!
echo.
echo Next steps:
echo 1. Copy backend\.env.example to backend\.env
echo 2. Add your OpenAI API key to backend\.env
echo 3. Run 'npm run dev' to start both servers
echo.
pause