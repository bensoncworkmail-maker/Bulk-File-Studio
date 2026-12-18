@echo off
setlocal DisableDelayedExpansion
cd /d "%~dp0" || exit /b 1
echo Drop an old text-results.json on this script to rerun failed groups only.
echo Synthetic text and recovery tests. Keep over 6 GiB free on TEMP.
echo Full run: 10 Big5 cycles, 10 local 32 MiB cycles, idle samples and synthetic 1 GiB writes.
echo For local 32 MiB only, run Verify-Text.cmd --local32.
echo Allow several minutes. Only share text-results.json.
echo Leave the test window open and do not interact until finished.
node build\verify-text.js "%~1"
set "code=%errorlevel%"
pause
exit /b %code%
