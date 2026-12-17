@echo off
setlocal DisableDelayedExpansion
cd /d "%~dp0" || exit /b 1
echo Bulk File Studio - V01 V02 V03 - isolated Windows checks
echo No installer will run. Leave the test window alone.
if "%~1"=="" goto full
set "BFS_RETRY_REPORT=%~f1"
echo Partial retry only. Run without arguments for complete acceptance.
call npm run verify:windows -- --build --show-report --retry
goto finish
:full
echo Building both packages and running the full suite.
call npm run verify:windows -- --build --show-report
:finish
set "code=%errorlevel%"
if not "%code%"=="0" echo Checks failed or incomplete. See the console and local logs.
echo Press any key to close.
pause >nul
exit /b %code%
