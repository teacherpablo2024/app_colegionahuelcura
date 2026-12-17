@echo off
setlocal
cd /d "%~dp0"
set "RUNTIME=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
if not exist "%RUNTIME%" set "RUNTIME=node"
echo profepablo_stem - Idea original de EduPuntos
echo.
echo Mantenga esta ventana abierta durante el uso.
echo Abra la direccion que aparece abajo en Chrome.
"%RUNTIME%" server.mjs
pause
