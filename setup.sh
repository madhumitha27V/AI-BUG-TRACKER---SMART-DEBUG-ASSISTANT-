#!/bin/bash

echo "Setting up Intelligent Log Analyzer..."
echo

echo "[1/4] Installing root dependencies..."
npm install
if [ $? -ne 0 ]; then
    echo "ERROR: Failed to install root dependencies"
    exit 1
fi

echo
echo "[2/4] Installing backend dependencies..."
cd backend
npm install
if [ $? -ne 0 ]; then
    echo "ERROR: Failed to install backend dependencies"
    exit 1
fi

echo
echo "[3/4] Installing frontend dependencies..."
cd ../frontend
npm install
if [ $? -ne 0 ]; then
    echo "ERROR: Failed to install frontend dependencies"
    exit 1
fi

echo
echo "[4/4] Initializing database..."
cd ../backend
npm run init-db
if [ $? -ne 0 ]; then
    echo "ERROR: Failed to initialize database"
    exit 1
fi

cd ..
echo
echo "✅ Setup completed successfully!"
echo
echo "Next steps:"
echo "1. Copy backend/.env.example to backend/.env"
echo "2. Add your OpenAI API key to backend/.env"
echo "3. Run 'npm run dev' to start both servers"
echo