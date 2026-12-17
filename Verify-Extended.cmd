@echo off
setlocal DisableDelayedExpansion
cd /d "%~dp0" || exit /b 1
echo V04 + V05 - Allow several minutes and at least 3 GiB free on local TEMP.
echo Synthetic data only. No installers or production profiles.
call npm run verify:extended -- --show-report
set "code=%errorlevel%"
echo Press any key to close.
pause >nul
exit /b %code%
