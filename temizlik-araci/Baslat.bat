@echo off
set "TA_YOL=%~dp0TemizlikAraci.ps1"
powershell.exe -NoProfile -Command "Start-Process powershell.exe -Verb RunAs -ArgumentList ('-NoProfile -ExecutionPolicy Bypass -STA -WindowStyle Minimized -File \"' + $env:TA_YOL + '\"')"
if errorlevel 1 pause
