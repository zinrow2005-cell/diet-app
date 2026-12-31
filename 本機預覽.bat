@echo off
chcp 65001 >nul
rem 雙擊這個檔就能在本機開起來（不能直接雙擊 index.html，瀏覽器會擋掉讀取 JSON）
cd /d "%~dp0"
set PORT=8765
echo ----------------------------------------
echo   本機預覽： http://localhost:%PORT%
echo   關掉這個視窗就會停止
echo ----------------------------------------
start "" "http://localhost:%PORT%"
python -m http.server %PORT%
if errorlevel 1 py -m http.server %PORT%
pause
