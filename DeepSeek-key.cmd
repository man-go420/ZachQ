@echo off
cd /d "%~dp0"
where node.exe >nul 2>&1 || (echo Install Node.js LTS from https://nodejs.org and reopen this file. & pause & exit /b)
node deepseek.cjs key
pause
