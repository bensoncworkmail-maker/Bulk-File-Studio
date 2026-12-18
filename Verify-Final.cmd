@echo off
setlocal DisableDelayedExpansion
cd /d "%~dp0" || exit /b 1
echo Bulk File Studio - candidate checks, V01-V05 and all comparison groups
echo Use a clean branch with dependencies installed. Keep at least 10 GiB free on TEMP.
echo This builds both packages without running the installer. Leave the test window alone.
call npm run verify:windows -- --build --final --show-report
set "code=%errorlevel%"
if not "%code%"=="0" echo Checks failed or incomplete. Inspect results.json and the local logs.
echo Share only results.json. Manual installation and native interaction checks remain separate.
pause
exit /b %code%
