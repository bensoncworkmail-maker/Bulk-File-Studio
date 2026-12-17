@echo off
setlocal
cd /d "%~dp0" || exit /b 1
set "out=Benchmark-%RANDOM%-%RANDOM%"
mkdir "%out%" || exit /b 1
echo Results: "%CD%\%out%"
echo Running 5 rounds with 4 and 8 workers on TEMP. Allow several minutes.
node build\compare-benchmark.js --counts=1000,5000,10000 --workers=4,8 --repeat=5 --mixed >"%out%\matrix.jsonl" 2>"%out%\summary.txt"
if errorlevel 1 goto failed
type "%out%\summary.txt"
echo Measuring individual operations...
node build\compare-benchmark.js --profile --workers=1,4,8 >"%out%\profile.jsonl" 2>"%out%\profile.txt"
if errorlevel 1 goto failed
echo Testing the comparison page. Leave the test window untouched.
node build\compare-ui-benchmark.js --serial >"%out%\ui-serial.jsonl" 2>"%out%\ui-serial.log"
if errorlevel 1 goto failed
node build\compare-ui-benchmark.js >"%out%\ui.jsonl" 2>"%out%\ui.log"
if errorlevel 1 goto failed
node build\compare-ui-benchmark.js --navigation >"%out%\navigation.jsonl" 2>"%out%\navigation.log"
if errorlevel 1 goto failed
echo Done. Review local paths before sharing "%out%".
pause
exit /b 0
:failed
echo Incomplete. Check "%out%" for errors.
pause
exit /b 1
