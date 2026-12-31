@echo off
title APAGON - La guerra de prueba
cd /d "%~dp0"
node scripts\apagon\jugar.mjs --guerra
pause
