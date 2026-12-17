@echo off
setlocal
cd /d "%~dp0" || exit /b 1
echo Bulk File Studio - V01 V02 V03 - isolated Windows checks
echo Builds both packages. No installer will run. Leave the test window alone.
call npm run verify:windows -- --build --show-report
set "code=%errorlevel%"
if not "%code%"=="0" echo Checks failed or incomplete. See the console and local logs.
echo Press any key to close.
pause >nul
exit /b %code%
