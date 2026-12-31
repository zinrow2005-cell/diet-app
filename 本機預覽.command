#!/bin/bash
# 双擊這個檔就能在本機開起來（不能直接雙擊 index.html，瀏覽器會擋掉讀取 JSON）
cd "$(dirname "$0")" || exit 1
PORT=8765
echo "----------------------------------------"
echo "  本機預覽： http://localhost:$PORT"
echo "  關掉這個視窗（或按 Ctrl+C）就會停止"
echo "----------------------------------------"
( sleep 1; open "http://localhost:$PORT" 2>/dev/null ) &
python3 -m http.server "$PORT" 2>/dev/null || python -m http.server "$PORT"
