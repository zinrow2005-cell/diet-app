#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
build_portions_json.py — 把人工校對的 portions.csv 轉成 App 讀的 portions.json。

用法：
  python3 tools/build_portions_json.py            # 讀 data/portions.csv，寫 data/portions.json
  python3 tools/build_portions_json.py --check    # 只檢查，不寫檔

CSV 欄位：類型、關鍵字、份量標籤、公克、來源與備註
  類型＝類別 → 依「食品分類」套用的預設份量（例如水果類都是 1 份 100g）
  類型＝食物 → 依「食物名稱包含關鍵字」套用的份量（例如「雞胸」→ 1 份 30g）

規則：
  - 食物關鍵字越長越優先（「嫩豆腐」先於「豆腐」）。
  - 同一個食物可以有多列，就會出現多個份量按鈕。
  - 公克數必須 > 0；空值或 0 會被跳過並提示。
"""

import argparse
import csv
import json
import os
import sys
from datetime import datetime

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
CSV_PATH = os.path.join(ROOT, "data", "portions.csv")
JSON_PATH = os.path.join(ROOT, "data", "portions.json")


def to_num(v):
    try:
        n = float(str(v).replace(",", "").strip())
        return n if n > 0 else None
    except (TypeError, ValueError):
        return None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--csv", default=CSV_PATH)
    ap.add_argument("--out", default=JSON_PATH)
    ap.add_argument("--check", action="store_true")
    args = ap.parse_args()

    if not os.path.exists(args.csv):
        sys.exit(f"找不到 {args.csv}")

    cats, foods, skipped = [], [], 0
    with open(args.csv, encoding="utf-8-sig", newline="") as f:
        for i, row in enumerate(csv.DictReader(f), start=2):
            kind = (row.get("類型") or "").strip()
            key = (row.get("關鍵字") or "").strip()
            label = (row.get("份量標籤") or "").strip()
            grams = to_num(row.get("公克"))
            note = (row.get("來源與備註") or "").strip()
            if not key or not label or not grams:
                print(f"[!] 第 {i} 列資料不完整，已跳過：{row}", file=sys.stderr)
                skipped += 1
                continue
            item = {"key": key, "label": label, "grams": grams, "note": note}
            if kind in ("類別", "类别", "category", "Category"):
                cats.append(item)
            else:
                foods.append(item)

    # 食物關鍵字長的排前面，避免「豆腐」蓋掉「嫩豆腐」
    foods.sort(key=lambda x: -len(x["key"]))

    payload = {
        "meta": {
            "version": datetime.now().strftime("%Y.%m"),
            "count": len(cats) + len(foods),
            "updated_at": datetime.now().isoformat(timespec="seconds"),
            "note": "份量為常見容器／食物代換表的參考值，非實測；使用者可自行改克數。",
        },
        "category_defaults": cats,
        "foods": foods,
    }

    if args.check:
        print(f"[i] 類別預設 {len(cats)} 條、食物 {len(foods)} 條，跳過 {skipped} 列")
        return

    with open(args.out, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=1)
    size = os.path.getsize(args.out) / 1024
    print(f"[OK] {args.out}：類別 {len(cats)} 條、食物 {len(foods)} 條，{size:.1f} KB（跳過 {skipped} 列）")


if __name__ == "__main__":
    main()
