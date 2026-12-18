@echo off
setlocal DisableDelayedExpansion
cd /d "%~dp0" || exit /b 1
echo Synthetic text and recovery tests. Keep over 6 GiB free on TEMP.
echo Leave the test window open and do not interact until finished.
node build\verify-text.js
set "code=%errorlevel%"
pause
exit /b %code%
