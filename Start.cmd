@echo off
cd /d "%~dp0"
where node.exe >nul 2>&1 || (echo Install Node.js LTS from https://nodejs.org and reopen this file. & pause & exit /b)
rem One line, because an update can replace this file while it runs.
(node update.cjs && node server.cjs) & pause & exit /b
