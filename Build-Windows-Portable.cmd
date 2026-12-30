@echo off
setlocal
echo Developer build tool. Node.js and npm are only required on the build PC.
cd /d "%~dp0"
call "%~dp0build\ensure-dependencies.cmd"
if errorlevel 1 (
    echo Dependency setup did not complete. Fix the error above and retry.
    pause
    exit /b 1
)
call npm run dist:portable
if errorlevel 1 (echo Build failed. & pause & exit /b 1)
echo.
echo Build complete! The portable EXE is in the dist folder.
echo Portable:  BulkFileStudio-Portable-VERSION-ARCH.exe
echo This build does not generate an installer. Node.js and npm are not required on user PCs.
pause
endlocal
