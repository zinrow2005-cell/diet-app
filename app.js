/* 吃什麼 · 飲食紀錄
 * 單頁 PWA：資料來自 data/foods.json（由 build_food_db.py + export_web_json.py 產生）
 * 紀錄存在 localStorage，不上傳、不需要後端。
 */
(function () {
  "use strict";

  // ---------------------------------------------------------------- 常數
  var F = { id: 0, name: 1, alias: 2, cat: 3, kcal: 4, protein: 5, fat: 6, sat: 7,
            trans: 8, carb: 9, sugar: 10, fiber: 11, sodium: 12, dg: 13, por: 14 };
  var MEALS = [
    { k: "breakfast", label: "早餐" },
    { k: "lunch", label: "午餐" },
    { k: "dinner", label: "晚餐" },
    { k: "snack", label: "點心" }
  ];
  // ---- 部署前只需要改這一行：你的 GitHub Pages 網址或專案網址 ----
  var REPO_URL = "https://github.com/你的帳號/diet-app";

  var STORE_KEY = "diet.entries.v2";
  var GOAL_KEY = "diet.goals.v2";
  var CUSTOM_KEY = "diet.custom.v1";   // 自訂食物（自己填的菜色，只有這台手機有）
  var WATER_KEY = "diet.water.v1";     // 喝水：{ "2026-12-30": [{ml, ts}, ...] }
  var WEIGHT_KEY = "diet.weight.v1";   // 體重：{ "2026-12-30": 65.4 }
  var DEFAULT_GOALS = { kcal: 2000, protein: 100, fat: 60, carb: 260, water: 2000 };

  var state = {
    foods: [], index: [], units: {}, meta: {},
    entries: [], goals: Object.assign({}, DEFAULT_GOALS),
    query: "", cat: "全部", categories: [],
    route: "", lastRendered: "",
    sheet: null,            // { food, grams, meal }
    portionTable: { meta: {}, categories: [], foods: [] },
    custom: [],                 // 自訂食物
    disp: {},                   // 官方名稱 → 顯示名稱
    water: {}, weight: {},      // 喝水（ml，按日期）／體重（kg，按日期）
    stats: { period: "week", offset: 0 },
    dataError: null
  };

  var $ = function (sel) { return document.querySelector(sel); };
  var view = $("#view");

  // ---------------------------------------------------------------- 工具
  function fmt(n, d) {
    if (n === null || n === undefined || isNaN(n)) return "—";
    d = d === undefined ? 0 : d;
    var v = Number(n).toFixed(d);
    return d === 0 ? String(Math.round(Number(n))) : v;
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function todayKey(d) {
    var t = d || new Date();
    var m = String(t.getMonth() + 1).padStart(2, "0");
    var day = String(t.getDate()).padStart(2, "0");
    return t.getFullYear() + "-" + m + "-" + day;
  }
  function mealLabel(k) {
    var m = MEALS.filter(function (x) { return x.k === k; })[0];
    return m ? m.label : "其他";
  }
  function toast(msg) {
    var el = $("#toast");
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.hidden = true; }, 1800);
  }

  // ---------------------------------------------------------------- 資料
  function loadLocal() {
    try {
      var e = JSON.parse(localStorage.getItem(STORE_KEY) || "[]");
      if (Array.isArray(e)) state.entries = e;
    } catch (err) { state.entries = []; }
    try {
      var g = JSON.parse(localStorage.getItem(GOAL_KEY) || "{}");
      state.goals = Object.assign({}, DEFAULT_GOALS, g || {});
    } catch (err) { state.goals = Object.assign({}, DEFAULT_GOALS); }
  }
  function saveEntries() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state.entries)); }
    catch (err) { toast("儲存失敗，可能是瀏覽器空間不足"); }
  }
  function saveGoals() {
    try { localStorage.setItem(GOAL_KEY, JSON.stringify(state.goals)); } catch (err) {}
  }
  function loadWaterWeight() {
    try {
      var w = JSON.parse(localStorage.getItem(WATER_KEY) || "{}");
      state.water = (w && typeof w === "object" && !Array.isArray(w)) ? w : {};
    } catch (err) { state.water = {}; }
    try {
      var b = JSON.parse(localStorage.getItem(WEIGHT_KEY) || "{}");
      state.weight = (b && typeof b === "object" && !Array.isArray(b)) ? b : {};
    } catch (err) { state.weight = {}; }
  }
  function saveWater() {
    try { localStorage.setItem(WATER_KEY, JSON.stringify(state.water)); } catch (err) {}
  }
  function saveWeight() {
    try { localStorage.setItem(WEIGHT_KEY, JSON.stringify(state.weight)); } catch (err) {}
  }

  // ---------------------------------------------------------------- 喝水／體重（跟飲食同一套「日期字串」模型）
  function waterOf(key) {
    var arr = state.water[key] || [];
    return arr.reduce(function (a, b) { return a + (Number(b.ml) || 0); }, 0);
  }
  function waterItems(key) {
    return (state.water[key] || []).slice().sort(function (a, b) { return a.ts - b.ts; });
  }
  function addWater(ml, key) {
    key = key || todayKey();
    if (!(ml > 0)) return;
    if (!state.water[key]) state.water[key] = [];
    state.water[key].push({ ml: Math.round(ml), ts: Date.now() });
    saveWater();
  }
  function undoWater(key) {
    key = key || todayKey();
    var arr = state.water[key];
    if (!arr || !arr.length) return 0;
    var last = arr.pop();
    if (!arr.length) delete state.water[key];
    saveWater();
    return last.ml;
  }
  function weightOf(key) {
    var v = Number(state.weight[key]);
    return v > 0 ? v : null;
  }
  function setWeight(key, kg) {
    key = key || todayKey();
    if (kg > 0) state.weight[key] = Math.round(kg * 10) / 10;
    else delete state.weight[key];
    saveWeight();
  }
  function weightKeys() {
    return Object.keys(state.weight).filter(function (k) { return Number(state.weight[k]) > 0; }).sort();
  }
  function lastWeightBefore(key) {           // 今天以前最近一次體重
    var ks = weightKeys().filter(function (k) { return k < key; });
    if (!ks.length) return null;
    var k = ks[ks.length - 1];
    return { key: k, kg: Number(state.weight[k]) };
  }

  // ---------------------------------------------------------------- 自訂食物
  // 存在 localStorage，id 用負數（內建資料是 1..N），所以不會撞號。
  function loadCustom() {
    try {
      var arr = JSON.parse(localStorage.getItem(CUSTOM_KEY) || "[]");
      if (Array.isArray(arr)) {
        state.custom = arr.filter(function (c) { return c && c.id < 0 && c.name; });
      }
    } catch (err) { state.custom = []; }
  }
  function saveCustom() {
    try { localStorage.setItem(CUSTOM_KEY, JSON.stringify(state.custom)); }
    catch (err) { toast("儲存失敗，可能是瀏覽器空間不足"); }
  }
  function nextCustomId() {
    var min = 0;
    state.custom.forEach(function (c) { if (c.id < min) min = c.id; });
    return min - 1;
  }
  function num(v) {
    var n = Number(v);
    return isFinite(n) ? Math.round(n * 10) / 10 : null;
  }
  // 把自訂食物併進 foods 陣列（格式跟 foods.json 每列一樣）
  function mergeCustom() {
    var builtin = state.foods.filter(function (f) { return Number(f[F.id]) > 0; });
    var rows = state.custom.map(function (c) {
      return [c.id, c.name, "", c.cat || "自訂", num(c.kcal), num(c.protein), num(c.fat),
              null, null, num(c.carb), null, null, null, c.porGrams || null,
              c.porLabel && c.porGrams ? c.porLabel + ":" + c.porGrams : ""];
    });
    state.foods = rows.concat(builtin);
    buildDisplayNames();
    buildIndex();
    if (rows.length) {
      state.categories = ["自訂"].concat(state.categories.filter(function (c) { return c !== "自訂"; }));
    }
  }
  function findFoodByName(name) {
    var hit = null;
    state.foods.forEach(function (f) { if (!hit && f[F.name] === name) hit = f; });
    return hit;
  }
  function saveCustomRecord(rec) {
    var i = -1;
    state.custom.forEach(function (c, n) { if (c.id === rec.id) i = n; });
    if (i < 0) state.custom.push(rec); else state.custom[i] = rec;
    saveCustom();
    mergeCustom();
  }
  function deleteCustom(id) {
    state.custom = state.custom.filter(function (c) { return c.id !== id; });
    saveCustom();
    mergeCustom();
  }

  // 匯入 CSV 時遇到不存在的食物名，就用該列數值換算成每 100g 的自訂食物
  function customFromEntry(name, grams, kcal, p, fat, carb) {
    if (!name || !grams || grams <= 0) return null;
    var k = 100 / grams;
    var rec = {
      id: nextCustomId(), name: name, cat: "自訂",
      kcal: num(kcal * k), protein: isFinite(p) ? num(p * k) : null,
      fat: isFinite(fat) ? num(fat * k) : null, carb: isFinite(carb) ? num(carb * k) : null,
      porLabel: "", porGrams: null, ts: Date.now(), fromImport: true
    };
    if (rec.kcal === null) return null;
    state.custom.push(rec);
    return rec;
  }

  function aliasTokens(f) {
    var raw = String(f[F.alias] || "");
    if (!raw) return [];
    return raw.split(/[,;，、；\/]/).map(function (s) { return s.trim().toLowerCase(); })
      .filter(function (s) { return s.length >= 2; });
  }

  // ---------------------------------------------------------------- 顯示名稱
  // 食藥署用的是水產／畜產的「標準中文名」（花身鯻、去皮清肉、甘藍），多數人看不懂。
  // 策略：① 俗名欄的第一個叫法（花身仔、去皮雞胸肉、高麗菜）當顯示名，
  //       ② 沒有俗名就去掉「平均值」，③ 同名俗名有多種食物時加註官方名避免搞混。
  function cleanAlias(s) {
    return String(s || "").replace(/[（(][^）)]*[）)]/g, "").trim();
  }
  function buildDisplayNames() {
    var aliasFirst = {}, aliasCount = {};
    state.foods.forEach(function (f) {
      var a = cleanAlias(aliasTokens(f)[0] || "");
      if (!a || a === String(f[F.name]).toLowerCase()) return;
      aliasFirst[f[F.id]] = a;
      aliasCount[a] = (aliasCount[a] || 0) + 1;
    });
    var map = {};
    state.foods.forEach(function (f) {
      var official = String(f[F.name]);
      var d = aliasFirst[f[F.id]];
      // 同名（例如四種魚的俗名都叫雞仔魚）不加後綴，靠副標的「官方 …」區分，清單才不會一坨括號
      if (d && d === official.toLowerCase()) d = "";
      if (!d) d = official.replace(/平均值/g, "").trim() || official;
      map[official] = d;
    });
    state.disp = map;
  }
  function displayName(name) {
    var k = String(name == null ? "" : name);
    if (state.disp && state.disp[k]) return state.disp[k];
    return k.replace(/平均值/g, "");
  }
  function isOfficialDiff(f) {
    return displayName(f[F.name]) !== String(f[F.name]);
  }

  function buildIndex() {
    state.index = state.foods.map(function (f) {
      var dn = displayName(f[F.name]);
      return {
        f: f,
        dn: dn,
        t: (f[F.name] + " " + dn + " " + (f[F.alias] || "")).toLowerCase(),
        at: aliasTokens(f),
        par: /[（(]/.test(String(f[F.name])),
        // 加工調理／糕餅／調味料是「成品菜」，搜「雞蛋」不該先跳雞蛋麵
        prep: /加工調理|糕餅點心|調味料|糖類/.test(String(f[F.cat] || "")),
        avg: String(f[F.name]).indexOf("平均值") > -1
      };
    });
    var counts = {};
    state.foods.forEach(function (f) {
      var c = f[F.cat] || "未分類";
      counts[c] = (counts[c] || 0) + 1;
    });
    state.categories = Object.keys(counts)
      .sort(function (a, b) { return counts[b] - counts[a]; })
      .slice(0, 10);
  }

  function loadPortionTable() {
    return fetch("data/portions.json", { cache: "force-cache" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (!d) return;
        state.portionTable = {
          meta: d.meta || {},
          categories: d.category_defaults || [],
          foods: (d.foods || []).slice().sort(function (a, b) { return b.key.length - a.key.length; })
        };
      })
      .catch(function () { /* 沒有校對表也能用 */ });
  }

  function loadData() {
    return fetch("data/foods.json", { cache: "force-cache" })
      .then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })
      .then(function (d) {
        state.foods = d.foods || [];
        state.units = d.units || {};
        state.meta = d.meta || {};
        buildDisplayNames();
        buildIndex();
      })
      .catch(function (err) {
        state.dataError = err;
      });
  }

  // ---------------------------------------------------------------- 換算
  function per100(f, grams, key) {
    var v = f[key];
    if (v === null || v === undefined) return null;
    return v * grams / 100;
  }
  function nutritionFor(f, grams) {
    return {
      kcal: per100(f, grams, F.kcal),
      protein: per100(f, grams, F.protein),
      fat: per100(f, grams, F.fat),
      carb: per100(f, grams, F.carb)
    };
  }
  function portionsOf(f) {
    var raw = f[F.por] || "";
    if (!raw) return [];
    return raw.split("|").filter(Boolean).map(function (p) {
      var i = p.lastIndexOf(":");
      return { label: p.slice(0, i), grams: Number(p.slice(i + 1)) };
    }).filter(function (p) { return p.grams > 0; });
  }

  // 人工校對的份量表：先比食物名稱（長關鍵字優先），再退回食品分類
  function tablePortions(f) {
    var out = [], seen = {};
    // 食藥署用官方品名（北蕉、去皮清肉、甘藍），使用者搜的是俗名（香蕉、雞胸肉、高麗菜），
    // 所以份量表要同時比對品名與俗名，否則整張表都對不上。
    var hay = String(f[F.name] || "");
    aliasTokens(f).forEach(function (a) { hay += "|" + a; });
    for (var i = 0; i < state.portionTable.foods.length; i++) {
      var p = state.portionTable.foods[i];
      if (hay.indexOf(p.key) > -1) {          // 表已按關鍵字長度排序，取到最長的那一個就停
        out.push(p);
        seen[p.grams] = 1;
        break;
      }
    }
    var cat = String(f[F.cat] || "");
    if (!out.length) {
      state.portionTable.categories.forEach(function (p) {
        if (cat.indexOf(p.key) > -1 && !seen[p.grams]) { seen[p.grams] = 1; out.push(p); }
      });
    }
    return out;
  }

  // ---------------------------------------------------------------- 搜尋邏輯
  function searchFoods(q, cat) {
    var query = q.trim().toLowerCase();
    var out = [];
    for (var i = 0; i < state.index.length; i++) {
      var it = state.index[i];
      var f = it.f;
      if (cat && cat !== "全部" && (f[F.cat] || "未分類") !== cat) continue;
      if (query) {
        var name = String(f[F.name]).toLowerCase();
        if (it.t.indexOf(query) < 0) continue;
        // 評分：官方品名完全相符最前，其次俗名（香蕉、雞胸肉這類口語名）完全相符。
        // 中文資料的俗名欄是逗號分隔多個叫法，必須逐個比對，不能整串比對。
        var score = 40;
        var dn = String(it.dn).toLowerCase();
        var exactAlias = it.at.indexOf(query) > -1;
        var aliasHit = it.at.some(function (a) { return a.indexOf(query) > -1; });
        if (name === query) score = 0;
        else if (dn === query) score = 3;                                    // 使用者看到的名字完全相符
        else if (exactAlias) score = 5 + Math.min(it.at.indexOf(query), 4);  // 俗名排越前面越可信
        else if (dn.indexOf(query) === 0) score = 7;
        else if (name.indexOf(query) === 0) score = 10;
        else if (aliasHit) score = 18;
        else if (dn.indexOf(query) > -1) score = 22;
        else if (name.indexOf(query) > -1) score = 25;
        // 「雞胸」搜到「雞胸骨湯」、「牛奶」搜到「牛奶糖」這種衍生品，往後排
        if (score === 10 && /^[骨湯汁醬粉乾油皮絲丁粥糕餅糖酥鬆腸丸捲]/.test(name.slice(query.length))) score += 10;
        if (score >= 10 && it.prep) score += 6;   // 成品菜往後排
        if (it.avg) score -= 1;                   // 「北蕉平均值」比單一品系更適合當預設
        out.push({ f: f, score: score, par: it.par });
      } else {
        out.push({ f: f, score: 40, par: it.par });
      }
    }
    out.sort(function (a, b) {
      if (a.score !== b.score) return a.score - b.score;
      if (a.par !== b.par) return a.par ? 1 : -1;      // 「北蕉」優先於「北蕉(2月取樣)」
      var la = String(a.f[F.name]).length, lb = String(b.f[F.name]).length;
      if (la !== lb) return la - lb;
      return (b.f[F.kcal] || 0) - (a.f[F.kcal] || 0);
    });
    return out.slice(0, 60).map(function (x) { return x.f; });
  }

  function recentFoods(limit) {
    var seen = {}, out = [];
    for (var i = state.entries.length - 1; i >= 0; i--) {
      var e = state.entries[i];
      if (seen[e.id]) continue;
      seen[e.id] = 1;
      var f = state.foods.filter(function (x) { return x[F.id] === e.id; })[0];
      if (f) out.push(f);
      if (out.length >= (limit || 8)) break;
    }
    return out;
  }

  // ---------------------------------------------------------------- 紀錄
  function addEntry(f, grams, meal) {
    var n = nutritionFor(f, grams);
    state.entries.push({
      id: f[F.id],
      name: f[F.name],
      grams: grams,
      kcal: n.kcal,
      p: n.protein,
      f: n.fat,
      c: n.carb,
      meal: meal,
      date: todayKey(),
      ts: Date.now()
    });
    saveEntries();
  }
  function removeEntry(ts) {
    state.entries = state.entries.filter(function (e) { return e.ts !== ts; });
    saveEntries();
  }
  function entriesOf(date) {
    return state.entries.filter(function (e) { return e.date === date; });
  }
  function totalsOf(list) {
    var t = { kcal: 0, protein: 0, fat: 0, carb: 0 };
    list.forEach(function (e) {
      t.kcal += e.kcal || 0;
      t.protein += e.p || 0;
      t.fat += e.f || 0;
      t.carb += e.c || 0;
    });
    return t;
  }

  // ---------------------------------------------------------------- 常用與連續記錄
  function dateKeyOffset(n) {
    var d = new Date();
    d.setDate(d.getDate() + n);
    return todayKey(d);
  }
  function cloneEntry(e, date, meal, ts) {
    return {
      id: e.id, name: e.name, grams: e.grams, kcal: e.kcal,
      p: e.p, f: e.f, c: e.c,
      meal: meal || e.meal, date: date, ts: ts
    };
  }
  // 最近 N 天最常吃的食物（同一個名字只算一筆，記住上次的份量與餐別）
  function frequentFoods(days, limit) {
    var from = dateKeyOffset(-(days - 1));
    var byName = {};
    state.entries.forEach(function (e) {
      if (e.date < from) return;
      var r = byName[e.name];
      if (!r) { r = byName[e.name] = { name: e.name, count: 0, grams: e.grams, meal: e.meal, lastTs: 0, id: e.id }; }
      r.count++;
      if (e.ts >= r.lastTs) { r.lastTs = e.ts; r.grams = e.grams; r.meal = e.meal; r.id = e.id; }
    });
    return Object.keys(byName).map(function (k) { return byName[k]; })
      .sort(function (a, b) { return b.count - a.count || b.lastTs - a.lastTs; })
      .slice(0, limit)
      .map(function (r) {
        var f = state.foods.filter(function (x) { return x[F.name] === r.name; })[0];
        return f ? { f: f, grams: r.grams, meal: r.meal, count: r.count } : null;
      })
      .filter(Boolean);
  }
  // 連續記錄天數：今天還沒記不算斷，從昨天開始算
  function streakDays() {
    var days = {};
    state.entries.forEach(function (e) { days[e.date] = 1; });
    var cursor = days[todayKey()] ? 0 : -1;
    var n = 0;
    while (days[dateKeyOffset(cursor)]) { n++; cursor--; }
    return n;
  }

  // ---------------------------------------------------------------- 畫面：搜尋
  function renderSearch() {
    var cats = ["全部"].concat(state.categories);
    view.innerHTML =
      '<div class="search-box">' +
        '<span class="icon">🔍</span>' +
        '<input id="q" type="search" inputmode="search" autocomplete="off" ' +
          'placeholder="搜尋食物，例如：白飯、雞蛋、香蕉" value="' + esc(state.query) + '" />' +
        '<button class="clear" id="clear-q" aria-label="清除">×</button>' +
      "</div>" +
      '<div class="chips" id="cats">' +
        cats.map(function (c) {
          return '<button class="chip" data-cat="' + esc(c) + '" aria-pressed="' +
            (state.cat === c ? "true" : "false") + '">' + esc(c) + "</button>";
        }).join("") +
      "</div>" +
      '<div id="results" class="food-list" style="margin-top:12px"></div>' +
      '<div style="margin-top:14px;text-align:center">' +
        '<button class="btn secondary" id="add-custom" style="width:auto;padding:9px 14px;font-size:14px">' +
          "＋ 自訂食物（自己煮的、沒上榜的）</button>" +
      "</div>" +
      '<p class="small" style="margin-top:10px;text-align:center">' +
        (state.meta.count ? "資料：" + esc(state.meta.source || "") + " · " + esc(state.meta.version || "") +
          " · " + state.meta.count + " 種食物" +
          (state.custom.length ? "（另加自訂 " + state.custom.length + " 筆）" : "") : "") +
      "</p>";

    var input = $("#q");
    var timer = null;
    input.addEventListener("input", function () {
      clearTimeout(timer);
      var v = input.value;
      timer = setTimeout(function () {
        state.query = v;
        updateResults();
      }, 70);
    });
    $("#clear-q").addEventListener("click", function () {
      input.value = ""; state.query = ""; updateResults(); input.focus();
    });
    $("#cats").addEventListener("click", function (e) {
      var b = e.target.closest(".chip");
      if (!b) return;
      state.cat = b.getAttribute("data-cat");
      Array.prototype.forEach.call(document.querySelectorAll(".chip"), function (c) {
        c.setAttribute("aria-pressed", c === b ? "true" : "false");
      });
      updateResults();
    });
    $("#add-custom").addEventListener("click", function () {
      openCustomSheet(null, state.query.trim());
    });
    $("#results").addEventListener("click", function (e) {
      if (e.target.closest("#empty-add")) { openCustomSheet(null, state.query.trim()); return; }
      var row = e.target.closest(".food");
      if (!row) return;
      var id = Number(row.getAttribute("data-id"));
      var f = state.foods.filter(function (x) { return x[F.id] === id; })[0];
      if (f) openSheet(f);
    });
    updateResults();
  }

  function updateResults() {
    var box = $("#results");
    if (!box) return;
    var list, title = "";
    if (!state.query.trim() && state.cat === "全部") {
      list = recentFoods(8);
      title = list.length ? "最近記錄" : "";
      if (!list.length) list = searchFoods("", "全部");
    } else {
      list = searchFoods(state.query, state.cat);
      title = state.query.trim() ? "搜尋結果" : state.cat;
    }
    var html = "";
    if (title) html += '<div class="section-title">' + esc(title) + (state.query.trim() || state.cat !== "全部" ? "（" + list.length + "）" : "") + "</div>";
    if (!list.length) {
      html += '<div class="empty"><b>查不到這個食物</b>換個關鍵字，或自己新增一筆。<br><br>' +
              '<button class="btn" id="empty-add" style="width:auto;padding:10px 18px;font-size:15px">＋ 新增「' +
              esc(state.query.trim() || "自訂食物") + "」</button></div>";
    } else {
      html += list.map(function (f) {
        var sub = [];
        // 顯示名是用通俗叫法（花身仔、去皮雞胸肉），官方標準名放到副標才不會一頭霧水
        if (isOfficialDiff(f)) sub.push("官方 " + f[F.name]);
        if (f[F.protein] !== null) sub.push("蛋白 " + fmt(f[F.protein], 1) + "g");
        if (f[F.fat] !== null) sub.push("脂肪 " + fmt(f[F.fat], 1) + "g");
        if (f[F.carb] !== null) sub.push("碳水 " + fmt(f[F.carb], 1) + "g");
        return '<button class="food" data-id="' + f[F.id] + '">' +
          '<span class="food-main">' +
            '<span class="food-name">' + esc(displayName(f[F.name])) + "</span>" +
            '<span class="food-sub">' + esc(sub.join(" · ")) + "</span>" +
          "</span>" +
          '<span class="food-kcal">' + fmt(f[F.kcal]) + "<small>kcal / 100g</small></span>" +
        "</button>";
      }).join("");
    }
    box.innerHTML = html;
  }

  // ---------------------------------------------------------------- 畫面：今日
  function renderToday() {
    var list = entriesOf(todayKey());
    var t = totalsOf(list);
    var g = state.goals;
    var pct = Math.min(100, g.kcal ? t.kcal / g.kcal * 100 : 0);
    var left = Math.max(0, g.kcal - t.kcal);

    var macro = function (label, value, goal, color) {
      var p = Math.min(100, goal ? value / goal * 100 : 0);
      return '<div class="macro">' +
        '<div class="macro-label">' + label + "</div>" +
        '<div class="macro-value">' + fmt(value, 0) + "g<span style='font-size:11px;color:#6b7873;font-weight:400'> / " + fmt(goal) + "g</span></div>" +
        '<div class="macro-bar"><i style="width:' + p + "%;background:" + color + '"></i></div>' +
      "</div>";
    };

    var yKey = dateKeyOffset(-1);
    var yesterday = entriesOf(yKey);
    var streak = streakDays();

    var wGoal = state.goals.water || 2000;
    var wMl = waterOf(todayKey());
    var wItems = waterItems(todayKey());
    var wPct = Math.min(100, wGoal ? wMl / wGoal * 100 : 0);
    var weightToday = weightOf(todayKey());
    var weightPrev = lastWeightBefore(todayKey());

    var mealsHtml = MEALS.map(function (m) {
      var items = list.filter(function (e) { return e.meal === m.k; });
      if (!items.length) return "";
      var sub = totalsOf(items);
      var yItems = yesterday.filter(function (e) { return e.meal === m.k; });
      var copyBtn = yItems.length
        ? '<button class="mini-btn" data-copy="' + m.k + '" data-copy-date="' + yKey + '"' +
          ' title="把昨天的' + m.label + '再加一次">複製昨天</button>'
        : "";
      return '<div class="meal">' +
        '<div class="meal-head"><span>' + m.label + "</span>" +
          '<span class="meal-head-right">' + fmt(sub.kcal) + " kcal" + copyBtn + "</span></div>" +
        items.map(function (e) {
          return '<div class="entry">' +
            '<div class="entry-main">' +
              '<div class="entry-name">' + esc(displayName(e.name)) + "</div>" +
              '<div class="entry-sub">' + fmt(e.grams) + " g · 蛋白 " + fmt(e.p, 1) + " · 脂肪 " + fmt(e.f, 1) + " · 碳水 " + fmt(e.c, 1) + "</div>" +
            "</div>" +
            '<div class="entry-kcal">' + fmt(e.kcal) + "</div>" +
            '<button class="icon-btn" data-del="' + e.ts + '" aria-label="刪除">✕</button>' +
          "</div>";
        }).join("") +
      "</div>";
    }).join("");

    view.innerHTML =
      '<div class="card hero">' +
        '<div class="hero-kcal">' + fmt(t.kcal) + "<span>kcal</span></div>" +
        '<div class="hero-sub">目標 ' + fmt(g.kcal) + " kcal · " + (t.kcal > g.kcal ? "超出 " + fmt(t.kcal - g.kcal) + " kcal" : "還可以吃 " + fmt(left) + " kcal") + "</div>" +
        (streak > 1 ? '<div class="streak">🔥 已連續記錄 ' + streak + " 天</div>" : "") +
        '<div class="progress"><i style="width:' + pct + "%;background:" + (t.kcal > g.kcal ? "#d98324" : "#0f7b5f") + '"></i></div>' +
        '<div class="macros">' +
          macro("蛋白質", t.protein, g.protein, "#2f7fd4") +
          macro("脂肪", t.fat, g.fat, "#b06fc9") +
          macro("碳水", t.carb, g.carb, "#37a06a") +
        "</div>" +
      "</div>" +
      (list.length ? "" :
        '<div class="empty"><b>今天還沒有紀錄</b>到「搜尋」找食物，加入早餐或午餐吧。<br><br>' +
        '<a class="btn" href="#/search" style="text-decoration:none">去找食物</a></div>') +
      mealsHtml +
      (function () {
        // 昨天有記、今天這一餐還是空的：直接給一顆「複製昨天」
        var missing = MEALS.filter(function (m) {
          return !list.some(function (e) { return e.meal === m.k; }) &&
                 yesterday.some(function (e) { return e.meal === m.k; });
        });
        if (!missing.length) return "";
        return '<div class="card quick">' +
          '<p class="card-title">昨天吃過，今天還沒記</p>' +
          missing.map(function (m) {
            var sub = totalsOf(yesterday.filter(function (e) { return e.meal === m.k; }));
            return '<div class="quick-row">' +
              '<span>' + m.label + ' <span class="muted-sm">' + fmt(sub.kcal) + " kcal</span></span>" +
              '<button class="mini-btn" data-copy="' + m.k + '" data-copy-date="' + yKey + '">複製</button>' +
            "</div>";
          }).join("") +
        "</div>";
      })() +
      (function () {
        var freq = state.freqList = frequentFoods(14, 8);
        if (!freq.length) return "";
        return '<div class="card">' +
          '<p class="card-title">最近常吃</p>' +
          '<p class="card-sub">點一下就用上次的份量加入</p>' +
          '<div class="freq-row">' + freq.map(function (x, i) {
            return '<button class="freq-chip" data-freq="' + i + '">' + esc(displayName(x.f[F.name])) +
              "<small>" + fmt(x.grams) + "g</small></button>";
          }).join("") + "</div>" +
          '<p class="small" style="margin-top:8px">依最近 14 天的紀錄排序，記越多次排越前面。</p>' +
        "</div>";
      })() +
      // 喝水：跟飲食同一套日期，統計頁一起看
      '<div class="card">' +
        '<p class="card-title">喝水</p>' +
        '<div class="water-top">' +
          '<div class="water-num">' + fmt(wMl) + "<span>ml</span></div>" +
          '<div class="water-side">目標 ' + fmt(wGoal) + " ml<br>" +
            (wMl >= wGoal ? '<b class="ok">已達標</b>' : "還差 " + fmt(wGoal - wMl) + " ml") +
          "</div>" +
        "</div>" +
        '<div class="water-bar"><i style="width:' + wPct.toFixed(0) + "%;" +
          "background:" + (wMl >= wGoal ? "#2f7fd4" : "#5aa9e6") + '"></i></div>' +
        '<div class="portion-row" style="margin-top:12px">' +
          [250, 350, 600].map(function (ml) {
            return '<button class="portion-chip" data-water="' + ml + '">＋' + ml +
              " <span class=\"muted-sm\">" + ({ 250: "一杯", 350: "馬克杯", 600: "寶特瓶" })[ml] + "</span></button>";
          }).join("") +
        "</div>" +
        '<div class="water-add"><input id="water-custom" type="number" inputmode="numeric" ' +
          'placeholder="自訂 ml" min="1" /><button class="mini-btn" id="water-add">加入</button></div>' +
        (wItems.length
          ? '<p class="small" style="margin-top:10px;text-align:center">今天 ' + wItems.length + " 次，共 " +
            fmt(wMl) + ' ml · <button class="link-btn" id="water-undo">撤銷上一次（' +
            fmt(wItems[wItems.length - 1].ml) + " ml）</button></p>"
          : '<p class="small" style="margin-top:10px;text-align:center">喝水也會算進統計頁；目標可在設定改。</p>') +
      "</div>" +
      // 體重：一天一筆，改了會覆蓋當天
      '<div class="card">' +
        '<p class="card-title">體重</p>' +
        '<div class="field"><label>今天（kg）</label>' +
          '<input id="weight-input" type="number" step="0.1" inputmode="decimal" placeholder="—" value="' +
            (weightToday === null ? "" : weightToday) + '" /></div>' +
        '<p class="card-sub" style="margin-top:10px">' +
          (weightPrev
            ? "上次 " + fmt(weightPrev.kg, 1) + " kg（" + weightPrev.key.slice(5).replace("-", "/") + "）· " +
              (weightToday === null ? "今天還沒量"
                : (weightToday === weightPrev.kg ? "跟上次一樣"
                  : (weightToday > weightPrev.kg ? "多了 " : "少了 ") +
                    fmt(Math.abs(weightToday - weightPrev.kg), 1) + " kg"))
            : "每天量一次就好，趨勢圖在「統計」頁。") +
        "</p>" +
      "</div>";
    view.querySelectorAll("[data-del]").forEach(function (b) {
      b.addEventListener("click", function () {
        removeEntry(Number(b.getAttribute("data-del")));
        render();
        toast("已刪除");
      });
    });

    // 複製昨天同一餐（今天已經有同名同份量的就跳過，不會點兩下就變兩份）
    view.querySelectorAll("[data-copy]").forEach(function (b) {
      b.addEventListener("click", function () {
        var meal = b.getAttribute("data-copy");
        var src = entriesOf(b.getAttribute("data-copy-date")).filter(function (e) { return e.meal === meal; });
        if (!src.length) { toast("昨天這一餐沒有紀錄"); return; }
        var today = entriesOf(todayKey());
        var added = 0, ts = Date.now();
        src.forEach(function (e, i) {
          var dup = today.some(function (t2) {
            return t2.meal === meal && t2.name === e.name && Math.abs(t2.grams - e.grams) < 0.5;
          });
          if (dup) return;
          state.entries.push(cloneEntry(e, todayKey(), meal, ts + i));
          added++;
        });
        saveEntries();
        render();
        toast(added ? "已加入 " + mealLabel(meal) + " " + added + " 筆" : "這餐昨天記的今天已經有了");
      });
    });

    // 喝水：快選、自訂、撤銷
    view.querySelectorAll("[data-water]").forEach(function (b) {
      b.addEventListener("click", function () {
        var ml = Number(b.getAttribute("data-water"));
        addWater(ml, todayKey());
        render();
        toast("已加 " + ml + " ml");
      });
    });
    if ($("#water-add")) {
      var addCustomWater = function () {
        var inp = $("#water-custom");
        var v = Number(inp.value);
        if (!(v > 0)) { toast("請輸入毫升數"); return; }
        addWater(v, todayKey());
        render();
        toast("已加 " + v + " ml");
      };
      $("#water-add").addEventListener("click", addCustomWater);
      $("#water-custom").addEventListener("keydown", function (e) {
        if (e.key === "Enter") addCustomWater();
      });
    }
    if ($("#water-undo")) {
      $("#water-undo").addEventListener("click", function () {
        var ml = undoWater(todayKey());
        render();
        toast(ml ? "已撤銷 " + ml + " ml" : "今天還沒有紀錄");
      });
    }
    // 體重：改了就存（同一天再改＝覆蓋）
    if ($("#weight-input")) {
      var wi = $("#weight-input");
      wi.addEventListener("change", function () {
        var v = Number(wi.value);
        if (!isFinite(v) || v <= 0) { setWeight(todayKey(), 0); render(); return; }
        if (v < 20 || v > 300) { toast("請輸入 20–300 之間的公斤數"); wi.value = weightOf(todayKey()) || ""; return; }
        setWeight(todayKey(), v);
        render();
        toast("已記錄 " + fmt(v, 1) + " kg");
      });
    }

    // 最近常吃：帶入上次的份量與餐別
    view.querySelectorAll("[data-freq]").forEach(function (b) {
      b.addEventListener("click", function () {
        var x = (state.freqList || [])[Number(b.getAttribute("data-freq"))];
        if (x) openSheet(x.f, { grams: x.grams, meal: x.meal });
      });
    });
  }

  // ---------------------------------------------------------------- 畫面：統計
  function startOfWeek(d) {
    var t = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    var wd = (t.getDay() + 6) % 7;        // 週一 = 0
    t.setDate(t.getDate() - wd);
    return t;
  }
  function dayTotal(key) {
    return totalsOf(entriesOf(key));
  }
  function statsRange(st) {
    var now = new Date();
    if (st.period === "month") {
      var first = new Date(now.getFullYear(), now.getMonth() + st.offset, 1);
      var start = new Date(first.getFullYear(), first.getMonth(), 1);
      var last = new Date(first.getFullYear(), first.getMonth() + 1, 0);
      return { start: start, end: last, title: first.getFullYear() + " 年 " + (first.getMonth() + 1) + " 月" };
    }
    var ws = startOfWeek(now);
    ws.setDate(ws.getDate() + st.offset * 7);
    var we = new Date(ws);
    we.setDate(ws.getDate() + 6);
    var label = (ws.getMonth() + 1) + "/" + ws.getDate() + " – " + (we.getMonth() + 1) + "/" + we.getDate();
    if (st.offset === 0) label = "本週 " + label;
    return { start: ws, end: we, title: label };
  }

  function renderStats() {
    var st = state.stats;
    var range = statsRange(st);
    var month = st.period === "month";
    var days = [];
    var cursor = new Date(range.start);
    while (cursor <= range.end) {
      var key = todayKey(cursor);
      var t = dayTotal(key);
      days.push({
        key: key, kcal: t.kcal, protein: t.protein, fat: t.fat, carb: t.carb,
        label: month ? String(cursor.getDate()) : (cursor.getMonth() + 1) + "/" + cursor.getDate(),
        wd: "日一二三四五六"[cursor.getDay()],
        future: cursor > new Date()
      });
      cursor.setDate(cursor.getDate() + 1);
    }

    var goal = state.goals.kcal || 2000;
    var max = Math.max(goal, Math.max.apply(null, days.map(function (x) { return x.kcal; })));
    var loggedDays = days.filter(function (d) { return d.kcal > 0; });
    var sum = days.reduce(function (a, b) { return a + b.kcal; }, 0);
    var sumP = days.reduce(function (a, b) { return a + b.protein; }, 0);
    var sumF = days.reduce(function (a, b) { return a + b.fat; }, 0);
    var sumC = days.reduce(function (a, b) { return a + b.carb; }, 0);
    var n = loggedDays.length;
    var onTarget = loggedDays.filter(function (d) { return Math.abs(d.kcal - goal) <= goal * 0.1; }).length;
    var over = loggedDays.filter(function (d) { return d.kcal > goal * 1.1; }).length;
    var best = loggedDays.slice().sort(function (a, b) { return b.kcal - a.kcal; })[0];
    var plotH = month ? 88 : 104;        // 長條可用高度（px）

    // 喝水／體重：吃同一份 days，所以週／月切換、前後翻頁都同步
    var wGoalS = state.goals.water || 2000;
    var wVals = days.map(function (d) { return waterOf(d.key); });
    var wMax = Math.max(wGoalS, Math.max.apply(null, wVals));
    var wSum = wVals.reduce(function (a, b) { return a + b; }, 0);
    var wLogged = wVals.filter(function (v) { return v > 0; }).length;
    var wHit = wVals.filter(function (v) { return v >= wGoalS; }).length;
    var weightPts = [];
    days.forEach(function (d, i) { var kg = weightOf(d.key); if (kg) weightPts.push({ i: i, kg: kg, key: d.key }); });

    view.innerHTML =
      '<div class="card">' +
        '<div class="seg" id="period-seg" style="margin:0 0 12px">' +
          '<button data-period="week" aria-pressed="' + (month ? "false" : "true") + '">週</button>' +
          '<button data-period="month" aria-pressed="' + (month ? "true" : "false") + '">月</button>' +
        "</div>" +
        '<div class="period-nav">' +
          '<button id="prev-period" aria-label="上一段">‹</button>' +
          '<span class="label">' + esc(range.title) + "</span>" +
          '<button id="next-period" aria-label="下一段"' + (st.offset >= 0 ? " disabled" : "") + ">›</button>" +
        "</div>" +
        '<div class="bars' + (month ? " month" : "") + '">' +
          days.map(function (d) {
            // 固定用 px 算高度：% 會被同欄的數字／標籤吃掉空間，長條比例就不準
            var h = Math.round(d.kcal / max * plotH);
            var cls = !d.kcal ? " zero" : (d.kcal > goal * 1.1 ? " over" : "");
            var showLabel = !month || (Number(d.label) % 5 === 0) || Number(d.label) === 1;
            return '<div class="bar-col">' +
              '<div class="bar-value">' + (d.kcal ? fmt(d.kcal) : "") + "</div>" +
              '<div class="bar' + cls + '" style="height:' + Math.max(3, h) +
                'px" title="' + d.key + " " + fmt(d.kcal) + ' kcal"></div>' +
              '<div class="bar-label">' + (showLabel ? esc(d.label) : "") + "</div>" +
            "</div>";
          }).join("") +
        "</div>" +
        '<p class="goal-line-note">目標 ' + fmt(goal) + " kcal／日</p>" +
      "</div>" +
      '<div class="card">' +
        '<p class="card-title">摘要</p>' +
        row("有紀錄的天數", n + " / " + days.length + " 天") +
        row("目前連續記錄", streakDays() + " 天") +
        row("平均每日（有紀錄）", n ? fmt(sum / n) + " kcal" : "—") +
        row("期間總計", fmt(sum) + " kcal") +
        row("落在目標 ±10%", n ? onTarget + " 天" : "—") +
        row("超過目標 10% 以上", n ? over + " 天" : "—") +
        (best && n ? row("吃最多的一天", best.key.slice(5).replace("-", "/") + "（" + fmt(best.kcal) + " kcal）") : "") +
      "</div>" +
      '<div class="card">' +
        '<p class="card-title">三大營養素</p>' +
        '<p class="card-sub">' + (n ? "平均每日（有紀錄）" : "還沒有紀錄") + "</p>" +
        bar("蛋白質", sumP / (n || 1), state.goals.protein, "g") +
        bar("脂肪", sumF / (n || 1), state.goals.fat, "g") +
        bar("碳水化合物", sumC / (n || 1), state.goals.carb, "g") +
      "</div>" +
      '<div class="card">' +
        '<p class="card-title">喝水</p>' +
        '<p class="card-sub">目標 ' + fmt(wGoalS) + " ml／日" + (wMlTodayNote()) + "</p>" +
        '<div class="bars' + (month ? " month" : "") + '">' +
          days.map(function (d) {
            var v = waterOf(d.key);
            var h = Math.round(v / wMax * plotH);
            var showLabel = !month || (Number(d.label) % 5 === 0) || Number(d.label) === 1;
            return '<div class="bar-col">' +
              '<div class="bar-value">' + (month ? "" : (v ? fmt(v) : "")) + "</div>" +
              '<div class="bar' + (v ? "" : " zero") + '" style="height:' + Math.max(3, h) + "px" +
                (v ? ";background:#5aa9e6" : "") + '" title="' + d.key + " " + fmt(v) + ' ml"></div>' +
              '<div class="bar-label">' + (showLabel ? esc(d.label) : "") + "</div>" +
            "</div>";
          }).join("") +
        "</div>" +
        '<p class="goal-line-note">目標 ' + fmt(wGoalS) + " ml／日</p>" +
        row("有紀錄的天數", wLogged + " / " + days.length + " 天") +
        row("達標天數", wHit + " 天") +
        row("平均每日（有紀錄）", wLogged ? fmt(wSum / wLogged) + " ml" : "—") +
        row("期間總計", wSum ? fmt(wSum / 1000, 1) + " 公升" : "—") +
      "</div>" +
      '<div class="card">' +
        '<p class="card-title">體重</p>' +
        '<p class="card-sub">' + weightSub() + "</p>" +
        weightSvg() +
        (weightPts.length ? (
          row("最新", fmt(weightPts[weightPts.length - 1].kg, 1) + " kg（" +
            weightPts[weightPts.length - 1].key.slice(5).replace("-", "/") + "）") +
          row("期間變化", weightPts.length > 1
            ? (function () {
                var d0 = weightPts[weightPts.length - 1].kg - weightPts[0].kg;
                return (d0 > 0 ? "+" : d0 < 0 ? "−" : "±") + fmt(Math.abs(d0), 1) + " kg";
              })()
            : "—") +
          row("最高／最低", fmt(Math.max.apply(null, weightPts.map(function (p) { return p.kg; })), 1) + "／" +
            fmt(Math.min.apply(null, weightPts.map(function (p) { return p.kg; })), 1) + " kg")
        ) : "") +
      "</div>" +
      '<p class="small" style="text-align:center">建議熱量與飲水量為個人設定值，非醫療建議。</p>';

    function row(k, v) {
      return '<div class="field"><span>' + k + '</span><span style="font-weight:600">' + v + "</span></div>";
    }
    function wMlTodayNote() {
      if (month || st.offset !== 0) return "";
      return " · 今天 " + fmt(waterOf(todayKey())) + " ml";
    }
    function weightSub() {
      if (!weightPts.length) return "這段期間還沒有體重紀錄，到「今日」頁量一次就會出現。";
      if (weightPts.length === 1) return "目前只有 1 筆，累積幾天就有趨勢線。";
      var d0 = weightPts[weightPts.length - 1].kg - weightPts[0].kg;
      return "從 " + weightPts[0].key.slice(5).replace("-", "/") + " 到 " +
        weightPts[weightPts.length - 1].key.slice(5).replace("-", "/") + "，" +
        (d0 > 0 ? "增加 " : d0 < 0 ? "減少 " : "持平 ") + (d0 ? fmt(Math.abs(d0), 1) + " kg" : "");
    }
    function weightSvg() {
      if (!weightPts.length) return "";
      var W = 320, H = 108, padX = 16, padY = 16;
      var kgs = weightPts.map(function (p) { return p.kg; });
      var lo = Math.min.apply(null, kgs), hi = Math.max.apply(null, kgs);
      if (hi - lo < 1) { lo = lo - 0.5; hi = hi + 0.5; }
      var span = Math.max(1, days.length - 1);
      var x = function (i) { return padX + i / span * (W - 2 * padX); };
      var y = function (kg) { return H - padY - (kg - lo) / (hi - lo) * (H - 2 * padY); };
      var line = weightPts.map(function (p) {
        return x(p.i).toFixed(1) + "," + y(p.kg).toFixed(1);
      }).join(" ");
      var dots = weightPts.map(function (p) {
        return '<circle cx="' + x(p.i).toFixed(1) + '" cy="' + y(p.kg).toFixed(1) +
          '" r="3.4" fill="#b06fc9"></circle>';
      }).join("");
      var first = weightPts[0], last = weightPts[weightPts.length - 1];
      return '<svg class="wchart" viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none" role="img" ' +
        'aria-label="體重趨勢">' +
        '<line x1="' + padX + '" y1="' + (H - padY) + '" x2="' + (W - padX) + '" y2="' + (H - padY) +
          '" stroke="#e6ece8" stroke-width="1"></line>' +
        (weightPts.length > 1
          ? '<polyline points="' + line + '" fill="none" stroke="#b06fc9" stroke-width="2" ' +
            'stroke-linejoin="round" stroke-linecap="round"></polyline>'
          : "") +
        dots +
        '<text x="' + padX + '" y="11" font-size="9" fill="#6b7873">' + fmt(hi, 1) + "</text>" +
        '<text x="' + padX + '" y="' + (H - 3) + '" font-size="9" fill="#6b7873">' + fmt(lo, 1) + "</text>" +
        '<text x="' + (W - padX) + '" y="' + (H - 3) + '" font-size="9" fill="#6b7873" text-anchor="end">' +
          last.key.slice(5).replace("-", "/") + "</text>" +
      "</svg>";
    }
    function bar(name, avg, goalV, unit) {
      var pct = goalV ? Math.min(100, avg / goalV * 100) : 0;
      return '<div style="margin:10px 0 4px">' +
        '<div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:5px">' +
          "<span>" + name + '</span><span style="color:var(--muted)">' + fmt(avg, 0) + " / " + fmt(goalV) + " " + unit + "</span></div>" +
        '<div style="height:8px;border-radius:999px;background:#eef2ef;overflow:hidden">' +
          '<div style="height:100%;width:' + pct.toFixed(0) + '%;background:var(--accent)"></div></div>' +
      "</div>";
    }

    $("#period-seg").addEventListener("click", function (e) {
      var b = e.target.closest("button[data-period]");
      if (!b) return;
      st.period = b.getAttribute("data-period");
      st.offset = 0;
      render();
    });
    $("#prev-period").addEventListener("click", function () { st.offset--; render(); });
    $("#next-period").addEventListener("click", function () {
      if (st.offset >= 0) return;
      st.offset++; render();
    });
  }

  // ---------------------------------------------------------------- 畫面：設定
  function renderSettings() {
    var g = state.goals;
    view.innerHTML =
      '<div class="card">' +
        '<p class="card-title">每日目標</p>' +
        field("熱量", "kcal", g.kcal, "kcal") +
        field("蛋白質", "protein", g.protein, "g") +
        field("脂肪", "fat", g.fat, "g") +
        field("碳水化合物", "carb", g.carb, "g") +
        field("飲水（ml）", "water", g.water || 2000, "ml") +
        '<p class="small" style="margin-top:10px">飲水目標會影響「今日」頁的進度與統計頁的達標天數。</p>' +
      "</div>" +
      '<div class="card">' +
        '<p class="card-title">資料</p>' +
        '<div class="field"><span>食物筆數</span><span>' + (state.meta.count || 0) + "</span></div>" +
        '<div class="field"><span>資料版本</span><span>' + esc(state.meta.version || "—") + "</span></div>" +
        '<div class="field"><span>資料來源</span><span style="text-align:right;max-width:60%">' + esc(state.meta.source || "—") + "</span></div>" +
        '<div class="field"><span>份量校對表</span><span>' + (state.portionTable.meta.count || 0) + " 條（" + esc(state.portionTable.meta.version || "—") + "）</span></div>" +
        '<p class="small" style="margin-top:10px">' + esc(state.meta.license || "") + "</p>" +
      "</div>" +
      '<div class="card">' +
        '<p class="card-title">自訂食物</p>' +
        '<div class="field"><span>已建立</span><span style="font-weight:600">' + state.custom.length + " 筆</span></div>" +
        '<button class="btn secondary" id="manage-custom" style="margin-top:8px">管理自訂食物</button>' +
        '<p class="small" style="margin-top:8px">自己煮的、市場買的、查不到的食物，填一次就能一直用。</p>' +
      "</div>" +
      '<div class="card">' +
        '<p class="card-title">紀錄備份</p>' +
        '<button class="btn secondary" id="export">匯出飲食 CSV</button>' +
        '<button class="btn secondary" id="export-json" style="margin-top:8px">匯出完整備份（JSON）</button>' +
        '<button class="btn secondary" id="import" style="margin-top:8px">匯入（CSV 或 JSON）</button>' +
        '<p class="small" style="margin-top:8px">CSV 只有飲食紀錄、可直接用 Excel 看；<b>JSON 才是完整備份</b>，含自訂食物、喝水、體重與目標。</p>' +
      "</div>" +
      '<div class="card">' +
        '<button class="btn danger" id="clear">清除所有紀錄</button>' +
        '<p class="small" style="margin-top:10px">紀錄只存在這台手機的瀏覽器裡，換裝置或清除瀏覽器資料就會消失。</p>' +
      "</div>" +
      '<div class="card">' +
        '<a class="link" href="#/about">關於資料來源與授權</a>' +
      "</div>";

    view.querySelectorAll("input[data-goal]").forEach(function (inp) {
      inp.addEventListener("change", function () {
        var k = inp.getAttribute("data-goal");
        var v = Number(inp.value);
        if (!isFinite(v) || v <= 0) { inp.value = state.goals[k]; return; }
        state.goals[k] = Math.round(v);
        saveGoals();
        toast("已更新目標");
      });
    });
    $("#export").addEventListener("click", exportCsv);
    $("#export-json").addEventListener("click", exportJson);
    $("#manage-custom").addEventListener("click", function () { navigate("#/custom"); });
    $("#import").addEventListener("click", pickCsvFile);
    $("#clear").addEventListener("click", function () {
      if (confirm("確定清除所有飲食紀錄？此動作無法復原。")) {
        state.entries = [];
        state.water = {}; state.weight = {};
        saveEntries(); saveWater(); saveWeight();
        render();
        toast("已清除");
      }
    });

    function field(label, key, value, unit) {
      return '<div class="field"><label>' + label + '</label>' +
        '<input type="number" inputmode="numeric" data-goal="' + key + '" value="' + value + '" />' +
      "</div>";
    }
  }

  // ---------------------------------------------------------------- 畫面：自訂食物
  function renderCustom() {
    var list = state.custom.slice().sort(function (a, b) { return b.ts - a.ts; });
    view.innerHTML =
      '<div class="card">' +
        '<p class="card-title">自訂食物 ' + (list.length ? "（" + list.length + " 筆）" : "") + "</p>" +
        '<p class="card-sub">營養值以每 100 公克計算。這些食物會出現在搜尋結果與分類「自訂」裡。</p>' +
        '<button class="btn" id="custom-new">＋ 新增自訂食物</button>' +
      "</div>" +
      (list.length
        ? '<div class="card" style="padding:6px 14px">' + list.map(function (c) {
            return '<div class="food" style="cursor:default" data-cid="' + c.id + '">' +
              '<span class="food-main">' +
                '<span class="food-name">' + esc(c.name) + "</span>" +
                '<span class="food-sub">蛋白 ' + fmt(c.protein, 1) + "g · 脂肪 " + fmt(c.fat, 1) +
                  "g · 碳水 " + fmt(c.carb, 1) + "g" +
                  (c.porLabel && c.porGrams ? " · " + esc(c.porLabel) + " " + fmt(c.porGrams) + "g" : "") +
                "</span>" +
              "</span>" +
              '<span class="food-kcal">' + fmt(c.kcal) + "<small>kcal / 100g</small></span>" +
            "</div>";
          }).join("") + "</div>"
        : '<div class="empty"><b>還沒有自訂食物</b>搜尋時查不到，就順手建一筆。</div>') +
      '<p class="small" style="text-align:center;margin-top:12px">' +
        "自訂食物存在這台手機；換手機時用「設定 → 匯出 CSV」，匯入時找不到的品名會自動補回來。</p>";

    $("#custom-new").addEventListener("click", function () { openCustomSheet(null, ""); });
  }

  // ---------------------------------------------------------------- 畫面：關於
  function renderAbout() {
    var m = state.meta || {};
    var fromTfnd = String(m.source || "").toUpperCase() === "TFND";
    view.innerHTML =
      '<div class="card">' +
        '<p class="card-title">資料來源</p>' +
        '<p style="font-size:14px;margin:0 0 8px">' +
          (fromTfnd
            ? "營養數值來自衛生福利部食品藥物管理署「食品營養成分資料集」（TFND）。"
            : "營養數值來自 U.S. Department of Agriculture, Agricultural Research Service, FoodData Central。") +
        "</p>" +
        '<p class="small">' + esc(m.license || "") + (m.license ? "。" : "") +
        (fromTfnd ? "" : "（USDA FoodData Central 為 CC0 1.0 公有領域）") +
        "數值為每 100 公克可食部分之檢驗值，僅供參考，不作為醫療診斷或治療依據。</p>" +
      "</div>" +
      '<div class="card">' +
        '<p class="card-title">這個 App</p>' +
        '<p class="small">純靜態網頁，資料與程式都放在 GitHub，沒有後端、不收集任何個人資料。</p>' +
        '<p style="margin-top:10px"><a class="link" href="' + repoUrl() + '" target="_blank" rel="noopener" id="repo-link">專案原始碼</a></p>' +
        '<p class="small" id="repo-note"></p>' +
      "</div>" +
      '<div class="card">' +
        '<p class="card-title">目前資料範圍</p>' +
        '<p class="small">' +
          (fromTfnd
            ? "收錄 " + (m.count || 0) + " 筆台灣常見食物（" + esc(m.version || "") +
              " 版），中文品名，含魚貝、肉、蔬果、乳品、飲料與加工調理食品。"
            : "示範資料為 USDA 一般食物（英文品名），把建庫腳本改用食藥署 TFND 資料重跑就會換成中文品名。") +
        "</p>" +
        (fromTfnd ? '<p class="small">同名食物常有不同樣品（例如「北蕉」分不同熟度、「珍珠奶茶」分糖度），' +
          "數值本來就會不一樣；搜尋結果會標出俗名（香蕉、雞胸肉）方便對照。</p>" : "") +
      "</div>";

    $("#repo-link").addEventListener("click", function (e) {
      e.preventDefault();
      showLinkDialog(repoUrl());
    });
  }

  // 外連在 App 內建瀏覽器 / iframe 可能全部被擋，直接給可複製的網址（見經驗：外連複製 fallback）
  // 部署在 GitHub Pages 時，從網址自動推回 repo 位址，不用手動改 REPO_URL
  function repoUrl() {
    var host = location.hostname || "";
    if (/\.github\.io$/.test(host)) {
      var user = host.replace(/\.github\.io$/, "");
      var seg = location.pathname.split("/").filter(function (x) { return x; })[0] || "";
      return seg ? "https://github.com/" + user + "/" + seg
                 : "https://github.com/" + user + "/" + user + ".github.io";
    }
    return REPO_URL;
  }

  function showLinkDialog(url) {
    var inFrame = window.self !== window.top;
    openSheetHtml(
      '<h2>開啟連結</h2>' +
      '<p class="sub">' + (inFrame ? "目前在 App 內建瀏覽器中，外連可能無法直接開啟，建議複製網址到瀏覽器貼上。" : "若按下開啟沒反應，請複製網址。") + "</p>" +
      '<textarea class="copy-box" id="copy-url" rows="3" readonly>' + esc(url) + "</textarea>" +
      '<div style="display:flex;gap:8px;margin-top:12px">' +
        '<button class="btn secondary" id="copy-btn">複製連結</button>' +
        '<a class="btn" href="' + esc(url) + '" target="_blank" rel="noopener" id="open-btn" style="text-decoration:none">開啟</a>' +
      "</div>" +
      '<p class="small" id="copy-state" style="margin-top:10px"></p>'
    );
    var stateEl = $("#copy-state");
    copyText(url, function (ok) {
      stateEl.textContent = ok ? "已複製網址，可直接貼到瀏覽器。" : "請長按上方網址框，手動複製。";
    });
    $("#copy-btn").addEventListener("click", function () {
      copyText(url, function (ok) {
        stateEl.textContent = ok ? "已複製網址" : "複製失敗，請長按網址框手動複製";
      });
    });
    $("#open-btn").addEventListener("click", function () {
      stateEl.textContent = "已嘗試開啟，若畫面沒變化請複製上方網址。";
    });
  }

  function copyText(text, cb) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { cb(true); }, function () { cb(fallback()); });
    } else { cb(fallback()); }
    function fallback() {
      try {
        var ta = document.createElement("textarea");
        ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
        document.body.appendChild(ta); ta.select();
        var ok = document.execCommand("copy");
        document.body.removeChild(ta);
        return ok;
      } catch (e) { return false; }
    }
  }

  // ---------------------------------------------------------------- 匯出／匯入 CSV
  function csvCell(v) {
    var s = v === null || v === undefined ? "" : String(v);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  function entriesToCsv() {
    var head = ["日期", "餐別", "食物名稱", "常見名稱", "份量(公克)", "熱量(kcal)", "蛋白質(g)", "脂肪(g)", "碳水化合物(g)", "紀錄時間"];
    var lines = [head.join(",")];
    state.entries.slice().sort(function (a, b) {
      return a.date === b.date ? a.ts - b.ts : (a.date < b.date ? -1 : 1);
    }).forEach(function (e) {
      lines.push([
        e.date, mealLabel(e.meal), e.name, displayName(e.name), fmt(e.grams, 1), fmt(e.kcal, 1),
        fmt(e.p, 1), fmt(e.f, 1), fmt(e.c, 1), new Date(e.ts).toISOString()
      ].map(csvCell).join(","));
    });
    return "\ufeff" + lines.join("\r\n") + "\r\n";
  }

  function exportCsv() {
    if (!state.entries.length) { toast("還沒有紀錄可以匯出"); return; }
    var csv = entriesToCsv();
    var name = "diet-" + todayKey() + ".csv";
    if (window.self !== window.top) { showTextDialog("匯出 CSV", csv, name); return; }
    try {
      var blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url; a.download = name;
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1500);
      toast("已匯出 " + name);
    } catch (err) {
      showTextDialog("匯出 CSV", csv, name);
    }
  }

  function showTextDialog(title, text, filename) {
    openSheetHtml(
      '<h2>' + esc(title) + "</h2>" +
      '<p class="sub">在 App 內建瀏覽器裡可能無法直接下載，請複製內容自行存成 ' + esc(filename) + "。</p>" +
      '<textarea class="copy-box" id="csv-text" rows="8" readonly>' + esc(text) + "</textarea>" +
      '<button class="btn" id="copy-csv" style="margin-top:12px">複製內容</button>' +
      '<p class="small" id="copy-state" style="margin-top:8px"></p>'
    );
    $("#copy-csv").addEventListener("click", function () {
      copyText(text, function (ok) {
        $("#copy-state").textContent = ok ? "已複製，貼到記事本存成 .csv 即可。" : "複製失敗，請長按上方文字框全選複製。";
      });
    });
  }

  function parseCsv(text) {
    text = text.replace(/^\ufeff/, "");
    var rows = [], row = [], cell = "", q = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (q) {
        if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
        else if (ch === '"') { q = false; }
        else { cell += ch; }
      } else if (ch === '"') { q = true; }
      else if (ch === ",") { row.push(cell); cell = ""; }
      else if (ch === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
      else if (ch === "\r") { /* skip */ }
      else { cell += ch; }
    }
    if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (c) { return String(c).trim() !== ""; }); });
  }

  function importCsv(text) {
    var rows = parseCsv(text);
    if (rows.length < 2) { toast("CSV 沒有資料列"); return; }
    var head = rows[0].map(function (h) { return String(h).replace(/\s/g, ""); });
    function idx() {
      var keys = Array.prototype.slice.call(arguments);
      for (var i = 0; i < keys.length; i++) {
        for (var j = 0; j < head.length; j++) {
          if (head[j].indexOf(keys[i]) > -1) return j;
        }
      }
      return -1;
    }
    var iDate = idx("日期"), iMeal = idx("餐別"), iName = idx("食物名稱", "食物"),
        iGram = idx("份量", "公克"), iKcal = idx("熱量"), iP = idx("蛋白質"),
        iF = idx("脂肪"), iC = idx("碳水"), iTs = idx("紀錄時間", "時間");
    if (iDate < 0 || iName < 0) { toast("CSV 缺少「日期」或「食物名稱」欄位"); return; }

    var mealByLabel = {};
    MEALS.forEach(function (m) { mealByLabel[m.label] = m.k; });
    var existing = {};
    state.entries.forEach(function (e) { existing[e.ts] = 1; });

    var added = 0, skipped = 0, newlyCustom = 0, base = Date.now();
    rows.slice(1).forEach(function (r, n) {
      var date = String(r[iDate] || "").trim();
      var name = String(r[iName] || "").trim();
      if (!date || !name) { skipped++; return; }
      var ts = iTs > -1 ? Date.parse(r[iTs]) : NaN;
      if (!isFinite(ts)) ts = base + n;
      if (existing[ts]) { skipped++; return; }
      var grams = Number(String(r[iGram] || "").replace(/[^\d.]/g, "")) || 0;
      var kcal = iKcal > -1 ? Number(r[iKcal]) : NaN;
      var p = iP > -1 ? Number(r[iP]) : NaN;
      var fat = iF > -1 ? Number(r[iF]) : NaN;
      var carb = iC > -1 ? Number(r[iC]) : NaN;
      var food = findFoodByName(name);
      if (food && !isFinite(kcal)) {
        kcal = per100(food, grams, F.kcal); p = per100(food, grams, F.protein);
        fat = per100(food, grams, F.fat); carb = per100(food, grams, F.carb);
      }
      // 換手機時，自訂食物不在新裝置上：用 CSV 這幾列的數值反推每 100g，補回自訂食物
      if (!food && isFinite(kcal) && kcal > 0 && grams > 0) {
        food = customFromEntry(name, grams, kcal, p, fat, carb);
        if (food) { newlyCustom++; }
      }
      state.entries.push({
        id: food ? food[F.id] : 0, name: name, grams: grams,
        kcal: isFinite(kcal) ? kcal : 0, p: isFinite(p) ? p : 0,
        f: isFinite(fat) ? fat : 0, c: isFinite(carb) ? carb : 0,
        meal: mealByLabel[String(r[iMeal] || "").trim()] || "snack",
        date: date, ts: ts
      });
      existing[ts] = 1;
      added++;
    });
    if (newlyCustom) { saveCustom(); mergeCustom(); }
    saveEntries();
    render();
    toast("已匯入 " + added + " 筆" + (skipped ? "（略過 " + skipped + " 筆重複或空白）" : "") +
          (newlyCustom ? "，補回自訂食物 " + newlyCustom + " 種" : ""));
  }

  function backupObject() {
    return {
      app: "diet-app", schema: 2, exportedAt: new Date().toISOString(),
      entries: state.entries, custom: state.custom,
      water: state.water, weight: state.weight, goals: state.goals
    };
  }
  function exportJson() {
    var empty = !state.entries.length && !Object.keys(state.water).length && !Object.keys(state.weight).length;
    if (empty) { toast("還沒有紀錄可以匯出"); return; }
    var json = JSON.stringify(backupObject(), null, 2);
    var name = "diet-backup-" + todayKey() + ".json";
    if (window.self !== window.top) { showTextDialog("匯出完整備份", json, name); return; }
    try {
      var blob = new Blob([json], { type: "application/json;charset=utf-8" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url; a.download = name;
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1500);
      toast("已匯出 " + name);
    } catch (err) {
      showTextDialog("匯出完整備份", json, name);
    }
  }

  function importJson(text) {
    var data;
    try { data = JSON.parse(text); }
    catch (err) { toast("JSON 格式錯誤，無法匯入"); return; }
    if (!data || typeof data !== "object") { toast("JSON 內容不是備份檔"); return; }

    var addedE = 0, addedW = 0, addedKg = 0, addedC = 0;

    // 飲食紀錄：用紀錄時間去重，不覆蓋既有資料
    if (Array.isArray(data.entries)) {
      var seen = {};
      state.entries.forEach(function (e) { seen[e.ts] = 1; });
      data.entries.forEach(function (e) {
        if (!e || !e.date || !e.name || seen[e.ts]) return;
        state.entries.push({
          id: Number(e.id) || 0, name: String(e.name), grams: Number(e.grams) || 0,
          kcal: Number(e.kcal) || 0, p: Number(e.p) || 0, f: Number(e.f) || 0,
          c: Number(e.c) || 0, meal: e.meal || "snack", date: e.date,
          ts: Number(e.ts) || Date.now()
        });
        seen[e.ts] = 1;
        addedE++;
      });
      saveEntries();
    }

    // 喝水：同一天把不同次合併（用 ts 去重）
    if (data.water && typeof data.water === "object") {
      Object.keys(data.water).forEach(function (k) {
        var list = Array.isArray(data.water[k]) ? data.water[k] : [];
        var seenT = {};
        (state.water[k] || []).forEach(function (x) { seenT[x.ts] = 1; });
        list.forEach(function (x) {
          if (!x || !(Number(x.ml) > 0) || seenT[x.ts]) return;
          if (!state.water[k]) state.water[k] = [];
          state.water[k].push({ ml: Math.round(Number(x.ml)), ts: Number(x.ts) || Date.now() });
          seenT[x.ts] = 1;
          addedW++;
        });
      });
      saveWater();
    }

    // 體重：同一天以備份檔為準（一天只有一個數字）
    if (data.weight && typeof data.weight === "object") {
      Object.keys(data.weight).forEach(function (k) {
        var kg = Number(data.weight[k]);
        if (!(kg > 0) || state.weight[k]) return;
        state.weight[k] = kg;
        addedKg++;
      });
      saveWeight();
    }

    // 自訂食物：用名稱去重
    if (Array.isArray(data.custom)) {
      var names = {};
      state.custom.forEach(function (c) { names[c.name] = 1; });
      data.custom.forEach(function (c) {
        if (!c || !c.name || names[c.name]) return;
        state.custom.push(c);
        names[c.name] = 1;
        addedC++;
      });
      saveCustom();
      mergeCustom();
    }

    // 目標：本地還是預設值（沒被調過）才套用備份裡的設定，不覆蓋手機上已改過的值
    if (data.goals && typeof data.goals === "object") {
      var changed = false;
      Object.keys(DEFAULT_GOALS).forEach(function (k) {
        var v = Number(data.goals[k]);
        var untouched = !(state.goals[k] > 0) || Number(state.goals[k]) === DEFAULT_GOALS[k];
        if (v > 0 && untouched && v !== state.goals[k]) { state.goals[k] = v; changed = true; }
      });
      if (changed) saveGoals();
    }

    render();
    var bits = [];
    if (addedE) bits.push("飲食 " + addedE + " 筆");
    if (addedW) bits.push("喝水 " + addedW + " 次");
    if (addedKg) bits.push("體重 " + addedKg + " 天");
    if (addedC) bits.push("自訂食物 " + addedC + " 種");
    toast(bits.length ? "已匯入 " + bits.join("、") : "沒有新資料（都是已存在的紀錄）");
  }

  function importAny(text) {
    if (/^\s*\{/.test(text)) importJson(text);
    else importCsv(text);
  }

  function pickCsvFile() {
    var input = document.createElement("input");
    input.type = "file";
    input.accept = ".csv,.json,text/csv,application/json,text/plain";
    input.addEventListener("change", function () {
      var file = input.files && input.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () { importAny(String(reader.result || "")); };
      reader.onerror = function () { toast("讀取檔案失敗"); };
      reader.readAsText(file, "utf-8");
    });
    input.click();
  }

  // ---------------------------------------------------------------- 加入食物彈窗
  function openSheet(f, preset) {
    preset = preset || {};
    // 校對表優先，資料庫自帶的份量補在後面（相同公克數只留一個）
    var portions = tablePortions(f).map(function (p) {
      return { label: p.label, grams: Number(p.grams), note: p.note || "", fromTable: true };
    });
    portionsOf(f).forEach(function (p) {
      if (/undetermined/i.test(p.label)) return;      // 來源資料的雜訊標籤
      var dup = portions.some(function (q) { return Math.abs(q.grams - p.grams) < 0.5; });
      if (!dup) portions.push({ label: p.label, grams: p.grams, note: "", fromTable: false });
    });
    if (portions.length > 4) portions = portions.slice(0, 4);

    var initial = (preset.grams && Number(preset.grams) > 0) ? Number(preset.grams)
                : (portions.length && portions[0].fromTable ? portions[0].grams
                : (f[F.dg] ? Number(f[F.dg]) : 100));
    state.sheet = { food: f, grams: initial, meal: preset.meal || defaultMeal() };

    var chips = portions.map(function (p, i) {
      return '<button class="portion-chip" data-por="' + i + '" aria-pressed="' +
        (Math.abs(p.grams - initial) < 0.5 ? "true" : "false") + '">' +
        esc(p.label) + " · " + fmt(p.grams) + "g</button>";
    }).join("");

    openSheetHtml(
      '<h2>' + esc(displayName(f[F.name])) + "</h2>" +
      (isOfficialDiff(f)
        ? '<p class="sub">官方名稱：' + esc(f[F.name]) +
          (aliasTokens(f).length ? "（" + esc(aliasTokens(f).slice(0, 3).join("、")) + "）" : "") + "</p>"
        : (aliasTokens(f).length ? '<p class="sub">俗名：' + esc(aliasTokens(f).slice(0, 3).join("、")) + "</p>" : "")) +
      '<p class="sub">每 100g：' + fmt(f[F.kcal]) + " kcal · 蛋白 " + fmt(f[F.protein], 1) +
        "g · 脂肪 " + fmt(f[F.fat], 1) + "g · 碳水 " + fmt(f[F.carb], 1) + "g" +
        (f[F.cat] ? " · " + esc(f[F.cat]) : "") + "</p>" +
      (chips ? '<div class="portion-row">' + chips + "</div>" : "") +
      (portions.some(function (p) { return p.fromTable; })
        ? '<p class="small" style="margin:6px 2px 0">份量為常見容器／食物代換表參考值，可自行改克數</p>' : "") +
      '<div class="grams-row">' +
        '<input id="grams" type="number" inputmode="decimal" value="' + initial + '" />' +
        '<span class="unit">公克</span>' +
      "</div>" +
      '<div class="seg" id="meal-seg">' +
        MEALS.map(function (m) {
          return '<button data-meal="' + m.k + '" aria-pressed="' + (m.k === state.sheet.meal ? "true" : "false") + '">' + m.label + "</button>";
        }).join("") +
      "</div>" +
      '<div class="preview"><span>這份熱量</span><b id="preview-kcal">—</b></div>' +
      '<button class="btn" id="add">加入今日紀錄</button>'
    );

    var gramsInput = $("#grams");
    function refresh() {
      var g = Number(gramsInput.value);
      if (!isFinite(g) || g <= 0) g = 0;
      state.sheet.grams = g;
      var n = nutritionFor(f, g);
      $("#preview-kcal").textContent = fmt(n.kcal) + " kcal";
      document.querySelectorAll(".portion-chip").forEach(function (c) {
        var p = portions[Number(c.getAttribute("data-por"))];
        c.setAttribute("aria-pressed", Math.abs(p.grams - g) < 0.5 ? "true" : "false");
      });
    }
    gramsInput.addEventListener("input", refresh);
    refresh();

    document.querySelectorAll(".portion-chip").forEach(function (c) {
      c.addEventListener("click", function () {
        gramsInput.value = portions[Number(c.getAttribute("data-por"))].grams;
        refresh();
      });
    });
    $("#meal-seg").addEventListener("click", function (e) {
      var b = e.target.closest("button[data-meal]");
      if (!b) return;
      state.sheet.meal = b.getAttribute("data-meal");
      Array.prototype.forEach.call(document.querySelectorAll("#meal-seg button"), function (x) {
        x.setAttribute("aria-pressed", x === b ? "true" : "false");
      });
    });
    $("#add").addEventListener("click", function () {
      var g = Number(gramsInput.value);
      if (!isFinite(g) || g <= 0) { toast("請輸入份量"); return; }
      var meal = state.sheet.meal;
      addEntry(f, g, meal);
      closeSheet();
      toast("已加入" + mealLabel(meal));
      if (currentRoute() === "today") render();
    });
  }

  function defaultMeal() {
    var h = new Date().getHours();
    if (h < 10) return "breakfast";
    if (h < 15) return "lunch";
    if (h < 20) return "dinner";
    return "snack";
  }

  // ---------------------------------------------------------------- 自訂食物表單
  function openCustomSheet(rec, presetName) {
    var isNew = !rec;
    var c = rec || { name: presetName || "", kcal: "", protein: "", fat: "", carb: "",
                     porLabel: "", porGrams: "" };
    var fnum = function (v) { return v === null || v === undefined || v === "" ? "" : esc(v); };

    openSheetHtml(
      '<h2>' + (isNew ? "新增自訂食物" : "編輯自訂食物") + "</h2>" +
      '<p class="sub">營養值填每 100 公克。不知道熱量可以只填三大營養素，會自動用蛋白 4、碳水 4、脂肪 9 估。</p>' +
      '<div class="field"><label>名稱</label>' +
        '<input id="cf-name" type="text" value="' + esc(c.name || "") + '" placeholder="例如：阿嬤的滷肉" /></div>' +
      '<div class="field"><label>熱量 kcal</label>' +
        '<input id="cf-kcal" type="number" inputmode="decimal" value="' + fnum(c.kcal) + '" /></div>' +
      '<div class="field"><label>蛋白質 g</label>' +
        '<input id="cf-p" type="number" inputmode="decimal" value="' + fnum(c.protein) + '" /></div>' +
      '<div class="field"><label>脂肪 g</label>' +
        '<input id="cf-f" type="number" inputmode="decimal" value="' + fnum(c.fat) + '" /></div>' +
      '<div class="field"><label>碳水化合物 g</label>' +
        '<input id="cf-c" type="number" inputmode="decimal" value="' + fnum(c.carb) + '" /></div>' +
      '<div class="field"><label>常用份量</label>' +
        '<input id="cf-plabel" type="text" style="width:92px;text-align:center" placeholder="1 碗" value="' + esc(c.porLabel || "") + '" /></div>' +
      '<div class="field"><label>這份幾公克</label>' +
        '<input id="cf-pgrams" type="number" inputmode="decimal" placeholder="200" value="' + fnum(c.porGrams) + '" /></div>' +
      '<div class="preview" id="cf-preview"><span>這份熱量</span><b>—</b></div>' +
      '<button class="btn" id="cf-save">' + (isNew ? "新增" : "儲存") + "</button>" +
      (isNew ? "" : '<button class="btn danger" id="cf-del" style="margin-top:8px">刪除這個食物</button>') +
      '<p class="small" style="margin-top:10px">自訂食物只存在這台手機的瀏覽器裡；換手機時，匯出的 CSV 會帶著它，匯入時找不到就自動補回。</p>'
    );

    function readForm() {
      return {
        id: rec ? rec.id : nextCustomId(),
        name: $("#cf-name").value.trim(),
        cat: "自訂",
        kcal: $("#cf-kcal").value === "" ? null : Number($("#cf-kcal").value),
        protein: $("#cf-p").value === "" ? null : Number($("#cf-p").value),
        fat: $("#cf-f").value === "" ? null : Number($("#cf-f").value),
        carb: $("#cf-c").value === "" ? null : Number($("#cf-c").value),
        porLabel: $("#cf-plabel").value.trim(),
        porGrams: $("#cf-pgrams").value === "" ? null : Number($("#cf-pgrams").value),
        ts: rec ? rec.ts : Date.now()
      };
    }
    var kcalManual = false;   // 使用者手動改過熱量就以他填的為準
    function estimateKcal(o) {
      if (o.kcal !== null && isFinite(o.kcal) && o.kcal > 0) return o.kcal;
      var p = o.protein || 0, f = o.fat || 0, c2 = o.carb || 0;
      return Math.round(p * 4 + c2 * 4 + f * 9);
    }
    function refreshPreview() {
      var o = readForm();
      var grams = o.porGrams && o.porGrams > 0 ? o.porGrams : 100;
      var k = estimateKcal(o) * grams / 100;
      $("#cf-preview").innerHTML = "<span>這份熱量（" + fmt(grams) + "g）</span><b>" +
        (k > 0 ? fmt(k) + " kcal" : "—") + "</b>";
    }
    $("#cf-kcal").addEventListener("input", function () { kcalManual = true; refreshPreview(); });
    ["#cf-p", "#cf-f", "#cf-c", "#cf-pgrams"].forEach(function (sel) {
      $(sel).addEventListener("input", function () {
        // 只填了三大營養素時，熱量跟著算出來（改營養素就不會留著舊熱量）
        if (!kcalManual) {
          var o = readForm();
          var macros = (o.protein || 0) + (o.fat || 0) + (o.carb || 0);
          if (macros > 0) {
            $("#cf-kcal").value = Math.round((o.protein || 0) * 4 + (o.carb || 0) * 4 + (o.fat || 0) * 9);
          }
        }
        refreshPreview();
      });
    });
    refreshPreview();

    $("#cf-save").addEventListener("click", function () {
      var o = readForm();
      if (!o.name) { toast("請填食物名稱"); $("#cf-name").focus(); return; }
      var kcal = estimateKcal(o);
      if (!kcal) { toast("熱量或三大營養素至少要填一項"); $("#cf-kcal").focus(); return; }
      o.kcal = kcal;
      if (o.porGrams !== null && !(o.porGrams > 0)) o.porGrams = null;
      if (!o.porLabel) o.porGrams = null;
      saveCustomRecord(o);
      closeSheet();
      toast(isNew ? "已新增「" + o.name + "」" : "已更新「" + o.name + "」");
      render();
    });

    if (!isNew) {
      $("#cf-del").addEventListener("click", function () {
        if (!confirm("刪除「" + c.name + "」？已記錄的飲食不會受影響。")) return;
        deleteCustom(c.id);
        closeSheet();
        toast("已刪除");
        render();
      });
    }
  }

  function openSheetHtml(html) {
    var sheet = $("#sheet");
    sheet.innerHTML = '<button class="icon-btn sheet-close" id="sheet-close" aria-label="關閉">✕</button>' + html;
    $("#sheet-backdrop").hidden = false;
    $("#sheet-close").addEventListener("click", closeSheet);
  }
  function closeSheet() {
    $("#sheet-backdrop").hidden = true;
    $("#sheet").innerHTML = "";
    state.sheet = null;
  }

  // ---------------------------------------------------------------- 路由
  var ROUTES = { search: renderSearch, today: renderToday, stats: renderStats,
                 settings: renderSettings, custom: renderCustom, about: renderAbout };
  var TITLES = { search: "搜尋食物", today: "今日", stats: "統計",
                 settings: "設定", custom: "自訂食物", about: "關於" };

  function currentRoute() {
    var h = (location.hash || "").replace(/^#\/?/, "");
    var key = h.split("?")[0];
    return ROUTES[key] ? key : "search";
  }

  function render() {
    var route = currentRoute();
    if (route !== state.route) {
      state.route = route;
      closeSheet();
      view.innerHTML = "";
    }
    ROUTES[route]();
    view.className = "view route-" + route;
    renderSide();
    state.lastRendered = location.hash;

    $("#page-title").textContent = TITLES[route] || "";
    document.querySelectorAll(".tab").forEach(function (a) {
      a.classList.toggle("active", a.getAttribute("data-tab") === route);
    });
    window.scrollTo(0, 0);
  }

  // ---------------------------------------------------------------- 右側摘要（只在寬螢幕出現）
  function renderSide() {
    var el = $("#side");
    if (!el) return;
    var wide = window.matchMedia("(min-width: 1000px)").matches;
    var route = currentRoute();
    if (!wide || route === "today") { el.hidden = true; el.innerHTML = ""; return; }
    el.hidden = false;

    var key = todayKey();
    var t = totalsOf(entriesOf(key));
    var g = state.goals;
    var pct = Math.min(100, g.kcal ? t.kcal / g.kcal * 100 : 0);
    var wMl = waterOf(key), wGoal = g.water || 2000;
    var wPct = Math.min(100, wGoal ? wMl / wGoal * 100 : 0);
    var kg = weightOf(key), prev = lastWeightBefore(key);
    var streak = streakDays();

    var mini = function (label, v, goal, color) {
      var p = Math.min(100, goal ? v / goal * 100 : 0);
      return '<div class="side-macro">' +
        '<div class="side-macro-top"><span>' + label + '</span><span>' + fmt(v, 0) + " / " + fmt(goal) + "g</span></div>" +
        '<div class="side-macro-bar"><i style="width:' + p + '%;background:' + color + '"></i></div>' +
      "</div>";
    };

    el.innerHTML =
      '<div class="card side-card">' +
        '<p class="card-title">今天</p>' +
        '<div class="side-kcal">' + fmt(t.kcal) + "<span>kcal</span></div>" +
        '<div class="side-sub">目標 ' + fmt(g.kcal) + " · " + (t.kcal > g.kcal ? "超出 " + fmt(t.kcal - g.kcal) : "還可以吃 " + fmt(g.kcal - t.kcal)) + "</div>" +
        '<div class="progress"><i style="width:' + pct + '%;background:' + (t.kcal > g.kcal ? "#d98324" : "#0f7b5f") + '"></i></div>' +
        mini("蛋白質", t.protein, g.protein, "#2f7fd4") +
        mini("脂肪", t.fat, g.fat, "#b06fc9") +
        mini("碳水", t.carb, g.carb, "#37a06a") +
        '<p class="side-streak">' + (streak > 1 ? "🔥 已連續記錄 " + streak + " 天" : "今天記 " + entriesOf(key).length + " 筆") + "</p>" +
      "</div>" +
      '<div class="card side-card">' +
        '<p class="card-title">喝水</p>' +
        '<div class="side-kcal side-kcal-sm">' + fmt(wMl) + "<span>ml</span></div>" +
        '<div class="side-sub">' + (wMl >= wGoal ? "已達標（目標 " + fmt(wGoal) + " ml）" : "還差 " + fmt(wGoal - wMl) + " ml") + "</div>" +
        '<div class="water-bar"><i style="width:' + wPct.toFixed(0) + "%;background:" + (wMl >= wGoal ? "#2f7fd4" : "#5aa9e6") + '"></i></div>' +
      "</div>" +
      '<div class="card side-card">' +
        '<p class="card-title">體重</p>' +
        '<div class="side-kcal side-kcal-sm">' + (kg === null ? "—" : fmt(kg, 1)) + "<span>kg</span></div>" +
        '<div class="side-sub">' +
          (prev
            ? "上次 " + fmt(prev.kg, 1) + " kg（" + prev.key.slice(5).replace("-", "/") + "）" +
              (kg === null ? " · 今天還沒量" : kg === prev.kg ? " · 跟上次一樣"
                : " · " + (kg > prev.kg ? "多了 " : "少了 ") + fmt(Math.abs(kg - prev.kg), 1) + " kg")
            : "今天還沒量") +
        "</div>" +
      "</div>" +
      '<a class="btn secondary side-link" href="#/today" style="text-decoration:none">去今日頁記錄 →</a>';
  }

  var sideTimer = null;
  window.addEventListener("resize", function () {
    clearTimeout(sideTimer);
    sideTimer = setTimeout(renderSide, 150);
  });

  function navigate(hash) {
    if (location.hash === hash) { render(); return; }
    location.hash = hash;
    // 部分 WebView 不派發 hashchange，這裡直接渲染並在稍後補一次
    setTimeout(function () {
      if (currentRoute() !== state.route) render();
    }, 0);
    setTimeout(function () {
      if (currentRoute() !== state.route) render();
    }, 30);
  }

  // 點擊代理：內部連結一律走 navigate（見經驗：WebView 內 hashchange 可能不觸發）
  document.addEventListener("click", function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest('a[href^="#/"]');
    if (!a) return;
    e.preventDefault();
    navigate(a.getAttribute("href"));
  });
  window.addEventListener("hashchange", function () {
    if (location.hash !== state.lastRendered) render();
  });

  // ---------------------------------------------------------------- 啟動
  function setTodayChip() {
    var d = new Date();
    $("#today-chip").textContent = (d.getMonth() + 1) + "月" + d.getDate() + "日 " +
      "週" + "日一二三四五六"[d.getDay()];
  }

  function boot() {
    $("#sheet-backdrop").addEventListener("click", function (e) {
      if (e.target === $("#sheet-backdrop")) closeSheet();
    });
    // 自訂食物清單的點擊（掛在 #view 上，只註冊一次，換頁也不會累積）
    view.addEventListener("click", function (e) {
      var row = e.target.closest && e.target.closest(".food[data-cid]");
      if (!row) return;
      var id = Number(row.getAttribute("data-cid"));
      var rec = state.custom.filter(function (c) { return c.id === id; })[0];
      if (rec) openCustomSheet(rec, "");
    });
    setTodayChip();
    loadLocal();
    loadWaterWeight();
    loadCustom();
    view.innerHTML = '<div class="empty"><b>正在載入食物資料…</b>第一次開啟需要幾秒鐘。</div>';
    Promise.all([loadData(), loadPortionTable()]).then(function () {
      if (state.dataError) {
        view.innerHTML = '<div class="empty"><b>資料載入失敗</b>' +
          "請確認 data/foods.json 存在且路徑正確。<br><br>" +
          '<span class="small">' + esc(String(state.dataError)) + "</span></div>";
        return;
      }
      mergeCustom();
      if (!location.hash) {
        location.hash = "#/search";
      }
      render();
    });
  }

  document.addEventListener("DOMContentLoaded", boot);

  // 離線快取（只有 https/localhost 且為頂層頁面時才註冊）
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function () {});
    });
  }
})();
