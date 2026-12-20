@echo off
title Publicar FaunaLog no GitHub
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0publicar-github.ps1"
echo.
pause
