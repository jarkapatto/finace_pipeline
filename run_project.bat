@echo off
echo ====================================================
echo 🚀 Starting CashFlow Project (Frontend + Backend)...
echo ====================================================

:: 1. cd เข้าโฟลเดอร์ backend ก่อน แล้วค่อย activate venv และรัน
start "Backend" cmd /k "cd backend && call venv\Scripts\activate && uvicorn main:app --reload"

:: 2. cd เข้าโฟลเดอร์ frontend ก่อน แล้วค่อยรัน npm
start "Frontend" cmd /k "cd web_ui & npm run dev"

echo ✅ Both servers are starting in separate windows!