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
  // 手搖飲甜度：官方標示都是「全糖」，其餘級距按「少掉的糖 × 4 kcal」往下扣。
  // 冰塊不影響熱量，所以不做冰塊選項。
  var SWEETS = [
    { k: "full", label: "全糖", r: 1 },
    { k: "less", label: "少糖", r: 0.7 },
    { k: "half", label: "半糖", r: 0.5 },
    { k: "light", label: "微糖", r: 0.3 },
    { k: "none", label: "無糖", r: 0 }
  ];
  // ---- 部署前只需要改這一行：你的 GitHub Pages 網址或專案網址 ----
  var REPO_URL = "https://github.com/你的帳號/diet-app";

  var STORE_KEY = "diet.entries.v2";
  var GOAL_KEY = "diet.goals.v2";
  var CUSTOM_KEY = "diet.custom.v1";   // 自訂食物（自己填的菜色，只有這台手機有）
  var DISH_KEY = "diet.dishes.v1";     // 我的料理（自己組合的食材＋克數）
  var SET_KEY = "diet.sets.v1";        // 常用組合：一餐的整組品項，一鍵加回今日
  var PROFILE_KEY = "diet.profile.v1";  // 性別／年齡／身高／活動量／目標／身體狀況
  var ACT_KEY = "diet.activity.v1";     // 運動：{ "2026-12-30": [{type, min, kcal, ts}] }
  var WATER_KEY = "diet.water.v1";     // 喝水：{ "2026-12-30": [{ml, ts}, ...] }
  var WEIGHT_KEY = "diet.weight.v1";   // 體重：{ "2026-12-30": 65.4 }
  var LAB_KEY = "diet.labs.v1";        // 檢驗數值：{ "2026-12-30": {fpg, hba1c, creat, egfr, ua} }
  var MISS_KEY = "diet.misses.v1";     // 查不到的東西：[{name, n, ts}] —— 之後補資料的清單
  var FAV_KEY = "diet.favs.v1";        // 我的最愛：{ foods: [食物 id], dishes: [料理 numId] }
  var TAG_KEY = "diet.tags.v1";        // 每日狀況標記：{ "2026-12-31": ["聚餐"] }
  var TAGS = ["聚餐", "喝酒", "出差", "生病", "運動多"];
  var DEFAULT_GOALS = { kcal: 2000, protein: 100, fat: 60, carb: 260, water: 2000 };

  var DEFAULT_PROFILE = {
    sex: "male", age: null, height: null, weight: null,
    level: "1.375", goal: "maintain", conditions: [],
    targetWeight: null, targetWeeks: null,  // 目標體重（kg）與希望用幾週達成（留空＝安全速度）
    nextVisit: null,                        // 下次回診日（YYYY-MM-DD），回診前一週今日頁會提醒
    exGoal: "glucose_weight_recovery", exTime: "standard", exFoot: "auto",  // 運動情境：目標／時間／腳況
    startRoute: "search"   // 打開 App 先看哪一頁：search／today／ex
  };
  var LEVELS = [
    { k: "1.2", label: "久坐", note: "幾乎不運動、辦公室工作" },
    { k: "1.375", label: "輕度", note: "每週 1–3 天輕度運動" },
    { k: "1.55", label: "中度", note: "每週 3–5 天運動" },
    { k: "1.725", label: "高度", note: "每週 6–7 天運動" },
    { k: "1.9", label: "極高", note: "體力工作或每天兩次訓練" }
  ];
  var GOALS3 = [
    { k: "maintain", label: "維持" },
    { k: "lose", label: "減重" },
    { k: "gain", label: "增重" }
  ];
  var CONDITIONS = [
    { k: "sugar", label: "血糖偏高／糖尿病" },
    { k: "bp", label: "高血壓" },
    { k: "lipid", label: "血脂偏高" },
    { k: "kidney", label: "腎臟病" },
    { k: "gout", label: "痛風" },
    { k: "pregnant", label: "懷孕／哺乳" }
  ];
  // MET 值取自運動代謝當量表（Compendium of Physical Activities）常用代表值；
  // 舊版 8 個 key（walk/run/bike/swim/weights/yoga/rope/badminton）保留，舊紀錄照樣算得出來。
  var METS = [
    { k: "hiking_light", label: "健行輕量", met: 5.3, cat: "走路・跑步" },
    { k: "jog_slow", label: "慢跑", met: 7.0, cat: "走路・跑步" },
    { k: "run", label: "慢跑（8 km/h）", met: 8.3, cat: "走路・跑步" , old: 1 },
    { k: "run_easy", label: "輕鬆跑", met: 8.3, cat: "走路・跑步" },
    { k: "stairs_slow", label: "慢爬樓梯", met: 4.0, cat: "走路・跑步" },
    { k: "step_in_place_light", label: "原地踏步", met: 2.5, cat: "走路・跑步" },
    { k: "step_up_low", label: "低階踏步", met: 3.5, cat: "走路・跑步" },
    { k: "walk", label: "快走（5.6 km/h）", met: 4.3, cat: "走路・跑步" , old: 1 },
    { k: "walk_brisk", label: "快走", met: 4.3, cat: "走路・跑步" },
    { k: "walk_normal", label: "一般走路", met: 3.3, cat: "走路・跑步" },
    { k: "walk_slow", label: "慢走", met: 2.5, cat: "走路・跑步" },
    { k: "walking_uphill", label: "上坡走路", met: 5.3, cat: "走路・跑步" },
    { k: "bike", label: "騎腳踏車（休閒）", met: 6.8, cat: "有氧・器械" },
    { k: "cardio_dance_light", label: "跳舞輕量", met: 4.0, cat: "有氧・器械" },
    { k: "cardio_dance_moderate", label: "跳舞中等", met: 5.5, cat: "有氧・器械" },
    { k: "cycling_light", label: "戶外腳踏車輕鬆", met: 4.0, cat: "有氧・器械" },
    { k: "elliptical_light", label: "滑步機輕鬆", met: 4.5, cat: "有氧・器械" },
    { k: "elliptical_moderate", label: "滑步機中等", met: 5.5, cat: "有氧・器械" },
    { k: "stationary_bike_light", label: "健身車輕鬆", met: 3.5, cat: "有氧・器械" },
    { k: "stationary_bike_moderate", label: "健身車中等", met: 5.5, cat: "有氧・器械" },
    { k: "swim", label: "游泳（慢）", met: 7.0, cat: "有氧・器械" },
    { k: "swim_easy", label: "游泳輕鬆", met: 5.8, cat: "有氧・器械" },
    { k: "water_walk", label: "水中走路", met: 3.0, cat: "有氧・器械" },
    { k: "burpee_slow", label: "波比跳慢速", met: 6.5, cat: "有氧・間歇" },
    { k: "hiit_light", label: "低量間歇訓練", met: 6.0, cat: "有氧・間歇" },
    { k: "jumping_jacks_light", label: "開合跳輕量", met: 5.0, cat: "有氧・間歇" },
    { k: "mountain_climber_slow", label: "登山者慢速", met: 6.0, cat: "有氧・間歇" },
    { k: "rope", label: "跳繩", met: 11.0, cat: "有氧・間歇" },
    { k: "rope_skip_light", label: "跳繩輕量", met: 8.0, cat: "有氧・間歇" },
    { k: "shadow_boxing_standing", label: "站姿空拳/拳擊有氧", met: 4.5, cat: "有氧・間歇" },
    { k: "band_chest_press", label: "彈力帶胸推", met: 2.8, cat: "肌力（啞鈴・彈力帶）" },
    { k: "band_external_rotation", label: "彈力帶肩外旋", met: 2.3, cat: "肌力（啞鈴・彈力帶）" },
    { k: "band_face_pull", label: "彈力帶臉拉", met: 2.5, cat: "肌力（啞鈴・彈力帶）" },
    { k: "band_pallof_press", label: "彈力帶抗旋轉", met: 2.5, cat: "肌力（啞鈴・彈力帶）" },
    { k: "dumbbell_biceps_curl", label: "啞鈴二頭彎舉", met: 3.5, cat: "肌力（啞鈴・彈力帶）" },
    { k: "dumbbell_chest_press_floor", label: "地板啞鈴臥推", met: 4.0, cat: "肌力（啞鈴・彈力帶）" },
    { k: "dumbbell_core_side_bend", label: "啞鈴側彎", met: 3.3, cat: "肌力（啞鈴・彈力帶）" },
    { k: "dumbbell_deadlift_light", label: "啞鈴硬舉輕量", met: 4.5, cat: "肌力（啞鈴・彈力帶）" },
    { k: "dumbbell_farmer_carry_light", label: "啞鈴農夫走路輕量", met: 4.5, cat: "肌力（啞鈴・彈力帶）" },
    { k: "dumbbell_front_raise", label: "啞鈴前平舉", met: 3.3, cat: "肌力（啞鈴・彈力帶）" },
    { k: "dumbbell_goblet_squat", label: "啞鈴杯式深蹲", met: 5.0, cat: "肌力（啞鈴・彈力帶）" },
    { k: "dumbbell_lateral_raise", label: "啞鈴側平舉", met: 3.5, cat: "肌力（啞鈴・彈力帶）" },
    { k: "dumbbell_light", label: "啞鈴組合", met: 3.5, cat: "肌力（啞鈴・彈力帶）" },
    { k: "dumbbell_reverse_fly_light", label: "啞鈴反向飛鳥輕量", met: 3.3, cat: "肌力（啞鈴・彈力帶）" },
    { k: "dumbbell_row", label: "啞鈴划船", met: 4.0, cat: "肌力（啞鈴・彈力帶）" },
    { k: "dumbbell_seated_curl", label: "坐姿啞鈴彎舉", met: 3.0, cat: "肌力（啞鈴・彈力帶）" },
    { k: "dumbbell_seated_press", label: "坐姿啞鈴肩推", met: 3.5, cat: "肌力（啞鈴・彈力帶）" },
    { k: "dumbbell_shoulder_press", label: "啞鈴肩推", met: 4.0, cat: "肌力（啞鈴・彈力帶）" },
    { k: "dumbbell_shrug", label: "啞鈴聳肩", met: 3.0, cat: "肌力（啞鈴・彈力帶）" },
    { k: "dumbbell_triceps_extension", label: "啞鈴三頭伸展", met: 3.0, cat: "肌力（啞鈴・彈力帶）" },
    { k: "dumbbell_upper", label: "坐姿上肢啞鈴", met: 3.0, cat: "肌力（啞鈴・彈力帶）" },
    { k: "dumbbell_wrist_curl", label: "啞鈴腕彎舉", met: 2.5, cat: "肌力（啞鈴・彈力帶）" },
    { k: "resistance_band_light", label: "彈力帶訓練", met: 2.5, cat: "肌力（啞鈴・彈力帶）" },
    { k: "resistance_band_pullapart", label: "彈力帶拉開", met: 2.5, cat: "肌力（啞鈴・彈力帶）" },
    { k: "resistance_band_row", label: "彈力帶划船", met: 3.0, cat: "肌力（啞鈴・彈力帶）" },
    { k: "weights", label: "重量訓練（健身房）", met: 5.0, cat: "肌力（啞鈴・彈力帶）" },
    { k: "bodyweight_calf_raise_single_supported", label: "扶椅單腳提踵", met: 3.0, cat: "肌力（徒手）" },
    { k: "bodyweight_chair_squat", label: "椅子深蹲", met: 3.5, cat: "肌力（徒手）" },
    { k: "bodyweight_good_morning", label: "徒手早安式", met: 3.0, cat: "肌力（徒手）" },
    { k: "bodyweight_half_squat", label: "半蹲/椅子深蹲", met: 3.8, cat: "肌力（徒手）" },
    { k: "bodyweight_hip_hinge", label: "徒手髖鉸鏈", met: 3.0, cat: "肌力（徒手）" },
    { k: "bodyweight_lunge", label: "弓箭步", met: 5.0, cat: "肌力（徒手）" },
    { k: "bodyweight_single_leg_balance", label: "單腳平衡扶椅", met: 2.0, cat: "肌力（徒手）" },
    { k: "bodyweight_slow_march_standing", label: "站姿慢抬膝", met: 2.5, cat: "肌力（徒手）" },
    { k: "bodyweight_squat", label: "徒手深蹲", met: 5.0, cat: "肌力（徒手）" },
    { k: "bodyweight_step_back_lunge", label: "後撤弓箭步", met: 4.5, cat: "肌力（徒手）" },
    { k: "bodyweight_wall_sit", label: "靠牆靜蹲", met: 3.5, cat: "肌力（徒手）" },
    { k: "bodyweight_wall_squat_hold", label: "靠牆半蹲停留", met: 3.3, cat: "肌力（徒手）" },
    { k: "incline_pushup", label: "斜板/桌邊伏地挺身", met: 3.5, cat: "肌力（徒手）" },
    { k: "pushup_knee", label: "跪姿伏地挺身", met: 3.8, cat: "肌力（徒手）" },
    { k: "pushup_standard", label: "標準伏地挺身", met: 5.0, cat: "肌力（徒手）" },
    { k: "standing_calf_raise", label: "站姿提踵", met: 3.0, cat: "肌力（徒手）" },
    { k: "triceps_dip_chair", label: "椅子三頭肌撐體", met: 3.5, cat: "肌力（徒手）" },
    { k: "wall_pushup", label: "牆壁伏地挺身", met: 3.0, cat: "肌力（徒手）" },
    { k: "core_bicycle_crunch", label: "腳踏車捲腹", met: 4.0, cat: "核心" },
    { k: "core_bird_dog", label: "鳥狗式核心", met: 2.8, cat: "核心" },
    { k: "core_breathing", label: "核心呼吸/腹式呼吸", met: 1.5, cat: "核心" },
    { k: "core_cat_cow", label: "貓牛式活動度", met: 2.0, cat: "核心" },
    { k: "core_crunch", label: "捲腹", met: 3.0, cat: "核心" },
    { k: "core_dead_bug", label: "死蟲式核心", met: 2.8, cat: "核心" },
    { k: "core_farmer_carry_static", label: "原地農夫持重", met: 3.0, cat: "核心" },
    { k: "core_glute_bridge", label: "臀橋", met: 3.0, cat: "核心" },
    { k: "core_hollow_hold_light", label: "Hollow Hold（輕量核心）", met: 3.0, cat: "核心" },
    { k: "core_leg_raise", label: "仰臥抬腿", met: 3.5, cat: "核心" },
    { k: "core_mountain_climber_slow_safe", label: "慢速登山者（低衝擊）", met: 5.0, cat: "核心" },
    { k: "core_pelvic_tilt", label: "骨盆後傾/核心啟動", met: 2.0, cat: "核心" },
    { k: "core_plank", label: "棒式撐體", met: 3.3, cat: "核心" },
    { k: "core_plank_knee", label: "跪姿棒式", met: 2.8, cat: "核心" },
    { k: "core_reverse_crunch", label: "反向捲腹", met: 3.5, cat: "核心" },
    { k: "core_russian_twist_light", label: "俄羅斯轉體輕量", met: 3.5, cat: "核心" },
    { k: "core_side_plank", label: "側棒式", met: 3.5, cat: "核心" },
    { k: "core_situp", label: "仰臥起坐", met: 3.8, cat: "核心" },
    { k: "core_standing_side_bend", label: "站姿側彎", met: 2.5, cat: "核心" },
    { k: "core_superman", label: "超人式背伸", met: 3.0, cat: "核心" },
    { k: "core_woodchop_light", label: "輕量伐木式轉體", met: 3.0, cat: "核心" },
    { k: "foam_rolling", label: "滾筒放鬆", met: 2.3, cat: "伸展・瑜珈" },
    { k: "mobility_ankle", label: "腳踝活動度", met: 1.8, cat: "伸展・瑜珈" },
    { k: "mobility_foot_roll", label: "足底滾球放鬆", met: 1.5, cat: "伸展・瑜珈" },
    { k: "mobility_hip_circles", label: "髖關節繞圈", met: 2.0, cat: "伸展・瑜珈" },
    { k: "mobility_knee_gentle", label: "膝關節溫和活動", met: 1.8, cat: "伸展・瑜珈" },
    { k: "mobility_shoulder", label: "肩關節活動度", met: 2.0, cat: "伸展・瑜珈" },
    { k: "mobility_thoracic_rotation", label: "胸椎旋轉活動度", met: 2.0, cat: "伸展・瑜珈" },
    { k: "stretch_after_work", label: "工作後全身伸展", met: 2.0, cat: "伸展・瑜珈" },
    { k: "stretch_back", label: "背部伸展", met: 2.0, cat: "伸展・瑜珈" },
    { k: "stretch_calf_wall", label: "靠牆小腿伸展", met: 1.8, cat: "伸展・瑜珈" },
    { k: "stretch_chest_doorway", label: "門框胸肌伸展", met: 1.8, cat: "伸展・瑜珈" },
    { k: "stretch_hamstring", label: "腿後側伸展", met: 2.0, cat: "伸展・瑜珈" },
    { k: "stretch_hip", label: "髖部伸展", met: 2.0, cat: "伸展・瑜珈" },
    { k: "stretch_morning_fullbody", label: "早晨全身伸展", met: 2.0, cat: "伸展・瑜珈" },
    { k: "stretch_neck_shoulder", label: "頸肩伸展", met: 1.8, cat: "伸展・瑜珈" },
    { k: "stretch_quad_standing", label: "站姿大腿前側伸展", met: 1.8, cat: "伸展・瑜珈" },
    { k: "stretch_wrist_forearm", label: "手腕前臂伸展", met: 1.5, cat: "伸展・瑜珈" },
    { k: "tai_chi_baduanjin", label: "太極/八段錦", met: 3.0, cat: "伸展・瑜珈" },
    { k: "yoga", label: "瑜珈／伸展", met: 2.5, cat: "伸展・瑜珈" , old: 1 },
    { k: "yoga_light", label: "輕瑜伽/活動度訓練", met: 2.3, cat: "伸展・瑜珈" },
    { k: "ankle_pumps", label: "腳踝幫浦/腳尖腳跟", met: 1.3, cat: "復健・坐姿" },
    { k: "chair_leg_extension", label: "坐姿伸膝復健", met: 1.8, cat: "復健・坐姿" },
    { k: "rehab_ankle_alphabet", label: "腳踝寫字母", met: 1.3, cat: "復健・坐姿" },
    { k: "rehab_balance_supported", label: "扶椅平衡站立", met: 2.0, cat: "復健・坐姿" },
    { k: "rehab_breathing_relax", label: "呼吸放鬆訓練", met: 1.2, cat: "復健・坐姿" },
    { k: "rehab_calf_towel_stretch", label: "毛巾小腿伸展", met: 1.5, cat: "復健・坐姿" },
    { k: "rehab_chair_sit_to_stand", label: "椅子坐站", met: 3.0, cat: "復健・坐姿" },
    { k: "rehab_clamshell", label: "蚌殼式", met: 2.0, cat: "復健・坐姿" },
    { k: "rehab_glute_squeeze", label: "臀部夾緊等長", met: 1.3, cat: "復健・坐姿" },
    { k: "rehab_heel_slide", label: "仰臥腳跟滑動", met: 1.5, cat: "復健・坐姿" },
    { k: "rehab_mini_step_supported", label: "扶椅小踏步", met: 2.3, cat: "復健・坐姿" },
    { k: "rehab_pt", label: "物理治療/復健動作", met: 2.0, cat: "復健・坐姿" },
    { k: "rehab_quad_set", label: "股四頭肌等長收縮", met: 1.3, cat: "復健・坐姿" },
    { k: "rehab_seated_arm_circle", label: "坐姿手臂繞圈", met: 1.8, cat: "復健・坐姿" },
    { k: "rehab_seated_core_brace", label: "坐姿核心收縮", met: 1.5, cat: "復健・坐姿" },
    { k: "rehab_seated_knee_raise_slow", label: "坐姿慢抬膝", met: 1.8, cat: "復健・坐姿" },
    { k: "rehab_seated_shoulder_blade", label: "坐姿夾背", met: 1.5, cat: "復健・坐姿" },
    { k: "rehab_side_leg_raise", label: "側躺抬腿", met: 2.0, cat: "復健・坐姿" },
    { k: "rehab_straight_leg_raise", label: "直腿抬高", met: 2.0, cat: "復健・坐姿" },
    { k: "rehab_toe_curl_towel", label: "毛巾抓趾", met: 1.3, cat: "復健・坐姿" },
    { k: "rehab_toe_spread", label: "腳趾張開訓練", met: 1.2, cat: "復健・坐姿" },
    { k: "rehab_wall_pushup_slow", label: "牆壁伏地挺身慢速", met: 2.5, cat: "復健・坐姿" },
    { k: "rehab_weight_shift_supported", label: "扶椅重心轉移", met: 2.0, cat: "復健・坐姿" },
    { k: "seated_boxing", label: "坐著打拳", met: 2.8, cat: "復健・坐姿" },
    { k: "seated_calf_raise", label: "坐姿提踵", met: 1.6, cat: "復健・坐姿" },
    { k: "seated_march", label: "坐姿抬腿/原地抬膝", met: 2.0, cat: "復健・坐姿" },
    { k: "seated_waist_twist", label: "坐著左右扭腰", met: 2.0, cat: "復健・坐姿" },
    { k: "meal_chair_march_10min", label: "飯後坐姿抬膝10分鐘", met: 2.0, cat: "飯後活動" },
    { k: "meal_dumbbell_light_5min", label: "飯後輕啞鈴5分鐘", met: 3.0, cat: "飯後活動" },
    { k: "meal_seated_boxing_10min", label: "飯後坐姿打拳10分鐘", met: 2.8, cat: "飯後活動" },
    { k: "meal_seated_boxing_5min", label: "飯後坐姿打拳5分鐘", met: 2.8, cat: "飯後活動" },
    { k: "meal_stairs_one_floor_slow", label: "飯後慢走樓梯1層", met: 4.0, cat: "飯後活動" },
    { k: "meal_step_in_place_10min", label: "飯後原地踏步10分鐘", met: 2.5, cat: "飯後活動" },
    { k: "meal_step_in_place_5min", label: "飯後原地踏步5分鐘", met: 2.5, cat: "飯後活動" },
    { k: "meal_walk_10min", label: "飯後慢走10分鐘", met: 2.5, cat: "飯後活動" },
    { k: "meal_walk_15min", label: "飯後慢走15分鐘", met: 2.5, cat: "飯後活動" },
    { k: "meal_walk_5min", label: "飯後慢走5分鐘", met: 2.5, cat: "飯後活動" },
    { k: "childcare_play", label: "陪小孩活動", met: 3.0, cat: "家務・生活" },
    { k: "cooking_standing", label: "做飯備餐", met: 2.0, cat: "家務・生活" },
    { k: "dishwashing", label: "洗碗整理廚房", met: 1.8, cat: "家務・生活" },
    { k: "house_bathroom_clean", label: "浴室清潔", met: 3.8, cat: "家務・生活" },
    { k: "house_bed_make", label: "整理床鋪", met: 3.0, cat: "家務・生活" },
    { k: "house_car_wash", label: "洗車", met: 3.5, cat: "家務・生活" },
    { k: "house_carry_child", label: "抱小孩走動", met: 3.5, cat: "家務・生活" },
    { k: "house_child_play_active", label: "陪小孩較動態玩耍", met: 4.0, cat: "家務・生活" },
    { k: "house_cook_heavy", label: "大量備餐/切菜煮飯", met: 2.5, cat: "家務・生活" },
    { k: "house_declutter_room", label: "整理房間/收納", met: 3.0, cat: "家務・生活" },
    { k: "house_floor_scrub", label: "刷地板", met: 4.0, cat: "家務・生活" },
    { k: "house_garbage_takeout", label: "倒垃圾", met: 3.0, cat: "家務・生活" },
    { k: "house_garden_watering", label: "澆花整理庭院", met: 2.8, cat: "家務・生活" },
    { k: "house_laundry_carry", label: "搬洗衣籃", met: 3.0, cat: "家務・生活" },
    { k: "house_mop_floor", label: "拖地", met: 3.5, cat: "家務・生活" },
    { k: "house_moving_boxes", label: "搬箱子/整理倉庫", met: 5.0, cat: "家務・生活" },
    { k: "house_stairs_carry_light", label: "提物上下樓輕量", met: 4.5, cat: "家務・生活" },
    { k: "house_vacuum", label: "吸塵", met: 3.3, cat: "家務・生活" },
    { k: "house_window_clean", label: "擦窗戶", met: 3.2, cat: "家務・生活" },
    { k: "household_clean_heavy", label: "掃地拖地/大掃除", met: 3.5, cat: "家務・生活" },
    { k: "household_clean_light", label: "簡單打掃/擦桌", met: 2.3, cat: "家務・生活" },
    { k: "housework", label: "輕家務", met: 2.8, cat: "家務・生活" },
    { k: "laundry_hang", label: "洗衣/曬衣/收衣", met: 2.0, cat: "家務・生活" },
    { k: "shopping_carry", label: "採買提物", met: 3.0, cat: "家務・生活" },
    { k: "yardwork_light", label: "園藝/掃地整理", met: 3.3, cat: "家務・生活" },
    { k: "farm_ai_work", label: "配種/人工授精作業", met: 2.8, cat: "豬場・農務" },
    { k: "farm_bedding_move", label: "搬墊料/器具", met: 5.0, cat: "豬場・農務" },
    { k: "farm_boar_house_patrol", label: "公豬舍巡視", met: 2.8, cat: "豬場・農務" },
    { k: "farm_clean_farrowing_crate", label: "產床清理", met: 4.0, cat: "豬場・農務" },
    { k: "farm_clean_feeder", label: "清飼槽", met: 3.5, cat: "豬場・農務" },
    { k: "farm_clean_waterline", label: "清水線/飲水器", met: 3.5, cat: "豬場・農務" },
    { k: "farm_cleaning_light", label: "欄舍簡易整理", met: 3.5, cat: "豬場・農務" },
    { k: "farm_disinfect_footbath", label: "消毒池/踏槽整理", met: 3.3, cat: "豬場・農務" },
    { k: "farm_disinfect_sprayer", label: "背負式噴霧消毒", met: 4.5, cat: "豬場・農務" },
    { k: "farm_farrowing_assist", label: "分娩協助/接生作業", met: 3.5, cat: "豬場・農務" },
    { k: "farm_farrowing_patrol", label: "產房巡視", met: 2.8, cat: "豬場・農務" },
    { k: "farm_feed_bag_20kg", label: "搬20公斤飼料袋", met: 5.5, cat: "豬場・農務" },
    { k: "farm_feed_carry", label: "搬飼料/搬料", met: 5.5, cat: "豬場・農務" },
    { k: "farm_feed_cart_push_heavy", label: "重推車搬運", met: 5.5, cat: "豬場・農務" },
    { k: "farm_feed_mixing", label: "配料/拌料", met: 4.0, cat: "豬場・農務" },
    { k: "farm_feed_scoop", label: "鏟料/補料", met: 4.5, cat: "豬場・農務" },
    { k: "farm_feeding", label: "餵料/巡欄輕工作", met: 3.5, cat: "豬場・農務" },
    { k: "farm_finisher_patrol", label: "肉豬舍巡視", met: 3.0, cat: "豬場・農務" },
    { k: "farm_inventory_walk", label: "倉庫盤點走動", met: 2.8, cat: "豬場・農務" },
    { k: "farm_light", label: "農場輕工作", met: 3.0, cat: "豬場・農務" },
    { k: "farm_lime_sprinkle", label: "撒石灰/乾燥粉", met: 4.5, cat: "豬場・農務" },
    { k: "farm_loading_pigs", label: "出豬趕豬裝車", met: 6.5, cat: "豬場・農務" },
    { k: "farm_move_sows_heavy", label: "母豬轉欄較費力", met: 6.0, cat: "豬場・農務" },
    { k: "farm_move_sows_light", label: "母豬轉欄輕量", met: 4.5, cat: "豬場・農務" },
    { k: "farm_nursery_patrol", label: "保育舍巡視", met: 2.8, cat: "豬場・農務" },
    { k: "farm_office_recording", label: "牧場資料登記", met: 1.5, cat: "豬場・農務" },
    { k: "farm_patrol", label: "豬場巡場", met: 2.8, cat: "豬場・農務" },
    { k: "farm_pig_move_heavy", label: "趕豬較費力", met: 6.0, cat: "豬場・農務" },
    { k: "farm_pig_move_light", label: "趕豬輕量", met: 4.5, cat: "豬場・農務" },
    { k: "farm_piglet_care", label: "仔豬照護/補乳觀察", met: 3.3, cat: "豬場・農務" },
    { k: "farm_pressure_wash", label: "高壓清洗欄舍", met: 5.0, cat: "豬場・農務" },
    { k: "farm_pushcart", label: "推車/搬運", met: 4.5, cat: "豬場・農務" },
    { k: "farm_repair_equipment", label: "設備維修/水電檢查", met: 3.8, cat: "豬場・農務" },
    { k: "farm_repair_water_electric", label: "水電設備維修", met: 3.8, cat: "豬場・農務" },
    { k: "farm_sorting_pigs", label: "趕豬/分欄操作", met: 5.0, cat: "豬場・農務" },
    { k: "farm_sow_heat_check", label: "母豬查情巡欄", met: 3.0, cat: "豬場・農務" },
    { k: "farm_spray_empty_barn", label: "空舍噴霧消毒", met: 4.5, cat: "豬場・農務" },
    { k: "farm_ultrasound_check", label: "測孕操作", met: 2.5, cat: "豬場・農務" },
    { k: "farm_wash_boots_tools", label: "清洗雨鞋工具", met: 2.8, cat: "豬場・農務" },
    { k: "farm_wash_disinfect", label: "清洗消毒/沖洗欄舍", met: 4.5, cat: "豬場・農務" },
    { k: "work_carry_bucket", label: "提水桶/工具桶", met: 4.5, cat: "工作・勞動" },
    { k: "work_drive_long", label: "長時間開車", met: 1.5, cat: "工作・勞動" },
    { k: "work_heavy_labor", label: "重度勞動/搬重物", met: 6.0, cat: "工作・勞動" },
    { k: "work_ladder_light", label: "爬梯輕作業", met: 4.0, cat: "工作・勞動" },
    { k: "work_lifting_light", label: "工作搬輕物", met: 3.5, cat: "工作・勞動" },
    { k: "work_lifting_moderate", label: "工作搬中等重量", met: 5.0, cat: "工作・勞動" },
    { k: "work_light_labor", label: "輕度勞動", met: 3.0, cat: "工作・勞動" },
    { k: "work_load_unload_heavy", label: "上下貨較重", met: 6.0, cat: "工作・勞動" },
    { k: "work_load_unload_light", label: "上下貨輕量", met: 4.0, cat: "工作・勞動" },
    { k: "work_meeting_stand", label: "站立開會/現場指揮", met: 1.8, cat: "工作・勞動" },
    { k: "work_moderate_labor", label: "中度勞動", met: 4.0, cat: "工作・勞動" },
    { k: "work_office_sit", label: "坐辦公/文書", met: 1.3, cat: "工作・勞動" },
    { k: "work_power_wash_general", label: "一般高壓清洗", met: 4.5, cat: "工作・勞動" },
    { k: "work_squat_repair", label: "蹲姿維修", met: 3.8, cat: "工作・勞動" },
    { k: "work_standing", label: "站立工作", met: 1.8, cat: "工作・勞動" },
    { k: "work_sweeping_area", label: "大範圍掃地整理", met: 3.5, cat: "工作・勞動" },
    { k: "work_tool_repair", label: "工具維修/蹲站作業", met: 3.8, cat: "工作・勞動" },
    { k: "work_walk_inspect", label: "現場巡檢走動", met: 2.8, cat: "工作・勞動" },
    { k: "work_walking", label: "工作走動/巡視", met: 2.8, cat: "工作・勞動" },
    { k: "badminton", label: "羽球", met: 5.5, cat: "其他・球類" },
    { k: "stretch", label: "伸展/復健", met: 2.0, cat: "其他・球類" },
  ];

  var state = {
    foods: [], index: [], units: {}, meta: {},
    entries: [], goals: Object.assign({}, DEFAULT_GOALS),
    query: "", cat: "全部", categories: [],
    route: "", lastRendered: "",
    sheet: null,            // { food, grams, meal }
    portionTable: { meta: {}, categories: [], foods: [] },
    custom: [],                 // 自訂食物
    dishes: [], myDishes: [], dishMeta: {},   // 料理：內建 40 道＋我的組合
    sets: [],                   // 常用組合（早餐三件套這種）
    todayOpen: {},              // 今日頁三張小卡（喝水／體重／運動）展不展開
    todayOpenInited: false,     // v119：第一次進今日頁時只開「喝水」那一列
    statsOpen: {},              // 統計頁各段收合狀態（v111，記憶體）
    sumOpen: false,             // 統計頁摘要明細是否展開（v113）
    balOpen: false,             // 今日收支：明細展不展開
    mode: "food", dishCat: "全部",            // 搜尋頁：食物／料理
    recipe: null, recipeQ: "",                // 組合料理建立器
    mealVsOpen: "",            // 今日頁：哪一餐的「比平常多／少」展開著
    mealOpen: null,            // 今日頁：四餐各自收著還是展開（null＝還沒初始化，用現在這一餐當預設）
    disp: {},                   // 官方名稱 → 顯示名稱
    water: {}, weight: {},      // 喝水（ml，按日期）／體重（kg，按日期）
    misses: [],                 // 查不到的品名（待補清單）
    plan: null,                 // 一週菜單（diet.plan.v1），起點是今天
    shop: null,                 // 買菜清單的勾選狀態（diet.shop.v1）
    favs: { foods: [], dishes: [] },   // 我的最愛（釘在搜尋首頁）
    pick: { on: false, ids: [], dids: [], meal: null },   // 多選加入（記憶體，不存；ids＝食物、dids＝料理）
    eatFit: false,                              // 搜尋頁「吃得下」篩選（記憶體，不存）
    wtRange: 90,                // 體重頁：趨勢區間（天）
    wtDate: "",                 // 體重頁：記錄卡正在編的日期
    lbSpan: 0,                  // 檢驗頁：趨勢期間（0＝全部，365＝近一年）
    lbDate: "",                 // 檢驗頁：記錄卡正在編的日期
    labPick: null,              // 檢驗頁／對照卡：目前看的項目
    sort: "rel",                                // 搜尋結果排序：rel 相關／kcal 熱量低→高／prot 蛋白質高→低
    suggTurn: 0,                                // 「還能吃什麼」換一批的輪替次數
    mealPreset: null,                           // 從今日頁「＋ 加」指定的餐別（加入後自動清掉）
    autoPrint: false,                           // 從回診提醒跳到統計頁後自動列印
    profile: Object.assign({}, DEFAULT_PROFILE), activity: {},
    stats: { period: "week", offset: 0 },
    exQ: "", exCat: "全部",     // 運動頁：搜尋字串與分類
    labs: {},                   // 檢驗數值（只做記錄與趨勢）
    tags: {},                   // 每日狀況標記（聚餐／喝酒／出差…），統計用來分開算
    day: null,                  // 今日頁正在看的日期（null＝今天，可用來補記過去幾天）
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
  // 今日頁可切換日期：回顧／補記過去幾天
  function viewDay() { return state.day || todayKey(); }
  function shiftKey(key, n) {
    var p = String(key).split("-");
    var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    d.setDate(d.getDate() + n);
    return todayKey(d);
  }
  var WD = ["日", "一", "二", "三", "四", "五", "六"];
  function dayLabel(key) {
    var p = String(key).split("-");
    var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    return (Number(p[1])) + "月" + Number(p[2]) + "日 週" + WD[d.getDay()];
  }

  function mealLabel(k) {
    var m = MEALS.filter(function (x) { return x.k === k; })[0];
    return m ? m.label : "其他";
  }
  // 加入後順便講一句「今天還剩多少」——不然要跳回今日頁才知道
  function restTail(day) {
    var d = day || todayKey();
    var g = state.goals.kcal || 0;
    var t = totalsOf(entriesOf(d));
    var rest = g - t.kcal;
    var pre = d === todayKey() ? "今天" : dayLabel(d);
    return rest >= 0 ? pre + "剩 " + fmt(rest) + " kcal" : pre + "超出 " + fmt(-rest) + " kcal";
  }
  // 帶一顆按鈕的 toast（刪掉東西後可以收回來）
  function toastAction(msg, label, fn) {
    var el = $("#toast");
    el.innerHTML = "";
    var sp = document.createElement("span");
    var multi = false;
    if (addNote && Date.now() - addNote.ts < 3000) {
      msg += "\n" + addNote.msg;
      addNote = null;
      multi = true;
    }
    el.classList.toggle("multi", multi);
    sp.textContent = msg;
    var bt = document.createElement("button");
    bt.type = "button";
    bt.className = "toast-btn";
    bt.textContent = label;
    bt.addEventListener("click", function () {
      clearTimeout(toast._t);
      el.hidden = true;
      fn();
    });
    el.appendChild(sp);
    el.appendChild(bt);
    el.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.hidden = true; }, multi ? 6500 : 5200);
  }
  var addNote = null;                       // 剛加入後要順便講的一句（這餐比平常多）
  // 過去 60 天同一餐的平均（不含當天）。樣本不到 5 天就不算，避免拿一兩天當「平常」
  function usualAvg(meal, date) {
    date = date || todayKey();
    var acc = 0, ap = 0, af = 0, ac = 0, n = 0, base = new Date(date + "T12:00:00").getTime();
    for (var i = 1; i <= 60; i++) {
      var dk = todayKey(new Date(base - i * 86400000));
      state.entries.forEach(function (e) {
        if (e.date !== dk || e.meal !== meal) return;
        var v = Number(e.kcal) || 0;
        if (v <= 0) return;
        acc += v; ap += Number(e.p) || 0; af += Number(e.f) || 0; ac += Number(e.c) || 0; n++;
      });
    }
    return { avg: n ? acc / n : 0, p: n ? ap / n : 0, f: n ? af / n : 0, c: n ? ac / n : 0, n: n };
  }
  function mealKcalOf(meal, date) {
    var sum = 0;
    state.entries.forEach(function (e) {
      if (e.date === (date || todayKey()) && e.meal === meal) sum += Number(e.kcal) || 0;
    });
    return sum;
  }
  // 今日頁每一餐標題旁的常駐小字：這餐比平常多／少多少（差 250 kcal 以上才顯示）
  // 點它會就地在這一餐下面展開「少在哪」，並給一鍵補的選項
  function mealVsChip(meal, date) {
    var now = mealKcalOf(meal, date), u = usualAvg(meal, date);
    if (now <= 0 || u.n < 5) return "";
    var d = now - u.avg;
    if (Math.abs(d) <= 250) return "";
    var open = state.mealVsOpen === meal;
    return '<button class="meal-vs ' + (d > 0 ? "up" : "down") + '" data-mvopen="' + meal +
      '" aria-expanded="' + open + '">' + (d > 0 ? "比平常多 " : "比平常少 ") + fmt(Math.abs(d)) +
      '<span class="mv-care">' + (open ? "▴" : "▾") + "</span></button>";
  }
  // 建議「補一口」的名單：先從你真的記過的料理裡挑（蛋白 ≥8 g、熱量 ≤260 kcal，常吃的排前面），
  // 不夠才用預設那幾樣。這樣面板給的選項會愈用愈像你自己的習慣。
  function mvFixList(wantProtein) {
    var cnt = {};
    state.entries.forEach(function (e) {
      if (!e.dish || !e.name) return;
      cnt[e.name] = (cnt[e.name] || 0) + 1;
    });
    var pool = (state.dishes || []).filter(function (d) {
      var k = Number(d.kcal) || 0, p = Number(d.p) || 0;
      if (k <= 0 || k > 260 || p < 8) return false;
      return cnt[d.name] > 0;                               // 只推你吃過的
    }).sort(function (a, b) {
      var ca = cnt[a.name] || 0, cb = cnt[b.name] || 0;
      if (ca !== cb) return cb - ca;                        // 常吃的優先
      return (b.p / b.kcal) - (a.p / a.kcal);               // 同樣常吃，蛋白密度高的優先
    });
    var out = [];
    pool.forEach(function (d) { if (out.length < 2 && out.indexOf(d.name) < 0) out.push(d.name); });
    // 配菜：你吃過、熱量 ≤90 kcal、名字有「菜」
    var side = (state.dishes || []).filter(function (d) {
      return cnt[d.name] > 0 && (Number(d.kcal) || 99) <= 90 && d.name.indexOf("菜") >= 0;
    }).sort(function (a, b) { return (cnt[b.name] || 0) - (cnt[a.name] || 0); })[0];
    var fallback = wantProtein ? ["無糖豆漿", "香烤雞胸排"] : ["燙青菜（一盤）"];
    fallback.forEach(function (nm) { if (out.length < 2 && out.indexOf(nm) < 0) out.push(nm); });
    if (side && out.indexOf(side.name) < 0) out.push(side.name);
    else if (out.indexOf("燙青菜（一盤）") < 0) out.push("燙青菜（一盤）");
    return out;
  }
  // 展開面板：這餐的三大營養素跟平常同餐比，差 5 g 以上才列
  function mealVsPanel(meal, date) {
    if (state.mealVsOpen !== meal) return "";
    var u = usualAvg(meal, date);
    if (u.n < 5) return "";
    var now = { kcal: 0, p: 0, f: 0, c: 0 };
    state.entries.forEach(function (e) {
      if (e.date !== date || e.meal !== meal) return;
      now.kcal += Number(e.kcal) || 0; now.p += Number(e.p) || 0;
      now.f += Number(e.f) || 0; now.c += Number(e.c) || 0;
    });
    var dk = now.kcal - u.avg, dp = now.p - u.p;
    var rows = [["蛋白質", now.p, u.p, dp], ["脂肪", now.f, u.f, now.f - u.f], ["碳水", now.c, u.c, now.c - u.c]]
      .filter(function (r) { return Math.abs(r[3]) >= 5; })
      .map(function (r) {
        var sgn = r[3] > 0;
        return '<div class="mv-row"><span>' + r[0] + "</span>" +
          '<b class="' + (sgn ? "up" : "down") + '">' + (sgn ? "多 " : "少 ") +
            fmt(Math.abs(r[3]), 0) + " g</b>" +
          '<span class="mv-ref">今天 ' + fmt(r[1], 0) + " · 平常 " + fmt(r[2], 0) + " g</span></div>";
      }).join("");
    var head = "這餐" + (dk > 0 ? "多了 " : "少了 ") + fmt(Math.abs(dk)) + " kcal" +
      '<span class="mv-ref">（平常 ' + fmt(u.avg) + " · 今天 " + fmt(now.kcal) + "）</span>";
    var tail = "";
    if (dk < 0) {
      var fix = [], wantP = dp < -8;
      mvFixList(wantP).forEach(function (x) {
        var d = (state.dishes || []).filter(function (y) { return y.name === x; })[0];
        if (!d) return;
        var dup = state.entries.some(function (e) {
          return e.date === date && e.meal === meal && e.name === d.name;
        });
        fix.push('<button class="mv-fill" data-mvfill="' + esc(d.name) + '" data-mvmeal="' + meal +
          '" data-mvdate="' + date + '">' + (dup ? "＋ 再一份 " : "＋ ") + esc(d.name) +
          '<span>' + fmt(d.kcal) + " kcal · 蛋白 " + fmt(d.p, 1) + " g</span></button>");
      });
      tail = fix.length
        ? '<p class="mv-hint">要補就從這裡加，會直接記在' + mealLabel(meal) + "（這一餐、這一天）：</p>" +
          '<div class="mv-fills">' + fix.join("") + "</div>"
        : '<p class="mv-hint">這餐吃得比平常少。真的不餓就不用補，睡前有墊一點就好。</p>';
    } else {
      tail = '<p class="mv-hint">多的主要是上面那幾項。下一餐照平常吃就好，不用整天減回來。</p>';
    }
    return '<div class="mv-panel">' +
      '<p class="mv-lead">' + head + "</p>" +
      (rows ? '<div class="mv-rows">' + rows + "</div>" : "") +
      tail +
    "</div>";
  }
  function markAddNote(meal, date) {
    date = date || todayKey();
    var u = usualAvg(meal, date), mc = mealKcalOf(meal, date);
    if (u.n < 5) { addNote = null; return; }             // 樣本太少不比
    var d = mc - u.avg;
    if (d <= 250) { addNote = null; return; }            // 差不到 250 kcal 不吵
    addNote = { ts: Date.now(), msg: "比平常" + mealLabel(meal) + "多 " + fmt(d) + " kcal" };
  }
  function toast(msg) {
    var el = $("#toast");
    var keep = 2400;
    var multi = false;
    if (addNote && Date.now() - addNote.ts < 3000) {
      msg += "\n" + addNote.msg;
      addNote = null;
      multi = true;
      keep = 3800;                                       // 多一句就多留一點時間
    }
    el.classList.toggle("multi", multi);
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.hidden = true; }, keep);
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
  function loadTags() {
    try {
      var t = JSON.parse(localStorage.getItem(TAG_KEY) || "{}");
      state.tags = (t && typeof t === "object" && !Array.isArray(t)) ? t : {};
    } catch (err) { state.tags = {}; }
  }
  function tagsOf(day) {
    var a = state.tags[day];
    return Array.isArray(a) ? a : [];
  }
  function hasTag(day, tag) { return tagsOf(day).indexOf(tag) > -1; }
  function toggleTag(day, tag) {
    var cur = tagsOf(day).slice();
    var i = cur.indexOf(tag);
    if (i > -1) cur.splice(i, 1); else cur.push(tag);
    if (cur.length) state.tags[day] = cur; else delete state.tags[day];
    try { localStorage.setItem(TAG_KEY, JSON.stringify(state.tags)); } catch (err) {}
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
  function loadMisses() {
    try {
      var m = JSON.parse(localStorage.getItem(MISS_KEY) || "[]");
      state.misses = Array.isArray(m) ? m.filter(function (x) { return x && x.name; }) : [];
    } catch (err) { state.misses = []; }
  }
  function saveMisses() {
    try { localStorage.setItem(MISS_KEY, JSON.stringify(state.misses)); } catch (err) {}
  }
  // 記一筆「查不到」；同名只累加次數，不會長出一堆重複
  function addMiss(name) {
    var n = String(name || "").trim();
    if (!n) return 0;
    var hit = state.misses.filter(function (x) { return x.name === n; })[0];
    if (hit) { hit.n = (Number(hit.n) || 1) + 1; hit.ts = Date.now(); }
    else state.misses.unshift({ name: n, n: 1, ts: Date.now() });
    saveMisses();
    return hit ? hit.n : 1;
  }
  function removeMiss(name) {
    var n = String(name || "").trim();
    var before = state.misses.length;
    state.misses = state.misses.filter(function (x) { return x.name !== n; });
    if (state.misses.length !== before) { saveMisses(); return true; }
    return false;
  }
  function missCount(name) {
    var hit = state.misses.filter(function (x) { return x.name === String(name || "").trim(); })[0];
    return hit ? (Number(hit.n) || 1) : 0;
  }

  // ---- 我的最愛：把常吃的食物／料理釘在搜尋首頁最上面
  function loadFavs() {
    var out = { foods: [], dishes: [] };
    try {
      var v = JSON.parse(localStorage.getItem(FAV_KEY) || "{}");
      if (v && typeof v === "object") {
        if (Array.isArray(v.foods)) out.foods = v.foods.map(Number).filter(function (n) { return !isNaN(n); });
        if (Array.isArray(v.dishes)) out.dishes = v.dishes.map(Number).filter(function (n) { return !isNaN(n); });
      }
    } catch (err) {}
    state.favs = out;
  }
  function saveFavs() {
    try { localStorage.setItem(FAV_KEY, JSON.stringify(state.favs)); } catch (err) {}
  }
  function favList(kind) { return kind === "dish" ? state.favs.dishes : state.favs.foods; }
  function isFav(kind, id) { return favList(kind).indexOf(Number(id)) !== -1; }
  function getFavId(el) { return el.getAttribute("data-fav-id"); }
  function toggleFav(kind, id) {
    var list = favList(kind), n = Number(id), i = list.indexOf(n);
    if (i === -1) list.unshift(n); else list.splice(i, 1);
    saveFavs();
    return i === -1;
  }
  function favFoods() {
    var byId = {};
    state.foods.forEach(function (f) { byId[Number(f[F.id])] = f; });
    return state.favs.foods.map(function (id) { return byId[Number(id)]; }).filter(Boolean);
  }
  function favDishes() {
    return state.favs.dishes.map(function (n) { return dishByNumId(n); }).filter(Boolean);
  }
  function favCount() { return state.favs.foods.length + state.favs.dishes.length; }
  // 資料更新後把已經不存在的 id 清掉（例如刪掉的自訂食物）
  function pruneFavs() {
    var fset = {};
    state.foods.forEach(function (f) { fset[Number(f[F.id])] = 1; });
    var before = favCount();
    state.favs.foods = state.favs.foods.filter(function (id) { return fset[Number(id)]; });
    state.favs.dishes = state.favs.dishes.filter(function (n) { return !!dishByNumId(Number(n)); });
    if (favCount() !== before) saveFavs();
  }

  // ---- 營養警示標籤：依「身體資料」勾的狀況只顯示相關的那一種，沒勾就三種都提示
  var FLAG_DEFS = {
    sugar: { label: "高糖", cls: "nt-sugar" },
    sodium: { label: "高鈉", cls: "nt-sodium" },
    fat: { label: "高脂", cls: "nt-fat" }
  };
  function condTags() {
    var c = (state.profile && state.profile.conditions) || [];
    if (!c.length) return ["sugar", "sodium", "fat"];
    var out = [];
    if (c.indexOf("sugar") !== -1 || c.indexOf("pregnant") !== -1) out.push("sugar");
    if (c.indexOf("bp") !== -1 || c.indexOf("kidney") !== -1) out.push("sodium");
    if (c.indexOf("lipid") !== -1) out.push("fat");
    return out;
  }
  function foodFlags(f) {
    var tags = condTags(), out = [];
    if (tags.indexOf("sugar") !== -1 && f[F.sugar] !== null && f[F.sugar] >= 10) out.push("sugar");
    if (tags.indexOf("sodium") !== -1 && f[F.sodium] !== null && f[F.sodium] >= 500) out.push("sodium");
    if (tags.indexOf("fat") !== -1 && f[F.fat] !== null && f[F.fat] >= 20) out.push("fat");
    return out;
  }
  function dishFlags(d) {
    var tags = condTags(), out = [];
    if (tags.indexOf("fat") !== -1 && d.f !== null && d.f !== undefined && d.f >= 25) out.push("fat");
    if (tags.indexOf("sugar") !== -1 && d.c !== null && d.c !== undefined &&
        d.c >= 45 && (d.p || 0) < 8) out.push("sugar");
    return out;
  }
  function flagHtml(list) {
    if (!list.length) return "";
    return list.map(function (k) {
      return '<span class="ntag ' + FLAG_DEFS[k].cls + '">' + FLAG_DEFS[k].label + "</span>";
    }).join("");
  }


  // ------------------------------ 搜尋結果自己標「加了剛好／會超」（v131）
  // 不是看 /100 g 的單價，而是用「你上次實際吃的份量」估加進去會吃多少，再跟這天剩的比
  function fitEstimate(kind, item) {
    if (kind === "dish") {
      var dBase = item.unit === "serving" ? 1 : (Number(item.grams) || 100);
      var dAmt = lastGrams("dish", item.numId) || dBase;
      var dR = dAmt / dBase;
      return {
        kcal: Math.round((Number(item.kcal) || 0) * dR),
        label: item.unit === "serving" ? fmt(dAmt) + " 份" : fmt(dAmt) + " g"
      };
    }
    var g = lastGrams("food", Number(item[F.id])) || pickGrams(item);
    return { kcal: Math.round(nutritionFor(item, g).kcal), label: fmt(g) + " g" };
  }
  function fitTagHtml(kind, item) {
    var left = leftKcalNow();
    var est = fitEstimate(kind, item);
    if (!(est.kcal > 0)) return "";
    var over = est.kcal - left;
    var basis = kind === "dish"
      ? (item.unit === "serving" ? "一份" : "每 " + fmt(Number(item.grams) || 100) + " g")
      : "每 100 g";
    return '<span class="fit ' + (over > 0 ? "over" : "ok") + '" title="' +
      esc("用你上次的份量：" + est.label + " · 基準 " + basis) + '">+' + fmt(est.kcal) +
      (over > 0 ? " · 超 " + fmt(over) : " · 剛好") + "</span>";
  }
  function fitNoteHtml() {
    var left = leftKcalNow();
    if (!(left > 0)) {
      return '<p class="fit-note over">這天的熱量已經滿了，加任何一份都會超 · 想吃就換成無糖飲料或明天再吃</p>';
    }
    return '<p class="fit-note">這天還剩 <b>' + fmt(left) + " kcal</b> · 綠色＝用你上次的份量加進去還放得下，橙色＝會超多少</p>";
  }

  // 一列食物（可帶星標）
  function foodRowHtml(f, opts) {
    opts = opts || {};
    var sub = [];
    var offName = isOfficialDiff(f) ? String(f[F.name]) : "";
    if (f[F.protein] !== null) sub.push("蛋白 " + fmt(f[F.protein], 1) + "g");
    if (f[F.fat] !== null) sub.push("脂肪 " + fmt(f[F.fat], 1) + "g");
    if (f[F.carb] !== null) sub.push("碳水 " + fmt(f[F.carb], 1) + "g");
    var fav = isFav("food", f[F.id]);
    var picking = state.pick && state.pick.on && !opts.noPick;
    var picked = picking && state.pick.ids.indexOf(f[F.id]) > -1;
    return '<div class="food' + (picking ? " pickable" : "") + (picked ? " picked" : "") +
        '" role="button" tabindex="0" data-id="' + f[F.id] + '">' +
      (picking ? '<span class="pick-box" aria-hidden="true">' + (picked ? "✓" : "") + "</span>" : "") +
      '<span class="food-main">' +
        '<span class="food-name"><span class="fn-txt">' + esc(displayName(f[F.name])) + "</span></span>" +
        '<span class="food-sub">' + (opts.fit ? fitTagHtml("food", f) : "") +
          flagHtml(foodFlags(f)) +
          (offName ? '<span class="src-badge" title="食藥署名稱：' + esc(offName) + '">官方</span>' : "") +
          sub.map(function (x) { return '<span class="nw">' + esc(x) + "</span>"; }).join(" · ") + "</span>" +
      "</span>" +
      '<span class="food-kcal">' + fmt(f[F.kcal]) +
        "<small>" + (opts.per100 === false ? "kcal / 份" : "kcal / 100g") + "</small></span>" +
      (opts.quick && !picking ? '<button class="quick-add" data-quick="' + f[F.id] + '" title="用上次的份量直接加入">＋</button>' : "") +
      '<button class="fav" data-fav-kind="food" data-fav-id="' + f[F.id] + '" aria-pressed="' + fav +
        '" title="' + (fav ? "從我的最愛移除" : "加到我的最愛") + '">' + (fav ? "★" : "☆") + "</button>" +
      "</div>";
  }

  // 一列料理（可帶星標）
  function dishRowHtml(d, opts) {
    opts = opts || {};
    var sub = [d.serving || "1 份"];
    var wn = dishWeightNote(d);
    if (wn) sub.push(wn);
    if (d.p === null || d.p === undefined) sub.push("品牌未公告三大營養素");
    else {
      sub.push("蛋白 " + fmt(d.p, 1) + "g");
      sub.push("脂肪 " + fmt(d.f, 1) + "g");
      sub.push("碳水 " + fmt(d.c, 1) + "g");
    }
    var fav = isFav("dish", d.numId);
    var picking = state.pick && state.pick.on && !opts.noPick;
    var picked = picking && (state.pick.dids || []).indexOf(d.numId) > -1;
    return '<div class="food' + (picking ? " pickable" : "") + (picked ? " picked" : "") +
        '" role="button" tabindex="0" data-did="' + d.numId + '">' +
      (picking ? '<span class="pick-box" aria-hidden="true">' + (picked ? "✓" : "") + "</span>" : "") +
      '<span class="food-main">' +
        '<span class="food-name"><span class="fn-txt">' + esc(d.name) + "</span></span>" +
        '<span class="food-sub">' + (opts.fit ? fitTagHtml("dish", d) : "") + dishBadge(d) +
          flagHtml(dishFlags(d)) + sub.map(function (x) { return '<span class="nw">' + esc(x) + "</span>"; }).join(" · ") + "</span>" +
      "</span>" +
      '<span class="food-kcal">' + fmt(d.kcal) + "<small>kcal / 份</small></span>" +
      (opts.quick && !picking ? '<button class="quick-add" data-quickd="' + d.numId + '" title="用上次的份量直接加入">＋</button>' : "") +
      '<button class="fav" data-fav-kind="dish" data-fav-id="' + d.numId + '" aria-pressed="' + fav +
        '" title="' + (fav ? "從我的最愛移除" : "加到我的最愛") + '">' + (fav ? "★" : "☆") + "</button>" +
      "</div>";
  }

  function saveWater() {
    try { localStorage.setItem(WATER_KEY, JSON.stringify(state.water)); } catch (err) {}
  }
  function saveWeight() {
    try { localStorage.setItem(WEIGHT_KEY, JSON.stringify(state.weight)); } catch (err) {}
  }
  function loadProfile() {
    try {
      var p = JSON.parse(localStorage.getItem(PROFILE_KEY) || "{}");
      state.profile = Object.assign({}, DEFAULT_PROFILE, p || {});
      if (!Array.isArray(state.profile.conditions)) state.profile.conditions = [];
    } catch (err) { state.profile = Object.assign({}, DEFAULT_PROFILE); }
    try {
      var a = JSON.parse(localStorage.getItem(ACT_KEY) || "{}");
      state.activity = (a && typeof a === "object" && !Array.isArray(a)) ? a : {};
    } catch (err) { state.activity = {}; }
  }
  var VISITACK_KEY = "diet.visitack.v1";
  function nextVisitDays() {
    var nv = state.profile.nextVisit;
    if (!nv) return null;
    var a = new Date(nv + "T00:00:00").getTime();
    var b = new Date(todayKey() + "T00:00:00").getTime();
    var d = Math.round((a - b) / 86400000);
    return isFinite(d) ? d : null;
  }
  function visitMd(nv) {
    var dt = new Date(nv + "T00:00:00");
    return (dt.getMonth() + 1) + "/" + dt.getDate() + "（週" + "日一二三四五六"[dt.getDay()] + "）";
  }

  function saveProfile() {
    try { localStorage.setItem(PROFILE_KEY, JSON.stringify(state.profile)); } catch (err) {}
  }
  function loadLabs() {
    try {
      var v = JSON.parse(localStorage.getItem(LAB_KEY) || "{}");
      state.labs = (v && typeof v === "object" && !Array.isArray(v)) ? v : {};
    } catch (err) { state.labs = {}; }
  }
  function saveLabs() {
    try { localStorage.setItem(LAB_KEY, JSON.stringify(state.labs)); } catch (err) {}
  }
  function labKeys() {
    return Object.keys(state.labs).filter(function (k) {
      var v = state.labs[k] || {};
      return LAB_FIELDS.some(function (f) { return Number(v[f.k]) > 0; });
    }).sort();
  }
  // 檢驗前 30 天的飲食／體重／運動摘要（只列事實，不談因果）
  function labWindow(dk) {
    var start = shiftKey(dk, -29);
    var perDay = {}, sum = { kcal: 0, p: 0, f: 0, c: 0, s: 0 }, n = 0;
    state.entries.forEach(function (e) {
      if (e.date < start || e.date > dk) return;
      if (!perDay[e.date]) { perDay[e.date] = 1; n++; }
      sum.kcal += Number(e.kcal) || 0; sum.p += Number(e.p) || 0;
      sum.f += Number(e.f) || 0; sum.c += Number(e.c) || 0; sum.s += Number(e.s) || 0;
    });
    var wks = Object.keys(state.weight).filter(function (k) { return k >= start && k <= dk; }).sort();
    var wFrom = wks.length ? Number(state.weight[wks[0]]) : null;
    var wTo = wks.length ? Number(state.weight[wks[wks.length - 1]]) : null;
    var actMin = 0;
    Object.keys(state.activity).forEach(function (k) {
      if (k < start || k > dk) return;
      (state.activity[k] || []).forEach(function (a) { actMin += Number(a.min) || 0; });
    });
    return {
      start: start, end: dk, n: n,
      kcal: n ? sum.kcal / n : null, p: n ? sum.p / n : null,
      c: n ? sum.c / n : null, s: n ? sum.s / n : null,
      wFrom: wFrom, wTo: wTo, wN: wks.length, actMin: actMin
    };
  }
  function saveActivity() {
    try { localStorage.setItem(ACT_KEY, JSON.stringify(state.activity)); } catch (err) {}
  }
  function activityOf(key) {
    return (state.activity[key] || []).slice().sort(function (a, b) { return a.ts - b.ts; });
  }
  function activityKcal(key) {
    return activityOf(key).reduce(function (a, b) { return a + (Number(b.kcal) || 0); }, 0);
  }
  function addActivity(type, min, key) {
    key = key || todayKey();
    var m = METS.filter(function (x) { return x.k === type; })[0];
    var bw = currentBodyWeight();
    if (!m || !(min > 0) || !bw) return null;
    // 標準估算式：kcal = MET × 3.5 × 體重(kg) ÷ 200 × 分鐘
    var kcal = Math.round(m.met * 3.5 * bw.kg / 200 * min);
    if (!state.activity[key]) state.activity[key] = [];
    state.activity[key].push({ type: type, min: Math.round(min), kcal: kcal, ts: Date.now() });
    saveActivity();
    return kcal;
  }
  function updateActivityMin(key, ts, min) {
    var arr = state.activity[key] || [];
    var it = arr.filter(function (a) { return a.ts === ts; })[0];
    var m = it && METS.filter(function (x) { return x.k === it.type; })[0];
    var bw = currentBodyWeight();
    if (!it || !m || !bw || !(min > 0)) return null;
    it.min = Math.round(min);
    it.kcal = Math.round(m.met * 3.5 * bw.kg / 200 * it.min);
    saveActivity();
    return it.kcal;
  }
  function removeActivity(key, ts) {
    state.activity[key] = (state.activity[key] || []).filter(function (a) { return a.ts !== ts; });
    if (!state.activity[key].length) delete state.activity[key];
    saveActivity();
  }

  // ---------------------------------------------------------------- 運動情境（目標／時間／腳況）
  var EX_CATS = ["全部"];
  METS.forEach(function (m) { if (EX_CATS.indexOf(m.cat) < 0) EX_CATS.push(m.cat); });

  var EX_GOALS = [
    { k: "glucose_weight_recovery", icon: "🎯", label: "控糖＋減脂＋恢復", note: "血糖、體重與腳部恢復一起顧" },
    { k: "glucose", icon: "🍚", label: "飯後控糖優先", note: "飯後 10–15 分鐘溫和活動" },
    { k: "weight_loss", icon: "🔥", label: "減脂降體重", note: "低衝擊有氧＋肌力保肌" },
    { k: "recovery", icon: "🦶", label: "術後／腳痛恢復", note: "坐姿、等長收縮為主" },
    { k: "strength", icon: "💪", label: "保肌力", note: "啞鈴、彈力帶、核心" },
    { k: "farm_work", icon: "🐷", label: "豬場工作日", note: "巡場、清洗、搬料也算消耗" },
    { k: "busy", icon: "⏱️", label: "忙碌短時間", note: "5–12 分鐘也能完成" }
  ];
  var EX_TIMES = [
    { k: "quick", label: "短版", f: 0.6 },
    { k: "standard", label: "標準", f: 1 },
    { k: "full", label: "加強", f: 1.7 },
    { k: "split", label: "分散三餐後", f: 1 }
  ];
  var EX_FEETS = [
    { k: "auto", label: "依腳況自動" },
    { k: "safe", label: "保守坐姿" },
    { k: "normal", label: "可站立低衝擊" }
  ];
  // 每組＝今天可以直接照做的一整套；safe 是腳痛／術後期的替代版本
  var EX_PACKS = {
    glucose_weight_recovery: [
      { t: "飯後走＋輕啞鈴", n: "飯後先走 10 分鐘，再做輕啞鈴；降飯後血糖最有感的一組",
        items: [["meal_walk_10min", 10], ["dumbbell_light", 10], ["stretch_after_work", 5]],
        safe: [["meal_seated_boxing_10min", 10], ["dumbbell_seated_curl", 8], ["rehab_seated_core_brace", 5]] },
      { t: "快走＋核心", n: "一口氣 20 分鐘快走，收操做核心與背部伸展",
        items: [["walk_brisk", 20], ["core_dead_bug", 6], ["stretch_back", 4]],
        safe: [["rehab_chair_sit_to_stand", 8], ["rehab_seated_core_brace", 5], ["stretch_hamstring", 4]] }
    ],
    glucose: [
      { t: "三餐後慢走 10 分鐘", n: "早午晚各走一次，一次 10 分鐘（三筆會分別記錄）",
        items: [["meal_walk_10min", 10], ["meal_walk_10min", 10], ["meal_walk_10min", 10]],
        safe: [["meal_chair_march_10min", 10], ["meal_chair_march_10min", 10], ["meal_chair_march_10min", 10]] },
      { t: "飯後坐姿操", n: "吃完坐著也能做：打拳＋抬膝＋呼吸放鬆",
        items: [["meal_seated_boxing_10min", 10], ["meal_chair_march_10min", 10], ["rehab_breathing_relax", 3]],
        safe: [["meal_seated_boxing_10min", 10], ["meal_seated_boxing_5min", 5], ["rehab_breathing_relax", 3]] }
    ],
    weight_loss: [
      { t: "快走 25 分＋徒手肌力", n: "有氧先做，接椅子深蹲與棒式，留住肌肉",
        items: [["walk_brisk", 25], ["bodyweight_chair_squat", 8], ["core_plank", 4]],
        safe: [["seated_boxing", 12], ["rehab_chair_sit_to_stand", 6], ["core_bird_dog", 5]] },
      { t: "健身車＋啞鈴划船", n: "中等強度踩車 20 分，再接背部與頸肩伸展",
        items: [["stationary_bike_moderate", 20], ["dumbbell_row", 10], ["stretch_neck_shoulder", 4]],
        safe: [["seated_march", 12], ["dumbbell_seated_curl", 8], ["stretch_neck_shoulder", 4]] }
    ],
    recovery: [
      { t: "腳踝循環", n: "等長收縮為主，不痛為原則；腫起來就休息",
        items: [["ankle_pumps", 8], ["rehab_straight_leg_raise", 8], ["rehab_glute_squeeze", 6]],
        safe: [["ankle_pumps", 8], ["rehab_straight_leg_raise", 8], ["rehab_glute_squeeze", 6]] },
      { t: "坐姿上肢＋椅子坐站", n: "上肢活動＋扶椅坐站，維持日常功能",
        items: [["rehab_seated_arm_circle", 8], ["rehab_chair_sit_to_stand", 6], ["stretch_calf_wall", 5]],
        safe: [["rehab_seated_arm_circle", 8], ["rehab_chair_sit_to_stand", 6], ["stretch_calf_wall", 5]] }
    ],
    strength: [
      { t: "啞鈴三動作", n: "彎舉＋肩推＋划船，各 8–10 分鐘，中間可休息",
        items: [["dumbbell_biceps_curl", 10], ["dumbbell_shoulder_press", 8], ["dumbbell_row", 10], ["core_bird_dog", 6]],
        safe: [["dumbbell_seated_curl", 10], ["dumbbell_seated_press", 8], ["band_pallof_press", 6], ["core_bird_dog", 6]] },
      { t: "徒手三動作", n: "深蹲、跪姿伏地挺身、臀橋，一組在家就能做",
        items: [["bodyweight_squat", 12], ["pushup_knee", 8], ["core_glute_bridge", 8]],
        safe: [["rehab_chair_sit_to_stand", 10], ["wall_pushup", 8], ["core_glute_bridge", 8]] }
    ],
    farm_work: [
      { t: "巡場＋清洗＋搬料", n: "把工作直接記成運動：巡場、洗雨鞋、搬飼料",
        items: [["farm_patrol", 20], ["farm_wash_boots_tools", 15], ["farm_feed_carry", 10]],
        safe: [["farm_office_recording", 15], ["farm_farrowing_patrol", 15], ["stretch_after_work", 5]] },
      { t: "趕豬＋推車＋伸展", n: "較費力的一天，收工補伸展",
        items: [["farm_sorting_pigs", 15], ["farm_pushcart", 15], ["stretch_after_work", 5]],
        safe: [["farm_inventory_walk", 15], ["farm_feed_scoop", 10], ["stretch_after_work", 5]] }
    ],
    busy: [
      { t: "5 分鐘三件組", n: "真的沒時間就做這組，有記錄比沒記錄好",
        items: [["meal_walk_5min", 5], ["meal_seated_boxing_5min", 5], ["stretch_neck_shoulder", 5]],
        safe: [["meal_seated_boxing_5min", 5], ["rehab_breathing_relax", 3], ["stretch_neck_shoulder", 5]] },
      { t: "12 分鐘一組", n: "走路 10 分＋核心＋伸展，一樣算一次",
        items: [["meal_walk_10min", 10], ["core_bird_dog", 5], ["stretch_back", 3]],
        safe: [["meal_chair_march_10min", 10], ["core_bird_dog", 5], ["stretch_back", 3]] }
    ]
  };

  function exItem(k) {
    for (var i = 0; i < METS.length; i++) if (METS[i].k === k) return METS[i];
    return null;
  }
  function exLabel(k) { var m = exItem(k); return m ? m.label : "運動"; }
  function exMet(k) { var m = exItem(k); return m ? m.met : 3; }
  function exKcalOf(list) {
    var bw = currentBodyWeight(); if (!bw) return 0;
    var sum = 0;
    list.forEach(function (it) { sum += exMet(it[0]) * 3.5 * bw.kg / 200 * it[1]; });
    return Math.round(sum);
  }
  function exWeekStats() {
    var to = viewDay();
    var from = keyOf(startOfWeek(new Date(to + "T00:00:00")));
    var min = 0, kcal = 0, activeDays = 0;
    Object.keys(state.activity).forEach(function (k) {
      if (k < from || k > to) return;
      var items = state.activity[k] || [], dm = 0;
      items.forEach(function (a) { dm += Number(a.min) || 0; kcal += Number(a.kcal) || 0; });
      min += dm;
      if (dm > 0) activeDays++;
    });
    return { min: min, kcal: kcal, days: activeDays, from: from, to: to };
  }
  function exWeekBar() {
    var w = exWeekStats();
    var pct = Math.min(100, w.min / 150 * 100);
    return '<div class="ex-week">' +
      '<div class="ex-week-top"><span>本週運動</span><b>' + fmt(w.min) + ' / 150 分鐘</b></div>' +
      '<div class="ex-bar"><span style="width:' + Math.max(w.min ? 2 : 0, pct).toFixed(0) + '%"></span></div>' +
      '<p class="small">' + (w.min >= 150
        ? "已達每週 150 分鐘的建議量，維持就好。"
        : (150 - w.min <= 10
          ? "只差 " + fmt(150 - w.min) + " 分鐘就達標了"
          : "還差 " + fmt(150 - w.min) + " 分鐘（約 " + Math.ceil((150 - w.min) / 10) + " 天各 10 分鐘）")) +
        " · 本週消耗 " + fmt(w.kcal) + " kcal</p>" +
    "</div>";
  }
  function exPacks() {
    var p = state.profile;
    var safe = p.exFoot === "safe" || (p.exFoot === "auto" && p.exGoal === "recovery");
    var t = EX_TIMES.filter(function (x) { return x.k === p.exTime; })[0] || EX_TIMES[1];
    var defs = EX_PACKS[p.exGoal] || EX_PACKS.glucose_weight_recovery;
    return defs.map(function (d) {
      var raw = (safe && d.safe) ? d.safe : d.items;
      var items = raw.map(function (it) { return [it[0], Math.max(3, Math.round(it[1] * t.f))]; });
      var min = items.reduce(function (a, b) { return a + b[1]; }, 0);
      var note = d.n + (t.k === "split" ? "（分散到三餐後各做一次）" : "");
      return { t: d.t, n: note, items: items, min: min, kcal: exKcalOf(items) };
    });
  }
  function exModeRow(id, label, opts, cur) {
    return '<div class="ex-mode"><span>' + label + "</span><div class=\"chips wrap\" id=\"" + id + "\">" +
      opts.map(function (o) {
        return '<button class="chip" data-ex-mode="' + id + '" data-ex-val="' + o.k + '" aria-pressed="' +
          (o.k === cur ? "true" : "false") + '">' + (o.icon ? o.icon + " " : "") + o.label + "</button>";
      }).join("") + "</div></div>";
  }
  function exPlansHtml() {
    var packs = exPacks();
    var hasW = !!currentBodyWeight();
    return '<p class="card-sub" style="margin:2px 0 8px">今天建議：點「加入今天」整組記進去，之後還能單筆刪</p>' +
      '<div class="ex-cards">' + packs.map(function (pk, i) {
        return '<article class="ex-card">' +
          '<div class="ex-card-top"><b>' + esc(pk.t) + '</b>' +
            '<span class="ex-tag">' + fmt(pk.min) + " 分 · " + (hasW ? fmt(pk.kcal) + " kcal" : "先填體重") + "</span></div>" +
          '<p>' + esc(pk.n) + "</p>" +
          '<div class="ex-pills">' + pk.items.map(function (it) {
            var nm = exLabel(it[0]);
            return "<em>" + esc(nm) + (/分鐘$/.test(nm) ? "" : " " + it[1] + " 分") + "</em>";
          }).join("") + "</div>" +
          '<button class="mini-btn" data-ex-pack="' + i + '">加入今天</button>' +
        "</article>";
      }).join("") + "</div>";
  }
  // 最近做過的運動：每天其實就做那幾種，一顆就能用上次的分鐘數再記一次
  function exRecentHtml() {
    var seen = {}, out = [];
    Object.keys(state.activity || {}).sort().reverse().forEach(function (d) {
      (state.activity[d] || []).slice().sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); })
        .forEach(function (a) {
          if (!a || seen[a.type]) return;
          seen[a.type] = 1;
          out.push(a);
        });
    });
    out = out.slice(0, 6);
    if (!out.length) return "";
    return '<div class="card ex-recent">' +
      '<p class="ex-recent-t">最近做過</p>' +
      '<div class="ex-recent-row">' +
        out.map(function (a) {
          return '<button class="ex-rc" data-ex-recent="' + esc(a.type) + '" data-ex-recent-min="' + Number(a.min) + '"' +
            ' title="用上次的分鐘數再記一筆">' + esc(exLabel(a.type)) +
            "<small>" + fmt(a.min) + " 分</small></button>";
        }).join("") +
      "</div>" +
      '<p class="ex-recent-note">點一下就用上次的分鐘數記一筆；要改分鐘，到下面本週紀錄按 ✎</p>' +
    "</div>";
  }

  function exListHtml() {
    var q = (state.exQ || "").trim().toLowerCase();
    var list = METS.filter(function (m) {
      if (m.old) return false;            // 舊版 8 個 key 只在歷史紀錄裡顯示，不重複列在清單
      if (state.exCat !== "全部" && m.cat !== state.exCat) return false;
      if (!q) return true;
      return (m.label + " " + m.cat).toLowerCase().indexOf(q) > -1;
    });
    if (!list.length) return '<p class="ex-empty">找不到這個運動，換個關鍵字（例如「快走」「坐姿」「豬場」「腳踝」）。</p>';
    var out = '<p class="ex-count">' + list.length + " 項" +
      (state.exCat !== "全部" ? "・" + esc(state.exCat) : "") +
      (list.length > 60 ? "（顯示前 60 項，用搜尋縮小）" : "") + "</p>";
    out += list.slice(0, 60).map(function (m) {
      return '<div class="ex-row">' +
        '<span class="ex-name">' + esc(m.label) + "<small>" + esc(m.cat) + " · MET " + m.met + "</small></span>" +
        '<input class="ex-min" type="number" inputmode="numeric" min="1" max="600" placeholder="10" data-ex-min="' + m.k + '">' +
        '<button class="mini-btn" data-ex-add="' + m.k + '">＋</button>' +
      "</div>";
    }).join("");
    return out;
  }
  // 統計頁：本週運動量／150 分鐘＋分類消耗
  // 這 30 天最常吃：找出「隱形熱量來源」——每天一杯的東西，一個月就是幾千卡
  // ------------------------------ 這段期間「哪幾筆最貴」（v133）
  // 「最常吃」回答的是習慣，「最貴的」回答的是「哪一餐拉高的」——而且點得到那一天。
  // 同一樣東西只留一次（那一次最貴的），右邊註明這段期間出現幾次，不然五行都是排骨飯看不出問題。
  function topSpendRows(inRange) {
    var by = {};
    inRange.forEach(function (e) {
      var k = String(e.name || "");
      if (!k || !(Number(e.kcal) > 0)) return;
      var it = by[k];
      if (!it) it = by[k] = { name: k, n: 0, sum: 0, best: e };
      it.n++;
      it.sum += Number(e.kcal) || 0;
      if ((Number(e.kcal) || 0) > (Number(it.best.kcal) || 0)) it.best = e;
    });
    return Object.keys(by).map(function (k) { return by[k]; })
      .sort(function (a, b) { return (Number(b.best.kcal) || 0) - (Number(a.best.kcal) || 0); });
  }
  function topEntryCard(inRange, range) {
    // 45 kcal 的燙青菜排第五名沒有意義：只列單筆 100 kcal 以上的，才是在拉高熱量的東西
    var rows = topSpendRows(inRange).filter(function (r) { return (Number(r.best.kcal) || 0) >= 100; })
      .slice(0, 5);
    if (!rows.length) return "";
    var topSum = rows.reduce(function (a, r) { return a + r.sum; }, 0);
    var periodKcal = sumKcal(inRange);
    var share = periodKcal ? Math.round(topSum / periodKcal * 100) : 0;
    var tk = todayKey();
    return '<div class="card">' +
      '<p class="card-title">最貴的 ' + (rows.length >= 5 ? 5 : rows.length) + " 樣</p>" +
      '<p class="card-sub">' + esc(range.title) + " · " + (share >= 95
        ? "這段期間的熱量幾乎都集中在這幾樣（共 " + fmt(topSum) + " kcal）"
        : "這幾樣就吃掉這段期間 " + share + "% 的熱量（" + fmt(topSum) + " kcal）") +
        " · 只列單筆 100 kcal 以上的 · 點一列跳去看那一天</p>" +
      rows.map(function (r, i) {
        var e = r.best, d = e.date;
        var wk = "日一二三四五六"[new Date(d + "T12:00:00").getDay()];
        var when = d === tk ? "今天" : d.slice(5).replace("-", "/") + " 週" + wk;
        var dk = dayTotal(d).kcal;
        var pct = dk ? Math.round((Number(e.kcal) || 0) / dk * 100) : 0;
        return '<button class="top-row" type="button" data-goday="' + d + '">' +
          '<span class="tr-rank">' + (i + 1) + "</span>" +
          '<span class="tr-main">' +
            '<span class="tr-name">' + esc(displayName(e.name) || e.name) +
              (r.n > 1 ? '<i class="tr-n">×' + r.n + "</i>" : "") + "</span>" +
            '<span class="tr-sub">' + esc(mealLabel(e.meal)) + " · " + esc(when) +
              (pct ? " · 占那天 " + pct + "%" : "") + "</span>" +
            (r.n > 1 ? '<span class="tr-sub2">這段出現 ' + r.n + " 次，共 " + fmt(r.sum) + " kcal</span>" : "") +
          "</span>" +
          '<span class="tr-val">' + fmt(e.kcal) + "<small>kcal</small></span>" +
          '<span class="tr-go" aria-hidden="true">›</span>' +
        "</button>";
      }).join("") +
      '<p class="small" style="margin-top:8px">同一樣東西一週出現好幾次，就是那份「日常」在拉高熱量；要改的是那一餐，不是整天少吃。</p>' +
    "</div>";
  }

  function topFoodsCard(inRange, sumKcal) {
    if (!inRange.length) return "";
    var by = {};
    inRange.forEach(function (e) {
      var k = String(e.name || "");
      if (!k) return;
      if (!by[k]) by[k] = { name: k, n: 0, kcal: 0, p: 0 };
      by[k].n++;
      by[k].kcal += Number(e.kcal) || 0;
      by[k].p += Number(e.p) || 0;
    });
    var rows = Object.keys(by).map(function (k) { return by[k]; })
      .sort(function (a, b) { return b.n - a.n || b.kcal - a.kcal; });
    if (!rows.length) return "";
    var top = rows.slice(0, 8);
    var topKcal = top.reduce(function (a, r) { return a + r.kcal; }, 0);
    var share = sumKcal ? Math.round(topKcal / sumKcal * 100) : 0;
    var maxN = top[0].n;
    return '<div class="card">' +
      '<p class="card-title">最常吃的</p>' +
      '<p class="card-sub">' + (rows.length <= top.length
        ? "這段期間記了 " + rows.length + " 樣東西，共 " + fmt(sumKcal) + " kcal"
        : "前 " + top.length + " 樣就佔了這段期間 " + share + "% 的熱量（" + fmt(topKcal) + " kcal）") + "</p>" +
      top.map(function (r, i) {
        return '<div class="tf-row">' +
          '<span class="tf-rank">' + (i + 1) + "</span>" +
          '<span class="tf-main"><span class="tf-name">' + esc(r.name) + "</span>" +
            '<span class="tf-bar"><i style="width:' + Math.round(r.n / maxN * 100) + '%"></i></span></span>' +
          '<span class="tf-val">' + r.n + ' 次<span class="tiny">' + fmt(r.kcal / r.n) + " kcal／次 · 共 " + fmt(r.kcal) + "</span></span>" +
        "</div>";
      }).join("") +
      '<p class="small" style="margin-top:8px">每天的「一杯」都會長成這種一整排的數字；把前幾名換成低卡的，比辛苦少吃一餐有效。</p>' +
    "</div>";
  }

  // 蛋白質都集中在哪一餐：知道「總量不夠」還不夠，要知道是哪一餐拖的
  // 最近有紀錄的 3 天，這一餐的蛋白都低於自己平均 7 成 → 今日頁留一行提醒（不彈窗）
  function lowStreak(meal, date) {
    var u = usualAvg(meal, date);
    if (u.n < 5) return null;
    var thr = u.p * 0.7, base = new Date(date + "T12:00:00").getTime();   // 比的是蛋白，不是熱量
    var nowP = 0, hasNow = false;
    state.entries.forEach(function (e) {
      if (e.date === date && e.meal === meal) { nowP += Number(e.p) || 0; hasNow = true; }
    });
    if (hasNow && nowP >= thr) return null;              // 今天已經補到了就不吵
    var streak = 0;
    for (var i = 1; i <= 14 && streak < 3; i++) {
      var dk = todayKey(new Date(base - i * 86400000));
      var es = state.entries.filter(function (e) { return e.date === dk && e.meal === meal; });
      if (!es.length) continue;                          // 那天這餐沒記 → 跳過，不算中斷
      var p = es.reduce(function (a, e) { return a + (Number(e.p) || 0); }, 0);
      if (p < thr) streak++; else break;
    }
    return streak >= 3 ? { thr: thr, avg: u.p } : null;
  }
  function lowStreakNote(meal, date) {
    var r = lowStreak(meal, date);
    if (!r) return "";
    return '<p class="mv-low">最近連續 3 天（有記的）' + mealLabel(meal) + "蛋白都不到 " +
      fmt(r.thr, 0) + " g · 不是偶爾一餐。" +
      (state.entries.some(function (e) { return e.date === date && e.meal === meal; })
        ? "點上面的小標籤就能補一口。" : "今天還沒記，記的時候順手補一份蛋白就好。") + "</p>";
  }
  // 「一直以來的缺口」：某一餐在這個期間反覆低於自己的平均（不是偶爾一餐）
  function habitGapCard(days) {
    var keys = {};
    days.forEach(function (d) { if (!d.future) keys[d.key] = 1; });
    var perDay = {};
    state.entries.forEach(function (e) {
      if (!keys[e.date]) return;
      var k = e.date + "|" + e.meal;
      perDay[k] = (perDay[k] || 0) + (Number(e.p) || 0);
    });
    var found = [];
    MEALS.forEach(function (m) {
      var list = Object.keys(perDay).filter(function (k) { return k.split("|")[1] === m.k; });
      if (list.length < 4) return;
      var sum = 0;
      list.forEach(function (k) { sum += perDay[k]; });
      var avg = sum / list.length, thr = avg * 0.7;
      var low = list.filter(function (k) { return perDay[k] < thr; });
      if (low.length < 3 || low.length / list.length < 0.35) return;
      var wd = {};
      low.forEach(function (k) {
        var w = "日一二三四五六"[new Date(k.split("|")[0] + "T12:00:00").getDay()];
        wd[w] = (wd[w] || 0) + 1;
      });
      var top = Object.keys(wd).sort(function (a, b) { return wd[b] - wd[a]; })[0];
      found.push({ k: m.k, label: m.label, low: low.length, n: list.length, avg: avg, thr: thr, wd: top });
    });
    if (!found.length) return "";
    found.sort(function (a, b) { return (b.low / b.n) - (a.low / a.n); });
    return '<div class="card">' +
      '<p class="card-title">一直以來的缺口（不是偶爾一餐）</p>' +
      '<p class="card-sub">以這期有記的餐別平均當基準：低於自己平均 7 成的天數夠多，才算是「這個時段一直在少」。</p>' +
      found.map(function (r) {
        return '<div class="hg-row">' +
          '<span class="hg-meal">' + esc(r.label) + "</span>" +
          '<span class="hg-main">' + r.n + " 天有 <b>" + r.low + "</b> 天蛋白不到 " + fmt(r.thr, 0) + " g" +
            '<span class="tiny">（平均 ' + fmt(r.avg, 1) + " g · 最常週" + esc(r.wd || "-") + "）</span></span>" +
          '<button class="hg-fill" data-hgfill="' + r.k + '">＋ 補今天' + esc(r.label) + "</button>" +
        "</div>";
      }).join("") +
      '<p class="small" style="margin-top:6px">這種缺口不是「今天少吃一餐」，是那個時段長期都補不夠。點今日頁那一餐的小標籤，就能直接補一口。</p>' +
    "</div>";
  }
  // 「你的習慣時間表」：週末某一餐特別多、某一餐老是事後補記 → 各給一個對應動作
  function habitPatternCard(days) {
    var keys = {}, list = days.filter(function (d) { return !d.future; });
    list.forEach(function (d) { keys[d.key] = 1; });
    var rows = [];
    // A) 每餐 × 平日／週末 的平均熱量
    MEALS.forEach(function (m) {
      var we = [], wd = [];
      list.forEach(function (d) {
        var k = 0, any = false;
        state.entries.forEach(function (e) {
          if (e.date !== d.key || e.meal !== m.k) return;
          k += Number(e.kcal) || 0; any = true;
        });
        if (!any) return;
        var w = new Date(d.key + "T12:00:00").getDay();
        (w === 0 || w === 6 ? we : wd).push(k);
      });
      if (we.length < 3 || wd.length < 3) return;
      var a = we.reduce(function (x, y) { return x + y; }, 0) / we.length;
      var b = wd.reduce(function (x, y) { return x + y; }, 0) / wd.length;
      if (b <= 0 || a < b * 1.3) return;
      rows.push({
        main: "週末的" + m.label + "平均 " + fmt(a) + " kcal，是平日的 " + fmt(a / b, 1) + " 倍",
        sub: "平日 " + fmt(b) + " · 週末 " + we.length + " 天平均",
        act: "veggie:" + m.k, label: "＋ 先加一盤青菜"
      });
    });
    // B) 某一餐多半是「事後才記」：取那天該餐最早一筆的記錄時間
    MEALS.forEach(function (m) {
      var limit = { breakfast: 11, lunch: 15, dinner: 21, snack: 22 }[m.k] || 21;
      var byDay = {};
      state.entries.forEach(function (e) {
        if (!keys[e.date] || e.meal !== m.k || !e.ts) return;
        var h = new Date(e.ts).getHours() + new Date(e.ts).getMinutes() / 60;
        if (byDay[e.date] === undefined || h < byDay[e.date]) byDay[e.date] = h;
      });
      var ds = Object.keys(byDay);
      if (ds.length < 4) return;
      var late = ds.filter(function (d) { return byDay[d] >= limit; });
      if (late.length / ds.length < 0.7) return;
      var avgH = ds.reduce(function (x, d) { return x + byDay[d]; }, 0) / ds.length;
      var hh = Math.floor(avgH), mm = Math.round((avgH - hh) * 60);
      rows.push({
        main: m.label + "多半是事後補記：" + ds.length + " 天有 " + late.length + " 天在 " + limit + " 點後才記",
        sub: "平均 " + hh + ":" + (mm < 10 ? "0" : "") + mm + " 才補進去",
        act: "qf:" + m.k, label: "用快填補今天"
      });
    });
    if (!rows.length) return "";
    return '<div class="card">' +
      '<p class="card-title">你的習慣時間表</p>' +
      '<p class="card-sub">看兩件事：哪個時段（週末／平日）特別多，以及哪一餐其實是「事後才記」。各給一個做得到的動作。</p>' +
      rows.slice(0, 3).map(function (r) {
        return '<div class="hp-row">' +
          '<div class="hp-main">' + esc(r.main) + '<span class="tiny">' + esc(r.sub) + "</span></div>" +
          '<button class="hg-fill" data-hpact="' + esc(r.act) + '">' + esc(r.label) + "</button>" +
        "</div>";
      }).join("") +
    "</div>";
  }
  // v123：蛋白質的「結論卡」——日均差多少、差在哪一餐、跟上期比、按一下就能補
  // 前面已經有目標與各餐分配，這一張只回答「這期到底差多少、該動哪一餐」
  function protGapLead(inRange, days, curDays, pvLabel, pDiff) {
    var goal = Number((state.goals || {}).protein) || 0;
    if (!goal || !curDays) return "";
    var sumP = sumNutrient(inRange, "p");
    var avgP = sumP / curDays;
    var gap = goal - avgP;                                // 正＝還差，負＝超過
    var perDays = Math.abs(gap) * curDays;
    // 每餐「應該分到多少」：早 1/4、午晚各 1/3、點心一小份（點心不列入「最缺」的判斷）
    var share = { breakfast: 0.25, lunch: 0.35, dinner: 0.35, snack: 0.05 };
    var byM = {};
    MEALS.forEach(function (m) { byM[m.k] = 0; });
    inRange.forEach(function (e) { if (byM[e.meal] != null) byM[e.meal] += (Number(e.p) || 0); });
    var worst = null;
    MEALS.forEach(function (m) {
      if (m.k === "snack") return;
      var avg = byM[m.k] / curDays, want = goal * share[m.k];
      if (avg <= 0.05) return;                            // 這餐幾乎沒記，不當成「缺」
      var r = want ? avg / want : 1;
      if (!worst || r < worst.r) worst = { k: m.k, label: m.label, avg: avg, want: want, r: r };
    });
    var rec = {
      breakfast: "早餐多一顆蛋＋一杯無糖豆漿（+24 g），是最容易補的一餐",
      lunch: "午餐加一份雞胸 150 g（+35 g），或把白飯換成一份豆腐",
      dinner: "晚餐加一份魚或雞胸 150 g（+35 g），白飯減半比較不會超熱量",
      snack: "點心換成無糖豆漿 400 ml（+12 g）或希臘優格"
    };
    var head = gap > 1
      ? "日均 " + fmt(avgP, 0) + " g，目標 " + fmt(goal) + "：這 " + curDays + " 天少 " + fmt(perDays, 0) + " g"
      : "日均 " + fmt(avgP, 0) + " g，目標 " + fmt(goal) + "：顧肌肉夠了";
    var bits = [];
    if (gap > 1) bits.push("≈ 少吃 " + Math.round(perDays / 0.23 / 10) * 10 + " g 雞胸");
    bits.push("達標 " + days.filter(function (d) { return d.kcal > 0 && d.protein >= goal * 0.9; }).length +
      "／" + days.filter(function (d) { return d.kcal > 0; }).length + " 天");
    if (Math.abs(pDiff) >= 1) bits.push(pvLabel + "日均 " + fmt(avgP - pDiff, 0) + " g（" +
      (pDiff > 0 ? "+" : "−") + fmt(Math.abs(pDiff), 0) + "）");
    var tip = (gap > 1 && worst && worst.r < 0.9)
      ? "缺的都在" + worst.label + "：日均 " + fmt(worst.avg, 0) + " g，應該 " + fmt(worst.want, 0) + " g。"
      : (gap > 1 ? "各餐分得算平均，補哪一餐都行。" : "熱量對了、蛋白也夠，這種日子維持就好，不用再加。");
    return '<div class="card pl-card">' +
      '<p class="card-title">這期差多少蛋白質</p>' +
      '<p class="pl-big">' + esc(head) + "</p>" +
      '<p class="pl-sub">' + esc(bits.join(" · ")) + "</p>" +
      '<p class="pl-tip">' + esc(tip) + "</p>" +
      (gap > 1 && worst && worst.r < 0.9
        ? '<div class="pl-acts"><button class="hg-fill" data-hgfill="' + worst.k + '">' +
            "＋ 補今天" + esc(worst.label) + "</button>" +
            '<span class="tiny" style="display:block;margin-top:4px">' + esc(rec[worst.k] || "") + "</span></div>"
        : "") +
      '<p class="small" style="margin:8px 0 0">分配基準：目標的 1/4 給早餐、午晚各 1/3 左右；點心算加減，不列入「缺」的判斷。</p>' +
    "</div>";
  }
  // v124：蛋白質的「逐日」那一條——只看日均，看不出是「每天都少一點」還是「垮在週末兩天」
  function protStripSvg(list, goal) {
    var vals = list.map(function (d) { return d.p; }).filter(function (v) { return v != null; });
    if (!vals.length) return "";
    var line = goal * 0.9;
    var top = Math.max.apply(null, vals.concat([goal])) * 1.12;
    var n = list.length, W = 320, H = 54, padT = 4, padB = 6, gap = 2;
    var bw = Math.min((W - gap * (n - 1)) / n, 32), innerH = H - padT - padB;
    var offX = (W - (n * bw + gap * (n - 1))) / 2;
    var bars = list.map(function (d, i) {
      var x = offX + i * (bw + gap);
      var track = '<rect x="' + x.toFixed(1) + '" y="' + padT + '" width="' + bw.toFixed(1) +
        '" height="' + innerH + '" rx="1.2" fill="#f0f2f1"/>';
      if (d.p == null) {
        return track + "<title>" + esc(d.key.slice(5).replace("-", "/")) +
          (d.future ? "：還沒到" : "：那天沒記") + "</title>";
      }
      var col = d.p >= line ? "#0f7b5f" : (d.p >= goal * 0.7 ? "#d98324" : "#c0503f");
      var h = Math.max(2, Math.min(innerH, d.p / top * innerH));
      return track + '<rect x="' + x.toFixed(1) + '" y="' + (padT + innerH - h).toFixed(1) + '" width="' + bw.toFixed(1) +
        '" height="' + h.toFixed(1) + '" rx="1.2" fill="' + col + '">' +
        "<title>" + esc(d.key.slice(5).replace("-", "/")) + "：" + fmt(d.p, 0) + " g</title></rect>";
    }).join("");
    var y = (padT + innerH - Math.min(innerH, line / top * innerH)).toFixed(1);
    return '<svg class="lab-days" viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none" role="img" aria-label="每日蛋白質">' +
      bars + '<line x1="0" y1="' + y + '" x2="' + W + '" y2="' + y +
        '" stroke="#b06fc9" stroke-width="0.8" stroke-dasharray="3 3" stroke-opacity="0.75"/></svg>';
  }
  function protStripCard(days) {
    var goal = Number((state.goals || {}).protein) || 0;
    if (!goal) return "";
    var list = days.map(function (d) {
      return { key: d.key, p: d.protein > 0 ? d.protein : null, future: d.future };
    });
    var logged = list.filter(function (d) { return d.p != null; });
    if (logged.length < 2) return "";
    var line = goal * 0.9;
    var short = logged.filter(function (d) { return d.p < line; })
      .sort(function (a, b) { return a.p - b.p; });
    var sumGap = short.reduce(function (a, d) { return a + (goal - d.p); }, 0);
    // 平日／週末（六日）分開看：外食多半在週末
    var wk = { wd: { s: 0, n: 0 }, we: { s: 0, n: 0 } };
    logged.forEach(function (d) {
      var w = new Date(d.key + "T12:00:00").getDay();
      var box = (w === 0 || w === 6) ? wk.we : wk.wd;
      box.s += d.p; box.n++;
    });
    var aWd = wk.wd.n ? wk.wd.s / wk.wd.n : null;
    var aWe = wk.we.n ? wk.we.s / wk.we.n : null;
    var bits = [];
    if (short.length) {
      var worst = short[0];
      bits.push("最缺 " + worst.key.slice(5).replace("-", "/") + "（" + fmt(worst.p, 0) + " g，差 " +
        fmt(goal - worst.p, 0) + " g）");
    }
    if (aWd != null && aWe != null && Math.min(wk.wd.n, wk.we.n) >= 2)
      bits.push("平日 " + fmt(aWd, 0) + " g／週末 " + fmt(aWe, 0) + " g");
    else if (aWd != null) bits.push("平日平均 " + fmt(aWd, 0) + " g");
    // 一句判斷：是「每天都少一點」還是「垮在某幾天」——兩種要的動作完全不同
    var ratio = logged.length ? short.length / logged.length : 0;
    var md = function (k) { return k.slice(5, 7) + "/" + k.slice(8); };
    var tip;
    if (!short.length) {
      tip = "每一根都在紫線以上，這期的蛋白質是穩的——維持現在的吃法就好。";
    } else if (short.length === 1) {
      tip = "只有一天掉下去，其他天都夠：這種單日缺口不用補，隔天照常吃就好。";
    } else if (ratio >= 0.5) {
      tip = "半數以上的天數都不夠（" + short.length + "／" + logged.length + " 天）：這已經不是偶爾外食，" +
        "是平常就吃不到。把早餐固定成「一顆蛋＋一杯豆漿」這種做法，比週末回頭補一大餐有效。";
    } else if (short.length <= 4) {
      tip = "缺口集中在 " + short.length + " 天（" + short.map(function (d) { return md(d.key); }).join("、") +
        "）：那幾天多半是外食或整餐沒記，把那幾餐記起來就會回來。";
    } else {
      tip = "缺口散在 " + short.length + " 天，最缺的三天是 " +
        short.slice(0, 3).map(function (d) { return md(d.key) + "（" + fmt(d.p, 0) + " g）"; }).join("、") +
        "：其餘大多只差一點。先處理那三天，其餘靠早餐補一份就夠。";
    }
    return '<div class="card" id="prot-strip">' +
      '<p class="card-title">每天有沒有到 ' + fmt(line, 0) + " g</p>" +
      '<p class="card-sub">' + (short.length
        ? "有記的 " + logged.length + " 天裡有 " + short.length + " 天沒到 " + fmt(line, 0) + " g，總共少 " + fmt(sumGap, 0) + " g"
        : "有記的 " + logged.length + " 天都到了 " + fmt(line, 0) + " g") +
        "。紫線＝目標的 90%（" + fmt(line, 0) + " g）。</p>" +
      '<div class="lw"><div class="lw-chart">' + protStripSvg(list, goal) + "</div>" +
        '<span class="lw-ax">' + list[0].key.slice(5).replace("-", "/") + "　…　" +
          list[list.length - 1].key.slice(5).replace("-", "/") + "</span>" +
        '<span class="lw-leg">' + '<i style="background:#0f7b5f"></i>到 90%　' +
          '<i style="background:#d98324"></i>70–90%　<i style="background:#c0503f"></i>不到 70%　' +
          '<i style="background:#f0f2f1"></i>沒記</span>' +
      "</div>" +
      (bits.length ? '<p class="pl-sub" style="margin-top:8px">' + esc(bits.join(" · ")) + "</p>" : "") +
      '<p class="pl-tip">' + esc(tip) + "</p>" +
    "</div>";
  }
  function protMealCard(days) {
    var goal = Number((state.goals || {}).protein) || 0;
    var n = days.filter(function (d) { return d.kcal > 0; }).length;
    if (!goal || !n) return "";
    var byM = {};
    MEALS.forEach(function (m) { byM[m.k] = 0; });
    days.forEach(function (d) {
      entriesOf(d.key).forEach(function (e) {
        if (byM[e.meal] != null) byM[e.meal] += (Number(e.p) || 0);
      });
    });
    var rows = MEALS.map(function (m) {
      return { k: m.k, label: m.label, avg: byM[m.k] / n };
    });
    var total = rows.reduce(function (a, r) { return a + r.avg; }, 0);
    var max = Math.max.apply(null, rows.map(function (r) { return r.avg; })) || 1;
    var rec = {
      breakfast: "加一顆蛋（12 g）＋一杯無糖豆漿（12 g）就 +24 g，最容易補的一餐",
      lunch: "加一份雞胸肉 150 g 就 +35 g",
      dinner: "加一份魚或雞胸 150 g 就 +35 g，或把白飯換成豆腐",
      snack: "換成無糖豆漿 400 ml（12 g）或希臘優格"
    };
    // 只在「有紀錄的餐」裡找最低：點心幾乎不記，不能因此被說成拖累
    var active = rows.filter(function (r) { return r.avg > 0.05; });
    var lowest = active.sort(function (a, b) { return a.avg - b.avg; })[0] ||
      { k: "", label: "", avg: total };
    return '<div class="card">' +
      '<p class="card-title">蛋白質都在哪一餐</p>' +
      '<p class="card-sub">日均 ' + fmt(total, 1) + " g／目標 " + fmt(goal, 0) + " g（有紀錄的 " + n + " 天平均）</p>" +
      rows.map(function (r) {
        var w = Math.round(r.avg / max * 100);
        return '<div class="pm-row">' +
          '<span class="pm-label">' + esc(r.label) + "</span>" +
          '<span class="pm-bar"><i style="width:' + Math.max(r.avg > 0 ? 3 : 0, w) + '%"></i></span>' +
          '<span class="pm-val">' + (r.avg > 0 ? fmt(r.avg, 1) + " g" : "—") + "</span>" +
        "</div>";
      }).join("") +
      (lowest.avg > 0 && lowest.avg <= total * 0.18
        ? '<p class="pm-tip">' + esc(lowest.label) + "只有 " + fmt(lowest.avg, 1) + " g：<span>" +
            (rec[lowest.k] || "") + "</span></p>"
        : '<p class="pm-tip">各餐分得算平均，沒有哪一餐特別缺蛋白質。</p>') +
    "</div>";
  }

  function exStatsCard(days) {
    var min = 0, kcal = 0, activeDays = 0, byCat = {}, catName = {};
    days.forEach(function (d) {
      var dm = 0;
      (state.activity[d.key] || []).forEach(function (a) {
        var m = exItem(a.type), c = m ? m.cat : "其他・球類";
        var mm = Number(a.min) || 0, kk = Number(a.kcal) || 0;
        min += mm; kcal += kk; dm += mm;
        byCat[c] = (byCat[c] || 0) + kk;
        catName[c] = 1;
      });
      if (dm > 0) activeDays++;
    });
    var target = Math.max(150, Math.round(days.length / 7 * 150));
    var pct = Math.min(100, min / target * 100);
    var top = Object.keys(byCat).map(function (c) { return { c: c, k: byCat[c] }; })
      .sort(function (a, b) { return b.k - a.k; }).slice(0, 3);
    return '<div class="card">' +
      '<p class="card-title">運動</p>' +
      '<p class="card-sub">運動與飲食分開看，不併進每日目標熱量</p>' +
      '<div class="ex-week">' +
        '<div class="ex-week-top"><span>這期總量</span><b>' + fmt(min) + " / " + fmt(target) + " 分鐘</b></div>" +
        '<div class="ex-bar"><span style="width:' + Math.max(min ? 2 : 0, pct).toFixed(0) + '%"></span></div>' +
      "</div>" +
      '<div class="field"><span>運動天數</span><span style="font-weight:600">' + activeDays + " / " + days.length + " 天</span></div>" +
      '<div class="field"><span>消耗熱量</span><span style="font-weight:600">' + (kcal ? fmt(kcal) + " kcal" : "—") + "</span></div>" +
      (top.length ? '<div class="field"><span>最多</span><span style="font-weight:600">' +
        top.map(function (o) { return esc(o.c) + " " + fmt(o.k); }).join(" · ") + "</span></div>" : "") +
      '<p class="small" style="margin-top:8px">' + (min >= target
        ? "已達每週 150 分鐘建議量。"
        : "還差 " + fmt(target - min) + " 分鐘；每週 150 分鐘是控糖與減重的基本量。") + "</p>" +
    "</div>";
  }


  // 有運動那天吃得多還是少：驗證「運動有沒有被吃回來」
  // 補記判定：紀錄的日期比「實際記下的日期」早 → 就是事後補的
  function isBackfillEntry(e) {
    if (!e || !e.ts || !e.date) return false;
    return todayKey(new Date(e.ts)) > e.date;
  }
  function backfillInfo(dayKeys) {
    var set = {}, n = 0;
    dayKeys.forEach(function (k) {
      entriesOf(k).forEach(function (e) {
        if (isBackfillEntry(e)) { set[k] = 1; n++; }
      });
    });
    return { days: Object.keys(set).length, n: n };
  }
  // 補記逐筆：哪一天、什麼品項、幾天後才補的
  function backfillList(dayKeys) {
    var out = [];
    dayKeys.forEach(function (k) {
      entriesOf(k).forEach(function (e) {
        if (!isBackfillEntry(e)) return;
        var made = todayKey(new Date(e.ts));
        var diff = Math.round((new Date(made + "T12:00:00") - new Date(e.date + "T12:00:00")) / 86400000);
        out.push({ date: e.date, wd: "日一二三四五六"[new Date(e.date + "T12:00:00").getDay()],
          made: made, late: diff, name: e.name || "", kcal: Number(e.kcal) || 0, meal: e.meal });
      });
    });
    return out.sort(function (a, b) { return a.date < b.date ? 1 : -1; });
  }
  // 這段期間（到今天為止）有紀錄日的平均熱量，補記後用來回一句
  function statsPeriodAvg() {
    var r = statsRange(state.stats);
    var today = new Date(), s2 = 0, n = 0, c = new Date(r.start);
    while (c <= r.end && c <= today) {
      var k = todayKey(c), t = dayTotal(k);
      if (t.kcal > 0) { s2 += t.kcal; n++; }
      c.setDate(c.getDate() + 1);
    }
    return n ? Math.round(s2 / n) : null;
  }
  // 這期沒記飲食、卻有喝水／體重／運動痕跡的日子：列出來直接補
  function missTraceDays(days) {
    var rows = [];
    days.forEach(function (d) {
      if (d.future || d.kcal) return;
      var bits = [];
      var w = waterOf(d.key), kg = weightOf(d.key), burn = activityKcal(d.key);
      if (w) bits.push("喝水 " + fmt(w) + " ml");
      if (kg) bits.push("體重 " + fmt(kg, 1) + " kg");
      if (burn) bits.push("運動 " + fmt(burn) + " kcal");
      if (!bits.length) return;
      rows.push({ key: d.key, wd: d.wd, bits: bits.join(" · ") });
    });
    return rows;
  }
  // 給 toast 用：補完一筆後這期還剩幾天待補
  function missTraceLeft() {
    var r = statsRange(state.stats), list = [], c = new Date(r.start), today = new Date();
    while (c <= r.end) {
      var k = todayKey(c);
      list.push({ key: k, wd: "日一二三四五六"[c.getDay()], kcal: dayTotal(k).kcal, future: c > today });
      c.setDate(c.getDate() + 1);
    }
    return missTraceDays(list).length;
  }
  function mealVsUsual(key) {               // 這天某幾餐，比自己的平常多還是少
    var mc = { breakfast: 0, lunch: 0, dinner: 0, snack: 0 };
    var any = false;
    state.entries.forEach(function (e) {
      if (e.date === key && mc[e.meal] != null) { mc[e.meal] += Number(e.kcal) || 0; any = true; }
    });
    if (!any) return "";
    var acc = { breakfast: 0, lunch: 0, dinner: 0, snack: 0 }, n = { breakfast: 0, lunch: 0, dinner: 0, snack: 0 };
    var base = new Date(key + "T12:00:00").getTime();
    for (var i = 1; i <= 60; i++) {
      var dk = todayKey(new Date(base - i * 86400000));
      state.entries.forEach(function (e) {
        if (e.date !== dk || n[e.meal] == null) return;
        var v = Number(e.kcal) || 0;
        if (v <= 0) return;
        acc[e.meal] += v; n[e.meal]++;
      });
    }
    var rows = MEALS.map(function (m) {
      if (!n[m.k] || n[m.k] < 3 || !mc[m.k]) return null;
      var avg = acc[m.k] / n[m.k];
      return { label: m.label, v: mc[m.k], avg: avg, d: mc[m.k] - avg };
    }).filter(Boolean);
    if (!rows.length) return "";
    var big = rows.filter(function (r) { return r.d > 120; }).sort(function (a, b) { return b.d - a.d; }).slice(0, 2);
    var low = rows.filter(function (r) { return r.d < -120; }).sort(function (a, b) { return a.d - b.d; }).slice(0, 1);
    var bits = big.map(function (r) {
      return "<b>" + r.label + "</b> 多 <b>" + fmt(r.d) + "</b>（平常 " + fmt(r.avg) + "）";
    }).concat(low.map(function (r) {
      return "<b>" + r.label + "</b> 少 <b>" + fmt(Math.abs(r.d)) + "</b>（平常 " + fmt(r.avg) + "）";
    }));
    if (!bits.length) return '<p class="small top-vs">跟你平常比：各餐都差不多。</p>';
    return '<p class="small top-vs">跟你平常比：' + bits.join("、") + "</p>";
  }

  function mealSplitFor(key) {              // 某一天的四餐各吃掉多少（獨立小圖）
    var list = state.entries.filter(function (e) { return e.date === key; });
    if (!list.length) return "";
    var mc = { breakfast: 0, lunch: 0, dinner: 0, snack: 0 };
    list.forEach(function (e) { if (mc[e.meal] != null) mc[e.meal] += Number(e.kcal) || 0; });
    var total = Object.keys(mc).reduce(function (a, k) { return a + mc[k]; }, 0) || 1;
    var colors = { breakfast: "#f0b24a", lunch: "#2f7fd4", dinner: "#0f7b5f", snack: "#b06fc9" };
    var segs = MEALS.map(function (m) { return { k: m.k, label: m.label, v: mc[m.k] || 0 }; });
    return '<div class="meal-split" style="margin-top:2px">' +
      '<div class="ms-bar">' + segs.map(function (x) {
        if (!x.v) return "";
        return '<i style="width:' + (x.v / total * 100).toFixed(2) + "%;background:" + colors[x.k] +
          '" title="' + x.label + " " + fmt(x.v) + ' kcal／' + Math.round(x.v / total * 100) + '%"></i>';
      }).join("") + "</div>" +
      '<div class="ms-legend">' + segs.map(function (x) {
        return '<span class="' + (x.v ? "" : "off") + '"><b style="background:' + colors[x.k] + '"></b>' +
          x.label + " " + fmt(x.v) + (x.v ? "（" + Math.round(x.v / total * 100) + "%）" : "") + "</span>";
      }).join("") + "</div>" +
    "</div>";
  }

  // 統計頁「逐日熱量」週視圖：用 SVG 畫，才畫得出目標虛線與刻度；點長條跳那一天
  function kcalSvg(days, goal) {
    var W = 360, H = 178, padL = 32, padR = 10, padT = 16, padB = 22;
    var plotW = W - padL - padR, plotH = H - padT - padB;
    var vals = days.map(function (d) { return d.kcal || 0; });
    var maxK = Math.max.apply(null, vals.concat([goal * 1.15, 1]));
    var niceMax = Math.ceil(maxK / 250) * 250;
    var y = function (v) { return padT + plotH - Math.min(1, v / niceMax) * plotH; };
    var step = plotW / days.length, barW = Math.min(30, step - 12);
    var out = '<svg class="kcal-svg" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="逐日熱量">';
    [0, niceMax].forEach(function (t) {
      out += '<line class="k-grid" x1="' + padL + '" x2="' + (W - padR) + '" y1="' + y(t).toFixed(1) +
        '" y2="' + y(t).toFixed(1) + '"/>' +
        '<text class="k-ytick" x="' + (padL - 6) + '" y="' + (y(t) + 3.2).toFixed(1) + '" text-anchor="end">' +
        fmt(t) + "</text>";
    });
    out += '<line class="k-goal" x1="' + padL + '" x2="' + (W - padR) + '" y1="' + y(goal).toFixed(1) +
      '" y2="' + y(goal).toFixed(1) + '"/>' +
      '<text class="k-goal-t" x="' + (W - padR) + '" y="' + (y(goal) - 5).toFixed(1) +
      '" text-anchor="end">目標 ' + fmt(goal) + "</text>";
    days.forEach(function (d, i) {
      var v = d.kcal || 0;
      var x = padL + i * step + (step - barW) / 2;
      var h = v ? Math.max(2, (padT + plotH) - y(v)) : 4;
      var col = !v ? "#e4eae6" : d.future ? "#eef2ef" : v > goal * 1.1 ? "#d9871f" : "#0f7b5f";
      out += '<g class="kbar" data-day="' + d.key + '">' +
        '<rect x="' + (padL + i * step).toFixed(1) + '" y="' + padT + '" width="' + step.toFixed(1) +
          '" height="' + plotH +
          '" fill="transparent" pointer-events="all"/>' +
        '<rect x="' + x.toFixed(1) + '" y="' + ((padT + plotH) - h).toFixed(1) + '" width="' + barW.toFixed(1) +
          '" height="' + h.toFixed(1) + '" rx="3" fill="' + col + '"/>' +
        (v && !d.future
          ? '<text class="k-val" x="' + (x + barW / 2).toFixed(1) + '" y="' + ((padT + plotH) - h - 5).toFixed(1) +
            '" text-anchor="middle">' + fmt(v) + "</text>"
          : "") +
        '<text class="k-x" x="' + (x + barW / 2).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle">' +
          esc(d.label) + "</text>" +
        "</g>";
    });
    out += "</svg>";
    return out;
  }

  // 統計頁：本期的逐日熱量條＋星期分布（跟檢驗那張同一套元件）
  function kcalStripCard(days) {
    if (!days || !days.length) return "";
    var goal = Number(state.goals.kcal) || 0;
    var list = days.map(function (d) {
      return { key: d.key, kcal: d.kcal > 0 ? d.kcal : null, future: d.future, wd: d.wd };
    });
    var logged = list.filter(function (d) { return d.kcal != null; });
    var sum = logged.reduce(function (a, d) { return a + d.kcal; }, 0);
    var avg = logged.length ? sum / logged.length : 0;
    var onT = goal ? logged.filter(function (d) { return Math.abs(d.kcal - goal) <= goal * 0.1; }).length : 0;
    var ov = goal ? logged.filter(function (d) { return d.kcal > goal * 1.1; }).length : 0;
    var un = goal ? logged.filter(function (d) { return d.kcal < goal * 0.9; }).length : 0;
    var miss = list.length - logged.length;
    var svg = dayStripSvg(list);
    if (!svg) {
      return '<div class="card" id="kcal-strip">' +
        '<p class="card-title">逐日熱量</p>' +
        '<p class="card-sub">這期還沒有任何飲食紀錄，記一餐就會長出柱子。</p></div>';
    }
    var unit = days.length > 10 ? "本期" : "這 " + days.length + " 天";
    return '<div class="card" id="kcal-strip">' +
      '<p class="card-title">逐日熱量</p>' +
      '<p class="card-sub">' + unit + "每一天一根：高度＝那天總熱量，顏色看有沒有落在目標附近。滑過去（手機長按）看那天幾卡。</p>" +
      '<div class="lw"><div class="lw-chart">' + svg + "</div>" +
        '<span class="lw-ax">' + list[0].key.slice(5).replace("-", "/") + "　…　" +
          list[list.length - 1].key.slice(5).replace("-", "/") + "</span>" +
        stripLegend() +
        weekdayBlk(list, unit + "，星期幾吃得多") +
      "</div>" +
      '<div class="wsum" style="margin-top:10px">' +
        '<div><b>' + (logged.length ? fmt(avg) : "—") + "</b><span>有紀錄的日子平均 kcal</span></div>" +
        '<div><b style="color:#0f7b5f">' + onT + '</b><span>落在 ±10%</span></div>' +
        '<div><b style="color:' + (ov ? "#d98324" : "inherit") + '">' + ov + '</b><span>超過 10%</span></div>' +
      "</div>" +
      '<p class="small" style="margin:8px 0 10px">' + (un ? "低於 10% 有 " + un + " 天（可能吃得偏少或漏記）。" : "") +
        (miss ? (un ? "　" : "") + "沒紀錄 " + miss + " 天（灰色那幾根）。" : (un ? "" : "每天都有記，很完整。")) + "</p>" +
      (function () {
        var over20 = logged.filter(function (d) { return goal && d.kcal > goal * 1.2; })
          .map(function (d) { return { key: d.key, wd: d.wd, kcal: d.kcal, over: d.kcal - goal }; })
          .sort(function (a, b) { return b.over - a.over; }).slice(0, 3);
        if (!over20.length) {
          return '<p class="small" style="margin:0;color:var(--accent)">這期沒有超過目標 20% 的日子，滿穩的。</p>';
        }
        return '<div class="section-title" style="margin-top:2px">最該看的 ' + over20.length + " 天（超過目標 20%）</div>" +
          '<div class="top-list">' + over20.map(function (d) {
            var big = state.entries.filter(function (e) { return e.date === d.key; })
              .sort(function (a, b) { return (Number(b.kcal) || 0) - (Number(a.kcal) || 0); })[0];
            var open = state.topOpen === d.key;
            return '<div class="top-row' + (open ? " open" : "") + '">' +
              '<button class="vs-day" data-day="' + d.key + '">' + d.key.slice(5).replace("-", "/") + " 週" + d.wd + "</button>" +
              '<span class="top-sub"><b>' + fmt(d.kcal) + "</b> kcal（多 <b>" + fmt(d.over) + "</b>）" +
                (big ? "<br>最大一筆：" + esc(mealLabel(big.meal)) + " " + esc(big.name || "") + " " + fmt(big.kcal) : "") +
              "</span>" +
              '<button class="top-go" data-topopen="' + d.key + '">' + (open ? "收起" : "拆開") + " ›</button>" +
            "</div>" +
            (open ? '<div class="top-open">' + mealSplitFor(d.key) + mealVsUsual(d.key) + "</div>" : "");
          }).join("") + "</div>" +
          '<p class="small" style="margin:6px 0 0">點日期跳到那天，可以直接改或刪掉那筆。</p>';
      })() +
    "</div>";
  }

  function missTraceCard(days) {
    var rows = missTraceDays(days);
    if (!rows.length) return "";
    return '<div class="card">' +
      '<p class="card-title">這期還沒補的（有痕跡，但沒記飲食）</p>' +
      '<p class="card-sub"><b>待補 ' + rows.length + " 天</b> · 這些天你有喝水、量體重或運動，卻沒有飲食紀錄。點「去補」直接開快填，不用在月曆裡找灰格。</p>" +
      '<div class="vs-list">' + rows.map(function (r) {
        return '<div class="vs-row">' +
          '<button class="vs-day" data-day="' + r.key + '">' + r.key.slice(5).replace("-", "/") + " 週" + r.wd + "</button>" +
          '<span class="vs-sub">' + esc(r.bits) + "</span>" +
          '<button class="vs-day" data-day="' + r.key + '" data-qfill="1">去補</button>' +
        "</div>";
      }).join("") + "</div>" +
      '<p class="small" style="margin-top:6px">只列今天以前的日子；完全沒有痕跡的空白日，請到月曆點灰格。</p>' +
    "</div>";
  }
  // 漏記那天的快填：常見外食各一份，勾選就補
  var QF_NAMES = ["雞腿便當", "滷肉飯（大碗）", "紅燒牛肉麵", "陽春麵（湯麵）",
    "蛋餅（原味）", "無糖豆漿", "珍珠奶茶（大杯）", "韭菜水餃（10 顆）"];
  function quickFillItems() {
    var out = [], used = {};
    QF_NAMES.forEach(function (nm) {
      var pick = function (x) { return !used[x.id || x.name]; };
      var d = (state.dishes || []).filter(function (x) { return x.name === nm && pick(x); })[0] ||
        (state.dishes || []).filter(function (x) { return x.name && x.name.indexOf(nm) >= 0 && pick(x); })[0];
      if (d) { used[d.id || d.name] = 1; out.push(d); }
    });
    return out;
  }
  // 快填記住上次勾了什麼（依餐別分開記）
  var QFPICK_KEY = "diet.qfpick.v1";
  function qfPickMap() {
    try {
      var m = JSON.parse(localStorage.getItem(QFPICK_KEY) || "{}");
      return (m && typeof m === "object" && !Array.isArray(m)) ? m : {};
    } catch (e) { return {}; }
  }
  function saveQfPick(meal, names) {
    var m = qfPickMap();
    m[meal] = names.slice(0, 10);
    try { localStorage.setItem(QFPICK_KEY, JSON.stringify(m)); } catch (e) {}
  }
  function quickFillCardHtml(dayKey) {
    var items = quickFillItems();
    if (!items.length) return "";
    var meal = state.qfMeal || "lunch";    // 整天沒記時通常漏的是午晚餐，預設午餐
    // 上次這個餐別勾過的排前面並先打勾，第二次補記只要按加入
    var pre = (qfPickMap()[meal] || []).filter(function (n) {
      return items.some(function (d) { return d.name === n; });
    });
    var ordered = pre.map(function (n) {
      return items.filter(function (d) { return d.name === n; })[0];
    }).concat(items.filter(function (d) { return pre.indexOf(d.name) < 0; }));
    return '<div class="card qf-card">' +
      '<p class="card-title">補記 ' + dayLabel(dayKey) + "</p>" +
      '<p class="card-sub">' + (function () {
        var bits = [];
        if ((state.activity[dayKey] || []).length) bits.push("運動");
        if (waterOf(dayKey)) bits.push("喝水");
        if (weightOf(dayKey)) bits.push("體重");
        return bits.length ? "那天有" + bits.join("、") + "的紀錄，但整天沒記飲食。"
          : "那天整天沒有紀錄。";
      })() + "勾選真的吃過的（各一份），按下面加入就好；份量之後還能改。</p>" +
      '<div class="chips wrap qf-meals">' + MEALS.map(function (m) {
        return '<button class="chip" data-qf-meal="' + m.k + '" aria-pressed="' + (m.k === meal ? "true" : "false") + '">' +
          esc(m.label) + "</button>";
      }).join("") + "</div>" +
      (pre.length ? '<p class="small qf-pre">上次這個餐別勾過的打勾了，按下面加入就好。</p>' : "") +
      '<div class="qf-list">' + ordered.map(function (d, i) {
        var amt = d.unit === "serving" ? "1 份" : fmt(d.grams) + " g";
        return '<label class="qf-item">' +
          '<input type="checkbox" data-qf="' + i + '"' + (pre.indexOf(d.name) >= 0 ? " checked" : "") + ' />' +
          '<span class="qf-name">' + esc(d.name) + "</span>" +
          '<span class="qf-amt">' + amt + "</span>" +
          '<span class="qf-kcal">' + fmt(d.kcal) + " kcal</span>" +
        "</label>";
      }).join("") + "</div>" +
      '<button class="btn" data-qf-add="1" style="width:100%">加入選取的</button>' +
      '<button class="mini-btn" data-qf-cancel="1" style="width:100%;margin-top:8px">先不補，回上一頁</button>' +
    "</div>";
  }
  function exVsEatCard(days) {
    var on = { n: 0, kcal: 0, p: 0, burn: 0 };
    var off = { n: 0, kcal: 0, p: 0 };
    var perDay = [];
    var skipped = [];                               // 有動但整天沒記飲食：最容易被平均掉的黑數
    days.forEach(function (d) {
      if (d.future) return;
      var acts = state.activity[d.key] || [];
      var burn = acts.reduce(function (s2, x) { return s2 + (Number(x.kcal) || 0); }, 0);
      if (d.kcal <= 0) {                            // 沒記飲食的日子不能進平均，但「有動」要留下來
        if (acts.length) skipped.push({ key: d.key, wd: d.wd, burn: burn });
        return;
      }
      var g = acts.length ? on : off;
      g.n++;
      g.kcal += d.kcal;
      g.p += d.protein || 0;
      if (acts.length) on.burn += burn;
      perDay.push({ key: d.key, kcal: d.kcal, burn: burn, acts: acts.length, wd: d.wd });
    });
    var enough = on.n >= 2 && off.n >= 2;           // 兩邊各至少 2 天，平均才有意義
    if (!enough && !skipped.length) return "";
    var avgPart;
    if (enough) {
      var ea = on.kcal / on.n, er = off.kcal / off.n;
      var diff = ea - er;
      var eburn = on.burn / on.n;
      var ep = on.p / on.n, ep2 = off.p / off.n;
      var verdict;
      if (Math.abs(diff) <= 50) {
        verdict = "兩組差不多（差 " + fmt(Math.abs(diff)) + " kcal），運動沒有讓你多吃。";
      } else if (diff > 0) {
        var share = eburn > 0 ? Math.round(diff / eburn * 100) : null;
        if (share != null && share >= 100) {
          verdict = "有動的那天多吃 " + fmt(diff) + " kcal，比那天運動消耗的 " + fmt(eburn) + " kcal 還多。";
        } else if (share != null && share >= 80) {
          verdict = "有動的那天多吃 " + fmt(diff) + " kcal，大約是那天運動消耗的 " + share +
            "%——消耗的幾乎被吃回來了。";
        } else if (share != null) {
          verdict = "有動的那天多吃 " + fmt(diff) + " kcal，約抵掉運動消耗的 " + share + "%。";
        } else {
          verdict = "有動的那天多吃 " + fmt(diff) + " kcal。";
        }
      } else {
        verdict = "有動的那天反而吃少 " + fmt(Math.abs(diff)) + " kcal。";
      }
      avgPart =
        '<p class="card-sub">只算有記飲食的日子：有動 ' + on.n + " 天、沒動 " + off.n +
          " 天；不是判分，是看運動有沒有被吃回來</p>" +
        '<div class="field"><span>有運動</span><span style="font-weight:600">平均 ' + fmt(ea) + " kcal" +
          '<span class="tiny">（蛋白 ' + fmt(ep, 0) + " g · 平均消耗 " + fmt(eburn) + " kcal）</span></span></div>" +
        '<div class="field"><span>沒運動</span><span style="font-weight:600">平均 ' + fmt(er) + " kcal" +
          '<span class="tiny">（蛋白 ' + fmt(ep2, 0) + " g）</span></span></div>" +
        '<p class="verdict">' + esc(verdict) + "</p>";
    } else {
      avgPart = '<p class="card-sub">只算有記飲食的日子：有動 ' + on.n + " 天、沒動 " + off.n +
        " 天；兩邊各滿 2 天才做平均，先看下面的漏記。</p>";
    }
    var skipPart = "";
    if (skipped.length) {
      var show = skipped.slice().reverse().slice(0, 6);
      var more = skipped.length > show.length ? " 等 " + skipped.length + " 天" : "";
      skipPart = '<p class="small vs-skip">另有 ' + skipped.length + " 天有動但整天沒記飲食（" +
        show.map(function (d) {
          return '<button class="vs-day" data-day="' + d.key + '" data-qfill="1">' + d.key.slice(5).replace("-", "/") + " 週" + d.wd + "</button>";
        }).join("、") + more + "），沒有算進上面的平均。點日期可以直接補記。</p>";
    }
    var dayPart = "";
    if (enough) {
      var goalK = Number((state.goals || {}).kcal) || 0;
      var open = !!state.exVsOpen;
      var head = '<button class="vs-toggle" data-ex-vs="1" aria-expanded="' + (open ? "true" : "false") + '">' +
        (open ? "收起逐日" : "看逐日：哪幾天被吃回來（" + perDay.length + " 天）") + "</button>";
      if (open) {
        var rows = perDay.slice().sort(function (a, b) { return a.key < b.key ? 1 : -1; }).map(function (d) {
          // 淨差 = 吃了多少 −（目標 + 運動消耗）；負的代表當天還有赤字
          var net = goalK ? d.kcal - goalK - d.burn : null;
          var tone = net == null ? "" : (net > 0 ? " over" : " under");
          return '<div class="vs-row' + tone + '">' +
            '<button class="vs-day" data-day="' + d.key + '">' + d.key.slice(5).replace("-", "/") + " 週" + d.wd + "</button>" +
            '<span class="vs-num">' + fmt(d.kcal) + "</span>" +
            '<span class="vs-sub">' + (d.acts ? "動 " + fmt(d.burn) : "沒動") + "</span>" +
            '<span class="vs-net">' + (net == null ? "—" : (net > 0 ? "+" : "") + fmt(net)) + "</span>" +
          "</div>";
        }).join("");
        dayPart = head + '<div class="vs-list">' + rows + "</div>" +
          '<p class="small" style="margin-top:6px">右欄 = 吃了 −（目標 ' + fmt(goalK) + ' + 運動消耗）：負的代表那天還有赤字，正的代表吃超過了。點日期跳到那天。</p>';
      } else {
        dayPart = head;
      }
    }
    return '<div class="card">' +
      '<p class="card-title">有運動的那天，吃得多還是少</p>' +
      avgPart + skipPart + dayPart +
    "</div>";
  }

  // ---------------------------------------------------------------- 檢驗數值（只記錄＋趨勢，不做判讀）
  var LAB_FIELDS = [
    { k: "fpg", label: "空腹血糖", unit: "mg/dL", dec: 0, lo: 70, hi: 99, male: null, note: "參考 70–99；糖尿病前期 100–125，126 以上要回診確認" },
    { k: "hba1c", label: "HbA1c", unit: "%", dec: 1, lo: 4.0, hi: 5.6, male: null, note: "參考 4.0–5.6；5.7–6.4 屬前期範圍" },
    { k: "creat", label: "肌酸酐", unit: "mg/dL", dec: 2, lo: 0.6, hi: 1.3, femaleLo: 0.5, femaleHi: 1.1, note: "參考值依性別與檢驗所而異" },
    { k: "egfr", label: "eGFR", unit: "mL/min/1.73m²", dec: 0, lo: 60, hi: null, note: "≥60 為常用參考下限；越低越要與醫師討論" },
    { k: "ua", label: "尿酸", unit: "mg/dL", dec: 1, lo: 3.4, hi: 7.0, femaleLo: 2.4, femaleHi: 6.0, note: "參考值依性別而異" }
  ];
  function labRange(f) {
    var female = state.profile.sex === "female";
    return { lo: female && f.femaleLo != null ? f.femaleLo : f.lo, hi: female && f.femaleHi != null ? f.femaleHi : f.hi, female: female };
  }
  function labState(f, v) {
    if (v == null) return "none";
    var r = labRange(f);
    if (r.lo != null && v < r.lo) return "low";
    if (r.hi != null && v > r.hi) return "high";
    return "in";
  }
  function labRangeText(f) {
    var r = labRange(f);
    if (r.hi == null) return "參考 ≥" + r.lo;
    return "參考 " + fmt(r.lo, f.dec) + "–" + fmt(r.hi, f.dec);
  }
  function labSpark(vals, color) {
    if (!vals || vals.length < 2) return "";
    var w = 104, h = 26;
    var min = Math.min.apply(null, vals), max = Math.max.apply(null, vals);
    if (max - min < 1e-6) { min -= 1; max += 1; }
    var pts = vals.map(function (v, i) {
      var x = (vals.length === 1 ? 0 : i / (vals.length - 1) * w).toFixed(1);
      var y = (h - 3 - (v - min) / (max - min) * (h - 6)).toFixed(1);
      return x + "," + y;
    });
    return '<svg class="lab-spark" viewBox="0 0 ' + w + " " + h + '" preserveAspectRatio="none">' +
      '<polyline points="' + pts.join(" ") + '" fill="none" stroke="' + color +
      '" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }
  function labWindowText(w) {
    var bits = [];
    bits.push(w.n ? w.n + " 天有飲食紀錄" : "沒有飲食紀錄");
    if (w.kcal) bits.push("平均 " + fmt(w.kcal) + " kcal／日");
    if (w.p) bits.push("蛋白 " + fmt(w.p, 0) + " g · 碳水 " + fmt(w.c, 0) + " g · 糖 " + fmt(w.s, 0) + " g");
    if (w.wFrom != null && w.wTo != null) {
      var d = w.wTo - w.wFrom;
      bits.push("體重 " + fmt(w.wFrom, 1) + " → " + fmt(w.wTo, 1) +
        (Math.abs(d) < 0.05 ? "（沒變）" : "（" + (d > 0 ? "＋" : "−") + fmt(Math.abs(d), 1) + " kg）"));
    }
    if (w.actMin) bits.push("運動 " + fmt(w.actMin) + " 分鐘");
    return bits.join(" · ");
  }
  // 報表用：最近 N 筆檢驗（含參考區間狀態）與每筆的檢驗前 30 天摘要
  function labReportRows(limit) {
    var keys = labKeys();
    var use = keys.slice().reverse().slice(0, limit || 8).reverse();
    return use.map(function (k) {
      var v = state.labs[k] || {};
      var cells = LAB_FIELDS.map(function (f) {
        var x = Number(v[f.k]);
        if (!(x > 0)) return { text: "—", out: false };
        return { text: fmt(x, f.dec), out: labState(f, x) !== "in" };
      });
      return { key: k, cells: cells, w: labWindow(k) };
    });
  }
  function labReportNote(rows) {
    if (!rows.length) return "還沒有檢驗紀錄；在「身體資料」頁記一筆，下次列印就會出現在這裡。";
    return "＊＝超出常用參考區間（空腹血糖 70–99、HbA1c 4.0–5.6、eGFR ≥60、肌酸酐與尿酸依性別）。" +
      "上面第 4 句只做「跟上次比、有沒有超出參考」的整理，不做診斷；怎麼解讀請帶回診給醫師。";
  }

  function visitCard() {
    var nv = state.profile.nextVisit || "";
    var d = nextVisitDays();
    var tail = nv
      ? (d === null ? "" : d < 0 ? "（已過 " + Math.abs(d) + " 天，回診後記得改日期）"
          : d === 0 ? "（就是今天）" : "（還有 " + d + " 天）")
      : "填了之後，回診前一週今日頁會提醒：先量體重、報表先印好。";
    return '<div class="card">' +
      '<p class="card-title">下次回診</p>' +
      '<div class="field"><label>日期</label>' +
        '<input id="visit-date" type="date" value="' + esc(nv) + '"></div>' +
      '<p class="small" style="margin:6px 0 0;line-height:1.6">' + esc(tail) +
        '　回診報表會帶這 30 天的熱量、體重與檢驗數值（統計頁最下方那張 A4）。</p>' +
    "</div>";
  }

  // ---------------------------------------------------------------- 檢驗歷史趨勢圖
  function labTrendSvg(f, pts) {
    var W = 340, H = 140, L = 38, R = 10, T = 12, B = 22;
    var t0 = pts[0].t, t1 = pts[pts.length - 1].t;
    if (t1 === t0) { t0 -= 86400000; t1 += 86400000; }
    var r = labRange(f);
    var vs = pts.map(function (p) { return p.v; });
    var lows = vs.slice(), highs = vs.slice();
    if (r.lo != null) lows.push(r.lo);
    if (r.hi != null) highs.push(r.hi);
    var minv = Math.min.apply(null, lows), maxv = Math.max.apply(null, highs);
    if (maxv - minv < 1e-9) { minv -= 1; maxv += 1; }
    var pad = (maxv - minv) * 0.18;
    minv -= pad; maxv += pad;
    var X = function (t) { return L + (t - t0) / (t1 - t0) * (W - L - R); };
    var Y = function (v) { return T + (maxv - v) / (maxv - minv) * (H - T - B); };
    var bandTop = (r.hi != null) ? Y(r.hi) : T;
    var bandBot = (r.lo != null) ? Y(r.lo) : (H - B);
    if (bandBot < bandTop) { var tmp = bandTop; bandTop = bandBot; bandBot = tmp; }
    var s = '<svg class="lt-svg" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + esc(f.label) + ' 歷史趨勢">';
    s += '<rect x="' + L + '" y="' + bandTop.toFixed(1) + '" width="' + (W - L - R) +
      '" height="' + Math.max(2, bandBot - bandTop).toFixed(1) + '" fill="#e9f4ee"/>';
    [[r.hi, "高"], [r.lo, "低"]].forEach(function (pair) {
      var v = pair[0];
      if (v == null) return;
      var y = Y(v).toFixed(1);
      s += '<line x1="' + L + '" y1="' + y + '" x2="' + (W - R) + '" y2="' + y +
        '" stroke="#b9dccc" stroke-dasharray="3 3" stroke-width="1"/>';
    });
    s += '<line x1="' + L + '" y1="' + (H - B) + '" x2="' + (W - R) + '" y2="' + (H - B) + '" stroke="#e6ece8" stroke-width="1"/>';
    var poly = pts.map(function (p) { return X(p.t).toFixed(1) + "," + Y(p.v).toFixed(1); }).join(" ");
    s += '<polyline points="' + poly + '" fill="none" stroke="#0f7b5f" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>';
    pts.forEach(function (p, i) {
      var out = labState(f, p.v) !== "in";
      var isLast = i === pts.length - 1;
      s += '<circle cx="' + X(p.t).toFixed(1) + '" cy="' + Y(p.v).toFixed(1) + '" r="' + (isLast ? 4 : 3) +
        '" fill="' + (out ? "#d98324" : "#0f7b5f") + '" stroke="#fff" stroke-width="1.4" data-lbpt="' + esc(p.key) + '"><title>' +
        esc(p.key.slice(5).replace("-", "/")) + "　" + fmt(p.v, f.dec) + " " + esc(f.unit) + "</title></circle>";
    });
    // y 軸：參考上限／下限
    var yLab = function (v, txt) {
      if (v == null) return "";
      return '<text x="' + (L - 5) + '" y="' + (Y(v) + 3).toFixed(1) + '" text-anchor="end" class="lt-t">' + txt + "</text>";
    };
    s += yLab(r.hi != null ? r.hi : null, r.hi != null ? fmt(r.hi, f.dec) : "");
    s += yLab(r.lo != null ? r.lo : null, r.lo != null ? fmt(r.lo, f.dec) : "");
    // x 軸：首末日期；點多一點時夾中間
    var dateLab = function (t, anchor) {
      var dt = new Date(t);
      return '<text x="' + X(t).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="' + anchor + '" class="lt-t">' +
        (dt.getMonth() + 1) + "/" + dt.getDate() + "</text>";
    };
    s += dateLab(pts[0].t, "start");
    if (pts.length > 1) s += dateLab(pts[pts.length - 1].t, "end");
    // 最新一筆的數字標在點旁
    var lastP = pts[pts.length - 1];
    var anchor = X(lastP.t) > W - 60 ? "end" : "start";
    s += '<text x="' + (X(lastP.t) + (anchor === "end" ? -7 : 7)).toFixed(1) + '" y="' + (Y(lastP.v) - 7).toFixed(1) +
      '" text-anchor="' + anchor + '" class="lt-t lt-num">' + fmt(lastP.v, f.dec) + "</text>";
    s += "</svg>";
    return s;
  }
  function labTrendCard() {
    var blocks = LAB_FIELDS.map(function (f) {
      var all = labKeysWith(f.k);
      if (all.length < 2) return null;
      var use = all.slice(-12);
      var pts = use.map(function (k) {
        return { key: k, v: Number(state.labs[k][f.k]), t: new Date(k + "T12:00:00").getTime() };
      });
      var first = pts[0], last = pts[pts.length - 1];
      var d = last.v - first.v;
      var span = Math.round((last.t - first.t) / 86400000);
      var outN = pts.filter(function (p) { return labState(f, p.v) !== "in"; }).length;
      var st = labState(f, last.v);
      var badge = st === "in" ? "在範圍" : st === "high" ? "偏高" : "偏低";
      return '<div class="lt">' +
        '<div class="lt-head"><span class="lt-name">' + esc(f.label) + '</span>' +
          '<span class="lt-unit">' + esc(f.unit) + "</span>" +
          '<span class="lt-badge' + (st === "in" ? "" : " out") + '">' + badge + "</span>" +
          '<span class="lt-now' + (st === "in" ? "" : " out") + '">' + fmt(last.v, f.dec) + "</span></div>" +
        '<p class="lt-meta">' + fmt(first.v, f.dec) + " → " + fmt(last.v, f.dec) +
          "（" + (Math.abs(d) < 1e-9 ? "沒變" : (d > 0 ? "＋" : "−") + fmt(Math.abs(d), f.dec)) + "，" + span + " 天）" +
          " · " + pts.length + " 筆" + (outN ? "，其中 " + outN + " 筆超出參考" : "，都在參考內") +
          (all.length > 12 ? "（只畫最近 12 筆）" : "") + "</p>" +
        labTrendSvg(f, pts) +
      "</div>";
    }).filter(Boolean);
    if (!blocks.length) {
      var n = labKeys().length;
      if (!n) return "";
      return '<div class="card" id="lab-trend">' +
        '<p class="card-title">檢驗歷史趨勢</p>' +
        '<p class="small" style="margin:0;line-height:1.6">目前只有 1 筆檢驗（' +
          esc(labKeys()[0].slice(5).replace("-", "/")) + '）。同一個項目記到第 2 筆，就會出現上面這種趨勢線。</p>' +
      "</div>";
    }
    return '<div class="card" id="lab-trend">' +
      '<p class="card-title">檢驗歷史趨勢</p>' +
      '<p class="card-sub">每一筆檢驗畫成一條線：綠底是常用參考區間，橘點是超出參考的那幾筆。點圓點可以看到日期與數值；桌機滑過去也會顯示。</p>' +
      '<div class="lt-grid">' + blocks.join("") + "</div>" +
      '<p class="small" style="margin-top:10px">同一個項目要記到 2 筆以上才畫得出來；只有 1 筆的項目留在上面「最新一筆」那區。數值怎麼解讀請帶回診給醫師。</p>' +
    "</div>";
  }

  // v126：檢驗數值也給「一句結論」——這次幾項超標、比上次往哪走、回診可以問什麼
  // 方向（好＝越低越好／越高越好）寫在這裡，用來判斷「變好」還是「變差」，不是用來下醫囑
  var LAB_GOOD = { fpg: "low", hba1c: "low", creat: "low", egfr: "high", ua: "low" };
  function labVerdictData() {
    var keys = labKeys();
    if (!keys.length) return null;
    var lastKey = keys[keys.length - 1], prevKey = keys.length > 1 ? keys[keys.length - 2] : null;
    var cur = state.labs[lastKey] || {}, prv = prevKey ? (state.labs[prevKey] || {}) : {};
    var rows = [];
    LAB_FIELDS.forEach(function (f) {
      var v = Number(cur[f.k]);
      if (!v) return;
      var pv = Number(prv[f.k]) || null;
      var st = labState(f, v);
      var d = pv != null ? v - pv : null;
      var dir = LAB_GOOD[f.k] || "low";
      // 小到看不出來的變化不算「變好／變差」
      var eps = f.dec === 0 ? 0.5 : (f.dec === 1 ? 0.05 : 0.005);
      var move = d == null || Math.abs(d) < eps ? "" : ((dir === "low" ? d < 0 : d > 0) ? "better" : "worse");
      rows.push({ f: f, v: v, pv: pv, st: st, d: d, move: move });
    });
    if (!rows.length) return null;
    var out = rows.filter(function (r) { return r.st !== "in"; });
    var better = rows.filter(function (r) { return r.move === "better"; });
    var worse = rows.filter(function (r) { return r.move === "worse"; });
    var head = out.length
      ? "這次 " + rows.length + " 項有 " + out.length + " 項超出參考（" +
        out.map(function (r) { return r.f.label + " " + fmt(r.v, r.f.dec); }).join("、") + "）"
      : "這次 " + rows.length + " 項都在參考範圍內";
    var cmp = "";
    if (prevKey) {
      var seg = [];
      if (better.length) seg.push(better.length + " 項變好（" + better.map(function (r) { return r.f.label; }).join("、") + "）");
      if (worse.length) seg.push(worse.length + " 項變差（" + worse.map(function (r) { return r.f.label; }).join("、") + "）");
      cmp = seg.length ? "比上次（" + prevKey.slice(5).replace("-", "/") + "）：" + seg.join("、")
        : "比上次（" + prevKey.slice(5).replace("-", "/") + "）差不多";
    } else {
      cmp = "只有 1 筆，下一次抽血才比得出方向";
    }
    return { keys: keys, lastKey: lastKey, prevKey: prevKey, rows: rows, out: out, better: better, worse: worse, head: head, cmp: cmp };
  }
  function labVerdictCard() {
    var D = labVerdictData();
    if (!D) return "";
    var out = D.out, better = D.better, worse = D.worse, prevKey = D.prevKey, lastKey = D.lastKey;
    var bits = [D.cmp];
    var nv = nextVisitDays();
    if (nv != null) bits.push(nv >= 0 ? "距回診 " + nv + " 天" : "回診日已過 " + Math.abs(nv) + " 天");
    var tip;
    var worseOut = worse.filter(function (r) { return r.st !== "in"; });
    if (!prevKey) {
      tip = "這一筆是第 1 次紀錄。回診時把這頁給醫師看，順便問「下一次什麼時候抽血」。";
    } else if (worseOut.length) {
      tip = worseOut[0].f.label + "往上、而且已經超出參考（" + fmt(worseOut[0].pv, worseOut[0].f.dec) + " → " +
        fmt(worseOut[0].v, worseOut[0].f.dec) + "）：回診時直接問這一項要不要處理，不要自己停藥或加藥。";
    } else if (better.length && out.length) {
      tip = better[0].f.label + "往好的方向走（" + fmt(better[0].pv, better[0].f.dec) + " → " +
        fmt(better[0].v, better[0].f.dec) + "），但還在參考外的項目照原訂時間追蹤；方向對就繼續現在的吃法。";
    } else if (!out.length) {
      tip = "全部在範圍內：不用為數字改吃法，維持現在這樣，下次照原訂時間抽血就好。";
    } else {
      tip = "超出參考的項目跟上次差不多：先看「檢驗對體重」那區的飲食紀錄，回診時一起帶去。";
    }
    return '<div class="card pl-card" id="lab-verdict">' +
      '<p class="card-title">這次檢驗怎麼看</p>' +
      '<p class="pl-big">' + esc(D.head) + "</p>" +
      '<p class="pl-sub">' + esc(bits.join(" · ")) + "</p>" +
      '<p class="pl-tip">' + esc(tip) + "</p>" +
      '<p class="small" style="margin:8px 0 0">' + esc(lastKey.slice(5).replace("-", "/")) +
        " 抽血 · 參考值依性別與檢驗所而異，數值怎麼解讀請帶回診給醫師。</p>" +
    "</div>";
  }
  function labsCard() {
    var keys = labKeys();
    var latest = keys.length ? keys[keys.length - 1] : null;
    var prev = keys.length > 1 ? keys[keys.length - 2] : null;
    var p = state.profile;

    var form =
      '<div class="lab-form">' +
        '<div class="field"><label>日期</label>' +
          '<input id="lab-date" type="date" max="' + todayKey() + '" value="' + todayKey() + '"></div>' +
        '<div class="lab-grid">' +
        LAB_FIELDS.map(function (f) {
          var cur = (state.labs[todayKey()] || {})[f.k];
          return '<label class="lab-cell"><span>' + esc(f.label) + '</span>' +
            '<input id="lab-' + f.k + '" type="number" step="' + (f.dec ? "0.1" : "1") +
              '" inputmode="decimal" placeholder="' + labRangeText(f).replace("參考 ", "") + '"' +
              ' value="' + (cur == null ? "" : cur) + '">' +
            '<small>' + esc(f.unit) + "<br>" + esc(labRangeText(f)) + "</small></label>";
        }).join("") +
        "</div>" +
        '<button class="btn" id="lab-save" style="margin-top:10px">記一筆（留空的項目不記）</button>' +
      "</div>";

    var latestRows = latest ? LAB_FIELDS.map(function (f) {
      var v = Number((state.labs[latest] || {})[f.k]) || null;
      if (v == null) return "";
      var pv = prev ? Number((state.labs[prev] || {})[f.k]) || null : null;
      var st = labState(f, v);
      var delta = pv != null ? v - pv : null;
      var all = keys.map(function (k) { return Number((state.labs[k] || {})[f.k]) || null; }).filter(function (x) { return x != null; });
      return '<div class="lab-row">' +
        '<span class="lab-name">' + esc(f.label) + "</span>" +
        '<span class="lab-val' + (st === "in" ? "" : " out") + '">' + fmt(v, f.dec) +
          '<small>' + esc(f.unit) + "</small></span>" +
        '<span class="lab-delta">' + (delta == null ? "—"
          : (Math.abs(delta) < 1e-9 ? "＝" : (delta > 0 ? "▲ +" : "▼ −") + fmt(Math.abs(delta), f.dec))) + "</span>" +
        labSpark(all, st === "in" ? "#0f7b5f" : "#d98324") +
      "</div>";
    }).join("") : "";

    var history = keys.slice().reverse().slice(0, 6).map(function (k) {
      var v = state.labs[k] || {};
      var vals = LAB_FIELDS.map(function (f) {
        var x = Number(v[f.k]) || null;
        return x == null ? "" : esc(f.label) + " " + fmt(x, f.dec);
      }).filter(Boolean).join(" · ");
      var w = labWindow(k);
      return '<details class="lab-hist">' +
        '<summary><b>' + esc(k.slice(5).replace("-", "/")) + "</b><span>" + vals + "</span>" +
          '<button class="icon-btn" data-lab-del="' + k + '" aria-label="刪除">✕</button></summary>' +
        '<p class="small">' + esc(k.slice(5).replace("-", "/")) + " 檢驗前 30 天（" +
          esc(w.start.slice(5).replace("-", "/")) + "–" + esc(w.end.slice(5).replace("-", "/")) + "）：" +
          esc(labWindowText(w)) + "</p>" +
        '<p class="small">只列紀錄事實，不做因果推論；數值怎麼解讀請帶回診給醫師。</p>' +
      "</details>";
    }).join("");

    return '<div class="card" id="lab-card">' +
      '<p class="card-title">檢驗數值</p>' +
      '<p class="card-sub">把每次數字跟上次、跟「檢驗前 30 天吃了什麼」排在一起；怎麼解讀以醫師為準，這裡不做診斷。參考區間為常用值，實際以你的檢驗報告為準。</p>' +
      form +
      (keys.length ? '<div class="lab-now"><p class="small" style="margin:12px 0 6px">最新一筆 ' +
        esc(latest.slice(5).replace("-", "/")) + (prev ? "（▲▼ 對比 " + esc(prev.slice(5).replace("-", "/")) + "）" : "（還沒有上一筆可比）") +
        "</p>" + latestRows + "</div>" : "") +
      (keys.length ? '<div class="lab-history">' + history + "</div>" : "") +
      '<p class="small" style="margin-top:10px">檢驗日期與數值存在這台手機（' + LAB_KEY + "），不會上傳。數值異常請回診，App 不做診斷。</p>" +
    "</div>";
  }

  // ---------------------------------------------------------------- 檢驗 × 體重 對照（雙軸）
  function labKeysWith(k) {
    return Object.keys(state.labs).filter(function (d) {
      var v = Number((state.labs[d] || {})[k]);
      return v > 0;
    }).sort();
  }
  function labKeysRecent(k, maxDays) {      // 只看近一年，太久以前的檢驗不畫進來
    var all = labKeysWith(k);
    if (!all.length) return all;
    var cut = todayKey(new Date(Date.now() - (maxDays || 365) * 86400000));
    var r = all.filter(function (d) { return d >= cut; });
    return r.length ? r : all.slice(-1);
  }
  function labPickKey() {
    var avail = LAB_FIELDS.filter(function (f) { return labKeysWith(f.k).length; });
    if (!avail.length) return null;
    if (state.labPick && avail.some(function (f) { return f.k === state.labPick; })) return state.labPick;
    var pref = ["hba1c", "fpg", "egfr", "creat", "ua"];
    for (var i = 0; i < pref.length; i++) {
      if (avail.some(function (f) { return f.k === pref[i]; })) return pref[i];
    }
    return avail[0].k;
  }
  function weightNear(key, days) {          // 檢驗日附近量的體重（先往前找，找不到往後找）
    days = days || 21;
    var base = new Date(key + "T12:00:00").getTime(), best = null, bestD = 1e12;
    Object.keys(state.weight).forEach(function (k) {
      var kg = Number(state.weight[k]);
      if (!(kg > 0)) return;
      var d = Math.abs(new Date(k + "T12:00:00").getTime() - base) / 86400000;
      if (d > days) return;
      var score = d + (k <= key ? 0 : 0.5);   // 同距離優先取檢驗日之前
      if (score < bestD) { bestD = score; best = { key: k, kg: kg, d: d, before: k <= key }; }
    });
    return best;
  }
  function labDualSvg(f) {
    var all = labKeysRecent(f.k);
    if (!all.length) return "";
    var labPts = all.slice(-5).map(function (k) {
      return { key: k, v: Number(state.labs[k][f.k]), t: new Date(k + "T12:00:00").getTime() };
    });
    var t0 = labPts[0].t, tk = todayKey();
    var tEnd = new Date(tk + "T12:00:00").getTime();
    var t1 = Math.max(tEnd, labPts[labPts.length - 1].t);
    var wpts = Object.keys(state.weight).filter(function (k) {
      var kg = Number(state.weight[k]);
      if (!(kg > 0)) return false;
      var t = new Date(k + "T12:00:00").getTime();
      return t >= t0 - 7 * 86400000 && t <= t1;
    }).sort().map(function (k) {
      return { key: k, kg: Number(state.weight[k]), t: new Date(k + "T12:00:00").getTime() };
    });
    var W = 320, H = 168, padL = 30, padR = 38, padT = 14, padB = 22;
    var span = Math.max(1, t1 - t0);
    function X(t) { return padL + (t - t0) / span * (W - padL - padR); }
    // 左軸：體重
    var kgs = wpts.map(function (p) { return p.kg; });
    var kLo, kHi;
    if (kgs.length) {
      kLo = Math.min.apply(null, kgs); kHi = Math.max.apply(null, kgs);
    } else {
      var near = weightNear(labPts[0].key) || currentBodyWeight();
      var base = near ? near.kg : 80;
      kLo = base - 2; kHi = base + 2;
    }
    if (kHi - kLo < 1.2) { var m0 = (kHi + kLo) / 2; kLo = m0 - 0.7; kHi = m0 + 0.7; }
    kLo -= 0.4; kHi += 0.4;
    function YK(v) { return padT + (kHi - v) / (kHi - kLo) * (H - padT - padB); }
    // 右軸：檢驗值
    var vs = labPts.map(function (p) { return p.v; });
    var vLo = Math.min.apply(null, vs), vHi = Math.max.apply(null, vs);
    var minSpan = f.dec ? 0.6 : 6;
    if (vHi - vLo < minSpan) { var m1 = (vHi + vLo) / 2; vLo = m1 - minSpan / 2; vHi = m1 + minSpan / 2; }
    var pd = (vHi - vLo) * 0.14; vLo -= pd; vHi += pd;
    function YV(v) { return padT + (vHi - v) / (vHi - vLo) * (H - padT - padB); }
    // 左軸三格
    var grid = "";
    [kHi - 0.4, (kHi + kLo) / 2, kLo + 0.4].forEach(function (v) {
      var y = YK(v).toFixed(1);
      grid += '<line x1="' + padL + '" y1="' + y + '" x2="' + (W - padR) + '" y2="' + y +
        '" stroke="#ececec" stroke-width="1"/>' +
        '<text x="' + (padL - 4) + '" y="' + (+y + 3.4) + '" font-size="9" fill="#8a938e" text-anchor="end">' + fmt(v, 1) + "</text>";
    });
    // 右軸刻度（不畫格線，只畫刻度與數字）
    var ticks = "";
    [vHi, (vHi + vLo) / 2, vLo].forEach(function (v) {
      var y = YV(v).toFixed(1);
      ticks += '<text x="' + W + '" y="' + (+y + 3.4) + '" font-size="9" fill="#b57a3c" text-anchor="end">' + fmt(v, f.dec) + "</text>";
    });
    // 體重線
    var wPath = "";
    if (wpts.length >= 2) {
      var d = wpts.map(function (p, i) {
        return (i ? "L" : "M") + X(p.t).toFixed(1) + " " + YK(p.kg).toFixed(1);
      }).join(" ");
      var area = d + " L" + X(wpts[wpts.length - 1].t).toFixed(1) + " " + (H - padB) + " L" +
        X(wpts[0].t).toFixed(1) + " " + (H - padB) + " Z";
      wPath = '<path d="' + area + '" fill="#0f7b5f" fill-opacity="0.06"/>' +
        '<path d="' + d + '" fill="none" stroke="#0f7b5f" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>';
    }
    // 檢驗點（橘）
    var labLine = labPts.length >= 2 ? '<path d="' + labPts.map(function (p, i) {
      return (i ? "L" : "M") + X(p.t).toFixed(1) + " " + YV(p.v).toFixed(1);
    }).join(" ") + '" fill="none" stroke="#d98324" stroke-width="1.6" stroke-dasharray="4 3"/>' : "";
    var dots = labPts.map(function (p, i) {
      var cx = X(p.t), cy = YV(p.v);
      var last = i === labPts.length - 1;
      var lx = last ? cx - 8 : cx + 8;
      var anchor = last ? "end" : "start";
      var ty = cy + 3.6;
      if (last && cy > H - padB - 14) ty = cy - 7;      // 貼底就往上擺
      return '<circle cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="3.8" fill="#d98324" stroke="#fff" stroke-width="1.2">' +
        "<title>" + esc(p.key.slice(5).replace("-", "/")) + " " + fmt(p.v, f.dec) + " " + esc(f.unit) + "</title></circle>" +
        '<text x="' + lx.toFixed(1) + '" y="' + ty.toFixed(1) + '" font-size="10" font-weight="700" fill="#a8651c" text-anchor="' +
        anchor + '" paint-order="stroke" stroke="#fff" stroke-width="3" stroke-linejoin="round">' +
        fmt(p.v, f.dec) + "</text>";
    }).join("");
    var xlab = '<text x="' + padL + '" y="' + (H - 5) + '" font-size="9" fill="#8a938e">' +
        labPts[0].key.slice(5).replace("-", "/") + "</text>" +
      '<text x="' + (W - padR) + '" y="' + (H - 5) + '" font-size="9" fill="#8a938e" text-anchor="end">' +
        (wpts.length ? wpts[wpts.length - 1].key : tk).slice(5).replace("-", "/") + "</text>";
    var unitTag = '<text x="' + padL + '" y="' + (padT - 4) + '" font-size="8.5" fill="#0f7b5f">kg</text>' +
      '<text x="' + (W - padR - 2) + '" y="' + (padT - 4) + '" font-size="8.5" fill="#a8651c" text-anchor="end">' +
      esc(f.unit) + "</text>";
    return '<svg class="trend-svg" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="檢驗與體重對照">' +
      grid + ticks + wPath + labLine + dots + xlab + unitTag + "</svg>";
  }
  function labDayKcal(k) {                 // 檢驗前 30 天，每一天的熱量（沒記就是 null）
    var out = [], base = new Date(k + "T12:00:00").getTime();
    var byDay = {};
    state.entries.forEach(function (e) {
      var d = e.date;
      if (!d) return;
      byDay[d] = (byDay[d] || 0) + (Number(e.kcal) || 0);
    });
    for (var i = 29; i >= 0; i--) {
      var dk = todayKey(new Date(base - i * 86400000));
      out.push({ key: dk, kcal: byDay[dk] == null ? null : byDay[dk] });
    }
    return out;
  }
  function dayStripSvg(list) {             // 一天一根的迷你熱量條（通用）
    list = (list || []).filter(function (d) { return d && d.key; });
    if (!list.length) return "";
    var goal = Number(state.goals.kcal) || 0;
    var vals = list.map(function (d) { return d.kcal; }).filter(function (v) { return v != null; });
    if (!vals.length) return "";
    var top = Math.max.apply(null, vals.concat(goal ? [goal] : []));
    top = Math.max(top, 1) * 1.1;
    var n = list.length, W = 320, H = 52, padT = 3, padB = 6, gap = 1.6;
    var bw = Math.min((W - gap * (n - 1)) / n, 34), innerH = H - padT - padB;
    var offX = (W - (n * bw + gap * (n - 1))) / 2;         // 天數少時置中，不要拉成大方塊
    var bars = list.map(function (d, i) {
      var x = offX + i * (bw + gap);
      var track = '<rect x="' + x.toFixed(1) + '" y="' + padT + '" width="' + bw.toFixed(1) +
        '" height="' + innerH + '" rx="1.2" fill="#f0f2f1"/>';
      if (d.kcal == null) {
        return track + "<title>" + esc(d.key.slice(5).replace("-", "/")) +
          (d.future ? "：還沒到" : "：那天沒記") + "</title>";
      }
      var over = goal ? d.kcal > goal * 1.1 : false;
      var under = goal ? d.kcal < goal * 0.9 : false;
      var col = over ? "#d98324" : under ? "#8fb8cc" : "#0f7b5f";
      var h = Math.max(2, Math.min(innerH, d.kcal / top * innerH));
      return track + '<rect x="' + x.toFixed(1) + '" y="' + (padT + innerH - h).toFixed(1) + '" width="' + bw.toFixed(1) +
        '" height="' + h.toFixed(1) + '" rx="1.2" fill="' + col + '">' +
        "<title>" + esc(d.key.slice(5).replace("-", "/")) + "：" + fmt(d.kcal) + " kcal</title></rect>";
    }).join("");
    var goalLine = goal && goal <= top ? (function () {
      var y = (padT + innerH - Math.min(innerH, goal / top * innerH)).toFixed(1);
      return '<line x1="0" y1="' + y + '" x2="' + W + '" y2="' + y +
        '" stroke="#b06fc9" stroke-width="0.8" stroke-dasharray="3 3" stroke-opacity="0.75"/>';
    })() : "";
    return '<svg class="lab-days" viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none" role="img" aria-label="每日熱量">' +
      bars + goalLine + "</svg>";
  }
  function stripLegend() {
    var goal = Number(state.goals.kcal) || 0;
    return '<span class="lw-leg">每天一根 <i style="background:#0f7b5f"></i>±10% 內　' +
      '<i style="background:#d98324"></i>超過 10%　<i style="background:#8fb8cc"></i>低於 10%　' +
      '<i style="background:#f0f2f1"></i>沒記　紫線＝目標 ' + fmt(goal) + "</span>";
  }
  function weekdayBlk(list, headTxt) {     // 這些天，星期幾吃得多
    list = (list || []).filter(function (d) { return d && d.kcal != null && !d.future; });
    if (!list.length) return "";
    var goal = Number(state.goals.kcal) || 0;
    var order = [1, 2, 3, 4, 5, 6, 0], names = ["一", "二", "三", "四", "五", "六", "日"];
    var acc = order.map(function () { return { sum: 0, n: 0 }; });
    list.forEach(function (d) {
      var pos = order.indexOf(new Date(d.key + "T12:00:00").getDay());
      if (pos < 0) return;
      acc[pos].sum += d.kcal; acc[pos].n++;
    });
    var avgs = acc.map(function (a) { return a.n ? a.sum / a.n : null; });
    var got = avgs.filter(function (v) { return v != null; });
    if (!got.length) return "";
    var maxA = Math.max.apply(null, got), minA = Math.min.apply(null, got);
    var cells = avgs.map(function (v, i) {
      if (v == null) {
        return '<div class="lwd-c"><i>' + names[i] + '</i><span class="lwd-bar"><b style="height:0"></b></span>' +
          '<u style="color:#b3bbb7">—</u></div>';
      }
      var over = goal && v > goal * 1.1;
      var h = Math.max(10, Math.round(v / maxA * 100));
      return '<div class="lwd-c' + (v === maxA && got.length > 1 ? " hi" : "") + '"><i>' + names[i] + "</i>" +
        '<span class="lwd-bar"><b style="height:' + h + '%;background:' + (over ? "#d98324" : "#0f7b5f") + '"></b></span>' +
        "<u>" + fmt(v) + "</u></div>";
    }).join("");
    var hiIdx = avgs.indexOf(maxA), loIdx = avgs.indexOf(minA);
    var note = "最高 週" + names[hiIdx] + " 均 " + fmt(maxA) + " kcal" +
      (goal ? "（" + (maxA > goal ? "多 " : "少 ") + Math.abs(Math.round((maxA - goal) / goal * 100)) + "%）" : "");
    if (got.length > 1 && maxA - minA >= 120) note += "；最低 週" + names[loIdx] + " " + fmt(minA) + " kcal，差 " + fmt(maxA - minA);
    return '<span class="lw-leg" style="margin-top:6px">' + (headTxt || "這 30 天，星期幾吃得多") + "</span>" +
      '<div class="lwd">' + cells + "</div>" +
      '<span class="lw-ax" style="text-align:left;margin-top:2px">' + esc(note) + "</span>";
  }
  function labDayStripSvg(k) { return dayStripSvg(labDayKcal(k)); }
  function labWeekdayBlk(k) { return weekdayBlk(labDayKcal(k), "這 30 天，星期幾吃得多"); }

  function labVsWeightCard() {
    var f = LAB_FIELDS.filter(function (x) { return x.k === labPickKey(); })[0];
    if (!f) return "";
    var avail = LAB_FIELDS.filter(function (x) { return labKeysWith(x.k).length; });
    var keys = labKeysRecent(f.k);
    var gk = state.goals.kcal || 0;
    function winBar(k) {                    // 檢驗前 30 天吃了什麼（只算有紀錄的天）
      var w = labWindow(k);
      var range = w.start.slice(5).replace("-", "/") + "–" + w.end.slice(5).replace("-", "/");
      var head = '<span class="lw-h">檢驗前 30 天 · ' + range + "</span>";
      if (!w.n) {
        return '<tr class="lab-win"><td colspan="4"><div class="lw">' + head +
          '<span class="lw-i" style="color:var(--muted)">這 30 天沒有飲食紀錄</span>' +
          (w.actMin ? '<span class="lw-i">運動 <b>' + fmt(w.actMin) + "</b> 分鐘</span>" : "") + "</div></td></tr>";
      }
      var kcalTxt = "均 <b>" + fmt(w.kcal) + "</b> kcal／日";
      if (gk) {
        var dPct = Math.round((w.kcal - gk) / gk * 100);
        kcalTxt += '<span style="color:var(--muted)">（目標 ' + fmt(gk) + "・" +
          (Math.abs(dPct) < 1 ? "剛好" : (dPct > 0 ? "多 " : "少 ") + Math.abs(dPct) + "%") + "）</span>";
      }
      var items = [
        '<span class="lw-i"><b>' + w.n + "</b>/30 天有紀錄</span>",
        '<span class="lw-i">' + kcalTxt + "</span>",
        '<span class="lw-i">蛋白 <b>' + fmt(w.p, 0) + "</b> g · 糖 <b>" + fmt(w.s, 0) + "</b> g／日</span>",
        w.actMin ? '<span class="lw-i">運動 <b>' + fmt(w.actMin) + "</b> 分鐘</span>" : ""
      ].filter(Boolean).join("");
      var strip = labDayStripSvg(k);
      var days0 = labDayKcal(k);
      var axTxt = days0.length ? days0[0].key.slice(5).replace("-", "/") + "　…　" +
        days0[days0.length - 1].key.slice(5).replace("-", "/") : "";
      return '<tr class="lab-win"><td colspan="4"><div class="lw">' + head + items +
        (strip ? '<div class="lw-chart">' + strip + "</div>" +
          '<span class="lw-ax">' + axTxt + "</span>" +
          stripLegend() : "") +
        (strip ? labWeekdayBlk(k) : "") +
        "</div></td></tr>";
    }
    var rows = keys.slice(-6).map(function (k, i, arr) {
      var v = Number(state.labs[k][f.k]);
      var w = weightNear(k);
      var prev = arr[i - 1];
      var wPrev = prev ? weightNear(prev) : null;
      var dw = w && wPrev ? w.kg - wPrev.kg : null;
      return '<tr class="lab-main"><td>' + k.slice(5).replace("-", "/") + "</td>" +
        '<td style="white-space:nowrap">' + fmt(v, f.dec) + '<span style="color:var(--muted);font-size:11px"> ' + esc(f.unit) + "</span></td>" +
        '<td>' + (w ? fmt(w.kg, 1) + '<span style="color:var(--muted);font-size:11px">' +
          (w.key === k ? "（當天）" : "（" + w.key.slice(5).replace("-", "/") + "）") + "</span>" : "—") + "</td>" +
        '<td style="color:' + (dw == null ? "var(--muted)" : dw < -0.05 ? "#0f7b5f" : dw > 0.05 ? "#c2521f" : "inherit") + '">' +
        (dw == null ? "—" : (Math.abs(dw) < 0.05 ? "±0.0" : (dw < 0 ? "−" : "＋") + fmt(Math.abs(dw), 1))) + "</td></tr>" +
        winBar(k);
    }).join("");
    var firstK = keys[0], lastK = keys[keys.length - 1];
    var vFirst = Number(state.labs[firstK][f.k]), vLast = Number(state.labs[lastK][f.k]);
    var dv = vLast - vFirst;
    var wF = weightNear(firstK), wL = weightNear(lastK);
    var dwAll = wF && wL ? wL.kg - wF.kg : null;
    var line1 = (firstK === lastK ? "只有一筆（" + firstK.slice(5).replace("-", "/") + "）："
      : firstK.slice(5).replace("-", "/") + " → " + lastK.slice(5).replace("-", "/") + "，共 " +
        (Math.round((new Date(lastK + "T12:00:00") - new Date(firstK + "T12:00:00")) / 86400000)) + " 天：") +
      esc(f.label) + " " + fmt(vFirst, f.dec) + (firstK === lastK ? "" : " → " + fmt(vLast, f.dec)) +
      "（" + (Math.abs(dv) < 1e-9 ? "沒變" : (dv < 0 ? "−" : "＋") + fmt(Math.abs(dv), f.dec)) + "）";
    var line2 = dwAll != null
      ? "體重 " + fmt(wF.kg, 1) + " → " + fmt(wL.kg, 1) + "（" +
        (Math.abs(dwAll) < 0.05 ? "沒變" : (dwAll < 0 ? "−" : "＋") + fmt(Math.abs(dwAll), 1)) + " kg）"
      : "";
    return '<div class="card" id="lab-dual">' +
      '<p class="card-title">檢驗 × 體重對照</p>' +
      '<p class="card-sub">同一段時間的體重（綠線・左軸 kg）和檢驗值（橘點・右軸）擺在一起看，回診時比較好講。圖只照你填的紀錄畫，不做判讀。</p>' +
      (avail.length > 1 ? '<div class="chips wrap" style="margin:8px 0 4px">' + avail.map(function (x) {
        return '<button class="chip" data-labpick="' + x.k + '" aria-pressed="' + (x.k === f.k ? "true" : "false") + '">' +
          esc(x.label) + "</button>";
      }).join("") + "</div>" : "") +
      '<div style="margin:6px 0 2px">' + labDualSvg(f) + "</div>" +
      '<p class="small" style="margin:6px 0 2px">' + line1 + "</p>" +
      '<p class="small" style="margin:0 0 10px">' + (line2 || "這次還沒有可以對照的體重紀錄") + "</p>" +
      '<table class="lab-dual-tb"><thead><tr><th>檢驗日</th><th>' + esc(f.label) + "</th><th>當時體重</th><th>距上次</th></tr></thead>" +
      "<tbody>" + rows + "</tbody></table>" +
      '<p class="small" style="margin:8px 0 0">體重取檢驗日附近 3 週內量的那一筆；「距上次」是這次與上一次檢驗之間的體重變化；灰底那行是檢驗前 30 天的平均攝取（只算有紀錄的天）。數值怎麼解讀請帶回診給醫師。</p>' +
    "</div>";
  }

  function currentBodyWeight() {
    var w = weightOf(todayKey());
    if (w) return { kg: w, from: "今天量的" };
    var ks = weightKeys();
    if (ks.length) {
      var k = ks[ks.length - 1];
      return { kg: Number(state.weight[k]), from: k.slice(5).replace("-", "/") + " 量的" };
    }
    if (Number(state.profile.weight) > 0) return { kg: Number(state.profile.weight), from: "設定填的" };
    return null;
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

  // ---------------------------------------------------------------- 料理（組合）
  // 內建 40 道在 data/dishes.json：每道 = 食材 × 克數，營養由 TFND 加總。
  // 「我的料理」是自己選食材＋克數組出來的，存在 localStorage，id 用負數。
  function loadDishes() {
    return fetch("data/dishes.json", { cache: "force-cache" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        var list = (d && d.dishes) || [];
        state.dishes = list.map(function (x) {
          x.numId = 900000 + Number(String(x.id).replace(/\D/g, "")) +
            (String(x.id).charAt(0) === "b" ? 50000 : 0);   // 品牌品項（b…）往前推，避免與 d101–d140 撞號
          x.builtin = true;
          return x;
        });
        state.dishMeta = (d && d.meta) || {};
      })
      .catch(function () { state.dishes = []; state.dishMeta = {}; });
  }
  function loadMyDishes() {
    try {
      var arr = JSON.parse(localStorage.getItem(DISH_KEY) || "[]");
      state.myDishes = Array.isArray(arr)
        ? arr.filter(function (d) { return d && d.name && Array.isArray(d.items) && d.items.length; })
        : [];
    } catch (e) { state.myDishes = []; }
    recalcMyDishes();
  }
  function recalcMyDishes() {
    state.myDishes.forEach(function (d) {
      var t = { kcal: 0, p: 0, f: 0, c: 0, grams: 0 };
      d.items.forEach(function (it) {
        t.kcal += Number(it.kcal) || 0; t.p += Number(it.p) || 0;
        t.f += Number(it.f) || 0; t.c += Number(it.c) || 0;
        t.grams += Number(it.g) || 0;
      });
      d.kcal = Math.round(t.kcal);
      d.p = Math.round(t.p * 10) / 10;
      d.f = Math.round(t.f * 10) / 10;
      d.c = Math.round(t.c * 10) / 10;
      d.grams = Math.round(t.grams);
      d.cat = "我的料理";
      d.source = "mine";
      d.sourceLabel = "我的組合";
      if (!d.serving) d.serving = "1 份（約 " + d.grams + " g）";
    });
  }
  // 現在屬於哪一餐（給「常用組合」排序用）
  function mealNowHour() {
    var d = new Date();
    var h = d.getHours() + d.getMinutes() / 60;
    if (h < 10.5) return "breakfast";
    if (h < 15) return "lunch";
    if (h < 21) return "dinner";
    return "snack";
  }
  function loadSets() {
    try {
      var arr = JSON.parse(localStorage.getItem(SET_KEY) || "[]");
      state.sets = Array.isArray(arr) ? arr.filter(function (x) {
        return x && x.name && Array.isArray(x.items) && x.items.length;
      }) : [];
    } catch (e) { state.sets = []; }
  }
  function saveSets() {
    try { localStorage.setItem(SET_KEY, JSON.stringify(state.sets)); }
    catch (e) { toast("儲存失敗，瀏覽器空間可能不足"); }
  }
  // 目前這一餐 → 存成常用組合
  // 把某一天的某一餐整份複製到正在看的這一天（同名同份量已存在就跳過）
  function copyMealFrom(fromKey, meal) {
    var target = viewDay();
    var src = entriesOf(fromKey).filter(function (e) { return e.meal === meal; });
    if (!src.length) { toast("那一天這一餐沒有紀錄"); return; }
    var today = entriesOf(target);
    var added = 0, ts = Date.now();
    src.forEach(function (e, i) {
      var dup = today.some(function (t2) {
        return t2.meal === meal && t2.name === e.name && Math.abs(t2.grams - e.grams) < 0.5;
      });
      if (dup) return;
      state.entries.push(cloneEntry(e, target, meal, ts + i));
      added++;
    });
    saveEntries();
    render();
    toast(added ? "已加入 " + mealLabel(meal) + " " + added + " 筆" : "這餐昨天記的今天已經有了");
  }

  function openSaveSetSheet(meal) {
    var items = entriesOf(viewDay()).filter(function (e) { return e.meal === meal; });
    if (!items.length) { toast("這一餐還沒有紀錄"); return; }
    var sub = totalsOf(items);
    var def = mealLabel(meal) + "組合";
    openSheetHtml(
      "<h2>存成常用組合</h2>" +
      '<p class="sub">' + mealLabel(meal) + " · " + items.length + " 項 · " + fmt(sub.kcal) + " kcal</p>" +
      '<div class="field" style="margin-bottom:10px"><label>組合名稱</label>' +
        '<input id="set-name" type="text" maxlength="20" value="' + esc(def) + '" /></div>' +
      '<details class="dish-items" open><summary>組合內容（' + items.length + " 項）</summary>" +
        items.map(function (e) {
          return '<div class="recipe-row"><span class="rr-name">' + esc(displayName(e.name)) + "</span>" +
            '<span class="rr-g">' + (e.unit === "serving" ? fmt(e.grams, 1) + " 份" : fmt(e.grams) + " g") + "</span>" +
            '<span class="rr-k">' + fmt(e.kcal) + " kcal</span></div>";
        }).join("") +
      "</details>" +
      '<button class="btn" id="set-save" style="margin-top:12px">儲存組合</button>' +
      '<button class="btn secondary" id="set-cancel" style="margin-top:8px">取消</button>'
    );
    var nameInput = $("#set-name");
    $("#set-save").addEventListener("click", function () {
      var nm = String(nameInput.value || "").trim() || def;
      state.sets.push({
        id: Date.now(), name: nm, meal: meal, ts: newTs(),
        items: items.map(function (e) {
          return {
            id: e.id, name: e.name, grams: e.grams, unit: e.unit || "g",
            kcal: e.kcal, p: e.p, f: e.f, c: e.c, na: !!e.na, dish: !!e.dish
          };
        })
      });
      saveSets();
      closeSheet();
      render();
      toast("已存成常用組合「" + nm + "」");
    });
    $("#set-cancel").addEventListener("click", closeSheet);
  }
  // 套用組合：整組加進今天同一餐（同名同份量已存在就跳過，點兩下不會變兩份）
  function applySet(set) {
    var date = viewDay(), ts = Date.now(), added = 0;
    var today = entriesOf(date);
    set.items.forEach(function (it, i) {
      var dup = today.some(function (t) {
        return t.meal === set.meal && t.name === it.name && Math.abs(t.grams - it.grams) < 0.5;
      });
      if (dup) return;
      state.entries.push({
        id: it.id, name: it.name, grams: it.grams, unit: it.unit || "g",
        kcal: it.kcal, p: it.p, f: it.f, c: it.c, na: !!it.na, dish: !!it.dish,
        meal: set.meal, date: date, ts: ts + i
      });
      added++;
    });
    if (added) saveEntries();
    return added;
  }

  function saveMyDishes() {
    try { localStorage.setItem(DISH_KEY, JSON.stringify(state.myDishes)); }
    catch (e) { toast("儲存失敗，瀏覽器空間可能不足"); }
    recalcMyDishes();
  }
  function nextDishId() {
    var min = 0;
    state.myDishes.forEach(function (d) { if (d.id < min) min = d.id; });
    return min - 1;
  }
  function allDishes() {
    return state.dishes.concat(state.myDishes.map(function (d) {
      var o = {};
      Object.keys(d).forEach(function (k) { o[k] = d[k]; });
      o.numId = d.id - 500000;   // 紀錄用 id，避開食物與自訂食物的編號
      o.builtin = false;
      return o;
    }));
  }
  function dishByNumId(n) {
    var all = allDishes();
    for (var i = 0; i < all.length; i++) if (all[i].numId === n) return all[i];
    return null;
  }
  var DISH_CAT_ORDER = ["連鎖品牌", "早餐", "飯類", "麵類", "麵食點心", "小吃", "夜市炸物", "湯品", "配菜", "飲料", "我的料理"];
  function dishCatRank(c) {
    var i = DISH_CAT_ORDER.indexOf(c);
    return i < 0 ? 99 : i;
  }
  function dishCats() {
    var seen = {}, out = [];
    allDishes().forEach(function (d) {
      if (!seen[d.cat]) { seen[d.cat] = 1; out.push(d.cat); }
    });
    return out.sort(function (a, b) { return dishCatRank(a) - dishCatRank(b); });
  }
  function sortDishes(list) {
    return list.slice().sort(function (a, b) {
      var d = dishCatRank(a.cat) - dishCatRank(b.cat);
      return d !== 0 ? d : (a.builtin === b.builtin ? 0 : (a.builtin ? -1 : 1));
    });
  }
  // 中文簡稱常常不是完整字串（珍奶→珍珠奶茶、牛肉麵→紅燒牛肉麵），
  // 所以先用包含比對，再退一步用「字序比對」（query 的字依序出現在名稱裡）
  function isSubsequence(q, s) {
    var i = 0;
    for (var j = 0; j < s.length && i < q.length; j++) if (s.charAt(j) === q.charAt(i)) i++;
    return i === q.length;
  }
  // v149：夜市講法很固定但資料庫用字不同（鹹酥雞／鹽酥雞、魯肉飯／滷肉飯），先轉一層
  var DISH_ALIAS = {
    "鹹酥雞": "鹽酥雞", "咸酥雞": "鹽酥雞", "塩酥雞": "鹽酥雞",
    "鹹水雞": "鹽水雞", "魯肉飯": "滷肉飯", "滷肉飯": "滷肉飯",
    "炸雞排": "雞排", "珍奶": "珍珠奶茶", "烤香腸": "香腸",
    "烤玉米": "玉米", "烤魷魚": "魷魚"
  };
  function dishAliasOf(q) {
    var k = String(q || "").trim().toLowerCase();
    for (var a in DISH_ALIAS) if (a.toLowerCase() === k) return DISH_ALIAS[a];
    return null;
  }
  function searchDishes(q, cat) {
    var s = String(q || "").trim().toLowerCase();
    var da = dishAliasOf(s);
    if (da) s = da.toLowerCase();
    var all = allDishes().filter(function (d) {
      return !cat || cat === "全部" || d.cat === cat;
    });
    if (!s) return all;
    var exact = [], loose = [];
    all.forEach(function (d) {
      var hay = [d.name, d.cat, d.note || ""].concat((d.items || []).map(function (i) { return i.name; }))
        .join("|").toLowerCase();
      if (hay.indexOf(s) > -1) exact.push(d);
      else if (isSubsequence(s, String(d.name).toLowerCase())) loose.push(d);
    });
    return exact.concat(loose);
  }
  function recentDishes(limit) {
    var seen = {}, out = [];
    for (var i = state.entries.length - 1; i >= 0; i--) {
      var e = state.entries[i];
      if (seen[e.id]) continue;
      seen[e.id] = 1;
      var d = dishByNumId(e.id);
      if (d) out.push(d);
      if (out.length >= (limit || 6)) break;
    }
    return out;
  }
  // 加入一「份」料理（份量以整道菜的克數為 1 份，等比換算營養）
  // opt：手搖飲的甜度換算用。opt.kcal 是「一份」的換算後熱量，opt.name 是附加標示（例如「（半糖）」）
  function addDishEntry(d, amount, meal, date, opt) {
    var byServing = d.unit === "serving";
    var base = byServing ? 1 : (Number(d.grams) || 100);
    var r = amount / base;
    var e = {
      id: d.numId, name: d.name + (opt && opt.name ? opt.name : ""), grams: amount,
      unit: byServing ? "serving" : "g",
      na: d.p === null || d.p === undefined,
      kcal: (opt && opt.kcal !== undefined ? opt.kcal : (d.kcal || 0)) * r,
      p: (d.p || 0) * r, f: (d.f || 0) * r, c: (d.c || 0) * r,
      meal: meal, date: date || todayKey(), ts: newTs(), dish: true
    };
    if (opt && opt.sweet) { e.sweet = opt.sweet; e.sugar = opt.sugar * r; }
    // 品牌飲料有糖量；品牌食品（麥當勞等）與估算料理沒有糖資料 → 留 undefined，統計時視為「未知」
    if (opt && opt.sugar !== undefined) e.s = opt.sugar * r;
    state.entries.push(e);
    saveEntries();
    markAddNote(meal, date);
  }
  // ---------------------------------------------------------------- 上次用多少
  // 每種食物／料理記住「你上次實際吃的份量」，下次開份量視窗直接帶入
  var LASTG_KEY = "diet.lastgrams.v1";
  function lastGramsMap() {
    try {
      var m = JSON.parse(localStorage.getItem(LASTG_KEY) || "{}");
      return (m && typeof m === "object") ? m : {};
    } catch (e) { return {}; }
  }
  function lastGrams(kind, id) {
    var v = lastGramsMap()[kind + ":" + id];
    return Number(v) > 0 ? Number(v) : null;
  }
  function saveLastGrams(kind, id, grams) {
    if (!(Number(grams) > 0)) return;
    var m = lastGramsMap();
    m[kind + ":" + id] = Math.round(Number(grams) * 10) / 10;
    try { localStorage.setItem(LASTG_KEY, JSON.stringify(m)); } catch (e) {}
  }

  function recipeTotal(r) {
    var t = { kcal: 0, p: 0, f: 0, c: 0, grams: 0 };
    (r.items || []).forEach(function (it) {
      t.kcal += Number(it.k !== undefined ? it.k : it.kcal) || 0;
      t.p += Number(it.p) || 0; t.f += Number(it.f) || 0; t.c += Number(it.c) || 0;
      t.grams += Number(it.g) || 0;
    });
    return t;
  }
  function dishWeightNote(d) {
    if (d.unit === "serving") return "";
    var t = String(d.serving || "");
    // serving 已經寫了重量（「1 個（186 g）」）就不要重複顯示「共 186 g」
    return (/約\s*\d/.test(t) || /ml/i.test(t) || /\d\s*g\b/.test(t) || /克/.test(t))
      ? "" : "共 " + fmt(d.grams) + " g";
  }
  // 卡片上的來源短標籤（badge 的 sourceLabel 太長，放進名字後面會像名字的一部分）
  function dishSrcShort(d) {
    if (d.source === "brand") return d.brand || "品牌";
    if (d.source === "official") return "官方配方";
    if (d.source === "mine") return "我的料理";
    return "估算";
  }
  function dishBadge(d) {
    if (d.source === "brand") {
      return '<span class="badge brand">' + esc(d.brand || "品牌") + "</span>";
    }
    var cls = d.source === "official" ? "ok" : (d.source === "mine" ? "mine" : "est");
    // v152：清單一列很窄，來源標籤只留「估算／官方／我的」，完整說明留在明細視窗
    var txt = d.source === "official" ? "官方" : (d.source === "mine" ? "我的" : "估算");
    return '<span class="badge ' + cls + '" title="' + esc(d.sourceLabel || "") + '">' + txt + "</span>";
  }
  // 品牌品項常常只公告熱量（例如八方雲集只有每 100 g 熱量），三大營養素留空就顯示「—」
  function macShort(d, r) {
    r = r === undefined ? 1 : r;
    if (d.p === null || d.p === undefined) return "三大營養素：品牌未公告";
    return "蛋白 " + fmt(d.p * r, 1) + "g · 脂肪 " + fmt(d.f * r, 1) +
      "g · 碳水 " + fmt(d.c * r, 1) + "g";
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
        prep: /加工調理|糕餅點心|零食|調味料|糖類/.test(String(f[F.cat] || "")),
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
    // v148：餅乾零食數量比不上大分類，但每天都會查，固定留一格在「糕餅點心」後面
    if (counts["零食類"] && state.categories.indexOf("零食類") < 0) {
      var gi = state.categories.indexOf("糕餅點心類");
      state.categories.splice(gi < 0 ? state.categories.length : gi + 1, 0, "零食類");
    }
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
      carb: per100(f, grams, F.carb),
      sugar: per100(f, grams, F.sugar)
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
  // 口語名 → 資料庫實際用詞。TFND 用的是官方標準名（去皮清肉、甘藍、蕹菜），
  // 一般人搜「雞胸」「高麗菜」「空心菜」會搜不到或搜到湯品，這裡補一層對照。
  var EX_ALIAS = {
    "雞胸": "去皮清肉", "雞胸肉": "去皮清肉", "雞清肉": "去皮清肉",
    "豬里肌": "里肌肉", "里肌": "里肌肉", "豬排": "里肌肉",
    "地瓜葉": "甘藷葉",
    "高麗菜": "甘藍",
    "空心菜": "蕹菜",
    "A菜": "萵苣", "a菜": "萵苣", "大陸妹": "萵苣",
    "板豆腐": "傳統豆腐",
    "無糖豆漿": "豆漿",
    "鮮奶": "鮮乳", "牛奶": "鮮乳",
    "優格": "發酵乳",
    "吐司": "土司",
    "牛肉片": "牛肉",
    "火鍋肉片": "火鍋片",
    "十穀米": "糙米",
    "蝦子": "蝦仁"
  };
  function aliasOf(q) { return EX_ALIAS[String(q).trim().toLowerCase()] || null; }

  function searchFoods(q, cat, limit) {
    var query = q.trim().toLowerCase();
    var al = aliasOf(query);
    state.aliasUsed = null;
    var out = [];
    for (var i = 0; i < state.index.length; i++) {
      var it = state.index[i];
      var f = it.f;
      if (cat && cat !== "全部" && (f[F.cat] || "未分類") !== cat) continue;
      if (query) {
        var name = String(f[F.name]).toLowerCase();
        var direct = it.t.indexOf(query) > -1;
        var viaAlias = al ? it.t.indexOf(al) > -1 : false;
        if (!direct && !viaAlias) continue;
        if (viaAlias && !direct) {            // 靠對照詞找到的，直接排最前
          state.aliasUsed = al;
          // 名字以對照詞開頭的（甘藍(圓球形)）比只沾到邊的（脫水甘藍、芥蘭菜）更該在前面
          out.push({ f: f, score: name.indexOf(al.toLowerCase()) === 0 ? 1 : 6, par: it.par });
          continue;
        }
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
    return out.slice(0, limit || 60).map(function (x) { return x.f; });
  }

  // 最近吃過：食物與料理混在一起，依時間排序、同一項只留一次
  function recentAny(limit) {
    limit = limit || 8;
    var seen = {}, out = [];
    for (var i = state.entries.length - 1; i >= 0; i--) {
      var e = state.entries[i];
      var key = (e.dish ? "d" : "f") + e.id;
      if (seen[key]) continue;
      seen[key] = 1;
      if (e.dish) {
        var d = dishByNumId(e.id);
        if (d) out.push({ kind: "dish", d: d, grams: e.grams });
      } else {
        var f = state.foods.filter(function (x) { return x[F.id] === e.id; })[0];
        if (f) out.push({ kind: "food", f: f, grams: e.grams });
      }
      if (out.length >= limit) break;
    }
    return out;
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
  function addEntry(f, grams, meal, date) {
    var n = nutritionFor(f, grams);
    state.entries.push({
      id: f[F.id],
      name: f[F.name],
      grams: grams,
      kcal: n.kcal,
      p: n.protein,
      f: n.fat,
      c: n.carb,
      s: n.sugar,
      meal: meal,
      date: date || todayKey(),
      ts: newTs()
    });
    saveEntries();
    markAddNote(meal, date);
  }
  // v136：套用整日菜單時十幾筆會落在同一毫秒，ts 撞在一起 → 刪一筆會刪掉一整排
  var _tsSeq = 0;
  function newTs() {
    var t = Date.now();
    if (t <= _tsSeq) t = _tsSeq + 1;
    _tsSeq = t;
    return t;
  }

  function removeEntry(ts) {
    state.entries = state.entries.filter(function (e) { return e.ts !== ts; });
    saveEntries();
  }
  function entriesOf(date) {
    return state.entries.filter(function (e) { return e.date === date; });
  }
  // 糖：只有部分品項有資料（TFND 食材有、估算料理沒有、品牌飲料有），
  // 所以另外算 sugarKcal = 「有糖資料那幾筆的熱量」，用來看糖數字的覆蓋率。
  function totalsOf(list) {
    var t = { kcal: 0, protein: 0, fat: 0, carb: 0, sugar: 0, sugarKcal: 0 };
    list.forEach(function (e) {
      t.kcal += e.kcal || 0;
      t.protein += e.p || 0;
      t.fat += e.f || 0;
      t.carb += e.c || 0;
      if (e.s !== null && e.s !== undefined) {
        t.sugar += e.s;
        t.sugarKcal += e.kcal || 0;
      }
    });
    return t;
  }

  // ---------------------------------------------------------------- 備份保護
  // localStorage 在 iOS Safari（7 天未使用）與 Android 空間不足時都可能被回收，
  // 所以：① 申請持久化 ② 太久沒備份就跳提醒 ③ 設定頁顯示上次備份與已用空間
  var BACKUP_KEY = "diet.backup.v1";        // { last: 上次匯出的時間, snooze: 提醒延期到 }
  var BACKUP_DAYS = 7;                       // 幾天沒備份就提醒
  function backupState() {
    try {
      var b = JSON.parse(localStorage.getItem(BACKUP_KEY) || "{}");
      return (b && typeof b === "object") ? b : {};
    } catch (err) { return {}; }
  }
  function saveBackupState(b) {
    try { localStorage.setItem(BACKUP_KEY, JSON.stringify(b)); } catch (err) {}
  }
  function markBackupDone() {
    var b = backupState();
    b.last = Date.now();
    delete b.snooze;
    saveBackupState(b);
    updateBackupCard();
  }
  function daysSince(ts) {
    if (!ts) return null;
    return Math.floor((Date.now() - ts) / 86400000);
  }
  // 什麼時候該提醒：有 10 筆以上的紀錄、且 7 天沒備份、且沒被「3 天後再說」壓掉
  function backupDue() {
    var b = backupState();
    if (state.entries.length < 10) return false;
    if (b.snooze && Date.now() < b.snooze) return false;
    var d = daysSince(b.last);
    return d === null || d >= BACKUP_DAYS;
  }
  function backupBarHtml() {
    if (!backupDue()) return "";
    var b = backupState();
    var d = daysSince(b.last);
    var txt = d === null
      ? "還沒備份 · " + state.entries.length + " 筆"
      : d + " 天沒備份 · " + state.entries.length + " 筆";
    return '<div class="backup-line" title="瀏覽器（尤其 iPhone）久沒開可能會清掉本機資料">' +
      '<span class="bl-ico" aria-hidden="true">⚠︎</span>' +
      '<span class="bl-txt">' + esc(txt) + "</span>" +
      '<button class="bl-link" id="bk-now">下載備份</button>' +
      '<button class="bl-link mute" id="bk-later">之後再說</button>' +
    "</div>";
  }
  function updateBackupCard() {
    var box = $("#backup-info");
    if (!box) return;
    var b = backupState();
    var d = daysSince(b.last);
    box.innerHTML =
      "上次備份：" + (d === null ? "從未" : d === 0 ? "今天" : d + " 天前") +
      "｜本機資料：" + state.entries.length + " 筆飲食、 " +
      (Object.keys(state.weight).length) + " 天體重" +
      (backupSpace ? "｜已用 " + backupSpace : "");
  }
  var backupSpace = "";
  function requestPersist() {
    if (!navigator.storage) return;
    if (navigator.storage.persisted) {
      navigator.storage.persisted().then(function (ok) { state.persist = ok; });
    }
    if (navigator.storage.persist) {
      navigator.storage.persist().then(function (ok) { state.persist = ok; renderSettingsSoft(); }).catch(function () {});
    }
    if (navigator.storage.estimate) {
      navigator.storage.estimate().then(function (est) {
        if (est && est.usage) backupSpace = fmt(est.usage / 1024) + " KB";
        updateBackupCard();
      }).catch(function () {});
    }
  }
  function renderSettingsSoft() {
    if (state.route === "settings" && $("#backup-info")) updateBackupCard();
  }

  // ---------------------------------------------------------------- 舊紀錄補糖（一次性遷移）
  // v22 之前記錄的品項沒有糖欄位，但食物庫本身有糖量、品牌飲料也有，
  // 所以升級後第一次開啟時把舊紀錄補起來，否則統計頁的糖永遠偏低。
  var SUGARFIX_KEY = "diet.sugarfix.v1";
  function backfillSugar(force) {
    if (!force && localStorage.getItem(SUGARFIX_KEY)) return 0;
    var foodMap = {};
    state.foods.forEach(function (f) { foodMap[f[F.id]] = f; });
    var fixed = 0;
    state.entries.forEach(function (e) {
      if (e.s !== undefined && e.s !== null) return;
      var sugar = null;
      if (e.dish) {
        if (e.sugar !== undefined && e.sugar !== null) {
          sugar = e.sugar;                      // 已有存糖量的（v21+ 手搖飲）直接用
        } else {
          var d = dishByNumId(e.id);
          if (d && d.sugar !== null && d.sugar !== undefined) {
            var ratio = 1;
            if (e.sweet) {
              var w = SWEETS.filter(function (x) { return x.label === e.sweet; })[0];
              if (w) ratio = w.r;
            }
            var base = d.unit === "serving" ? 1 : (Number(d.grams) || 100);
            sugar = d.sugar * ratio * (e.grams / base);
          }
        }
      } else {
        var f = foodMap[e.id];
        var per100s = f ? f[F.sugar] : null;
        if (per100s !== null && per100s !== undefined) sugar = per100s * e.grams / 100;
      }
      if (sugar !== null && sugar !== undefined && isFinite(sugar)) {
        e.s = Math.round(sugar * 100) / 100;
        e.sFix = 1;                              // 標記是回填的，方便日後除錯
        fixed++;
      }
    });
    if (fixed) saveEntries();
    localStorage.setItem(SUGARFIX_KEY, String(fixed));
    return fixed;
  }

  // 添加糖上限：WHO／國健署建議「每日添加糖 < 10% 熱量」，以 2000 kcal 算約 50 g。
  // 這裡的「糖」是總糖（含乳糖、果糖），所以 50 g 當參考線，不是硬上限。
  var SUGAR_GOAL = 50;
  function sugarNote(t) {
    if (!t.kcal) return "";
    var cover = t.sugarKcal / t.kcal;
    if (cover >= 0.98) return "";
    return '<p class="tiny" style="margin:8px 2px 0;line-height:1.5;color:#6b7873">糖只計算有糖資料的品項' +
      (cover >= 0.02 ? "（約佔今天熱量的 " + fmt(cover * 100, 0) + "%）" : "（今天大多品項沒有糖資料）") +
      "；估算料理與部分品牌食品沒有糖資料，所以實際糖量會比這個數字高。</p>";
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
      p: e.p, f: e.f, c: e.c, s: e.s,
      sweet: e.sweet, sugar: e.sugar,
      unit: e.unit || "g", na: !!e.na, dish: !!e.dish,
      meal: meal || e.meal, date: date, ts: ts
    };
  }
  // 最近 N 天最常吃的食物（同一個名字只算一筆，記住上次的份量與餐別）
  // 最近常吃：食物與料理一起算（只算單一食材的話，常吃便當的人永遠是空的）
  function frequentFoods(days, limit) {
    var from = dateKeyOffset(-(days - 1));
    var by = {};
    state.entries.forEach(function (e) {
      if (e.date < from) return;
      var key = (e.dish ? "d" : "f") + e.id, r = by[key];
      if (!r) { r = by[key] = { kind: e.dish ? "dish" : "food", id: e.id, count: 0, grams: e.grams, meal: e.meal, lastTs: 0 }; }
      if (e.dish) r.kind = "dish";
      r.count++;
      if (e.ts >= r.lastTs) { r.lastTs = e.ts; r.grams = e.grams; r.meal = e.meal; }
    });
    return Object.keys(by).map(function (k) { return by[k]; })
      .sort(function (a, b) { return b.count - a.count || b.lastTs - a.lastTs; })
      .slice(0, limit)
      .map(function (r) {
        if (r.kind === "dish") {
          var d = dishByNumId(r.id);
          return d ? { kind: "dish", d: d, grams: r.grams, meal: r.meal, count: r.count } : null;
        }
        var f = state.foods.filter(function (x) { return x[F.id] === r.id; })[0];
        return f ? { kind: "food", f: f, grams: r.grams, meal: r.meal, count: r.count } : null;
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

  // ---------------------------------------------------------------- 身體資料與估算
  function bmiTag(bmi) {
    if (bmi < 18.5) return { label: "過輕", color: "#2f7fd4" };
    if (bmi < 24) return { label: "正常", color: "#0f7b5f" };
    if (bmi < 27) return { label: "過重", color: "#d98324" };
    return { label: "肥胖", color: "#b02a2a" };
  }
  // BMI 分級用國健署成人標準（18.5／24／27）；BMR 用 Mifflin-St Jeor；
  // TDEE＝BMR × 活動係數；建議攝取依目標加減。全部是估算，不是醫療建議。
  function bodyStats() {
    var p = state.profile;
    var age = Number(p.age), h = Number(p.height);
    var bw = currentBodyWeight();
    if (!(age > 0) || !(h > 0) || !bw) return null;
    var kg = bw.kg, m = h / 100;
    var bmi = kg / (m * m);
    var bmr = 10 * kg + 6.25 * h - 5 * age + (p.sex === "female" ? -161 : 5);
    var pal = Number(p.level) || 1.375;
    // 實測校正：用「實際吃了多少 + 體重實際怎麼變」回推的總消耗，減掉公式值後存成固定偏移
    var tadj = Number(p.tdeeAdjust) || 0;
    var tdeeBase = bmr * pal;
    var tdee = Math.max(bmr, tdeeBase + tadj);
    var floor = p.sex === "female" ? 1200 : 1500;      // 不建議長期低於此值
    var target = tdee, note = "維持目前體重";
    if (p.goal === "lose") {
      target = Math.max(floor, tdee - 400);
      note = target >= tdee - 400 ? "每天比總消耗少 400 kcal（約每週 0.3–0.4 kg）" : "已到建議下限，減速會比較慢";
    } else if (p.goal === "gain") {
      target = tdee + 300; note = "每天比總消耗多 300 kcal";
    }
    var conds = (p.conditions || []).slice();
    if (conds.indexOf("pregnant") > -1) { target += 300; note += "；懷孕／哺乳另加 300"; }
    var carbR = 0.52, proR = 0.18;
    if (conds.indexOf("sugar") > -1) { carbR = 0.45; proR = 0.20; }
    else if (conds.indexOf("lipid") > -1) { carbR = 0.50; proR = 0.20; }
    var fatR = Math.max(0.20, 1 - carbR - proR);

    // 目標體重：有填就以它決定建議攝取（覆蓋上面的 ±400 通用值）
    var plan = targetPlan(kg, m, tdee, floor, bmr);
    if (plan) {
      target = plan.kcal;
      note = plan.dir === "lose" ? "比維持少吃 " + fmt(plan.delta) + " kcal／日"
        : plan.dir === "gain" ? "比維持多吃 " + fmt(plan.delta) + " kcal／日"
        : "維持目前體重";
      // 減重／增重期把蛋白質拉到體重基準（1.6／1.7 g/kg），碳水補剩下的
      if (plan.dir !== "keep") {
        var needR = Math.min(0.30, plan.perKg * kg * 4 / target);
        if (needR > proR) {
          proR = needR;
          carbR = 1 - proR - fatR;
          if (carbR < 0.38) { carbR = 0.38; fatR = Math.max(0.20, 1 - proR - carbR); }
        }
      }
      plan.proG = target * proR / 4;
      plan.proR = proR;
    }
    return {
      kg: kg, weightFrom: bw.from, bmi: bmi, tag: bmiTag(bmi),
      bmr: bmr, tdee: tdee, tdeeBase: tdeeBase, tadj: tadj, target: target, pal: pal, note: note,
      carbG: target * carbR / 4, proG: target * proR / 4, fatG: target * fatR / 9,
      carbR: carbR, proR: proR, fatR: fatR,
      idealMin: 18.5 * m * m, idealMax: 24 * m * m,
      waterMl: Math.round(kg * 33 / 50) * 50,
      conds: conds, plan: plan,
      startKg: earliestWeight()
    };
  }

  // 最早一筆體重（用來算「已經走了多少」）
  function earliestWeight() {
    var keys = Object.keys(state.weight || {}).sort();
    if (!keys.length) return null;
    return { key: keys[0], kg: state.weight[keys[0]] };
  }

  // 體重趨勢：近 N 天做最小平方回歸，回傳每天／每週速度（比拿頭尾兩點穩，單日水分不會帶偏）
  function weightPace(days) {
    var n = Number(days) || 28;
    var end = todayKey(), start = shiftKey(end, -(n - 1));
    var ws = weightKeys().filter(function (k) { return k >= start && k <= end; });
    if (ws.length < 3) return { n: ws.length, need: 3 - ws.length, ok: false, span: 0, perWeek: 0, perDay: 0 };
    var base = Date.parse(ws[0]), xs = [], ys = [];
    ws.forEach(function (k) {
      xs.push((Date.parse(k) - base) / 86400000);
      ys.push(Number(state.weight[k]));
    });
    var mx = xs.reduce(function (a, b) { return a + b; }, 0) / xs.length;
    var my = ys.reduce(function (a, b) { return a + b; }, 0) / ys.length;
    var sxy = 0, sxx = 0;
    for (var i = 0; i < xs.length; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) * (xs[i] - mx); }
    var span = xs[xs.length - 1] - xs[0];
    if (!(sxx > 0)) return { n: ws.length, ok: false, span: Math.round(span), perWeek: 0, perDay: 0 };
    var perDay = sxy / sxx;
    return {
      n: ws.length, ok: span >= 10 && ws.length >= 3, span: Math.round(span),
      perDay: perDay, perWeek: perDay * 7,
      firstKey: ws[0], lastKey: ws[ws.length - 1],
      firstKg: ys[0], lastKg: ys[ys.length - 1]
    };
  }

  // 熱量校準：用「實際吃了多少」＋「體重實際怎麼變」回推真正的每日總消耗
  // 1 kg 脂肪 ≈ 7700 kcal → 每天多／少的能量 = 體重變化 × 7700 ÷ 天數
  // 實測 TDEE ≈ 平均每日攝取 − 這段期間平均每天的能量增減
  function calibrate(winDays) {
    var n = Number(winDays) || 14;
    var end = todayKey(), start = shiftKey(end, -(n - 1));
    var ws = weightKeys().filter(function (k) { return k >= start && k <= end; });
    // 端點不用單一一次的量（單日 ±0.5 kg 是水），而是頭尾各取最多 3 筆取平均，
    // 時間座標也用這幾筆的平均位置，這樣一次量歪不會把整段趨勢帶偏。
    var wA = null, wB = null, span = 0;
    if (ws.length >= 2) {
      var k = Math.min(3, Math.floor(ws.length / 2));
      var head = ws.slice(0, k), tail = ws.slice(ws.length - k);
      var kgMean = function (arr) {
        return arr.reduce(function (a, x) { return a + Number(state.weight[x]); }, 0) / arr.length;
      };
      var tMean = function (arr) {
        return arr.map(function (x) { return (Date.parse(x) - Date.parse(ws[0])) / 86400000; })
          .reduce(function (a, b) { return a + b; }, 0) / arr.length;
      };
      var midOf = function (arr) { return arr[Math.floor((arr.length - 1) / 2)]; };
      wA = { kg: kgMean(head), t: tMean(head), key: midOf(head), n: head.length };
      wB = { kg: kgMean(tail), t: tMean(tail), key: midOf(tail), n: tail.length };
      span = Math.round(wB.t - wA.t);
    }
    var list = state.entries.filter(function (e) {
      return e.date >= start && e.date <= end && Number(e.kcal) > 0;
    });
    var days = loggedDayCount(list);
    var total = sumKcal(list);
    var avg = days ? total / days : 0;
    var kgDelta = wA && wB ? wB.kg - wA.kg : 0;
    var perDay = span ? kgDelta * 7700 / span : 0;
    var measured = span && days ? avg - perDay : 0;
    return {
      win: n, start: start, end: end, days: days, span: span, total: total,
      avg: avg, kgDelta: kgDelta, perDay: perDay, measured: measured,
      wA: wA, wB: wB, smooth: wA && wA.n > 1,
      enough: span >= 7 && days >= 5,
      rough: span >= 5 && days >= 3,
      cover: span ? Math.min(1, days / span) : 0
    };
  }

  // 目標體重計畫：速度、每日熱量差、蛋白質、預計達成日
  // 安全速度：減重每週 0.25–0.75 kg 且不超過體重的 1%；增重每週 0.25 kg
  function targetPlan(kg, m, tdee, floor) {
    var p = state.profile;
    var tw = Number(p.targetWeight);
    if (!(tw > 20)) return null;
    var diff = tw - kg;
    var dir = diff < -0.3 ? "lose" : diff > 0.3 ? "gain" : "keep";
    var capPace = dir === "lose" ? Math.min(0.75, Math.max(0.25, kg * 0.01)) : 0.5;
    var wantWeeks = Number(p.targetWeeks) > 0 ? Number(p.targetWeeks) : 0;
    var pace = dir === "keep" ? 0
      : wantWeeks ? Math.abs(diff) / wantWeeks
      : (dir === "lose" ? Math.min(0.5, capPace) : 0.25);
    pace = Math.round(pace * 100) / 100;
    var weeks = pace > 0 ? Math.abs(diff) / pace : 0;
    var delta = Math.round(pace * 7700 / 7);          // 1 kg 脂肪 ≈ 7700 kcal
    var kcal = tdee;
    var hitFloor = false;
    if (dir === "lose") { kcal = tdee - delta; if (kcal < floor) { kcal = floor; hitFloor = true; } }
    else if (dir === "gain") kcal = tdee + delta;
    kcal = Math.round(kcal / 10) * 10;
    // 撞到熱量下限時，實際能做到的速度與時間
    var realPace = hitFloor ? Math.max(0.05, (tdee - kcal) * 7 / 7700) : pace;
    var realWeeks = realPace > 0 ? Math.abs(diff) / realPace : 0;
    return {
      realPace: Math.round(realPace * 100) / 100,
      realWeeks: Math.max(1, Math.round(realWeeks)),
      realEta: realWeeks > 0 ? dateKeyOffset(Math.round(realWeeks * 7)) : todayKey(),
      kg: tw, diff: diff, dir: dir, pace: pace, capPace: Math.round(capPace * 100) / 100,
      paceOk: dir === "keep" || pace <= capPace + 0.005,
      weeks: weeks, weeksShown: Math.max(1, Math.round(weeks)),
      delta: Math.abs(Math.round(kcal - tdee)), kcal: kcal, hitFloor: hitFloor,
      perKg: dir === "lose" ? 1.6 : dir === "gain" ? 1.7 : 1.2,
      eta: weeks > 0 ? dateKeyOffset(Math.round(weeks * 7)) : todayKey(),
      bmi: tw / (m * m),
      kcalReal: tdee
    };
  }

  // 依目標體重給的飲食建議（文字，不寫死數字）
  function targetAdvice(st) {
    var pl = st.plan, out = [];
    if (!pl) return out;
    if (!pl.paceOk) {
      out.push("你設的 " + pl.weeksShown + " 週等於每週 " + fmt(pl.pace, 2) + " kg，比安全上限（每週 " +
        fmt(pl.capPace, 2) + " kg）快，實際上做不到。" + (pl.hitFloor
          ? "受熱量下限限制，只能做到每週約 " + fmt(pl.realPace, 2) + " kg、約 " + pl.realWeeks + " 週。"
          : "掉太快常是掉肌肉和水分，也容易反彈，建議把週數拉長。"));
    }
    if (pl.bmi < 18.5) out.push("目標體重換算 BMI " + fmt(pl.bmi, 1) + "，低於正常範圍（18.5），不建議再往下設。");
    else if (pl.bmi >= 27) out.push("目標體重換算 BMI " + fmt(pl.bmi, 1) + "，還在肥胖範圍；先以降到 BMI 24 左右（約 " +
      fmt(24 * Math.pow(Number(state.profile.height) / 100, 2), 1) + " kg）為第一階段會比較穩。");
    if (pl.hitFloor && pl.paceOk) out.push("照這個速度算出來的熱量會低於建議下限（" + (state.profile.sex === "female" ? "1200" : "1500") + " kcal），已幫你停在 " + fmt(pl.kcal) + " kcal——實際只能做到每週約 " + fmt(pl.realPace, 2) + " kg、約 " + pl.realWeeks + " 週達成，這是正常的。");

    if (pl.dir === "lose") {
      out.push("蛋白質固定在 " + fmt(st.proG) + " g／日（約體重 " + fmt(pl.perKg, 1) + " g/kg）：早餐 2 顆蛋或一杯無糖豆漿，午晚各一掌心魚／雞／豆製品。");
      out.push("吃飯順序：先菜、再蛋白質、最後澱粉（一個拳頭）。同樣熱量，這樣排比較不會餓。");
      out.push("每天比維持少吃 " + fmt(pl.delta) + " kcal。一次砍超過 500 很難撐，也容易代謝往下掉。");
      out.push("最容易砍的一塊是含糖飲料：一杯全糖珍奶約 500 kcal，等於這個計畫一整天的熱量差。");
      out.push("固定一天早上、上完廁所、空腹量體重，只看一週平均；單日 +0.8 kg 多半是水和食物重量。");
      out.push("連續兩週沒動再調整：先每天少 100 kcal 或每天多走 2000 步，不要同時砍熱量又狂加運動。");
    } else if (pl.dir === "gain") {
      out.push("蛋白質拉到 " + fmt(st.proG) + " g／日（約 " + fmt(pl.perKg, 1) + " g/kg），每餐多一份全穀或一杯牛奶。");
      out.push("重訓 2–3 次／週，體重每週 +0.25 kg 就夠；一個月超過 2 kg 多半是脂肪。");
      out.push("吃不下就加「喝的熱量」：牛奶、豆漿、堅果打成果昔，比硬塞一碗飯容易。");
    } else {
      out.push("目標跟目前差不多，照 TDEE " + fmt(pl.kcalReal) + " kcal 吃就是維持，蛋白質 " + fmt(st.proG) + " g。");
      out.push("維持期重點是蛋白質和活動量，不是盯熱量；每週量一次體重確認沒漂走就好。");
    }
    if (st.conds.indexOf("sugar") > -1 && pl.dir === "lose") {
      out.push("血糖偏高又要減重：三餐時間固定、碳水不要低於 130 g，減重期間血糖藥或胰島素的劑量可能要調，一定要先跟醫師說。");
    }
    return out;
  }
  function conditionNotes(st) {
    var out = [];
    if (st.conds.indexOf("sugar") > -1) {
      out.push("血糖偏高：碳水約 " + fmt(st.carbG) + " g（佔 " + fmt(st.carbR * 100) + "%），選全穀、蔬菜、豆類，固定時間吃、不要跳餐；有服藥或打胰島素請和醫師／營養師確認份數。");
    }
    if (st.conds.indexOf("bp") > -1) out.push("血壓：鈉建議一天少於 2400 mg（食鹽約 6 g），少吃加工品、湯汁、醃漬物。");
    if (st.conds.indexOf("lipid") > -1) out.push("血脂：脂肪約 " + fmt(st.fatG) + " g（佔 " + fmt(st.fatR * 100) + "%），飽和脂肪少於 10%，多選魚、堅果、植物油。");
    if (st.conds.indexOf("kidney") > -1) out.push("腎臟病：蛋白質、鉀、磷要個別化，這一頁的蛋白質數字不要直接照用，請先問營養師。");
    if (st.conds.indexOf("gout") > -1) out.push("痛風：多喝水，避開內臟、濃湯、啤酒等高普林食物。");
    if (st.conds.indexOf("pregnant") > -1) out.push("懷孕／哺乳：中後期約 +300 kcal、哺乳約 +500 kcal，實際依產檢醫師建議。");
    if (!out.length) out.push("沒有勾選特殊狀況：以均衡飲食為主，全穀雜糧、豆魚蛋肉、蔬果、乳品、油脂堅果都要有。");
    return out;
  }

  // ---------------------------------------------------------------- 畫面：身體資料
  // ---------------------------------------------------------------- 圖表：體重趨勢／飲水
  function weightSeries(n) {
    var out = [], base = new Date();
    for (var i = n - 1; i >= 0; i--) {
      var k = todayKey(new Date(base.getTime() - i * 86400000));
      var kg = weightOf(k);
      if (kg) out.push({ key: k, kg: kg, t: new Date(k + "T12:00:00").getTime() });
    }
    return out;
  }
  // 體重折線：x 用真實日期比例（不是筆數），斷斷續續量也不會被拉平
  function weightTrendSvg(H, days) {
    var pts = weightSeries(Number(days) || 90);
    if (pts.length < 2) return "";
    H = H || 152;
    var W = 320, padL = 30, padR = 44, padT = 12, padB = 20;
    var goal = Number((state.profile || {}).targetWeight) || null;
    var vals = pts.map(function (p) { return p.kg; });
    if (goal) vals.push(goal);
    var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
    if (hi - lo < 1.2) { var mid0 = (hi + lo) / 2; lo = mid0 - 0.7; hi = mid0 + 0.7; }
    lo -= 0.3; hi += 0.3;
    var t0 = pts[0].t, t1 = pts[pts.length - 1].t;
    var span = Math.max(1, t1 - t0);
    function X(t) { return padL + (t - t0) / span * (W - padL - padR); }
    function Y(v) { return padT + (hi - v) / (hi - lo) * (H - padT - padB); }
    var grid = "";
    [hi - 0.3, (hi + lo) / 2, lo + 0.3].forEach(function (v) {
      var y = Y(v).toFixed(1);
      grid += '<line x1="' + padL + '" y1="' + y + '" x2="' + (W - padR) + '" y2="' + y +
        '" stroke="#ececec" stroke-width="1"/>' +
        '<text x="' + (padL - 4) + '" y="' + (+y + 3.4) + '" font-size="9" fill="#8a938e" text-anchor="end">' +
        fmt(v, 1) + "</text>";
    });
    var d = pts.map(function (p, i) {
      return (i ? "L" : "M") + X(p.t).toFixed(1) + " " + Y(p.kg).toFixed(1);
    }).join(" ");
    var area = d + " L" + X(t1).toFixed(1) + " " + (H - padB) + " L" + X(t0).toFixed(1) + " " + (H - padB) + " Z";
    var goalPart = "";
    if (goal) {
      var gy = Y(goal).toFixed(1);
      goalPart = '<line x1="' + padL + '" y1="' + gy + '" x2="' + (W - padR) + '" y2="' + gy +
        '" stroke="#b06fc9" stroke-width="1.2" stroke-dasharray="5 4"/>' +
        '<text x="' + (W - padR + 3) + '" y="' + (+gy + 3.5) + '" font-size="9" fill="#8a5aa3">目標 ' +
        fmt(goal, 1) + "</text>";
    }
    var dots = pts.map(function (p, i) {
      var last = i === pts.length - 1;
      var on = state.wtEdit && state.wtEdit === p.key;
      return '<circle cx="' + X(p.t).toFixed(1) + '" cy="' + Y(p.kg).toFixed(1) + '" r="' +
        (on ? 4.6 : last ? 3.4 : 2) + '" fill="' + (on ? "#c2521f" : last ? "#0f7b5f" : "#fff") +
        '" stroke="' + (on ? "#c2521f" : "#0f7b5f") + '" stroke-width="1.4" data-wpt="' + p.key +
        '" style="cursor:pointer">' +
        "<title>" + esc(p.key.slice(5).replace("-", "/")) + " " + fmt(p.kg, 1) + " kg（點一下改這天）</title></circle>";
    }).join("");
    var xlab = '<text x="' + padL + '" y="' + (H - 5) + '" font-size="9" fill="#8a938e">' +
        pts[0].key.slice(5).replace("-", "/") + "</text>" +
      '<text x="' + (W - padR) + '" y="' + (H - 5) + '" font-size="9" fill="#8a938e" text-anchor="end">' +
        pts[pts.length - 1].key.slice(5).replace("-", "/") + "</text>";
    return '<svg class="trend-svg" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="體重趨勢">' +
      grid +
      '<path d="' + area + '" fill="#0f7b5f" fill-opacity="0.07"/>' +
      goalPart +
      '<path d="' + d + '" fill="none" stroke="#0f7b5f" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
      dots + xlab + "</svg>";
  }
  // 飲水柱狀：一根一天，達標深藍、沒達標淺藍、沒紀錄留灰底
  function waterBarsSvg(n, sel) {
    n = n || 14;
    var goal = state.goals.water || 2000;
    var list = [], base = new Date();
    for (var i = n - 1; i >= 0; i--) {
      var k = todayKey(new Date(base.getTime() - i * 86400000));
      list.push({ key: k, ml: waterOf(k) });
    }
    var maxV = Math.max.apply(null, list.map(function (d) { return d.ml; }).concat([goal])) * 1.12 || 1;
    var W = 320, H = 136, padT = 12, padB = 24, gap = 3;
    var bw = (W - gap * (n - 1)) / n, iw = bw * 0.78, off = (bw - iw) / 2;
    var innerH = H - padT - padB;
    var bars = list.map(function (d, i) {
      var x = i * (bw + gap) + off;
      var h = Math.max(d.ml ? 3 : 2, d.ml / maxV * innerH);
      var y = H - padB - h;
      var color = d.ml >= goal ? "#2f7fd4" : d.ml > 0 ? "#a8d0f0" : "#ececec";
      var on = sel && d.key === sel;
      return '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + iw.toFixed(1) +
        '" height="' + h.toFixed(1) + '" rx="2.5" fill="' + color + '"' +
        (on ? ' stroke="#0f7b5f" stroke-width="2"' : "") +
        ' data-wcol="' + d.key + '" style="cursor:pointer">' +
        "<title>" + esc(d.key.slice(5).replace("-", "/")) + " " + fmt(d.ml) + " ml（點一下補水）</title></rect>";
    }).join("");
    var gy = (H - padB - goal / maxV * innerH).toFixed(1);
    var lab = '<text x="0" y="' + (H - 6) + '" font-size="9" fill="#8a938e">' +
        list[0].key.slice(5).replace("-", "/") + "</text>" +
      '<text x="' + W + '" y="' + (H - 6) + '" font-size="9" fill="#8a938e" text-anchor="end">今天</text>' +
      '<text x="' + (W - 2) + '" y="' + (+gy - 4) + '" font-size="9" fill="#2f7fd4" text-anchor="end">目標 ' +
        fmt(goal) + "</text>";
    return '<svg class="trend-svg bars" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="近 ' + n + ' 天飲水">' +
      '<line x1="0" y1="' + (H - padB) + '" x2="' + W + '" y2="' + (H - padB) + '" stroke="#e6e6e6" stroke-width="1"/>' +
      bars +
      '<line x1="0" y1="' + gy + '" x2="' + W + '" y2="' + gy +
        '" stroke="#2f7fd4" stroke-width="1.2" stroke-dasharray="5 4"/>' + lab + "</svg>";
  }

  // v125：飲水也給一句判斷——達標幾成、缺口多少、以及「什麼時候才喝」（時段）
  // 只列 14 天：太長的期間看不出「週末掉」或「晚上才補」這種可動手的差別
  function waterVerdictCard(days, goal) {
    if (!goal) return "";
    var logged = days.filter(function (d) { return d.ml > 0; });
    if (logged.length < 3) return "";
    var short = logged.filter(function (d) { return d.ml < goal; });
    var sumGap = short.reduce(function (a, d) { return a + (goal - d.ml); }, 0);
    var avg = logged.reduce(function (a, d) { return a + d.ml; }, 0) / logged.length;
    var hit = days.filter(function (d) { return d.ml >= goal; }).length;
    // 時段：喝下去的時間點（18 點後才喝的比例）——「白天沒喝、晚上一次補」最常見
    var tot = 0, late = 0, lateDays = 0;
    days.forEach(function (d) {
      var items = (state.water[d.key] || []), s2 = 0, l2 = 0;
      items.forEach(function (it) {
        var ml = Number(it.ml) || 0, ts = Number(it.ts) || 0;
        if (!ml || !ts) return;
        var h = new Date(ts).getHours();
        s2 += ml;
        if (h >= 18) l2 += ml;
      });
      tot += s2; late += l2;
      if (s2 && l2 / s2 >= 0.5) lateDays++;
    });
    var lateShare = tot ? late / tot : 0;
    // 平日 vs 週末
    var wd = { s: 0, n: 0 }, we = { s: 0, n: 0 };
    logged.forEach(function (d) {
      var w = new Date(d.key + "T12:00:00").getDay();
      var box = (w === 0 || w === 6) ? we : wd;
      box.s += d.ml; box.n++;
    });
    var aWd = wd.n ? wd.s / wd.n : null, aWe = we.n ? we.s / we.n : null;
    var head;
    if (!short.length) {
      head = "這 " + days.length + " 天每天都到得了 " + fmt(goal) + " ml，平均 " + fmt(avg) + " ml";
    } else if (short.length === days.length) {
      head = "這 " + days.length + " 天都沒到 " + fmt(goal) + " ml，平均每天 " + fmt(avg) + " ml（差 " + fmt(goal - avg) + " ml）";
    } else {
      head = "這 " + days.length + " 天有 " + short.length + " 天沒到 " + fmt(goal) + " ml，平均每天 " +
        fmt(avg) + " ml（差 " + fmt(goal - avg) + " ml）";
    }
    var bits = ["達標 " + hit + "／" + days.length + " 天"];
    if (short.length) bits.push(sumGap >= 4000 ? "總共少 " + fmt(sumGap / 1000, 1) + " 公升" : "總共少 " + fmt(sumGap) + " ml");
    if (lateShare >= 0.4) bits.push("其中 " + Math.round(lateShare * 100) + "% 是 18 點後才喝");
    var tip;
    if (!short.length) {
      tip = "每天都到得了目標，照現在的分法就好——不用刻意再多喝。";
    } else if (hit / days.length >= 0.7) {
      tip = "大多天都夠，只有少數幾天漏掉：那幾天多半是忙或外食，回到座位補一杯就補平。";
    } else if (lateShare >= 0.4 && lateDays >= 3) {
      tip = "有 " + lateDays + " 天的水一半以上是 18 點後才喝：白天不是沒喝就是忘了記。先做一件事——早上放一瓶 600 ml 在桌上，下午前喝完，晚上就不用一次補。";
    } else if (aWd != null && aWe != null && Math.min(wd.n, we.n) >= 2 && aWe < aWd * 0.85) {
      tip = "週末最容易忘（平日 " + fmt(aWd) + " ml、週末 " + fmt(aWe) + " ml）：週末一樣用同一個杯子裝，不用另外記目標。";
    } else {
      tip = "不是忘了記，是平常就喝不到：一天分三次（早上、午餐前、下午）各一杯 350 ml，就接近目標，不用一次灌。";
    }
    return '<div class="card pl-card">' +
      '<p class="card-title">這 14 天的喝水</p>' +
      '<p class="pl-big">' + esc(head) + "</p>" +
      '<p class="pl-sub">' + esc(bits.join(" · ")) + "</p>" +
      '<p class="pl-tip">' + esc(tip) + "</p>" +
    "</div>";
  }
  // ---------------------------------------------------------------- 畫面：體重（v150：獨立項目頁）
  var WT_RANGES = [7, 30, 90, 180];
  // 體重頁／檢驗頁看的那段期間也會記住（v163）
  var VIEWSPAN_KEY = "diet.viewspan.v1";   // { wtRange: 90, lbSpan: 0 }
  function loadViewSpan() {
    try {
      var v = JSON.parse(localStorage.getItem(VIEWSPAN_KEY) || "null") || {};
      if (v.wtRange) state.wtRange = Number(v.wtRange) || 90;
      if (typeof v.lbSpan === "number") state.lbSpan = v.lbSpan;
    } catch (e) {}
  }
  function saveViewSpan() {
    try {
      localStorage.setItem(VIEWSPAN_KEY, JSON.stringify({ wtRange: state.wtRange || 90, lbSpan: state.lbSpan || 0 }));
    } catch (e) {}
  }
  function wtRangeLabel(n) { return n >= 180 ? "近 180 天" : "近 " + n + " 天"; }

  // 從目標往回推：照現在的速度，還要幾週
  function wtEta(nowKg, goalKg, perWeek) {
    if (!(goalKg > 0) || Math.abs(nowKg - goalKg) < 0.05) return "";
    if (!perWeek || Math.abs(perWeek) < 0.02) return "";
    var need = nowKg - goalKg;                 // 正＝還要減
    if ((need > 0 && perWeek > 0) || (need < 0 && perWeek < 0)) return "";   // 方向相反就不亂報
    var weeks = Math.abs(need / perWeek);
    return weeks < 1 ? "照這個速度不到 1 週就到了" :
      "照這個速度約 " + Math.ceil(weeks) + " 週到目標";
  }

  function renderWeight() {
    var keys = weightKeys();
    var today = todayKey();
    var now = keys.length ? { key: keys[keys.length - 1], kg: Number(state.weight[keys[keys.length - 1]]) } : null;
    var goal = Number((state.profile || {}).targetWeight) || null;
    var h = Number((state.profile || {}).height);
    var pace = weightPace(28);
    var rng = state.wtRange || 90;

    // ---- 目前體重
    var hero;
    if (!now) {
      hero = '<div class="card hero">' +
        '<p class="card-title">體重</p>' +
        '<div class="hero-kcal">—</div>' +
        '<div class="hero-sub">還沒有任何體重紀錄。在下面填一個數字，之後每天量一次就會長出趨勢線。</div>' +
        (goal ? '<div class="hero-sub">目標 ' + fmt(goal, 1) + " kg</div>" : "") +
      "</div>";
    } else {
      var daysAgo = Math.round((Date.parse(today + "T12:00:00") - Date.parse(now.key + "T12:00:00")) / 86400000);
      var diff = goal ? now.kg - goal : 0;
      var bmi = h > 0 ? now.kg / (h / 100) / (h / 100) : 0;
      var startKg = earliestWeight();
      var totalMove = startKg && goal ? Math.abs(startKg.kg - goal) : 0;
      var doneMove = startKg && goal ? (goal < startKg.kg ? startKg.kg - now.kg : now.kg - startKg.kg) : 0;
      var pct = totalMove > 0.2 ? Math.max(0, Math.min(100, doneMove / totalMove * 100)) : 0;
      hero = '<div class="card hero">' +
        '<p class="card-title">體重' +
          '<a href="#/body" style="float:right;font-size:12px;font-weight:400;color:var(--accent);text-decoration:none">改目標／身高</a></p>' +
        '<div class="hero-kcal">' + fmt(now.kg, 1) + "<span>kg</span></div>" +
        '<div class="hero-sub">' +
          (daysAgo === 0 ? "今天量的" : daysAgo === 1 ? "昨天量的" : daysAgo + " 天前量的（" + now.key.slice(5).replace("-", "/") + "）") +
          (bmi > 0 ? " · BMI " + fmt(bmi, 1) + "（" + bmiTag(bmi).label + "）" : "") +
        "</div>" +
        (goal
          ? '<div class="wt-goal-line">目標 ' + fmt(goal, 1) + " kg · " +
            (Math.abs(diff) < 0.05 ? "已經在目標上"
              : diff > 0 ? "還要減 " + fmt(diff, 1) + " kg" : "還要增 " + fmt(-diff, 1) + " kg") +
            (startKg && totalMove > 0.2 ? "（從 " + fmt(startKg.kg, 1) + " kg 起算，已走 " + Math.round(pct) + "%）" : "") +
            "</div>" +
            (totalMove > 0.2 ? '<div class="wt-bar"><i style="width:' + pct.toFixed(0) + '%"></i></div>' : "") +
            (pace.ok ? '<p class="card-sub" style="margin:6px 0 0">' + esc(wtEta(now.kg, goal, pace.perWeek)) + "</p>" : "")
          : '<p class="card-sub" style="margin:6px 0 0">還沒有目標體重；到「身體」頁填一個，這裡會算出還差多少、還要幾週。</p>') +
      "</div>";
    }

    // ---- 趨勢
    var pts = weightSeries(rng);
    var trend;
    if (pts.length < 2) {
      trend = '<div class="card">' +
        '<p class="card-title">' + wtRangeLabel(rng) + "的體重趨勢</p>" +
        '<p class="card-sub">目前這個區間只有 ' + pts.length + " 筆，再量 " + (2 - pts.length) +
          " 次就能畫折線。體重一天差 0.5 kg 是正常的（水、鹽分、上廁所），看趨勢不要看單天。</p>" +
      "</div>";
    } else {
      var first = pts[0], last = pts[pts.length - 1], delta = last.kg - first.kg;
      var lo = pts.slice().sort(function (a, b) { return a.kg - b.kg; })[0];
      var hi = pts.slice().sort(function (a, b) { return b.kg - a.kg; })[0];
      trend = '<div class="card">' +
        '<p class="card-title">' + wtRangeLabel(rng) + "的體重趨勢</p>" +
        '<div class="chips" style="margin:6px 0 8px">' +
          WT_RANGES.map(function (n) {
            return '<button class="chip" data-wrange="' + n + '" aria-pressed="' +
              (rng === n ? "true" : "false") + '">' + n + " 天</button>";
          }).join("") +
        "</div>" +
        "<div>" + weightTrendSvg(168, rng) + "</div>" +
        '<div class="wsum">' +
          '<div><b>' + fmt(first.kg, 1) + "</b><span>起點 " + first.key.slice(5).replace("-", "/") + "</span></div>" +
          '<div><b>' + fmt(last.kg, 1) + "</b><span>現在 " + last.key.slice(5).replace("-", "/") + "</span></div>" +
          '<div><b style="color:' + (delta < -0.05 ? "#0f7b5f" : delta > 0.05 ? "#c2521f" : "inherit") + '">' +
            (Math.abs(delta) < 0.05 ? "±0.0" : (delta < 0 ? "−" : "＋") + fmt(Math.abs(delta), 1)) +
            "</b><span>這段變化（kg）</span></div>" +
        "</div>" +
        '<div class="wt-mini">' + pts.length + " 筆紀錄 · 最高 " + fmt(hi.kg, 1) + " kg（" +
          hi.key.slice(5).replace("-", "/") + "）· 最低 " + fmt(lo.kg, 1) + " kg（" +
          lo.key.slice(5).replace("-", "/") + "）</div>" +
        (pace.ok
          ? '<p class="card-sub" style="margin:8px 0 0">近 28 天用迴歸算：每週 ' +
            (pace.perWeek < 0 ? "−" : perkSign(pace.perWeek)) + fmt(Math.abs(pace.perWeek), 2) + " kg" +
            (Number((state.profile || {}).targetWeight) ? "。" + esc(wtEta(now ? now.kg : last.kg, goal, pace.perWeek)) : "") +
            "</p>"
          : '<p class="card-sub" style="margin:8px 0 0">近 28 天只有 ' + (pace.n || 0) + " 筆，至少 3 筆、跨 10 天以上才算得出速度。</p>") +
        weekLine() +
        '<p class="small" style="margin:8px 0 0">點圖上的圓點，就能改那一天量的體重。</p>' +
      "</div>";
    }

    // ---- 記錄（新增／修改／刪除）
    var pickDay = state.wtDate || today;
    if (pickDay > today) pickDay = today;
    var pickKg = weightOf(pickDay);
    var recent = keys.slice(-12).reverse();
    function chgTxt(k) {
      var i = keys.indexOf(k);
      if (i <= 0) return "";
      var d = Number(state.weight[k]) - Number(state.weight[keys[i - 1]]);
      if (Math.abs(d) < 0.05) return "±0";
      return (d < 0 ? "−" : "＋") + fmt(Math.abs(d), 1);
    }
    var newestKey = keys.length ? keys[keys.length - 1] : today;
    var stale = pickDay !== today;
    var record = '<div class="card">' +
      '<p class="card-title">記錄體重' +
        (stale ? '<button class="link-btn" id="wt-latest" style="float:right;font-size:12px;font-weight:400">回到最新一筆</button>' : "") +
      "</p>" +
      (stale ? '<p class="card-sub">正在看 ' + pickDay.slice(5).replace("-", "/") +
        "（最新一筆是 " + newestKey.slice(5).replace("-", "/") + "，" + fmt(state.weight[newestKey], 1) + " kg）</p>" : "") +
      '<div class="field"><label>日期</label>' +
        '<input id="wt-date" type="date" max="' + today + '" value="' + pickDay + '"></div>' +
      '<div class="field"><label>公斤</label>' +
        '<input id="wt-kg" type="number" step="0.1" inputmode="decimal" placeholder="例如 70.5" value="' +
        (pickKg || "") + '"></div>' +
      '<div style="display:flex;gap:8px;margin-top:8px">' +
        '<button class="btn" id="wt-save2" style="flex:1">' + (pickKg ? "改這天的體重" : "存這天的體重") + "</button>" +
        (pickKg ? '<button class="btn secondary" id="wt-del2" style="flex:0 0 auto;width:auto;padding:13px 18px">刪除</button>' : "") +
      "</div>" +
      '<p class="small" style="margin:8px 0 0">量法固定就好（早上起床上完廁所、空腹），一天波動 0.5 kg 是水不是脂肪。</p>' +
      (recent.length
        ? '<div class="wt-list" style="margin-top:12px">' +
          recent.map(function (k) {
            return '<div class="wt-row' + (k === pickDay ? " on" : "") + '">' +
              '<span class="wt-d">' + k.slice(5).replace("-", "/") + "</span>" +
              '<span class="wt-k">' + fmt(state.weight[k], 1) + " kg</span>" +
              '<span class="wt-c">' + chgTxt(k) + "</span>" +
              '<button class="wt-x" data-wdel="' + k + '" aria-label="刪除這筆" title="刪除這筆">✕</button>' +
            "</div>";
          }).join("") + "</div>"
        : '<p class="small" style="margin:8px 0 0">還沒有紀錄。</p>') +
    "</div>";

    // ---- 跟熱量對照
    var cal = calibrate(14);
    var cmp = "";
    if (cal && cal.enough) {
      var pd = Math.round(cal.perDay);                  // 正＝每天盈餘、負＝每天赤字
      var cmpLine = Math.abs(pd) < 40
        ? "這 14 天體重幾乎沒動，吃進來的和消耗的差不多打平（每日差 " + fmt(pd) + " kcal）。"
        : pd > 0
          ? "這 14 天體重往上，換算每天大約多 " + fmt(pd) + " kcal；不是記錯，就是份量比想像中大。"
          : "這 14 天體重往下，換算每天大約少 " + fmt(-pd) + " kcal，跟「每週 " +
            fmt(Math.abs(pd * 7 / 7700), 2) + " kg」對得上。";
      cmp = '<div class="card">' +
        '<p class="card-title">體重跟吃的對得上嗎（近 14 天）</p>' +
        '<div class="wsum">' +
          '<div><b>' + fmt(cal.avg) + '</b><span>平均每天吃（kcal）</span></div>' +
          '<div><b>' + (Math.abs(cal.kgDelta) < 0.05 ? "±0.0" : (cal.kgDelta < 0 ? "−" : "＋") + fmt(Math.abs(cal.kgDelta), 1)) +
            '</b><span>體重變化（kg）</span></div>' +
          '<div><b>' + (pd > 0 ? "＋" : pd < 0 ? "−" : "") + fmt(Math.abs(pd)) + '</b><span>推估每天差（kcal）</span></div>' +
        "</div>" +
        '<p class="card-sub" style="margin:8px 0 0">' + esc(cmpLine) + "</p>" +
        '<p class="small" style="margin:8px 0 0">用「吃了多少」和「體重怎麼變」互相對帳：漏記的日子會讓平均偏低，單日 ±0.5 kg 是水不是脂肪。</p>' +
      "</div>";
    }

    view.innerHTML = hero + trend + record + cmp;

    view.querySelectorAll("[data-wrange]").forEach(function (b) {
      b.addEventListener("click", function () {
        state.wtRange = Number(b.getAttribute("data-wrange")) || 90;
        saveViewSpan();
        render();
      });
    });
    function saveFromForm() {
      var d = $("#wt-date"), k = $("#wt-kg");
      if (!d || !k) return;
      var key = d.value || todayKey();
      var kg = Number(k.value);
      if (!(kg > 20) || kg > 400) { toast("公斤數怪怪的，介於 20–400 之間"); return; }
      setWeight(key, kg);
      state.wtDate = key;
      toast(dayLabel(key) + " 記 " + fmt(kg, 1) + " kg");
      render();
    }
    var saveBtn = $("#wt-save2");
    if (saveBtn) saveBtn.addEventListener("click", saveFromForm);
    var delBtn = $("#wt-del2");
    if (delBtn) delBtn.addEventListener("click", function () {
      var k = $("#wt-date").value || todayKey();
      setWeight(k, 0);
      toast(dayLabel(k) + " 的體重已刪除");
      render();
    });
    view.querySelectorAll("[data-wdel]").forEach(function (b) {
      b.addEventListener("click", function () {
        var k = b.getAttribute("data-wdel");
        setWeight(k, 0);
        toast(dayLabel(k) + " 的體重已刪除");
        render();
      });
    });
    view.querySelectorAll("[data-wpt]").forEach(function (c) {
      c.addEventListener("click", function () {
        state.wtDate = c.getAttribute("data-wpt");
        render();
      });
    });
    if ($("#wt-latest")) $("#wt-latest").addEventListener("click", function () {
      state.wtDate = null;
      render();
      var heroEl = view.querySelector(".hero");
      if (heroEl) heroEl.scrollIntoView({ block: "start", behavior: "smooth" });
    });
    var dtIn = $("#wt-date");
    if (dtIn) dtIn.addEventListener("change", function () { state.wtDate = dtIn.value || todayKey(); render(); });
  }

  // 這 7 天 vs 前 7 天的平均（避開單日水分，比「昨天比今天」有意義）
  function weekLine() {
    var t = todayKey(), out = [];
    function avgOf(fromDaysAgo, toDaysAgo) {
      var v = [];
      for (var i = fromDaysAgo; i >= toDaysAgo; i--) {
        var k = shiftKey(t, -i), kg = weightOf(k);
        if (kg) v.push(kg);
      }
      return v.length ? { avg: v.reduce(function (a, b) { return a + b; }, 0) / v.length, n: v.length } : null;
    }
    var a = avgOf(6, 0), b = avgOf(13, 7);
    if (!a) return "";
    var txt = "這 7 天平均 " + fmt(a.avg, 1) + " kg（" + a.n + " 筆）";
    if (!b) return '<div class="wt-mini">' + txt + "；上一個 7 天沒有紀錄，過幾週就能比。</div>";
    var d = a.avg - b.avg;
    return '<div class="wt-mini">' + txt + " · 前 7 天 " + fmt(b.avg, 1) + " kg（" + b.n + " 筆）· " +
      "本週比上週 " + (Math.abs(d) < 0.05 ? "幾乎沒變" :
        (d < 0 ? "少 " : "多 ") + fmt(Math.abs(d), 1) + " kg") + "</div>";
  }

  function perkSign(v) { return v >= 0 ? "＋" : "−"; }

  // ================================================================ v151 檢驗獨立頁
  // 檢驗數值本來散在「身體 → 檢驗／趨勢／對照」三段，v151 像體重那樣獨立一頁：
  // 這次幾項超出 → 一句結論 → 單項歷史線（可切項目、可點圓點改數字）→ 記錄 → 跟體重對照
  var LB_ORDER = ["hba1c", "fpg", "egfr", "creat", "ua"];
  function lbFieldList() {
    return LB_ORDER.map(function (k) {
      return LAB_FIELDS.filter(function (f) { return f.k === k; })[0];
    }).filter(Boolean);
  }
  function lbBadge(st) { return st === "in" ? "在範圍" : st === "high" ? "偏高" : "偏低"; }

  function renderLab() {
    var keys = labKeys();
    var today = todayKey();
    var lastKey = keys.length ? keys[keys.length - 1] : null;
    var prevKey = keys.length > 1 ? keys[keys.length - 2] : null;
    var flds = lbFieldList();
    var pick = labPickKey();
    if (!pick) pick = flds.length ? flds[0].k : "hba1c";
    var pf = LAB_FIELDS.filter(function (x) { return x.k === pick; })[0] || flds[0];
    var spanDays = state.lbSpan || 0;

    // ---- 這次抽血
    var hero;
    if (!lastKey) {
      hero = '<div class="card hero">' +
        '<p class="card-title">檢驗數值</p>' +
        '<div class="hero-kcal">—</div>' +
        '<div class="hero-sub">還沒有任何檢驗紀錄。回診抽血後把報告上的數字填進來（留空的項目不記），這裡就會排成趨勢。</div>' +
        '<p class="small" style="margin:8px 0 0">參考區間用常見值（依性別），實際以你的檢驗報告為準；App 不做診斷。</p>' +
      "</div>";
    } else {
      var cur = state.labs[lastKey] || {}, prv = prevKey ? (state.labs[prevKey] || {}) : {};
      var got = flds.filter(function (f) { return Number(cur[f.k]) > 0; });
      var out = got.filter(function (f) { return labState(f, Number(cur[f.k])) !== "in"; });
      var nv = nextVisitDays();
      var cells = flds.map(function (f) {
        var v = Number(cur[f.k]) || null;
        var st = v == null ? "none" : labState(f, v);
        var pv = Number(prv[f.k]) || null;
        var d = v != null && pv != null ? v - pv : null;
        var eps = f.dec === 0 ? 0.5 : (f.dec === 1 ? 0.05 : 0.005);
        return '<button class="lb-cell ' + (st === "in" ? "in" : st === "none" ? "none" : "out") +
          (f.k === pick ? " on" : "") + '" data-lbfield="' + f.k + '">' +
          '<b>' + esc(f.label) + "</b>" +
          '<span class="lb-v">' + (v == null ? "—" : fmt(v, f.dec)) + "</span>" +
          '<i>' + (v == null ? "沒記" : lbBadge(st)) + "</i>" +
          '<span class="lb-d">' + (d == null || Math.abs(d) < eps ? "—"
            : (d > 0 ? "＋" : "−") + fmt(Math.abs(d), f.dec)) + "</span>" +
        "</button>";
      }).join("");
      hero = '<div class="card hero">' +
        '<p class="card-title">檢驗' +
          '<a href="#/body" style="float:right;font-size:12px;font-weight:400;color:var(--accent);text-decoration:none">回診設定</a></p>' +
        '<div class="hero-kcal">' + out.length + "<span> 項超出參考</span></div>" +
        '<div class="hero-sub">' + lastKey.slice(5).replace("-", "/") + " 抽血 · " + got.length +
          " 項有記" + (out.length ? "" : "，全部在參考內") +
          (prevKey ? " · 上次 " + prevKey.slice(5).replace("-", "/") : "") +
          (nv != null ? " · 距回診 " + (nv >= 0 ? nv + " 天" : "已過 " + Math.abs(nv) + " 天") : "") +
        "</div>" +
        '<div class="lb-grid">' + cells + "</div>" +
        '<p class="small" style="margin:10px 0 0">點一個項目，下面那張圖就換成它的歷史線；小字是跟上一筆的差。參考值依性別與檢驗所而異，數值怎麼解讀請帶回診給醫師。</p>' +
      "</div>";
    }

    // ---- 單項歷史趨勢
    var all = labKeysWith(pf.k);
    var use = spanDays ? labKeysRecent(pf.k, spanDays) : all;
    var pts = use.map(function (k) {
      return { key: k, v: Number(state.labs[k][pf.k]), t: new Date(k + "T12:00:00").getTime() };
    });
    var trend;
    if (!pts.length) {
      trend = '<div class="card">' +
        '<p class="card-title">' + esc(pf.label) + " 的歷史趨勢</p>" +
        '<div class="chips" style="margin:6px 0 8px">' + flds.map(function (f) {
          return '<button class="chip" data-lbfield="' + f.k + '" aria-pressed="' + (f.k === pick ? "true" : "false") + '">' +
            esc(f.label) + "</button>";
        }).join("") + "</div>" +
        '<p class="card-sub">' + esc(pf.label) + " 還沒有紀錄。" + esc(labRangeText(pf)) + "；下面記錄卡填一筆就會長出點。</p>" +
      "</div>";
    } else {
      var first = pts[0], last = pts[pts.length - 1];
      var dv = last.v - first.v;
      var eps2 = pf.dec === 0 ? 0.5 : (pf.dec === 1 ? 0.05 : 0.005);
      var good = LAB_GOOD[pf.k] || "low";
      var better = Math.abs(dv) < eps2 ? null : (good === "low" ? dv < 0 : dv > 0);
      var hi = pts.slice().sort(function (a, b) { return b.v - a.v; })[0];
      var lo = pts.slice().sort(function (a, b) { return a.v - b.v; })[0];
      var outN = pts.filter(function (p) { return labState(pf, p.v) !== "in"; }).length;
      var dirTxt = better === null ? "跟第一次差不多（差不到可以判讀的幅度）"
        : better ? "往好的方向走（" + (good === "low" ? "越低越好" : "越高越好") + "）"
        : "往要留意的方向走，回診時可問這一項";
      trend = '<div class="card">' +
        '<p class="card-title">' + esc(pf.label) + " 的歷史趨勢" +
          '<span style="float:right;font-size:12px;font-weight:400;color:var(--muted)">' + esc(pf.unit) + " · " + esc(labRangeText(pf)) + "</span></p>" +
        '<div class="chips wrap" style="margin:6px 0 6px">' + flds.map(function (f) {
          return '<button class="chip" data-lbfield="' + f.k + '" aria-pressed="' + (f.k === pick ? "true" : "false") + '">' +
            esc(f.label) + "</button>";
        }).join("") + "</div>" +
        '<div class="chips" style="margin:0 0 8px">' +
          '<button class="chip" data-lbspan="0" aria-pressed="' + (!spanDays ? "true" : "false") + '">全部</button>' +
          '<button class="chip" data-lbspan="365" aria-pressed="' + (spanDays ? "true" : "false") + '">近 1 年</button>' +
        "</div>" +
        "<div>" + labTrendSvg(pf, pts) + "</div>" +
        '<div class="wsum">' +
          '<div><b>' + fmt(first.v, pf.dec) + "</b><span>第一次 " + first.key.slice(5).replace("-", "/") + "</span></div>" +
          '<div><b>' + fmt(last.v, pf.dec) + "</b><span>最近 " + last.key.slice(5).replace("-", "/") + "</span></div>" +
          '<div><b style="color:' + (better === null ? "inherit" : better ? "#0f7b5f" : "#c2521f") + '">' +
            (Math.abs(dv) < eps2 ? "＝" : (dv > 0 ? "＋" : "−") + fmt(Math.abs(dv), pf.dec)) +
            "</b><span>這段變化（" + esc(pf.unit) + "）</span></div>" +
        "</div>" +
        '<div class="wt-mini">' + pts.length + " 筆 · 最高 " + fmt(hi.v, pf.dec) + "（" + hi.key.slice(5).replace("-", "/") +
          "）· 最低 " + fmt(lo.v, pf.dec) + "（" + lo.key.slice(5).replace("-", "/") + "）" +
          (outN ? " · " + outN + " 筆超出參考（橘點）" : " · 都在參考內") +
          (all.length > pts.length ? "（顯示 " + pts.length + "/" + all.length + " 筆）" : "") + "</div>" +
        '<p class="card-sub" style="margin:8px 0 0">' + esc(dirTxt) + "。綠底是常用參考區間；點圖上的圓點可以改那一次的數字。</p>" +
        (pts.length < 2 ? '<p class="small" style="margin:6px 0 0">這一項只有 1 筆，再抽一次血就會連成線。</p>' : "") +
      "</div>";
    }

    // ---- 記錄（新增／修改／刪除）
    var pickDay = state.lbDate || today;
    if (pickDay > today) pickDay = today;
    var curPick = state.labs[pickDay] || {};
    var hasPick = LAB_FIELDS.some(function (f) { return Number(curPick[f.k]) > 0; });
    var inputs = flds.map(function (f) {
      var v = curPick[f.k];
      return '<label class="lb-in"><span>' + esc(f.label) + "<small>" + esc(f.unit) + "</small></span>" +
        '<input id="lb-' + f.k + '" type="number" step="' + (f.dec ? "0.1" : "1") + '" inputmode="decimal" placeholder="" value="' +
          (v == null ? "" : v) + '">' +
        '<em class="lb-ref">' + esc(labRangeText(f)) + "</em></label>";
    }).join("");
    var recent = keys.slice(-6).reverse();
    var newestLab = keys.length ? keys[keys.length - 1] : "";
    var staleLab = state.lbDate && pickDay !== today && pickDay !== newestLab;
    var record = '<div class="card">' +
      '<p class="card-title">記錄檢驗' +
        (staleLab ? '<button class="link-btn" id="lb-latest" style="float:right;font-size:12px;font-weight:400">回到最近一筆</button>' : "") +
      "</p>" +
      (staleLab ? '<p class="card-sub">正在看 ' + pickDay.slice(5).replace("-", "/") +
        (newestLab && newestLab !== pickDay ? "（最近一次是 " + newestLab.slice(5).replace("-", "/") + "）" : "（這天沒有紀錄）") +
        "</p>" : "") +
      '<p class="card-sub">照檢驗報告填，留空的項目不會記。同一天再存一次就是改數字。</p>' +
      '<div class="field"><label>抽血日期</label>' +
        '<input id="lb-date" type="date" max="' + today + '" value="' + pickDay + '"></div>' +
      '<div class="lb-ins">' + inputs + "</div>" +
      '<div style="display:flex;gap:8px;margin-top:10px">' +
        '<button class="btn" id="lb-save" style="flex:1">' + (hasPick ? "改這一天的數字" : "記這一天") + "</button>" +
        (hasPick ? '<button class="btn secondary" id="lb-del" style="flex:0 0 auto;width:auto;padding:13px 18px">刪除</button>' : "") +
      "</div>" +
      (recent.length
        ? '<div class="lb-list" style="margin-top:12px">' + recent.map(function (k) {
            var v = state.labs[k] || {};
            var bits = flds.map(function (f) {
              var x = Number(v[f.k]) || null;
              if (x == null) return "";
              var st = labState(f, x);
              return '<span class="lb-bit' + (st === "in" ? "" : " out") + '">' + esc(f.label) + " " + fmt(x, f.dec) + "</span>";
            }).filter(Boolean).join("");
            return '<div class="lb-row' + (k === pickDay ? " on" : "") + '">' +
              '<span class="lb-row-d">' + k.slice(5).replace("-", "/") + "</span>" +
              '<span class="lb-row-v">' + bits + "</span>" +
              '<button class="lb-x" data-lbdel="' + k + '" aria-label="刪除這筆" title="刪除這筆">✕</button>' +
            "</div>";
          }).join("") + "</div>"
        : "") +
      '<p class="small" style="margin:8px 0 0">存在這台手機（' + LAB_KEY + "），不會上傳。數值異常請回診，App 不做診斷。</p>" +
    "</div>";

    var verdict = labVerdictCard();
    var dual = labVsWeightCard();
    var tail = '<div class="card tail">' +
      '<p class="card-title">回診要帶什麼</p>' +
      '<p class="card-sub">這頁的趨勢、統計頁最下方的 A4 回診報表（含檢驗前 30 天的飲食），一起帶去；要問的問題直接寫在報表下方。</p>' +
      '<a class="btn secondary" href="#/stats" style="display:inline-block;width:auto;padding:9px 14px;font-size:14px;text-decoration:none">去統計頁看報表 →</a>' +
    "</div>";

    view.innerHTML = hero + verdict + trend + record + dual + tail;

    // ---- 事件
    function fillDay(k) { state.lbDate = k || todayKey(); render(); }
    if ($("#lb-latest")) $("#lb-latest").addEventListener("click", function () {
      var last = keys.length ? keys[keys.length - 1] : "";
      state.lbDate = last;                       // 回到最近一筆，表單直接載入那次的數字
      render();
      var tEl = $("#lb-date") ? $("#lb-date").closest(".card") : null;
      if (tEl) tEl.scrollIntoView({ block: "start", behavior: "smooth" });
    });
    view.querySelectorAll("[data-lbfield]").forEach(function (b) {
      b.addEventListener("click", function () {
        state.labPick = b.getAttribute("data-lbfield");
        render();
      });
    });
    view.querySelectorAll("[data-lbspan]").forEach(function (b) {
      b.addEventListener("click", function () {
        state.lbSpan = Number(b.getAttribute("data-lbspan")) || 0;
        saveViewSpan();
        render();
      });
    });
    view.querySelectorAll("[data-lbpt]").forEach(function (c) {
      c.addEventListener("click", function () { fillDay(c.getAttribute("data-lbpt")); });
    });
    view.querySelectorAll("[data-labpick]").forEach(function (b) {
      b.addEventListener("click", function () {
        state.labPick = b.getAttribute("data-labpick");
        render();
      });
    });
    var dIn = $("#lb-date");
    if (dIn) dIn.addEventListener("change", function () { fillDay(dIn.value); });
    var saveBtn = $("#lb-save");
    if (saveBtn) saveBtn.addEventListener("click", function () {
      var key = ($("#lb-date") && $("#lb-date").value) || todayKey();
      if (key > todayKey()) { toast("日期不能是未來"); return; }
      var rec = {}, n = 0;
      flds.forEach(function (f) {
        var el = $("#lb-" + f.k);
        if (!el) return;
        var v = Number(el.value);
        if (el.value !== "" && v > 0 && v < 2000) { rec[f.k] = v; n++; }
      });
      if (!n) { toast("至少填一項數字再存"); return; }
      state.labs[key] = rec;
      saveLabs();
      state.lbDate = key;
      state.labPick = Object.keys(rec)[0];
      toast(dayLabel(key) + " 記了 " + n + " 項檢驗");
      render();
    });
    function delDay(key) {
      delete state.labs[key];
      saveLabs();
      toast(dayLabel(key) + " 的檢驗紀錄已刪除");
      render();
    }
    var delBtn = $("#lb-del");
    if (delBtn) delBtn.addEventListener("click", function () {
      delDay(($("#lb-date") && $("#lb-date").value) || todayKey());
    });
    view.querySelectorAll("[data-lbdel]").forEach(function (b) {
      b.addEventListener("click", function () { delDay(b.getAttribute("data-lbdel")); });
    });
  }

  function renderWater() {
    var g = state.goals, goal = g.water || 2000;
    var today = todayKey();
    var key = state.waterDay || today;
    if (key > today) key = today;
    var isToday = key === today;
    var ml = waterOf(key), items = waterItems(key);
    var pct = Math.min(100, goal ? ml / goal * 100 : 0);
    var n = 14, list = [], base = new Date();
    for (var i = n - 1; i >= 0; i--) {
      var k = todayKey(new Date(base.getTime() - i * 86400000));
      list.push({ key: k, ml: waterOf(k) });
    }
    var logged = list.filter(function (d) { return d.ml > 0; });
    var hit = list.filter(function (d) { return d.ml >= goal; }).length;
    var sum = logged.reduce(function (a, d) { return a + d.ml; }, 0);
    var avg = logged.length ? Math.round(sum / logged.length) : 0;
    var best = list.slice().sort(function (a, b) { return b.ml - a.ml; })[0];

    var hist = [], b30 = new Date();
    for (var j = 1; j < 30; j++) {
      var k2 = todayKey(new Date(b30.getTime() - j * 86400000));
      var v = waterOf(k2);
      if (v > 0) hist.push({ key: k2, ml: v });
    }

    view.innerHTML =
      '<div class="card hero water-hero">' +
        '<p class="card-title">' + (isToday ? "今天喝了多少"
          : "補記 " + dayLabel(key) +
            '<a href="#" id="water-back-today" style="float:right;font-size:12px;font-weight:400;color:var(--accent);text-decoration:none">回今天</a></p>') +
        '<div class="hero-kcal">' + fmt(ml) + "<span>ml</span></div>" +
        '<div class="hero-sub">目標 ' + fmt(goal) + " ml · " +
          (ml >= goal ? "已達標（多 " + fmt(ml - goal) + " ml）" : "還差 " + fmt(goal - ml) + " ml") + "</div>" +
        '<div class="water-bar"><i style="width:' + pct.toFixed(0) + "%;background:" +
          (ml >= goal ? "#2f7fd4" : "#5aa9e6") + '"></i></div>' +
        '<div class="portion-row" style="margin-top:14px">' +
          [250, 350, 600].map(function (x) {
            return '<button class="portion-chip" data-water="' + x + '">＋' + x +
              ' <span class="muted-sm">' + ({ 250: "一杯", 350: "馬克杯", 600: "寶特瓶" })[x] + "</span></button>";
          }).join("") +
        "</div>" +
        '<div class="water-add"><input id="water-custom" type="number" inputmode="numeric" ' +
          'placeholder="自訂 ml" min="1" /><button class="mini-btn" id="water-add">加入</button></div>' +
        (items.length
          ? '<p class="small" style="margin-top:10px;text-align:center">' + (isToday ? "今天 " : "這天 ") +
            items.length + " 次，共 " + fmt(ml) +
            ' ml · <button class="link-btn" id="water-undo">撤銷上一次（' +
            fmt(items[items.length - 1].ml) + " ml）</button></p>"
          : '<p class="small" style="margin-top:10px;text-align:center">' +
            (isToday ? "一天分幾次加都可以，這裡會自己加總。"
              : "這天還沒有紀錄；從上面選一杯就會記到這天。") + "</p>") +
      "</div>" +
      '<div class="card">' +
        '<p class="card-title">近 14 天</p>' +
        '<p class="card-sub">深藍＝達標，淺藍＝有喝但沒到目標，灰底＝那天沒紀錄。點柱子可以補那一天。</p>' +
        '<div style="margin:6px 0 2px">' + waterBarsSvg(14, key) + "</div>" +
        '<div class="wsum">' +
          '<div><b>' + fmt(avg) + "</b><span>ml／有紀錄的日子</span></div>" +
          '<div><b>' + hit + " / " + n + "</b><span>天達標</span></div>" +
          '<div><b>' + (best && best.ml ? fmt(best.ml) : "—") + "</b><span>最多的一天" +
            (best && best.ml ? "（" + best.key.slice(5).replace("-", "/") + "）" : "") + "</span></div>" +
        "</div>" +
      "</div>" +
      waterVerdictCard(list, goal) +
      '<div class="card">' +
        '<p class="card-title">前 30 天有紀錄的日子</p>' +
        (hist.length
          ? '<div class="vs-list">' + hist.slice(0, 15).map(function (d) {
              var ok = d.ml >= goal;
              return '<div class="vs-row">' +
                '<button class="vs-day" data-water-day="' + d.key + '"' +
                  (d.key === key ? ' style="font-weight:700"' : "") + ">" + d.key.slice(5).replace("-", "/") +
                  " 週" + "日一二三四五六"[new Date(d.key + "T12:00:00").getDay()] + "</button>" +
                '<span class="vs-sub"><i class="wbar"><i style="width:' +
                  Math.min(100, d.ml / goal * 100).toFixed(0) + "%;background:" + (ok ? "#2f7fd4" : "#a8d0f0") +
                  '"></i></i></span>' +
                '<span class="vs-net" style="color:' + (ok ? "#2f7fd4" : "inherit") + '">' + fmt(d.ml) + " ml</span>" +
              "</div>";
            }).join("") + "</div>" +
            (hist.length > 15 ? '<p class="small" style="margin-top:6px">只列最近 15 天有紀錄的；更早的到「統計」月視圖看。</p>' : "")
          : '<p class="small" style="margin:0">這 30 天還沒有飲水紀錄。從上面的 ＋250 開始就好。</p>') +
      "</div>" +
      '<div class="card">' +
        '<p class="card-sub" style="margin:0">目標在「設定 → 每日目標 → 飲水」改；身體資料算出的建議飲水量會出現在「身體」頁。</p>' +
        '<a class="btn secondary" href="#/settings" style="text-decoration:none;margin-top:10px;display:block;text-align:center">去改飲水目標</a>' +
      "</div>";

    view.querySelectorAll("[data-water]").forEach(function (b) {
      b.addEventListener("click", function () {
        var v = Number(b.getAttribute("data-water"));
        addWater(v, key); render();
        toast("已加 " + v + " ml" + (isToday ? "" : " 到 " + dayLabel(key)));
      });
    });
    if ($("#water-add")) {
      var addC = function () {
        var inp = $("#water-custom"), v = Number(inp.value);
        if (!(v > 0)) { toast("請輸入毫升數"); return; }
        addWater(v, key); render();
        toast("已加 " + v + " ml" + (isToday ? "" : " 到 " + dayLabel(key)));
      };
      $("#water-add").addEventListener("click", addC);
      $("#water-custom").addEventListener("keydown", function (e) { if (e.key === "Enter") addC(); });
    }
    if ($("#water-undo")) {
      $("#water-undo").addEventListener("click", function () {
        var v = undoWater(key); render();
        toast(v ? "已撤銷 " + v + " ml" : "這天還沒有紀錄");
      });
    }
    if ($("#water-back-today")) {
      $("#water-back-today").addEventListener("click", function (e) {
        e.preventDefault();
        state.waterDay = null; render(); toast("回到今天");
      });
    }
    // 點清單的日期、點柱狀圖的柱子 → 都是「切到那一天補水」
    function pickDay(k) {
      state.waterDay = k === todayKey() ? null : k;
      render();
      toast(state.waterDay ? "正在補記 " + dayLabel(k) : "回到今天");
      var hero = view.querySelector(".water-hero");
      if (hero && hero.scrollIntoView) hero.scrollIntoView({ block: "start" });
    }
    view.querySelectorAll("[data-water-day]").forEach(function (b) {
      b.addEventListener("click", function () { pickDay(b.getAttribute("data-water-day")); });
    });
    view.querySelectorAll("[data-wcol]").forEach(function (r) {
      r.addEventListener("click", function () { pickDay(r.getAttribute("data-wcol")); });
    });
  }

  function renderBody() {
    var p = state.profile;
    view.innerHTML =
      bodyNav() +
      '<div class="card">' +
        '<p class="card-title">身體資料</p>' +
        '<p class="card-sub">只用來算下面的估算值，存在這台手機，不會上傳。</p>' +
        '<div class="field"><label>性別</label>' +
          '<div class="seg" id="sex-seg" style="margin:0;max-width:180px">' +
            ['male', 'female'].map(function (k) {
              return '<button data-sex="' + k + '" aria-pressed="' + (p.sex === k ? "true" : "false") + '">' +
                (k === "male" ? "男" : "女") + "</button>";
            }).join("") +
          "</div>" +
        "</div>" +
        '<div class="field"><label>年齡</label>' +
          '<input id="p-age" type="number" inputmode="numeric" min="10" max="100" value="' + (p.age || "") + '"></div>' +
        '<div class="field"><label>身高（cm）</label>' +
          '<input id="p-height" type="number" inputmode="numeric" min="100" max="230" value="' + (p.height || "") + '"></div>' +
        '<div class="field"><label>體重（kg）</label>' +
          '<input id="p-weight" type="number" inputmode="decimal" step="0.1" min="25" max="250" value="' + (p.weight || "") + '"></div>' +
        '<p class="small" style="margin-top:6px">有在「今日」量體重時，會優先採用量的數字。</p>' +
      "</div>" +
      '<div class="card">' +
        '<p class="card-title">活動量</p>' +
        '<div class="chips wrap" id="level-chips" style="margin-top:4px">' +
          LEVELS.map(function (l) {
            return '<button class="chip" data-level="' + l.k + '" aria-pressed="' +
              (String(p.level) === l.k ? "true" : "false") + '" title="' + esc(l.note) + '">' + l.label + "</button>";
          }).join("") +
        "</div>" +
        '<p class="small" id="level-note" style="margin-top:8px"></p>' +
      "</div>" +
      '<div class="card">' +
        '<p class="card-title">目標</p>' +
        '<div class="seg" id="goal3-seg" style="margin:0">' +
          GOALS3.map(function (g) {
            return '<button data-goal3="' + g.k + '" aria-pressed="' + (p.goal === g.k ? "true" : "false") + '">' + g.label + "</button>";
          }).join("") +
        "</div>" +
        '<p class="card-title" style="margin-top:16px">身體狀況（可多選）</p>' +
        '<div class="chips wrap" id="cond-chips">' +
          CONDITIONS.map(function (c) {
            return '<button class="chip" data-cond="' + c.k + '" aria-pressed="' +
              ((p.conditions || []).indexOf(c.k) > -1 ? "true" : "false") + '">' + c.label + "</button>";
          }).join("") +
        "</div>" +
        '<p class="card-title" style="margin-top:16px">目標體重</p>' +
        '<div class="field"><label>想達到（kg）</label>' +
          '<input id="p-target" type="number" inputmode="decimal" step="0.1" min="30" max="200" placeholder="例如 65" value="' +
            (p.targetWeight || "") + '"></div>' +
        '<div class="field"><label>希望幾週達成</label>' +
          '<input id="p-tweeks" type="number" inputmode="numeric" min="1" max="200" placeholder="留空＝用安全速度" value="' +
            (p.targetWeeks || "") + '"></div>' +
        '<p class="small" style="margin:8px 0 12px">填了目標體重，下面的建議熱量與飲食建議就會依它算；留空就只給通用的維持／減重數字。</p>' +
        '<p class="small" style="margin-top:10px">勾選只會調整下面顯示的比例與提醒文字，不會更動你原本的紀錄。</p>' +
      "</div>" +
      '<div id="body-result"></div>' +
      '<div class="card">' +
        '<p class="card-title">相關頁面</p>' +
        '<p class="card-sub">這一頁只放身體、檢驗與體重控制；運動與飲水各自有獨立頁面與圖表。</p>' +
        '<div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">' +
          '<a class="btn secondary" href="#/ex" style="flex:1;min-width:120px;text-decoration:none;text-align:center">🏃 運動頁</a>' +
          '<a class="btn secondary" href="#/water" style="flex:1;min-width:120px;text-decoration:none;text-align:center">💧 飲水頁</a>' +
        "</div>" +
        '<p class="small" style="margin-top:8px">運動在「今日」頁也能直接快記；238 種運動、情境組合與每週 150 分鐘進度都在運動頁。</p>' +
      "</div>" +
      '<p class="small" style="text-align:center">BMI、BMR、TDEE 與營養比例都是公式估算值，不是醫療診斷；有慢性病或懷孕請與醫師／營養師討論。</p>';

    // 性別／目標
    $("#sex-seg").addEventListener("click", function (e) {
      var b = e.target.closest("button[data-sex]"); if (!b) return;
      state.profile.sex = b.getAttribute("data-sex"); saveProfile(); render();
    });
    $("#goal3-seg").addEventListener("click", function (e) {
      var b = e.target.closest("button[data-goal3]"); if (!b) return;
      state.profile.goal = b.getAttribute("data-goal3"); saveProfile(); render();
    });
    // 數字欄位
    [["#p-age", "age", 10, 100], ["#p-height", "height", 100, 230], ["#p-weight", "weight", 25, 250]].forEach(function (t) {
      var el = $(t[0]);
      el.addEventListener("change", function () {
        var v = Number(el.value);
        if (!isFinite(v) || v < t[2] || v > t[3]) { el.value = state.profile[t[1]] || ""; toast("請輸入 " + t[2] + "–" + t[3] + " 之間"); return; }
        state.profile[t[1]] = v; saveProfile(); renderBodyResult();
      });
    });
    // 目標體重／週數
    [["#p-target", "targetWeight", 30, 200], ["#p-tweeks", "targetWeeks", 1, 200]].forEach(function (t) {
      var el = $(t[0]);
      el.addEventListener("change", function () {
        if (el.value === "") { state.profile[t[1]] = null; saveProfile(); renderBodyResult(); return; }
        var v = Number(el.value);
        if (!isFinite(v) || v < t[2] || v > t[3]) { el.value = state.profile[t[1]] || ""; toast("請輸入 " + t[2] + "–" + t[3] + " 之間"); return; }
        state.profile[t[1]] = v; saveProfile(); renderBodyResult();
      });
    });
    // 活動量
    $("#level-chips").addEventListener("click", function (e) {
      var b = e.target.closest("button[data-level]"); if (!b) return;
      state.profile.level = b.getAttribute("data-level"); saveProfile(); renderBodyResult();
      Array.prototype.forEach.call(this.querySelectorAll(".chip"), function (c) {
        c.setAttribute("aria-pressed", String(c.getAttribute("data-level") === state.profile.level));
      });
      updateLevelNote();
    });
    // 身體狀況
    $("#cond-chips").addEventListener("click", function (e) {
      var b = e.target.closest("button[data-cond]"); if (!b) return;
      var k = b.getAttribute("data-cond");
      var arr = state.profile.conditions || (state.profile.conditions = []);
      var i = arr.indexOf(k);
      if (i > -1) arr.splice(i, 1); else arr.push(k);
      saveProfile();
      b.setAttribute("aria-pressed", String(i < 0));
      renderBodyResult();
    });
    // 檢驗數值：委派在容器上，重繪不會掉
    var bodyBox = $("#body-result");
    if (bodyBox && !bodyBox._labBound) {
      bodyBox._labBound = true;
      bodyBox.addEventListener("click", function (e) {
        var del = e.target.closest("[data-lab-del]");
        if (del) {
          e.preventDefault();
          var k = del.getAttribute("data-lab-del");
          if (state.labs[k]) { delete state.labs[k]; saveLabs(); renderBodyResult(); toast("已刪除 " + k.slice(5).replace("-", "/") + " 的檢驗紀錄"); }
          return;
        }
        var wpt = e.target.closest("[data-wpt]");
        if (wpt) {
          var wk = wpt.getAttribute("data-wpt");
          state.wtEdit = state.wtEdit === wk ? null : wk;
          renderBodyResult();
          return;
        }
        if (e.target.closest("#wt-cancel")) { state.wtEdit = null; renderBodyResult(); return; }
        if (e.target.closest("#wt-latest")) {
          state.wtEdit = null;
          render();
          var heroEl = $("#view") && $("#view").querySelector(".hero");
          if (heroEl) heroEl.scrollIntoView({ block: "start", behavior: "smooth" });
          return;
        }
        if (e.target.closest("#wt-save")) {
          var el2 = $("#wt-edit"), v2 = Number(el2 && el2.value);
          if (!(v2 >= 20 && v2 <= 300)) { toast("請輸入 20–300 之間的公斤數"); return; }
          var k3 = state.wtEdit;
          setWeight(k3, v2);
          state.wtEdit = null;
          render();
          toast("已把 " + dayLabel(k3) + " 改成 " + fmt(v2, 1) + " kg");
          return;
        }
        if (e.target.closest("#wt-del")) {
          var k4 = state.wtEdit;
          setWeight(k4, 0);
          state.wtEdit = null;
          render();
          toast("已刪除 " + dayLabel(k4) + " 的體重");
          return;
        }
        var lp = e.target.closest("[data-labpick]");
        if (lp) { state.labPick = lp.getAttribute("data-labpick"); renderBodyResult(); return; }
        var save = e.target.closest("#lab-save");
        if (!save) return;
        var dk = ($("#lab-date") && $("#lab-date").value) || todayKey();
        if (dk > todayKey()) { toast("還沒到那天"); return; }
        var rec = {};
        var got = 0;
        LAB_FIELDS.forEach(function (f) {
          var el = $("#lab-" + f.k);
          var v = el && el.value !== "" ? Number(el.value) : null;
          if (v != null && (isNaN(v) || v < 0)) { el.value = ""; return; }
          if (v != null) { rec[f.k] = v; got++; }
        });
        if (!got) { toast("至少填一項數值"); return; }
        state.labs[dk] = Object.assign({}, state.labs[dk] || {}, rec);   // 同日再記只補有填的欄位
        saveLabs();
        renderBodyResult();
        toast("已記 " + dk.slice(5).replace("-", "/") + " 的檢驗數值（" + got + " 項）");
      });
      bodyBox.addEventListener("change", function (e) {
        if (!e.target || e.target.id !== "lab-date") return;
        var dk = e.target.value || todayKey();
        var rec = state.labs[dk] || {};
        LAB_FIELDS.forEach(function (f) {
          var el = $("#lab-" + f.k);
          if (el) el.value = rec[f.k] == null ? "" : rec[f.k];
        });
      });
    }

    updateLevelNote();
    renderBodyResult();
  }

  function updateLevelNote() {
    var el = $("#level-note"); if (!el) return;
    var l = LEVELS.filter(function (x) { return x.k === String(state.profile.level); })[0];
    el.textContent = l ? l.note : "";
  }

  function renderBodyResult() {
    var box = $("#body-result"); if (!box) return;
    var st = bodyStats();
    if (!st) {
      box.innerHTML = '<div class="card"><p class="card-title">估算結果</p>' +
        '<p class="card-sub">填好年齡、身高、體重就會出現 BMI、基礎代謝與建議攝取。</p></div>';
      return;
    }
    var row = function (k, v) {
      return '<div class="field"><span>' + k + '</span><span style="font-weight:600">' + v + "</span></div>";
    };
    var lvl = LEVELS.filter(function (x) { return x.k === String(st.pal); })[0];
    box.innerHTML =
      '<div class="sec" id="b-est"><div class="card">' +
        '<p class="card-title">估算結果</p>' +
        '<div class="water-top">' +
          '<div class="water-num">' + fmt(st.bmi, 1) + "<span>BMI</span></div>" +
          '<div class="water-side">' + esc(st.kg.toFixed(1)) + " kg（" + esc(st.weightFrom) + "）<br>" +
            '<b style="color:' + st.tag.color + '">' + st.tag.label + "</b></div>" +
        "</div>" +
        row("理想體重範圍", fmt(st.idealMin, 1) + "–" + fmt(st.idealMax, 1) + " kg") +
        row("基礎代謝 BMR", fmt(st.bmr) + " kcal") +
        row("總消耗 TDEE", fmt(st.tdee) + " kcal（" + (lvl ? lvl.label : "活動量 " + st.pal) + " × " + st.pal +
          (st.tadj ? "，" + (st.tadj > 0 ? "＋" : "−") + " 實測校正 " + fmt(Math.abs(st.tadj)) : "") + "）") +
        '<div class="field"><span>建議攝取</span><span style="font-weight:700;color:var(--accent);font-size:18px">' + fmt(st.target) + " kcal</span></div>" +
        '<p class="small" style="margin:6px 0 12px">' + esc(st.note) + "</p>" +
        '<div class="field"><span>蛋白質</span><span>' + fmt(st.proG) + " g（" + fmt(st.proR * 100) + "%）</span></div>" +
        '<div class="field"><span>脂肪</span><span>' + fmt(st.fatG) + " g（" + fmt(st.fatR * 100) + "%）</span></div>" +
        '<div class="field"><span>碳水化合物</span><span>' + fmt(st.carbG) + " g（" + fmt(st.carbR * 100) + "%）</span></div>" +
        row("建議飲水", fmt(st.waterMl) + " ml") +
        '<button class="btn" id="apply-goals" style="margin-top:12px">套用到每日目標</button>' +
        '<p class="small" style="margin-top:8px">會把上面的熱量、三大營養素與飲水寫進「設定 → 每日目標」，你原本的目標會被換掉。</p>' +
      "</div></div>" +
      '<div class="sec" id="b-wt">' + trendCard(st) + planCard(st) + paceCard(st) + calCard(st) + "</div>" +
      '<div class="sec" id="b-visit">' + visitCard() + "</div>" +
      '<div class="sec" id="b-lab"><div class="card">' +
        '<p class="card-title">檢驗數值有自己的頁了</p>' +
        '<p class="card-sub">每次抽血的數字、每個項目的歷史線、跟體重的對照、回診前 30 天的飲食，都搬到「檢驗」頁，身體頁不再重複。</p>' +
        '<a class="btn secondary" href="#/lab" style="display:inline-block;width:auto;padding:9px 14px;font-size:14px;text-decoration:none">去看檢驗 →</a>' +
      "</div></div>" +
      '<div class="sec" id="b-note"><div class="card">' +
        '<p class="card-title">依你的狀況提醒</p>' +
        conditionNotes(st).map(function (t) { return '<p class="small" style="margin:0 0 8px;line-height:1.6">• ' + esc(t) + "</p>"; }).join("") +
      "</div></div>";
    initBodyNav();

    function trendCard(st) {
      var pts = weightSeries(90);
      var goal = Number((state.profile || {}).targetWeight) || null;
      var head = '<p class="card-title">體重趨勢（近 90 天）</p>';
      if (pts.length < 2) {
        return '<div class="card">' + head +
          '<p class="card-sub">在「今日」頁量體重，這裡就會長出折線。目前 ' + pts.length +
          " 筆，再量 " + (2 - pts.length) + " 次就能畫。</p></div>";
      }
      var first = pts[0], last = pts[pts.length - 1];
      var delta = last.kg - first.kg;
      return '<div class="card">' + head +
        '<p class="card-sub">每一筆體重都畫上去（橫軸照真實日期，漏量不會被拉平），紫色虛線是目標體重。</p>' +
        '<div style="margin:6px 0 2px">' + weightTrendSvg() + "</div>" +
        '<div class="wsum">' +
          '<div><b>' + fmt(first.kg, 1) + "</b><span>起點 " + first.key.slice(5).replace("-", "/") + "</span></div>" +
          '<div><b>' + fmt(last.kg, 1) + "</b><span>現在 " + last.key.slice(5).replace("-", "/") + "</span></div>" +
          '<div><b style="color:' + (delta < -0.05 ? "#0f7b5f" : delta > 0.05 ? "#c2521f" : "inherit") + '">' +
            (Math.abs(delta) < 0.05 ? "±0.0" : (delta < 0 ? "−" : "＋") + fmt(Math.abs(delta), 1)) +
            '</b><span>這 90 天變化（kg）</span></div>' +
        "</div>" +
        (goal ? "" : '<p class="small" style="margin:8px 0 0">在上面「目標體重」填一個數字，圖上就會出現目標線。</p>') +
        (function () {
          if (!state.wtEdit) return '<p class="small" style="margin:8px 0 0">點圖上的圓點，就能直接改那一天量的體重。</p>';
          var k = state.wtEdit, v = weightOf(k);
          return '<div class="wt-edit">' +
            '<p class="card-title" style="margin:14px 0 2px">改 ' + k.slice(5).replace("-", "/") +
              " 的體重" + (v ? "" : "（這天沒有紀錄）") + "</p>" +
            '<div class="field"><label>公斤</label>' +
              '<input id="wt-edit" type="number" step="0.1" inputmode="decimal" placeholder="—" value="' +
              (v || "") + '"></div>' +
            '<div style="display:flex;gap:8px;margin-top:8px">' +
              '<button class="btn" id="wt-save" style="flex:1">儲存</button>' +
              '<button class="btn secondary" id="wt-del" style="flex:1">刪除這筆</button>' +
            "</div>" +
            '<p class="small" style="margin:8px 0 0"><button class="link-btn" id="wt-cancel">取消</button>' +
              '<button class="link-btn" id="wt-latest" style="margin-left:12px">回到最新一筆</button>' +
              '<span style="color:var(--muted);margin-left:8px">改完圖和下面的進度會一起重算</span></p>' +
          "</div>";
        })() +
      "</div>";
    }

    function planCard(st) {
      var pl = st.plan;
      if (!pl) return "";
      var start = st.startKg && st.startKg.kg > 0 ? st.startKg : null;
      var totalMove = start && pl.dir !== "keep" ? Math.abs(start.kg - pl.kg) : 0;
      var done = !start ? 0 : pl.dir === "lose" ? Math.max(0, start.kg - st.kg)
        : pl.dir === "gain" ? Math.max(0, st.kg - start.kg) : 0;
      var showBar = totalMove > 0.2 && done > 0.05;
      var pct = totalMove > 0 ? Math.max(0, Math.min(100, done / totalMove * 100)) : 0;
      var diffWord = pl.dir === "lose" ? "要減 " : pl.dir === "gain" ? "要增 " : "";
      var arrow = pl.dir === "lose" ? "▼" : pl.dir === "gain" ? "▲" : "＝";
      var row = function (k, v) {
        return '<div class="field"><span>' + k + '</span><span style="font-weight:600">' + v + "</span></div>";
      };
      return '<div class="card">' +
        '<p class="card-title">目標體重計畫</p>' +
        '<div class="water-top">' +
          '<div class="water-num">' + fmt(pl.kg, 1) + "<span>kg 目標</span></div>" +
          '<div class="water-side">' + (pl.dir === "keep" ? "與目前相近" :
            diffWord + fmt(Math.abs(pl.diff), 1) + " kg") + "<br>目前 " + fmt(st.kg, 1) + " kg</div>" +
        "</div>" +
        (showBar
          ? '<div class="progress" style="margin:2px 0 10px"><i style="width:' + pct.toFixed(0) + '%;background:var(--accent)"></i></div>' +
            '<p class="small" style="margin:-4px 0 10px">已走 ' + fmt(Math.min(done, totalMove), 1) + " / " + fmt(totalMove, 1) +
            " kg（起點 " + fmt(start.kg, 1) + " kg，" + esc(start.key.slice(5).replace("-", "/")) + "）</p>"
          : (start ? '<p class="small" style="margin:2px 0 10px">起點 ' + fmt(start.kg, 1) + " kg（" +
              esc(start.key.slice(5).replace("-", "/")) + "）→ 現在 " + fmt(st.kg, 1) + " kg</p>" : "")) +
        row("建議速度", pl.dir === "keep" ? "維持" : "每週 " + arrow + " " +
          fmt(pl.hitFloor ? pl.realPace : pl.pace, 2) + " kg" +
          (pl.hitFloor ? "（受熱量下限限制，做不到你設的 " + fmt(pl.pace, 2) + "）"
            : "（安全上限 " + fmt(pl.capPace, 2) + "）")) +
        row("每日熱量", fmt(pl.kcal) + " kcal（" + (pl.dir === "keep" ? "維持 TDEE " + fmt(pl.kcalReal)
          : pl.hitFloor ? "已到下限，比維持少 " + fmt(pl.delta)
          : "TDEE " + fmt(pl.kcalReal) + (pl.dir === "lose" ? " − " : " + ") + fmt(pl.delta)) + "）") +
        row("蛋白質", fmt(st.proG) + " g" + (pl.dir === "keep" ? "" : "（約體重 " + fmt(pl.perKg, 1) + " g/kg）")) +
        row("碳水／脂肪", fmt(st.carbG) + " g／" + fmt(st.fatG) + " g") +
        row("目標 BMI", fmt(pl.bmi, 1) + "（" + bmiTag(pl.bmi).label + "）") +
        row("預計達成", pl.dir === "keep" ? "—"
          : (pl.hitFloor ? pl.realEta : pl.eta).slice(5).replace("-", "/") + "（約 " +
            (pl.hitFloor ? pl.realWeeks : pl.weeksShown) + " 週）") +
        (pl.paceOk ? "" : '<p class="warn" style="margin:10px 0 0">這個速度偏快，往下看建議。</p>') +
        '<p class="card-title" style="margin:16px 0 6px">飲食上怎麼做</p>' +
        targetAdvice(st).map(function (t) {
          return '<p class="small" style="margin:0 0 8px;line-height:1.6">• ' + esc(t) + "</p>";
        }).join("") +
        '<p class="small" style="margin-top:6px">按上面「套用到每日目標」就會把 ' + fmt(pl.kcal) + " kcal 與這組營養素寫進設定。</p>" +
      "</div>";
    }

    // 實際進度卡：把「計畫速度」和「你自己的體重實際走多快」對起來，並預估達標日
    function paceCard(st) {
      var pl = st.plan;
      if (!pl || pl.dir === "keep") return "";
      var wp = weightPace(28);
      var row = function (k, v) {
        return '<div class="field"><span>' + k + '</span><span style="font-weight:600">' + v + "</span></div>";
      };
      var head = '<p class="card-title">實際進度（近 28 天體重趨勢）</p>' +
        '<p class="card-sub">用這 28 天每一筆體重做趨勢線（不是拿頭尾兩點），單日水分不會把結果帶偏。</p>';
      if (!wp.ok) {
        var need = wp.need > 0 ? "再量 " + wp.need + " 次體重" : "讓體重紀錄跨 10 天以上";
        return '<div class="card">' + head +
          '<p class="small" style="margin:0;line-height:1.6">還看不出速度，需要' + need +
          "（目前 " + wp.n + " 筆、跨 " + wp.span + " 天）。固定早上空腹量，一週 2–3 次就夠。</p>" +
          "</div>";
      }
      var perWeek = wp.perWeek;                          // 負＝往下
      var lose = perWeek < -0.05, gainW = perWeek > 0.05;
      var speedTxt = (Math.abs(perWeek) < 0.05 ? "幾乎沒動"
        : (perWeek < 0 ? "每週 ▼ " : "每週 ▲ ") + fmt(Math.abs(perWeek), 2) + " kg");
      // 安全區間：減重 0.25–0.75 且 ≤ 體重 1%；增重 0.1–0.35
      var okMin = pl.dir === "lose" ? 0.25 : 0.1;
      var okMax = pl.dir === "lose" ? Math.min(0.75, Math.max(0.25, st.kg * 0.01)) : 0.35;
      var absW = Math.abs(perWeek);
      var band, bandColor, bandNote;
      if (Math.abs(perWeek) < 0.05) {
        band = "卡住了"; bandColor = "#d98324";
        bandNote = "兩週以上沒動才是真的停滯。先確認這 28 天有沒有漏記（漏記會讓看起來吃很少卻不掉），" +
          "再從每天少 100 kcal 或每天多走 2000 步挑一個做，不要同時砍熱量又狂加運動。";
      } else if ((pl.dir === "lose" && perWeek > 0) || (pl.dir === "gain" && perWeek < 0)) {
        band = "往反方向"; bandColor = "#d98324";
        bandNote = pl.dir === "lose"
          ? "體重在上昇。常見原因是記錄不完整（只記了正餐、漏掉飲料零食）或熱量目標被覆蓋掉，" +
            "也可能是開始重訓後的水分與肌肉。先連續記 7 天完整的一日三餐再看。"
          : "體重在下滑。想增重就得真的多吃：先確認每日攝取有沒有達到目標，再看下面的熱量校準——實測消耗比公式高時，目標熱量要往上加。";
      } else if (absW < okMin) {
        band = "偏慢"; bandColor = "#6b7873";
        bandNote = "比計畫慢，但方向對。想快一點就從最容易砍的一块下手（含糖飲料、油炸），一次 100 kcal 就好。";
      } else if (absW > okMax + 0.05) {
        band = "偏快"; bandColor = "#d98324";
        bandNote = "掉（長）太快，通常一起掉的是肌肉與水分，也容易反彈。把每日熱量往上加 100–150 kcal，蛋白質不要降。";
      } else {
        band = "剛好"; bandColor = "#0f7b5f";
        bandNote = "速度落在安全區間（每週 " + fmt(okMin, 2) + "–" + fmt(okMax, 2) + " kg），照這樣走就好。";
      }
      // 照這個速度還要多久、哪一天
      var remainKg = Math.abs(pl.diff);
      var etaTxt = "—", remainTxt = "—";
      if (Math.abs(perWeek) >= 0.05 && ((pl.dir === "lose" && perWeek < 0) || (pl.dir === "gain" && perWeek > 0))) {
        var weeks = remainKg / Math.abs(perWeek);
        remainTxt = "約 " + (weeks >= 1 ? Math.round(weeks) + " 週" : Math.ceil(weeks * 7) + " 天");
        etaTxt = dateKeyOffset(Math.round(weeks * 7)).slice(5).replace("-", "/");
      }
      // 計畫 vs 實際
      var planPace = pl.hitFloor ? pl.realPace : pl.pace;
      var gap = Math.abs(absW - planPace);
      var sameDir = (pl.dir === "lose" && perWeek < 0) || (pl.dir === "gain" && perWeek > 0);
      var gapTxt = !sameDir ? "方向跟計畫相反" : gap < 0.12 ? "跟計畫差不多" :
        (absW < planPace ? "比計畫慢 " + fmt(planPace - absW, 2) + " kg／週" : "比計畫快 " + fmt(absW - planPace, 2) + " kg／週");

      return '<div class="card">' + head +
        '<div class="water-top">' +
          '<div class="water-num">' + (Math.abs(perWeek) < 0.05 ? "0" : (perWeek < 0 ? "−" : "+") + fmt(Math.abs(perWeek), 2)) +
            '<span>kg／週</span></div>' +
          '<div class="water-side">' + wp.n + " 筆、跨 " + wp.span + " 天<br>" +
            '<b style="color:' + bandColor + '">' + band + "</b></div>" +
        "</div>" +
        row("實際", speedTxt + "（" + fmt(wp.firstKg, 1) + " → " + fmt(wp.lastKg, 1) + "）") +
        row("計畫", "每週 " + (pl.dir === "lose" ? "▼ " : "▲ ") + fmt(planPace, 2) + " kg · " + gapTxt) +
        row("剩下要" + (pl.dir === "lose" ? "減" : "增"), fmt(remainKg, 1) + " kg") +
        row("照這個速度", remainTxt + (etaTxt === "—" ? "" : "（" + etaTxt + "）")) +
        '<p class="small" style="margin:10px 0 0;line-height:1.6">' + esc(bandNote) + "</p>" +
        '<p class="small" style="margin:8px 0 0">「照這個速度」是用你自己的體重趨勢推的，' +
          '不是理想值；速度一變它就會跟著變。要改速度就去上面改目標週數。</p>' +
      "</div>";
    }

    // 熱量校準卡：把「吃了多少」和「體重怎麼變」對起來，回推真正的總消耗
    function calCard(st) {
      var c = calibrate(14);
      var row = function (k, v) {
        return '<div class="field"><span>' + k + '</span><span style="font-weight:600">' + v + "</span></div>";
      };
      var winTxt = "最近 " + c.win + " 天（" + c.start.slice(5).replace("-", "/") + "–" +
        c.end.slice(5).replace("-", "/") + "）";
      var head = '<p class="card-title">熱量校準（用你自己的紀錄回推）</p>' +
        '<p class="card-sub">' + esc(winTxt) + "：把平均吃了多少和體重實際變化對起來，算出你真正的每日總消耗，" +
        "再跟公式估的 TDEE 比。這比公式準，因為它用的是你的身體。</p>";
      var foot = '<p class="small" style="margin:10px 0 0;line-height:1.6">' +
        "• 只算「有紀錄的日子」的平均；漏記會讓平均偏低，看起來像代謝慢。" +
        "<br>• 體重請固定早上、上完廁所、空腹量；單日 ±0.5 kg 多半是水和食物重量。" +
        "<br>• 7700 kcal ≈ 1 kg 脂肪，這是估算，不是醫療建議。</p>";

      // 資料不夠：講清楚還缺什麼
      if (!c.wA || !c.wB || c.span < 5 || c.days < 3) {
        var need = [];
        if (!c.wA || !c.wB) need.push("至少兩次體重紀錄（相隔 7 天以上）");
        else if (c.span < 5) need.push("兩次體重相隔至少 5 天（目前 " + c.span + " 天）");
        if (c.days < 3) need.push("至少 3 天有飲食紀錄（目前 " + c.days + " 天）");
        return '<div class="card">' + head +
          '<p class="small" style="margin:0;line-height:1.6">還不能校準，需要：' +
          need.map(function (t) { return "「" + esc(t) + "」"; }).join("、") + "。</p>" +
          '<p class="small" style="margin:8px 0 0">先照上面公式的數字吃 1–2 週，邊記邊量體重，資料夠了這一格就會自動出現結果。</p>' +
          "</div>";
      }

      var diff = Math.round(c.measured - st.tdeeBase);       // 實測 vs 純公式
      var adjNow = Math.round(st.tadj);
      var body =
        row("平均每日攝取", fmt(c.avg) + " kcal") +
        '<p class="small" style="margin:2px 0 10px">' + c.days + " 天有紀錄，共 " + fmt(c.total) + " kcal</p>" +
        row("體重變化", (c.kgDelta <= -0.05 ? "−" : c.kgDelta >= 0.05 ? "＋" : "") + fmt(Math.abs(c.kgDelta), 1) + " kg") +
        '<p class="small" style="margin:2px 0 10px">' +
          (c.smooth
            ? "前 " + c.wA.n + " 筆平均 " + fmt(c.wA.kg, 1) + " → 後 " + c.wB.n + " 筆平均 " + fmt(c.wB.kg, 1) +
              "（相隔 " + c.span + " 天，單日水分波動已平均掉）"
            : (c.wA ? c.wA.key.slice(5).replace("-", "/") : "—") + " " + fmt(c.wA.kg, 1) + " → " +
              (c.wB ? c.wB.key.slice(5).replace("-", "/") : "—") + " " + fmt(c.wB.kg, 1) +
              "（相隔 " + c.span + " 天）") + "</p>" +
        row("每天的能量差", (c.perDay <= 0 ? "−" : "＋") + fmt(Math.abs(c.perDay)) + " kcal") +
        '<p class="small" style="margin:2px 0 10px">體重' + (c.perDay <= 0 ? "下降" : "上升") +
          "換算成每天" + (c.perDay <= 0 ? "少進" : "多進") + "的能量</p>" +
        '<div class="field"><span>實測總消耗</span><span style="font-weight:700;color:var(--accent);font-size:18px">' +
          fmt(c.measured) + " kcal</span></div>" +
        row("公式估算 TDEE", fmt(st.tdeeBase) + " kcal" +
          (adjNow ? "（校正 " + (adjNow > 0 ? "＋" : "−") + fmt(Math.abs(adjNow)) + "）" : "")) +
        row("相差", Math.abs(diff) < 1 ? "幾乎一樣" : "公式" + (diff > 0 ? "低估 " : "高估 ") + fmt(Math.abs(diff)) + " kcal");

      var advice;
      if (!c.enough) {
        advice = "紀錄天數還偏少（體重相隔 " + c.span + " 天、" + c.days + " 天有吃東西的紀錄），" +
          "下面的數字只能參考。再記 1 週，這個估算會穩很多。";
      } else if (Math.abs(diff) < 100) {
        advice = "公式和實測差不到 100 kcal，代表你直接用公式的 TDEE " + fmt(st.tdeeBase) + " kcal 就可以，不用校正。";
      } else if (diff < 0) {
        advice = "你實際消耗比公式低 " + fmt(Math.abs(diff)) + " kcal。照原本的目標熱量吃，體重很可能不動或動得很慢——" +
          "不是你吃錯，是代謝比同體重的人慢（或活動量填太高了）。按下面套用，TDEE 會往下修 " + fmt(Math.abs(diff)) +
          " kcal，目標熱量也會跟著降；或者不改熱量，改成每天多走約 " + (Math.round(Math.abs(diff) / 100 * 2000 / 50) * 50) +
          " 步（約 " + Math.round(Math.abs(diff) / 100 * 20) + " 分鐘快走）。";
      } else {
        advice = "你實際消耗比公式高 " + fmt(diff) + " kcal（活動量填得比實際低，或體重變化被水分干擾）。" +
          "代表你可以比原本的目標多吃 " + fmt(diff) + " kcal 還能照計畫走，套用後目標熱量會往上調。";
      }

      var acts = "";
      if (adjNow === diff && Math.abs(diff) >= 50) {
        advice = "已套用實測校正：TDEE 從 " + fmt(st.tdeeBase) + " 調成 " + fmt(c.measured) + " kcal（" +
          (diff > 0 ? "＋" : "−") + fmt(Math.abs(diff)) + "）。" +
          (diff < 0
            ? "上面的建議攝取與目標體重計畫都跟著降了，這才是跟你實際代謝對得上的數字。"
            : "建議攝取也跟著提高了，不需要再硬吃少。");
      }
      if (Math.abs(diff) >= 50 && adjNow !== diff) {
        acts += '<button class="btn" id="cal-apply" style="margin-top:12px">' +
          (adjNow ? "改成實測值：TDEE " : "套用實測校正：TDEE ") +
          (diff > 0 ? "＋" : "−") + fmt(Math.abs(diff)) + " kcal</button>";
      }
      if (adjNow) {
        acts += '<button class="btn secondary" id="cal-reset" style="margin-top:8px">取消校正，回到公式值</button>';
      }

      return '<div class="card">' + head +
        (c.enough ? "" : '<p class="warn" style="margin:0 0 8px">資料還不夠穩，先看趨勢就好。</p>') +
        body +
        '<p class="small" style="margin:12px 0 0;line-height:1.7;padding:10px 12px;background:var(--bg-soft,#f6f7f6);border-radius:10px">' +
          esc(advice) + "</p>" +
        acts + foot +
        "</div>";
    }

    $("#apply-goals").addEventListener("click", function () {
      state.goals.kcal = Math.round(st.target / 10) * 10;
      state.goals.protein = Math.round(st.proG);
      state.goals.fat = Math.round(st.fatG);
      state.goals.carb = Math.round(st.carbG);
      state.goals.water = st.waterMl;
      saveGoals();
      toast("已套用：熱量 " + state.goals.kcal + " kcal、飲水 " + state.goals.water + " ml");
    });

    var calApply = $("#cal-apply");
    if (calApply) calApply.addEventListener("click", function () {
      var st2 = bodyStats(); if (!st2) return;
      var c = calibrate(14);
      var raw = Math.round(c.measured - st2.tdeeBase);
      var adj = Math.max(-600, Math.min(600, raw));
      state.profile.tdeeAdjust = adj;
      saveProfile();
      renderBodyResult();
      toast(adj === raw
        ? "已套用實測校正：TDEE " + (adj > 0 ? "＋" : "−") + fmt(Math.abs(adj)) + " kcal"
        : "已套用（校正上限 ±600，實測差 " + fmt(Math.abs(raw)) + " kcal）");
    });
    var calReset = $("#cal-reset");
    if (calReset) calReset.addEventListener("click", function () {
      state.profile.tdeeAdjust = 0;
      saveProfile();
      renderBodyResult();
      toast("已取消校正，回到公式值");
    });
    // 下次回診（這個欄位在 renderBodyResult 裡生成，事件要在這裡綁）
    var vd = $("#visit-date");
    if (vd) vd.addEventListener("change", function () {
      state.profile.nextVisit = this.value || null;
      saveProfile();
      renderBodyResult();
      toast(state.profile.nextVisit ? "回診日已記下：" + state.profile.nextVisit : "已清除回診日");
    });
  }

  // ---------------------------------------------------------------- 畫面：搜尋
  function modeSeg() {
    var m = state.mode || "food";
    return '<div class="seg mode-seg" id="mode-seg">' +
      '<button data-mode="food" aria-pressed="' + (m === "food") + '">食物（單一食材）</button>' +
      '<button data-mode="dish" aria-pressed="' + (m === "dish") + '">料理（組合）</button>' +
      "</div>";
  }
  // 在「回顧」某天時，搜尋頁提醒「等一下加進去的是哪一天」
  function dayHintBar() {
    if (!state.day || state.day === todayKey()) return "";
    return '<div class="day-hint">正在補記 <b>' + dayLabel(state.day) + '</b>' +
      '<button class="mini-btn" id="hint-today">回到今天</button></div>';
  }
  // 從今日頁「＋ 加」過來時，提醒會記到哪一餐
  function mealHintBar() {
    if (!state.mealPreset) return "";
    return '<div class="day-hint">加入的會記到 <b>' + mealLabel(state.mealPreset) + '</b>' +
      '<button class="mini-btn" id="hint-meal">照時間自動判斷</button></div>';
  }
  function bindMealHint() {
    var b = $("#hint-meal");
    if (b) b.addEventListener("click", function () {
      state.mealPreset = null;
      toast("已改成依時間自動判斷餐別");
      render();
    });
  }
  function bindDayHint() {
    var b = $("#hint-today");
    if (b) b.addEventListener("click", function () {
      state.day = null;
      toast("已回到今天");
      render();
    });
  }

  function sortRow() {
    var opts = [["rel", "相關"], ["kcal", "熱量低→高"], ["prot", "蛋白質高→低"]];
    return '<div class="pick-row sort-row">' +
      '<span class="small sort-lead">排序</span>' +
      opts.map(function (o) {
        return '<button class="chip' + (state.sort === o[0] ? " on" : "") + '" data-sort="' + o[0] +
          '" aria-pressed="' + (state.sort === o[0]) + '">' + o[1] + "</button>";
      }).join("") +
    "</div>";
  }
  function bindSortRow() {
    var row = document.querySelector(".sort-row");
    if (!row) return;
    row.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-sort]");
      if (!b) return;
      state.sort = b.getAttribute("data-sort");
      Array.prototype.forEach.call(row.querySelectorAll("button"), function (x) {
        x.setAttribute("aria-pressed", String(x === b));
        x.classList.toggle("on", x === b);
      });
      updateResults();
    });
  }

  function bindModeSeg() {
    var el = $("#mode-seg");
    if (!el) return;
    el.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-mode]");
      if (!b) return;
      var m = b.getAttribute("data-mode");
      if (m === state.mode) return;
      state.mode = m;
      state.query = "";
      render();
    });
  }

  function renderSearch() {
    if (state.mode === "dish") return renderSearchDishes();
    return renderSearchFoods();
  }

  // 分類名太長（加工調理食品及其他類、調味料及香辛料類…），手機橫向要滑很久 → 顯示用短名
  var CAT_SHORT = { "加工調理食品及其他類": "加工食品", "調味料及香辛料類": "調味料" };
  function catShort(c) {
    if (CAT_SHORT[c]) return CAT_SHORT[c];
    return c.replace(/及其他類$/, "").replace(/類$/, "");
  }
  // v148：零食是自己補的，頁尾要講清楚來源，別讓人以為全是食藥署原表
  function snackNote() {
    var n = 0;
    for (var i = 0; i < state.foods.length; i++) if (state.foods[i][F.cat] === "零食類") n++;
    return n ? "（其中零食 " + n + " 筆依包裝標示估算）" : "";
  }
  function renderSearchFoods() {
    var cats = ["全部"].concat(state.categories);
    view.innerHTML = modeSeg() + dayHintBar() + mealHintBar() +
      '<div class="search-box">' +
        '<span class="icon">🔍</span>' +
        '<input id="q" type="search" inputmode="search" autocomplete="off" ' +
          'placeholder="搜尋食物，例如：白飯、雞蛋、香蕉" value="' + esc(state.query) + '" />' +
        '<button class="clear" id="clear-q" aria-label="清除">×</button>' +
      "</div>" +
      '<div class="chips" id="cats">' +
        cats.map(function (c) {
          return '<button class="chip" data-cat="' + esc(c) + '" aria-pressed="' +
            (state.cat === c ? "true" : "false") + '" title="' + esc(c) + '">' + esc(catShort(c)) + "</button>";
        }).join("") +
      "</div>" +
      '<div class="pick-row search-tools">' +
        '<button class="chip" id="pick-toggle" aria-pressed="' + (state.pick.on ? "true" : "false") + '">☑ 多選加入</button>' +
        '<button class="chip" id="eatfit-toggle" aria-pressed="' + (state.eatFit ? "true" : "false") + '">🍽 吃得下</button>' +
        '<span class="small">' + (state.eatFit
          ? "只顯示每 100 g ≤ " + fmt(leftKcalNow()) + " kcal（這天還剩這麼多）"
          : state.pick.on
            ? "點品項勾起來，再一次加進同一餐"
            : "一次記好幾樣（便當菜、早餐）") + "</span>" +
      "</div>" +
      sortRow() +
      '<div id="results" class="food-list" style="margin-top:12px"></div>' +
      '<div id="pickbar" class="pickbar" hidden></div>' +
      '<div style="margin-top:14px;text-align:center">' +
        '<button class="btn secondary" id="add-custom" style="width:auto;padding:9px 14px;font-size:14px">' +
          "＋ 自訂食物（自己煮的、沒上榜的）</button>" +
      "</div>" +
      '<p class="small" style="margin-top:10px;text-align:center">' +
        (state.meta.count ? "資料：" + esc(state.meta.source || "") + " · " + esc(state.meta.version || "") +
          " · " + state.meta.count + " 種食物" +
          (state.custom.length ? "（另加自訂 " + state.custom.length + " 筆）" : "") +
          snackNote() : "") +
      "</p>";

    bindModeSeg();
    bindDayHint();
    bindMealHint();
    bindSortRow();
    renderPickBar();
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
      Array.prototype.forEach.call(document.querySelectorAll("#cats .chip"), function (c) {
        c.setAttribute("aria-pressed", c === b ? "true" : "false");
      });
      updateResults();
    });
    var ef1 = $("#eatfit-toggle");
    if (ef1) ef1.addEventListener("click", function () {
      state.eatFit = !state.eatFit;
      render();
      toast(state.eatFit ? "只顯示吃得下的（剩 " + fmt(leftKcalNow()) + " kcal）" : "已顯示全部");
    });
    $("#add-custom").addEventListener("click", function () {
      openCustomSheet(null, state.query.trim());
    });
    $("#results").addEventListener("click", function (e) {
      if (e.target.closest("#empty-add")) { openCustomSheet(null, state.query.trim()); return; }
      var qa = e.target.closest(".quick-add");
      if (qa && qa.getAttribute("data-quickd")) {
        e.preventDefault(); e.stopPropagation();
        var qd = dishByNumId(Number(qa.getAttribute("data-quickd")));
        if (!qd) return;
        var qamt = lastGrams("dish", qd.numId) ||
          (qd.unit === "serving" ? 1 : (Number(qd.grams) || 100));
        var qmeal = state.mealPreset || defaultMeal();
        var qday = viewDay();
        addDishEntry(qd, qamt, qmeal, qday);
        var dAdded = state.entries[state.entries.length - 1];
        render();
        toastAction("已加入" + mealLabel(qmeal) + "：" + qd.name + " " +
          (qd.unit === "serving" ? fmt(qamt) + " 份" : fmt(qamt) + " g") + " · " + restTail(qday),
          "復原", function () {
            removeEntry(dAdded.ts); render(); toast("已移回");
          });
        return;
      }
      if (qa) {
        e.preventDefault(); e.stopPropagation();
        var qid = Number(qa.getAttribute("data-quick"));
        var qf = state.foods.filter(function (x) { return Number(x[F.id]) === qid; })[0];
        if (!qf) return;
        var qg = lastGrams("food", qid) || pickGrams(qf);
        var qm = state.mealPreset || defaultMeal();
        var qd = viewDay();
        addEntry(qf, qg, qm, qd);
        var added = state.entries[state.entries.length - 1];
        render();
        toastAction("已加入" + mealLabel(qm) + "：" + displayName(qf[F.name]) + " " + fmt(qg) +
          " g · " + restTail(qd), "復原", function () {
          removeEntry(added.ts); render(); toast("已移回");
        });
        return;
      }
      var star = e.target.closest(".fav");
      if (star) {
        e.preventDefault(); e.stopPropagation();
        var added = toggleFav(star.getAttribute("data-fav-kind") || "food", star.getAttribute("data-fav-id"));
        toast(added ? "已加到我的最愛" : "已從我的最愛移除");
        updateResults();
        return;
      }
      var row = e.target.closest(".food");
      if (!row) return;
      if (state.pick.on && row.hasAttribute("data-id")) {
        togglePick(Number(row.getAttribute("data-id")), row);
        return;
      }
      if (state.pick.on && row.hasAttribute("data-did")) {
        togglePickDish(Number(row.getAttribute("data-did")), row);
        return;
      }
      if (row.hasAttribute("data-did")) {
        var dd = dishByNumId(Number(row.getAttribute("data-did")));
        if (dd) openDishSheet(dd);
        return;
      }
      var id = Number(row.getAttribute("data-id"));
      var f = state.foods.filter(function (x) { return x[F.id] === id; })[0];
      if (f) openSheet(f);
    });
    // 鍵盤（桌機）也能開／釘
    $("#results").addEventListener("keydown", function (e) {
      if (e.key !== "Enter" && e.key !== " ") return;
      var row = e.target.closest(".food");
      if (!row || e.target.closest(".fav")) return;
      e.preventDefault(); row.click();
    });
    updateResults();
  }

  // ---- 料理模式
  function renderSearchDishes() {
    var cats = ["全部"].concat(dishCats());
    var builtin = state.dishes.length, mine = state.myDishes.length;
    var nb = state.dishes.filter(function (x) { return x.source === "brand"; }).length;
    view.innerHTML = modeSeg() + dayHintBar() + mealHintBar() +
      '<div class="search-box">' +
        '<span class="icon">🍜</span>' +
        '<input id="q" type="search" inputmode="search" autocomplete="off" ' +
          'placeholder="搜尋料理，例如：滷肉飯、牛肉麵" value="' + esc(state.query) + '" />' +
        '<button class="clear" id="clear-q" aria-label="清除">×</button>' +
      "</div>" +
      '<div class="chips" id="dcats">' +
        cats.map(function (c) {
          return '<button class="chip" data-dcat="' + esc(c) + '" aria-pressed="' +
            (state.dishCat === c ? "true" : "false") + '">' + esc(c) + "</button>";
        }).join("") +
      "</div>" +
      '<div class="pick-row search-tools">' +
        '<button class="chip" id="eatfit-toggle-d" aria-pressed="' + (state.eatFit ? "true" : "false") + '">🍽 吃得下</button>' +
        '<span class="small">' + (state.eatFit
          ? "只顯示一份 ≤ " + fmt(leftKcalNow()) + " kcal 的料理（這天還剩這麼多）"
          : "依這天還剩的額度過濾料理") + "</span>" +
      "</div>" +
      '<div id="dresults" class="food-list" style="margin-top:12px"></div>' +
      '<div style="margin-top:14px;text-align:center">' +
        '<button class="btn secondary" id="new-recipe" style="width:auto;padding:9px 14px;font-size:14px">' +
          "＋ 組合一道料理（選食材＋克數）</button>" +
      "</div>" +
      '<p class="small" style="margin-top:10px;text-align:center">' +
        "內建 " + builtin + " 道" + (mine ? "、我的料理 " + mine + " 道" : "") +
        "；官方配方 16 道、估算料理 " + (builtin - nb - 16) + " 道、連鎖品牌標示 " + nb + " 項。" +
      "</p>";

    bindModeSeg();
    bindDayHint();
    bindMealHint();
    var input = $("#q");
    var timer = null;
    input.addEventListener("input", function () {
      clearTimeout(timer);
      var v = input.value;
      timer = setTimeout(function () { state.query = v; updateDishResults(); }, 70);
    });
    $("#clear-q").addEventListener("click", function () {
      input.value = ""; state.query = ""; updateDishResults(); input.focus();
    });
    $("#dcats").addEventListener("click", function (e) {
      var b = e.target.closest(".chip");
      if (!b) return;
      state.dishCat = b.getAttribute("data-dcat");
      Array.prototype.forEach.call(document.querySelectorAll("#dcats .chip"), function (c) {
        c.setAttribute("aria-pressed", c === b ? "true" : "false");
      });
      updateDishResults();
    });
    var ef2 = $("#eatfit-toggle-d");
    if (ef2) ef2.addEventListener("click", function () {
      state.eatFit = !state.eatFit;
      render();
      toast(state.eatFit ? "只顯示吃得下的（剩 " + fmt(leftKcalNow()) + " kcal）" : "已顯示全部");
    });
    $("#new-recipe").addEventListener("click", function () {
      state.recipe = { id: null, name: "", serving: "", items: [] };
      state.recipeQ = "";
      navigate("#/recipe");
    });
    $("#dresults").addEventListener("click", function (e) {
      var qa = e.target.closest(".quick-add");
      if (qa) {
        e.preventDefault(); e.stopPropagation();
        var qd2 = dishByNumId(Number(qa.getAttribute("data-quickd")));
        if (!qd2) return;
        var qa2 = lastGrams("dish", qd2.numId) ||
          (qd2.unit === "serving" ? 1 : (Number(qd2.grams) || 100));
        var qm2 = state.mealPreset || defaultMeal();
        var day2 = viewDay();
        addDishEntry(qd2, qa2, qm2, day2);
        var added2 = state.entries[state.entries.length - 1];
        render();
        toastAction("已加入" + mealLabel(qm2) + "：" + qd2.name + " " +
          (qd2.unit === "serving" ? fmt(qa2) + " 份" : fmt(qa2) + " g") + " · " + restTail(day2),
          "復原", function () {
            removeEntry(added2.ts); render(); toast("已移回");
          });
        return;
      }
      var star = e.target.closest(".fav");
      if (star) {
        e.preventDefault(); e.stopPropagation();
        var added = toggleFav("dish", getFavId(star));
        toast(added ? "已加到我的最愛" : "已從我的最愛移除");
        updateDishResults();
        return;
      }
      var row = e.target.closest(".food");
      if (!row) return;
      if (row.hasAttribute("data-id")) {
        var ff = state.foods.filter(function (x) { return x[F.id] === Number(row.getAttribute("data-id")); })[0];
        if (ff) openSheet(ff);
        return;
      }
      var d = dishByNumId(Number(row.getAttribute("data-did")));
      if (d) openDishSheet(d);
    });
    $("#dresults").addEventListener("keydown", function (e) {
      if (e.key !== "Enter" && e.key !== " ") return;
      var row = e.target.closest(".food");
      if (!row || e.target.closest(".fav")) return;
      e.preventDefault(); row.click();
    });
    updateDishResults();
  }

  function updateDishResults() {
    var box = $("#dresults");
    if (!box) return;
    var list, title = "", favBlock = "", quickRows = false;
    if (!state.query.trim() && state.dishCat === "全部") {
      var fds = favDishes();
      if (fds.length) {
        favBlock = '<div class="section-title">我的最愛（' + fds.length + "）</div>" +
          fds.map(function (d) { return dishRowHtml(d, { fit: true }); }).join("");
      } else {
        favBlock = '<div class="fav-tip">☆ 在料理右邊點星星，常吃的就會釘在這裡</div>';
      }
      list = recentDishes(6);
      title = list.length ? "最近記錄" : "全部料理";
      quickRows = list.length > 0;
      if (!list.length) list = sortDishes(allDishes());
    } else {
      list = searchDishes(state.query, state.dishCat);
      title = state.query.trim() ? "搜尋結果" : state.dishCat;
    }
    if (state.eatFit) {
      var dl = leftKcalNow();
      list = list.filter(function (d) { return (Number(d.kcal) || 0) <= dl; });
    }
    var html = favBlock;
    if (title) {
      html += '<div class="section-title">' + esc(title) +
        (state.query.trim() || state.dishCat !== "全部" ? "（" + list.length + "）" : "") + "</div>";
    }
    if (list.length) html += fitNoteHtml();
    if (!list.length) {
      var missD = missCount(state.query.trim());
      html += '<div class="empty"><b>查不到這道料理</b>換個關鍵字，或自己組合一道。<br><br>' +
        '<button class="btn" id="empty-recipe" style="width:auto;padding:10px 18px;font-size:15px">' +
        "＋ 組合「" + esc(state.query.trim() || "新料理") + "」</button>" +
        (state.query.trim()
          ? '<br><button class="btn secondary" id="empty-miss-d" style="width:auto;padding:9px 16px;font-size:14px;margin-top:8px">' +
            (missD ? "已記下（第 " + missD + " 次）" : "＋ 記下來，之後補") + "</button>"
          : "") +
        "</div>";
    } else {
      html += list.map(function (d) {
        return dishRowHtml(d, quickRows ? { quick: true, fit: true } : { fit: true });
      }).join("");
    }
    box.innerHTML = html;
    var er = $("#empty-recipe");
    if (er) er.addEventListener("click", function () {
      state.recipe = { id: null, name: state.query.trim(), serving: "", items: [] };
      navigate("#/recipe");
    });
    var em2 = $("#empty-miss-d");
    if (em2) em2.addEventListener("click", function () {
      var n = addMiss(state.query.trim());
      em2.textContent = "已記下（第 " + n + " 次）";
      toast("已記到待補清單：" + state.query.trim());
    });
  }

  // ---- 多選加入：勾幾樣，再一次進同一餐
  function pickGrams(f) {
    var ps = tablePortions(f);
    if (ps.length && Number(ps[0].grams) > 0) return Number(ps[0].grams);
    if (f[F.dg] && Number(f[F.dg]) > 0) return Number(f[F.dg]);
    return 100;
  }
  function pickTotals() {
    var kcal = 0;
    state.pick.ids.forEach(function (id) {
      var f = state.foods.filter(function (x) { return x[F.id] === id; })[0];
      if (!f) return;
      kcal += nutritionFor(f, pickGrams(f)).kcal;
    });
    (state.pick.dids || []).forEach(function (nid) {
      var d = dishByNumId(nid);
      if (d) kcal += Number(d.kcal) || 0;
    });
    return { n: state.pick.ids.length + (state.pick.dids || []).length, kcal: Math.round(kcal) };
  }
  function togglePickDish(numId, row) {
    var arr = state.pick.dids || (state.pick.dids = []);
    var i = arr.indexOf(numId);
    if (i > -1) arr.splice(i, 1); else arr.push(numId);
    var on = arr.indexOf(numId) > -1;
    if (row) {
      row.classList.toggle("picked", on);
      var box = row.querySelector(".pick-box");
      if (box) box.textContent = on ? "✓" : "";
    }
    renderPickBar();
  }
  function togglePick(id, row) {
    var i = state.pick.ids.indexOf(id);
    if (i > -1) state.pick.ids.splice(i, 1);
    else state.pick.ids.push(id);
    var on = state.pick.ids.indexOf(id) > -1;
    if (row) {
      row.classList.toggle("picked", on);
      var box = row.querySelector(".pick-box");
      if (box) box.textContent = on ? "✓" : "";
    }
    renderPickBar();
  }
  function renderPickBar() {
    var bar = $("#pickbar");
    if (!bar) return;
    if (!state.pick.on) { bar.hidden = true; bar.innerHTML = ""; return; }
    var t = pickTotals();
    var meal = state.pick.meal || defaultMeal();
    state.pick.meal = meal;
    bar.hidden = false;
    bar.innerHTML =
      '<div class="pb-top"><b>已選 ' + t.n + " 項</b>" +
        (t.n ? '<span class="pb-kcal">約 ' + fmt(t.kcal) + " kcal</span>" : '<span class="pb-kcal">預設份量，加入後可再改</span>') +
        '<button class="icon-btn pb-x" id="pick-clear" aria-label="清除勾選">✕</button></div>' +
      '<div class="pb-bot">' +
        '<div class="seg pb-meal">' + MEALS.map(function (m) {
          return '<button data-pb-meal="' + m.k + '" aria-pressed="' + (m.k === meal ? "true" : "false") + '">' + m.label + "</button>";
        }).join("") + "</div>" +
        '<button class="btn" id="pick-add"' + (t.n ? "" : " disabled") + ">加入" + mealLabel(meal) + "</button>" +
      "</div>";
  }
  function addPicked() {
    if (!state.pick.ids.length && !(state.pick.dids || []).length) { toast("先勾幾樣"); return; }
    var meal = state.pick.meal || defaultMeal();
    var day = viewDay(), n = 0;
    state.pick.ids.forEach(function (id) {
      var f = state.foods.filter(function (x) { return x[F.id] === id; })[0];
      if (!f) return;
      addEntry(f, pickGrams(f), meal, day);
      n++;
    });
    (state.pick.dids || []).forEach(function (nid) {
      var d = dishByNumId(nid);
      if (!d) return;
      var amt = lastGrams("dish", nid) || (d.unit === "serving" ? 1 : (Number(d.grams) || 100));
      addDishEntry(d, amt, meal, day);
      n++;
    });
    state.pick.ids = [];
    state.pick.dids = [];
    render();
    toast("已加入 " + n + " 項到" + mealLabel(meal) +
      (day === todayKey() ? "" : "（" + dayLabel(day) + "）") + " · " + restTail(day));
  }

  // 搜尋頁的「吃得下」：用這天的剩餘額度當上限（食物看 100 g、料理看一份）
  function searchDayKey() { return state.day || todayKey(); }
  function leftKcalNow() {
    var t = totalsOf(entriesOf(searchDayKey()));
    return Math.max(0, (state.goals.kcal || 0) - t.kcal);
  }
  function updateResults() {
    var box = $("#results");
    if (!box) return;
    var list, title = "", favBlock = "", quickRows = false, recentList = [], favTip = "";
    var browsing = !state.query.trim() && state.cat === "全部";
    if (browsing) {
      // 我的最愛：常用的食物釘在最上面，不必每次搜
      var ff = favFoods(), fd = favDishes();
      if (ff.length || fd.length) {
        favBlock = '<div class="section-title">我的最愛（' + (ff.length + fd.length) + "）</div>" +
          ff.map(function (f) { return foodRowHtml(f, { fit: true }); }).join("") +
          fd.map(function (d) { return dishRowHtml(d, { fit: true }); }).join("");
      } else {
        favTip = '<p class="fav-tip-line">☆ 想固定常吃的，在品項右邊點星星，下次就釘在最上面</p>';
      }
      recentList = recentAny(8);
      title = recentList.length ? "最近吃過（點右邊 ＋ 就記一筆）" : "全部食物";
      quickRows = recentList.length > 0;     // 只有「最近吃過」那幾列給一鍵加入，全部食物時不給（避免誤按）
      // 已經釘在「我的最愛」的不在「最近吃過」重複一次
      if (ff.length || fd.length) {
        recentList = recentList.filter(function (x) {
          return x.kind === "dish"
            ? fd.every(function (d) { return d.numId !== x.d.numId; })
            : ff.every(function (f) { return Number(f[F.id]) !== Number(x.f[F.id]); });
        });
      }
      list = recentList.length ? [] : searchFoods("", "全部");
    } else {
      // 只選分類、沒打字的瀏覽模式給多一點（零食這類小分類也都看得到）
      list = searchFoods(state.query, state.cat, state.query.trim() ? 60 : 120);
      title = state.query.trim() ? "搜尋結果" : state.cat;
    }
    if (state.eatFit) {
      var lim = leftKcalNow();
      list = list.filter(function (f) { return (Number(f[F.kcal]) || 0) <= lim; });
      recentList = recentList.filter(function (x) {
        return (x.kind === "dish" ? (x.d.kcal || 0) : (Number(x.f[F.kcal]) || 0)) <= lim;
      });
    }
    // 排序：有搜尋字或選了分類才排（首頁「最近記錄」保持時間序）
    if (state.sort !== "rel" && !browsing) {
      list = list.slice().sort(function (a, b) {
        if (state.sort === "kcal") return (Number(a[F.kcal]) || 0) - (Number(b[F.kcal]) || 0);
        return (Number(b[F.protein]) || 0) - (Number(a[F.protein]) || 0);
      });
    }
    var html = favBlock;
    if (title) html += '<div class="section-title">' + esc(title) + (state.query.trim() || state.cat !== "全部" ? "（" + list.length + "）" : "") + "</div>";
    if (list.length || recentList.length) html += fitNoteHtml();
    if (state.query.trim() && state.aliasUsed) {
      html += '<p class="alias-note">資料庫裡叫「' + esc(state.aliasUsed) + "」，用這個字幫你找</p>";
    }
    if (recentList.length) {
      html += recentList.map(function (x) {
        return x.kind === "dish"
          ? dishRowHtml(x.d, { quick: true, fit: true })
          : foodRowHtml(x.f, { quick: true, fit: true });
      }).join("");
    }
    if (!recentList.length && !list.length) {
      var missN = missCount(state.query.trim());
      html += '<div class="empty"><b>查不到這個食物</b>換個關鍵字，或自己新增一筆。<br><br>' +
              '<button class="btn" id="empty-add" style="width:auto;padding:10px 18px;font-size:15px">＋ 新增「' +
              esc(state.query.trim() || "自訂食物") + "」</button>" +
              (state.query.trim()
                ? '<br><button class="btn secondary" id="empty-miss" style="width:auto;padding:9px 16px;font-size:14px;margin-top:8px">' +
                  (missN ? "已記下（第 " + missN + " 次）" : "＋ 記下來，之後補") + "</button>"
                : "") +
              "</div>";
    } else if (list.length) {
      html += list.map(function (f) {
        return foodRowHtml(f, quickRows ? { quick: true, fit: true } : { fit: true });
      }).join("");
    }
    html += favTip;
    box.classList.toggle("picking", !!(state.pick && state.pick.on));
    box.innerHTML = html;
    var em = $("#empty-miss");
    if (em) em.addEventListener("click", function () {
      var n = addMiss(state.query.trim());
      em.textContent = "已記下（第 " + n + " 次）";
      toast("已記到待補清單：" + state.query.trim());
    });
  }

  // ---------------------------------------------------------------- 還能吃什麼
  // 依「今天還剩多少熱量」與「蛋白質還差多少」，從食材庫挑幾樣現在吃最合適的
  // 時段對應的料理類別：早餐時段不推紅燒牛肉麵，晚上也不推蛋餅
  var EAT_CATS = {
    breakfast: ["早餐", "麵食點心", "飲料"],
    lunch: ["飯類", "麵類", "小吃", "湯品", "配菜", "麵食點心", "連鎖品牌"],
    dinner: ["飯類", "麵類", "小吃", "湯品", "配菜", "連鎖品牌", "麵食點心"],
    snack: ["小吃", "飲料", "配菜", "麵食點心", "早餐"]
  };
  var MAIN_CATS = ["飯類", "麵類", "麵食點心", "連鎖品牌"];
  var EAT_CAP = { breakfast: 700, lunch: 900, dinner: 900, snack: 400 };

  // 上次同一餐實際吃的那一組（「這一餐就這樣吃」按了什麼），下一餐／隔天優先推同一組
  var EATLOG_KEY = "diet.eatlog.v1";
  function loadEatLog() {
    try { var a = JSON.parse(localStorage.getItem(EATLOG_KEY) || "[]"); return Array.isArray(a) ? a : []; }
    catch (e) { return []; }
  }
  function pushEatLog(meal, ids, kcal) {
    if (!ids || ids.length < 2) return;
    var k = ids.join(",");
    var arr = loadEatLog().filter(function (x) { return !(x.meal === meal && (x.ids || []).join(",") === k); });
    arr.unshift({ meal: meal, ids: ids, kcal: Math.round(kcal), ts: Date.now() });
    try { localStorage.setItem(EATLOG_KEY, JSON.stringify(arr.slice(0, 40))); } catch (e) {}
  }
  function lastEatLog(meal) {
    var arr = loadEatLog().filter(function (x) { return x.meal === meal && x.ids && x.ids.length >= 2; });
    arr.sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); });
    return arr[0] || null;
  }
  function eatingSuggestions(t, g, limit, mealKey, turn) {
    var left = g.kcal - t.kcal;
    var pGap = Math.max(0, (g.protein || 0) - t.protein);
    var out = { left: left, pGap: pGap, list: [], mealKey: mealKey || null, combo: [], comboK: 0 };
    if (left < 150) return out;
    var cap = Math.min(left * 0.85, EAT_CAP[mealKey] || 900);
    // 建議「一道菜」而不是生食材：從內建料理＋品牌＋我的料理裡挑，
    // 一份的熱量要吃得下（不超過剩餘的 85%），三大營養素齊全才納入
    var pool = allDishes().filter(function (d) {
      var k = Number(d.kcal);
      if (!(k > 0) || k > cap) return false;
      if (d.p === null || d.p === undefined) return false;
      return true;
    });
    // 先從「這個時段該吃的類別」挑，不夠才用全部
    var cats = EAT_CATS[mealKey] || null;
    var timed = cats ? pool.filter(function (d) { return cats.indexOf(String(d.cat || "")) >= 0; }) : pool;
    if (!timed.length) timed = pool;

    var byP = function (a, b) { return (Number(b.p) / Number(b.kcal)) - (Number(a.p) / Number(a.kcal)); };
    // 配菜要看「能給多少蛋白」而不是密度：7 kcal 的美式咖啡密度很高，但補不了蛋白
    var byPAbs = function (a, b) {
      return (Number(b.p) - Number(a.p)) || (Number(b.p) / Number(b.kcal)) - (Number(a.p) / Number(a.kcal));
    };
    var byFit = function (target) {
      return function (a, b) { return Math.abs(Number(a.kcal) - target) - Math.abs(Number(b.kcal) - target); };
    };
    // 一餐要先有「主餐」，再配湯／菜／飲料；只推一堆小菜會吃不飽
    var mains = timed.filter(function (d) { return MAIN_CATS.indexOf(String(d.cat || "")) >= 0; });
    var sides = timed.filter(function (d) { return MAIN_CATS.indexOf(String(d.cat || "")) < 0; });
    if (!mains.length) mains = timed.slice();
    // 主餐一律以「吃得下的一餐量」為主（蛋白質靠配菜補）
    mains.sort(byFit(cap * 0.6));
    sides.sort(pGap >= 15 ? byPAbs : byFit(cap * 0.3));

    // 「換一批」：同樣的缺口換一組菜，不然每天推的都一樣
    var rot = function (arr) {
      var off = ((Number(turn) || 0) % Math.max(1, arr.length));
      return arr.slice(off).concat(arr.slice(0, off));
    };
    mains = rot(mains); sides = rot(sides);

    // 飲料歸同一類：不然會推薦「豆漿＋豆漿」兩種寫法
    var ck = function (d) {
      var c = String(d.cat || "");
      if (c === "飲料" || /豆漿|奶茶|咖啡|紅茶|米漿|鮮奶|茶飲/.test(String(d.name || ""))) return "drink";
      return c;
    };
    var list = [], combo = [], used = {}, usedName = {}, kSum = 0;
    var main = mains[0];
    if (main) {
      list.push(main); combo.push(main);
      used[ck(main)] = 1; usedName[main.name] = 1;
      kSum += Number(main.kcal) || 0;
    }
    sides.forEach(function (d) {
      if (combo.length >= 3) return;
      var k = Number(d.kcal) || 0;
      if (kSum + k > cap * 1.1) return;
      var c = ck(d);
      if (used[c] || usedName[d.name]) return;
      used[c] = 1; usedName[d.name] = 1; combo.push(d); list.push(d); kSum += k;
    });
    // 清單再補到 limit 道（同類別不重複），讓使用者有別的選擇
    var notIn = function (d) { return list.indexOf(d) < 0; };
    var fitRest = pGap >= 15 ? byP : byFit(cap * 0.45);
    timed.filter(notIn).sort(fitRest).concat(pool.filter(notIn).sort(fitRest)).forEach(function (d) {
      if (list.length >= ((mealKey === "breakfast" ? 3 : 0) || limit || 4)) return;
      var c = ck(d);
      if (used[c] || usedName[d.name]) return;
      used[c] = 1; usedName[d.name] = 1; list.push(d);
    });
    // 上次同一餐吃過的那組（3 天內、品項還在、量還吃得下）→ 直接放最前面，省掉每次重選
    if (!turn && mealKey) {
      var lg = lastEatLog(mealKey);
      if (lg && lg.ts && (Date.now() - lg.ts) < 3 * 86400000) {
        var ds = [];
        lg.ids.forEach(function (id) {
          var d = dishByNumId(Number(id));
          if (d && ds.indexOf(d) < 0) ds.push(d);
        });
        var sum = ds.reduce(function (a, d) { return a + (Number(d.kcal) || 0); }, 0);
        if (ds.length >= 2 && sum >= 200 && sum <= cap * 1.1) {
          combo = ds;
          list = ds.concat(list.filter(function (d) { return ds.indexOf(d) < 0; })).slice(0, Math.max(ds.length, limit || 4));
          kSum = sum;
          out.remembered = true;
        }
      }
    }
    out.list = list; out.combo = combo; out.comboK = kSum;
    return out;
  }

  // ---------------------------------------------------------------- 週末先講好
  // 週末晚餐通常吃得比較多：週五／週六晚上先在今日頁講好明天的裝法，隔天直接對照，
  // 而不是等週六晚上爆掉、下週一才在統計頁檢討。
  var PREP_KEY = "diet.prep.v1";
  function prepGet() {
    try {
      var o = JSON.parse(localStorage.getItem(PREP_KEY) || "null");
      return (o && o.date) ? o : null;
    } catch (e) { return null; }
  }
  function prepSet(o) {
    try {
      if (o) localStorage.setItem(PREP_KEY, JSON.stringify(o));
      else localStorage.removeItem(PREP_KEY);
    } catch (e) {}
  }
  function mealWeekendAvg(meal, skipKey) {
    var weS = 0, weN = 0, wdS = 0, wdN = 0;
    var base = new Date(todayKey() + "T12:00:00").getTime();
    for (var i = 1; i <= 60; i++) {
      var dk = todayKey(new Date(base - i * 86400000));
      if (skipKey && dk === skipKey) continue;   // 對照那天不列入「平常」的基準
      var k = 0, any = false;
      state.entries.forEach(function (e) {
        if (e.date !== dk || e.meal !== meal) return;
        k += Number(e.kcal) || 0; any = true;
      });
      if (!any) continue;
      var w = new Date(dk + "T12:00:00").getDay();
      if (w === 0 || w === 6) { weS += k; weN++; } else { wdS += k; wdN++; }
    }
    return { we: weN ? weS / weN : 0, weN: weN, wd: wdN ? wdS / wdN : 0, wdN: wdN };
  }
  function prepCardHtml(dayKey, isToday) {
    if (!isToday) return "";
    var p = prepGet();
    // ① 昨天／前天先講好的，今天來對照
    if (p && p.date === dayKey) {
      var nowK = mealKcalOf(p.meal, dayKey), a0 = mealWeekendAvg(p.meal);
      var diff = nowK - a0.we;
      var line = nowK <= 0
        ? "還沒記" + mealLabel(p.meal) + "，照這個裝就好。"
        : "現在 " + mealLabel(p.meal) + " " + fmt(nowK) + " kcal · 平常週末 " + fmt(a0.we) +
          (diff <= 0 ? "（少 " + fmt(-diff) + "）" : "（多 " + fmt(diff) + "）");
      return '<div class="card prep">' +
        '<p class="card-title">昨天先講好的：' + mealLabel(p.meal) + "先裝半碗飯 ＋ 一盤菜</p>" +
        '<p class="card-sub">' + line + "</p>" +
        '<button class="mini-btn" type="button" data-prep="clear">知道了，關掉</button>' +
      "</div>";
    }
    // ② 明天是週末 → 今晚先講好
    var tmr = shiftKey(dayKey, 1);
    var w = new Date(tmr + "T12:00:00").getDay();
    if (w !== 0 && w !== 6) return "";
    var a = mealWeekendAvg("dinner");
    if (a.weN < 3 || a.wdN < 3 || a.wd <= 0 || a.we < a.wd * 1.3) return "";
    var est = Math.round(a.wd * 1.15 / 10) * 10;
    return '<div class="card prep">' +
      '<p class="card-title">明天（' + dayLabel(tmr) + "）的晚餐先想好怎麼裝</p>" +
      '<p class="card-sub">你的週末晚餐平均 <b>' + fmt(a.we) + "</b> kcal，平日只有 " + fmt(a.wd) +
        " kcal。先裝<b>半碗飯 ＋ 一盤菜</b>、肉照平常吃，通常會落在 " + fmt(est) + " 上下。</p>" +
      '<button class="hg-fill" type="button" data-prep="set">好，明天照這個裝</button>' +
    "</div>";
  }

  // ---------------------------------------------------------------- 先講好（自訂場合）
  // 不只週末：聚餐、回診量體重、嘴饞期，都可以先在設定頁標好哪一天，
  // 當天今日頁就自動換成那天的裝法；隔天再用同一張卡看結果。
  var OCC_KEY = "diet.occ.v1";
  var OCC_KINDS = [
    { id: "gathering", label: "聚餐／應酬", tip: "先吃蛋白與菜，飯留一半", act: "veg", actLabel: "＋ 先加一盤燙青菜" },
    { id: "visit", label: "回診／量體重", tip: "空腹量、前一天別吃太鹹；量完就先記一筆", act: "body", actLabel: "去記今天的體重" },
    { id: "sweet", label: "嘴饞／想吃甜", tip: "先把蛋白吃夠，甜放飯後", act: "soy", actLabel: "＋ 無糖豆漿先墊" }
  ];
  function occAll() {
    try {
      var o = JSON.parse(localStorage.getItem(OCC_KEY) || "[]");
      return Array.isArray(o) ? o.filter(function (x) { return x && x.date; }) : [];
    } catch (e) { return []; }
  }
  function occSave(list) {
    try { localStorage.setItem(OCC_KEY, JSON.stringify(list.slice(0, 60))); } catch (e) {}
  }
  function occKind(id) {
    for (var i = 0; i < OCC_KINDS.length; i++) if (OCC_KINDS[i].id === id) return OCC_KINDS[i];
    return OCC_KINDS[0];
  }
  function occFor(dk) {
    var l = occAll();
    for (var i = 0; i < l.length; i++) if (l[i].date === dk) return l[i];
    return null;
  }
  function occCardHtml(dayKey) {
    var o = occFor(dayKey);
    if (o) {
      var k = occKind(o.kind), wd = mealWeekendAvg("dinner").wd;
      var cap = wd ? Math.round((wd * 1.2) / 10) * 10 : 0;
      return '<div class="card prep occ">' +
        '<p class="card-title">今天：' + esc(o.note || k.label) + "</p>" +
        '<p class="card-sub">' + k.tip +
          (cap && k.act !== "body" ? "；晚餐抓 <b>" + fmt(cap) + "</b> kcal 以內（平日晚餐 " + fmt(wd) + " 再加兩成）。" : "。") + "</p>" +
        '<button class="hg-fill" type="button" data-ocact="' + k.act + '">' + k.actLabel + "</button>" +
        '<button class="mini-btn" type="button" data-ocdel="' + esc(o.date) + '" style="margin-left:8px">不用了</button>' +
      "</div>";
    }
    // 昨天有標場合 → 隔天用同一張卡看結果
    var y = shiftKey(dayKey, -1), po = occFor(y);
    if (!po) return "";
    var pk = occKind(po.kind), nowK = mealKcalOf("dinner", y), base = mealWeekendAvg("dinner", y).wd;
    var diff = nowK - base;
    var line = nowK <= 0 ? "昨天晚上沒有晚餐紀錄，這天就過去了。" :
      "昨天晚餐 " + fmt(nowK) + " kcal · 平常 " + fmt(base) +
      (diff > 0 ? "（多 " + fmt(diff) + "）" : "（少 " + fmt(-diff) + "）");
    return '<div class="card prep occ">' +
      '<p class="card-title">昨天是' + esc(po.note || pk.label) + "</p>" +
      '<p class="card-sub">' + line + (diff > 0 ? "。今天照平常吃，不用整天減回來。" : "。") + "</p>" +
      '<button class="mini-btn" type="button" data-ocdel="' + esc(y) + '">知道了，關掉</button>' +
    "</div>";
  }

  // ---------------------------------------------------------------- 聚餐後回彈（統計頁）
  // 標過場合的隔天到底有沒有吃回來：把聚餐後那兩天的晚餐，跟「同類型日」的平常晚餐比。
  function dinnerAvgByType(skip) {
    var wdS = 0, wdN = 0, weS = 0, weN = 0;
    var base = new Date(todayKey() + "T12:00:00").getTime();
    for (var i = 1; i <= 120; i++) {
      var dk = todayKey(new Date(base - i * 86400000));
      if (skip[dk]) continue;
      var k = 0, any = false;
      state.entries.forEach(function (e) {
        if (e.date === dk && e.meal === "dinner") { k += Number(e.kcal) || 0; any = true; }
      });
      if (!any) continue;
      var w = new Date(dk + "T12:00:00").getDay();
      if (w === 0 || w === 6) { weS += k; weN++; } else { wdS += k; wdN++; }
    }
    return { wd: wdN ? wdS / wdN : 0, we: weN ? weS / weN : 0, n: wdN + weN };
  }
  function bounceBrief() {
    var tk = todayKey();
    var occ = occAll().filter(function (o) { return o.date < tk && o.date >= shiftKey(tk, -120); });
    if (occ.length < 2) return "";
    var skip = {};
    occ.forEach(function (o) { skip[o.date] = 1; });
    var avg = dinnerAvgByType(skip);
    if (!avg.n) return "";
    var baseOf = function (dk) {
      var w = new Date(dk + "T12:00:00").getDay();
      return (w === 0 || w === 6) ? avg.we : avg.wd;
    };
    var evs = [], followN = 0, exSum = 0, caseN = 0;
    occ.forEach(function (o) {
      var k0 = mealKcalOf("dinner", o.date), b0 = baseOf(o.date);
      if (k0 <= 0 || !b0) return;
      var d1k = shiftKey(o.date, 1), d2k = shiftKey(o.date, 2);
      var k1 = mealKcalOf("dinner", d1k), k2 = mealKcalOf("dinner", d2k);
      var ex = 0;
      if (k1 > 0) { ex += k1 - baseOf(d1k); followN++; }
      if (k2 > 0) { ex += k2 - baseOf(d2k); followN++; }
      if (!(k1 > 0 || k2 > 0)) return;
      caseN++;
      evs.push({ date: o.date, label: o.note || occKind(o.kind).label, k0: k0, k1: k1, k2: k2,
        d0: k0 - b0, d1: k1 > 0 ? k1 - baseOf(d1k) : 0, d2: k2 > 0 ? k2 - baseOf(d2k) : 0, ex: ex });
      exSum += ex;
    });
    if (caseN < 2 || !followN) return "";
    var avgEx = exSum / followN;
    var dtext = function (v) { return (v >= 0 ? "+" : "−") + fmt(Math.abs(v)); };
    var verdict = avgEx <= -60
      ? "聚餐之後反而吃得比平常少（平均少 " + fmt(-avgEx) + " kcal），不用刻意再減。"
      : avgEx <= 60
        ? "幾乎沒有吃回來：聚餐後那兩天平均只多 " + fmt(Math.max(0, avgEx)) + " kcal，隔天照平常吃就好。"
        : avgEx <= 200
          ? "會吃回來一點（平均多 " + fmt(avgEx) + " kcal）。隔天的晚餐裝半碗飯就好，不用整天補。"
          : "隔天常常還是偏多（平均多 " + fmt(avgEx) + " kcal）。聚餐後那天先把蛋白與菜吃夠，飯再來。";
    var rows = evs.slice(-4).reverse().map(function (e) {
      return '<div class="bn-row">' +
        '<span class="bn-name">' + esc(e.date.slice(5).replace("-", "/")) + "　" + esc(e.label) + "</span>" +
        '<span class="bn-num">當天 <b>' + fmt(e.k0) + '</b><span class="bn-d">（' + dtext(e.d0) + "）</span></span>" +
        '<span class="bn-num">隔天 ' + (e.k1 > 0 ? fmt(e.k1) + '<span class="bn-d">（' + dtext(e.d1) + "）</span>" : "沒記") +
          " · 第二天 " + (e.k2 > 0 ? fmt(e.k2) + '<span class="bn-d">（' + dtext(e.d2) + "）</span>" : "沒記") + "</span>" +
      "</div>";
    }).join("");
    return {
      label: "聚餐後兩天",
      sum: (exSum > 0 ? "累計多 " + fmt(exSum) : "累計少 " + fmt(-exSum)) + " kcal",
      note: followN + " 天有記 · 平均 " + dtext(avgEx) + " kcal／天",
      inner: '<p class="card-sub">最近 120 天標過 <b>' + caseN + "</b> 次場合；平常晚餐 平日 " + fmt(avg.wd) +
        " / 週末 " + fmt(avg.we) + " kcal。括號是跟同類型日（週間、週末）的差。</p>" +
        rows +
        '<p class="hg-main">' + (exSum > 0 ? "兩天累計多 " + fmt(exSum) : "兩天累計少 " + fmt(-exSum)) +
          " kcal（" + followN + " 天有記）——" + verdict + "</p>"
    };
  }

  // ---------------------------------------------------------------- 爆量後幾天回平常（統計頁）
  // 不用標場合：自動抓「超過目標 20%」的日子，看後面 1～5 天什麼時候回到目標附近。
  function recoverBrief() {
    var goal = Number(state.goals.kcal) || 0;
    if (!goal) return "";
    var tk = todayKey(), back = 120;
    var map = {};
    state.entries.forEach(function (e) {
      map[e.date] = (map[e.date] || 0) + (Number(e.kcal) || 0);
    });
    var keys = [];
    for (var i = 1; i <= back; i++) keys.push(shiftKey(tk, -i));
    keys.reverse();   // 由舊到新
    var hit = [];
    keys.forEach(function (dk) { if (map[dk] && map[dk] >= goal * 1.2) hit.push(dk); });
    if (hit.length < 2) return "";
    var back1 = 0, back2 = 0, back3 = 0, never = 0, sumD = 0, resolved = 0;
    var rows = [];
    hit.forEach(function (dk) {
      var path = [], done = null;
      for (var j = 1; j <= 5; j++) {
        var d2 = shiftKey(dk, j);
        if (d2 >= tk) break;
        if (!map[d2]) { path.push(null); continue; }
        path.push(map[d2]);
        if (done === null && map[d2] <= goal * 1.05) { done = j; break; }
      }
      var observed = path.filter(function (v) { return v !== null; }).length;
      if (!observed) return;    // 隔天還沒結算（今天或還沒記），先不算這筆
      if (done === null) never++; else { resolved++; sumD += done; if (done === 1) back1++; else if (done === 2) back2++; else back3++; }
      rows.push({ key: dk, kcal: map[dk], path: path, done: done });
    });
    if (resolved + never < 2) return "";
    var avgD = resolved ? sumD / resolved : 0;
    var neverRatio = (resolved + never) ? never / (resolved + never) : 0;
    var verdict = !resolved
      ? "這幾次的隔天都還沒回到平常；先看爆量隔天是不是又吃回去了。"
      : neverRatio >= 0.4
        ? "有一半以上的爆量日之後沒有回到平常，而且常常一連幾天偏高；爆量後的第一個晚餐先吃蛋白與菜，飯半碗。"
        : resolved && back1 / resolved >= 0.6
          ? "多半隔天就回到平常，不用刻意補——多出來的那天，一天就過去了。"
          : avgD <= 2.5
            ? "一、兩天內就回到平常，算正常；爆量隔天的晚餐裝半碗飯就好。"
            : "常常要三天以上才回平常；爆量後的第一個晚餐先吃蛋白與菜，飯半碗。";
    var fmtPath = function (r) {
      if (r.done === 1) return "隔天 " + fmt(r.path[0]) + "（回到平常）";
      var seg = [];
      for (var j = 0; j < r.path.length; j++) seg.push(r.path[j] === null ? "沒記" : fmt(r.path[j]));
      if (r.done) return "隔天 " + seg.join("・") + "（" + r.done + " 天回平常）";
      return "隔天 " + seg.join("・") + "（還沒回）";
    };
    var rowHtml = rows.slice(-4).reverse().map(function (r) {
      return '<div class="bn-row">' +
        '<span class="bn-name">' + esc(r.key.slice(5).replace("-", "/")) + "　" + fmt(r.kcal) + " kcal" +
          '<span class="bn-d">（目標 ' + fmt(goal) + '）</span></span>' +
        '<span class="bn-num">' + fmtPath(r) + "</span>" +
      "</div>";
    }).join("");
    var subHtml = '<p class="card-sub">近 120 天有 <b>' + hit.length + "</b> 天超過目標 20%" +
        (rows.length < hit.length ? "（其中 " + rows.length + " 次隔天已有紀錄，可看結果）" : "") +
        "；看後面 1～5 天哪一天回到目標附近（<b>" + fmt(Math.round(goal * 1.05)) + "</b> kcal 以內）。</p>";
    return {
      label: "爆量後回平常",
      sum: resolved ? "平均 " + fmt(avgD, 1) + " 天回到平常" : "還沒回到平常",
      note: "隔天 " + back1 + " · 兩天 " + back2 + " · 三天以上 " + back3 + " · 還沒回 " + never,
      inner: subHtml + rowHtml +
        '<p class="hg-main">隔天就回 ' + back1 + " 天 · 兩天內 " + back2 + " 天 · 三天以上 " + back3 + " 天 · 還沒回 " + never +
          " 天——" + verdict + "</p>"
    };
  }

  // ---------------------------------------------------------------- 爆量後的體重（統計頁）
  // 爆量隔天體重跳上去，多半是水與腸胃內容物，不是那個量真的變脂肪。
  function bingeBrief() {
    var goal = Number(state.goals.kcal) || 0;
    if (!goal) return "";
    var wmap = state.weight || {};
    var wkeys = Object.keys(wmap).filter(function (k) { return Number(wmap[k]) > 0; }).sort();
    if (wkeys.length < 4) return "";
    var tk = todayKey(), map = {};
    state.entries.forEach(function (e) { map[e.date] = (map[e.date] || 0) + (Number(e.kcal) || 0); });
    var hits = [];
    for (var i = 1; i <= 120; i++) {
      var dk = shiftKey(tk, -i);
      if (map[dk] && map[dk] >= goal * 1.2) hits.push(dk);
    }
    if (!hits.length) return "";
    var baseWeight = function (dk) {
      var best = null;
      wkeys.forEach(function (k) { if (k <= dk) best = k; });
      return best ? { date: best, kg: Number(wmap[best]) } : null;
    };
    var nextWeight = function (dk, days) {
      var lim = shiftKey(dk, days);
      for (var j = 0; j < wkeys.length; j++) {
        if (wkeys[j] > dk && wkeys[j] <= lim) return { date: wkeys[j], kg: Number(wmap[wkeys[j]]) };
      }
      return null;
    };
    var evs = [];
    hits.forEach(function (dk) {
      var w0 = baseWeight(dk), w1 = nextWeight(dk, 3);
      if (!w0 || !w1) return;
      var ex = map[dk] - goal;
      var back = null;
      for (var j = 0; j < wkeys.length; j++) {
        var k = wkeys[j];
        if (k <= w1.date || k > shiftKey(dk, 14)) continue;
        if (Number(wmap[k]) <= w0.kg + 0.05) { back = Math.round((new Date(k + "T12:00:00") - new Date(dk + "T12:00:00")) / 86400000); break; }
      }
      evs.push({ key: dk, ex: ex, w0: w0, w1: w1, d: w1.kg - w0.kg, fat: ex / 7700, back: back });
    });
    if (evs.length < 2) return "";
    var sumD = 0, sumFat = 0, backN = 0, backSum = 0;
    evs.forEach(function (e) {
      sumD += e.d; sumFat += e.fat;
      if (e.back) { backN++; backSum += e.back; }
    });
    var avgD = sumD / evs.length, avgFat = sumFat / evs.length, avgBack = backN ? backSum / backN : 0;
    var sd = function (v) { return (v >= 0 ? "+" : "−") + fmt(Math.abs(v), 1); };
    var rows = evs.slice(-3).reverse().map(function (e) {
      return '<div class="bn-row">' +
        '<span class="bn-name">' + esc(e.key.slice(5).replace("-", "/")) + "　多 " + fmt(e.ex) + " kcal" +
          '<span class="bn-d">（體重 ' + fmt(e.w0.kg, 1) + " → " + fmt(e.w1.kg, 1) + "）</span></span>" +
        '<span class="bn-num">' + sd(e.d) + " kg" +
          '<span class="bn-d">（脂肪約 ' + fmt(e.fat, 2) + " kg" +
            (e.back ? " · " + e.back + " 天回到原體重" : "") + "）</span></span>" +
      "</div>";
    }).join("");
    var verdict = avgD <= 0.05
      ? "隔天體重幾乎沒動（平均 " + sd(avgD) + " kg）；多出來的熱量換成脂肪只有 " + fmt(avgFat, 2) + " kg。"
      : "隔天平均 " + sd(avgD) + " kg，但那些多的熱量換成脂肪只有 " + fmt(avgFat, 2) + " kg；" +
        "跳上去的多半是水、鹽分與腸胃裡的食物" + (avgBack ? "，通常 " + fmt(Math.round(avgBack)) + " 天回到原來體重。" : "。") +
        "今天先別少吃一餐去補。";
    var subW = '<p class="card-sub">拿爆量日之後 3 天內量到的體重，跟那天（之前最近一次）的體重比；右邊是把多出來的熱量全當脂肪算的重量（7,700 kcal ≈ 1 kg）。</p>' +
      rows;
    return {
      label: "爆量後體重",
      sum: "隔天 " + sd(avgD) + " kg",
      note: "脂肪約 " + fmt(avgFat, 2) + " kg" + (avgBack ? " · 約 " + fmt(Math.round(avgBack)) + " 天回來" : ""),
      inner: subW + '<p class="hg-main">' + verdict + "</p>"
    };
  }
  // ---------------------------------------------------------------- 吃多之後（統計頁最上面）
  function afterBigCard() {
    var items = [];
    var b1 = bounceBrief(); if (b1) items.push({ id: "bounce", o: b1 });
    var b2 = recoverBrief(); if (b2) items.push({ id: "recover", o: b2 });
    var b3 = bingeBrief(); if (b3) items.push({ id: "binge", o: b3 });
    if (!items.length) return "";
    var html = items.map(function (it) {
      var open = state.afterOpen === it.id;
      return '<button class="ab-row" type="button" data-after="' + it.id + '" aria-expanded="' + (open ? "true" : "false") + '">' +
          '<span class="ab-k">' + esc(it.o.label) + "</span>" +
          '<span class="ab-v">' + it.o.sum + "<em>" + it.o.note + "</em></span>" +
          '<span class="ab-arrow">›</span>' +
        "</button>" +
        (open ? '<div class="ab-body">' + it.o.inner + "</div>" : "");
    }).join("");
    return '<div class="card afterbig">' +
      '<p class="card-title">吃多之後</p>' +
      '<p class="card-sub">聚餐、爆量之後發生什麼事，三行看完；點一行展開細節。</p>' +
      html +
    "</div>";
  }
  // ---------------------------------------------------------------- 畫面：今日
  // 這一餐的時段開始了沒（今天還沒到就不顯示「還沒記」）
  function mealStarted(k) {
    var h = new Date().getHours();
    if (k === "breakfast") return h >= 4;
    if (k === "lunch") return h >= 11;
    if (k === "dinner") return h >= 17;
    return h >= 15;   // 點心
  }

  // 現在這一餐：打開今日頁時預設展開它，其他餐收著
  function mealNowKey() {
    var h = new Date().getHours();
    if (h >= 4 && h < 11) return "breakfast";
    if (h < 16) return "lunch";
    if (h < 22) return "dinner";
    return "snack";
  }

  // 蛋白質缺口：下午或晚上如果蛋白質還差一大截，給三個「日常、算得出來」的補法
  // （減重期蛋白質不夠，掉的會是肌肉；比催吃東西值得提醒）
  // 為什麼不用食物庫挑：TFND 的名字是「去皮清肉(肉雞)」這種，硬挑會出現鯊魚煙、鮮味露。
  var PROT_FIX = [
    { name: "雞蛋（2 顆）", grams: 100, kcal: 134, p: 12.1, f: 8.9, c: 1.0 },
    { name: "無糖豆漿（400 ml）", grams: 400, kcal: 120, p: 12.4, f: 6.4, c: 5.2 },
    { name: "雞胸肉（150 g）", grams: 150, kcal: 248, p: 34.7, f: 2.7, c: 0 }
  ];

  // ------------------------------ 蛋白質缺口換成「手邊拿得到的組合」（v132）
  // 「還差 47 g」對一般人沒有畫面；換成「雞胸一份＋豆漿一杯」才有辦法馬上動作。
  // 用三樣常見東西枚舉組合（每樣最多 2 份），挑「能補到缺口 85% 以上、熱量又最小」的那一組。
  var PROT_UNITS = [
    { name: "雞胸肉", amt: "一份 150 g", units: "份", grams: 150, kcal: 248, p: 34.7, f: 2.7, c: 0 },
    { name: "無糖豆漿", amt: "一杯 400 ml", units: "杯", grams: 400, kcal: 120, p: 12.4, f: 6.4, c: 5.2 },
    { name: "雞蛋", amt: "2 顆", units: "份", grams: 100, kcal: 134, p: 12.1, f: 8.9, c: 1.0 }
  ];
  function protCombo(gap) {
    if (!(gap > 0)) return null;
    var need = gap * 0.85, best = null;
    for (var a = 0; a <= 2; a++) for (var b = 0; b <= 2; b++) for (var c = 0; c <= 2; c++) {
      var n = [a, b, c], p = 0, k = 0, cnt = 0;
      for (var i = 0; i < 3; i++) {
        p += PROT_UNITS[i].p * n[i]; k += PROT_UNITS[i].kcal * n[i]; cnt += n[i];
      }
      if (!cnt || p < need) continue;
      if (!best || k < best.kcal - 0.5 || (Math.abs(k - best.kcal) < 0.5 && cnt < best.n)) {
        best = { n: n, kcal: Math.round(k), p: Math.round(p * 10) / 10, n2: cnt };
      }
    }
    if (!best) return null;
    var parts = [];
    best.n.forEach(function (q, i) {
      if (!q) return;
      var u = PROT_UNITS[i];
      parts.push(q > 1 ? u.name + " " + q + " " + u.units : u.name + "一" + u.units);
    });
    best.items = best.n.map(function (q, i) { return q ? { u: PROT_UNITS[i], q: q } : null; })
      .filter(function (x) { return !!x; });
    best.text = parts.join("＋");
    return best;
  }

  function protGapCard(t, g, isToday) {
    if (!isToday) return "";
    var h = new Date().getHours();
    if (h < 13) return "";                       // 下午才提醒，早上不用急
    var goal = Number(g.protein) || 0;
    if (!goal || t.protein >= goal * 0.7) return "";
    var gap = goal - t.protein;
    var left = Math.max(0, (Number(g.kcal) || 0) - t.kcal);
    var rows = PROT_FIX.map(function (x, i) {
      var over = x.kcal > left;
      return '<div class="prot-row">' +
        '<span class="prot-main"><b>' + esc(x.name) + "</b>" +
          '<span class="prot-sub">約 ' + fmt(x.kcal) + " kcal · 蛋白 " + fmt(x.p, 1) + " g" +
            (over ? " · 超出剩下的 " + fmt(left) + " kcal" : "") + "</span></span>" +
        '<button class="mini-btn" type="button" data-prot-add="' + i + '">＋ 加入</button>' +
      "</div>";
    }).join("");
    // v132：把「還差 47 g」換成手邊拿得到的組合，收合那行就寫得出來，點開一顆按鈕補完
    var cb = protCombo(gap);
    var comboHtml = "";
    if (cb) {
      var overC = cb.kcal - left;
      comboHtml = '<button class="prot-combo' + (overC > 0 ? " over" : "") + '" type="button" ' +
        'data-prot-combo="' + esc(cb.items.map(function (it) { return PROT_UNITS.indexOf(it.u) + ":" + it.q; }).join(",")) + '">' +
        '<span class="pc-t">一次補上：' + esc(cb.text) + "</span>" +
        '<span class="pc-s">蛋白 +' + fmt(cb.p, 1) + " g · " + fmt(cb.kcal) + " kcal" +
          (overC > 0 ? " · 超過今天剩的 " + fmt(left) + " kcal " + fmt(overC) : "") + "</span>" +
      "</button>";
    }
    var tailTxt = cb ? "≈ " + cb.text : "今天 " + fmt(t.protein) + "／" + fmt(goal) + " g";
    return '<div class="next-row prot-gap" id="mini-prot">' +
      miniHead("prot", "🥚", "蛋白質",
        "還差 " + fmt(gap) + " g",
        tailTxt) +
      '<div class="mini-body"' + miniBodyOpen("prot") + '>' +
        '<p class="small" style="margin:0 0 8px">今天 ' + fmt(t.protein) + "／" + fmt(goal) +
          " g · 還差 " + fmt(gap) + " g</p>" +
        comboHtml +
        (cb ? '<p class="small prot-or">或只加一樣：</p>' : "") +
        rows +
        '<p class="small" style="margin:8px 0 0;line-height:1.6">' +
          "上面的數字是常見份量的估算，加進「" + esc(mealLabel(state.mealPreset || defaultMeal())) +
          "」。真的吃不下就只加一樣，缺口明天再補——蛋白質長期不夠時掉的會是肌肉。</p>" +
      "</div></div>";
  }
  function addProtFix(i) {
    var x = PROT_FIX[i];
    if (!x) return;
    var meal = state.mealPreset || defaultMeal();
    state.entries.push({
      id: null, name: x.name, grams: x.grams, unit: "g",
      kcal: x.kcal, p: x.p, f: x.f, c: x.c,
      meal: meal, date: viewDay(), ts: newTs()
    });
    saveEntries();
    render();
    toast("已加入" + mealLabel(meal) + "：" + x.name + " · " + restTail(viewDay()));
  }

  // 回診前一週：提醒先量體重、報表可以先印（回診看的是長期趨勢，不是單日）
  // v128：回診前一週那張卡升級成「出門前準備」——三件該做的事各自看得到狀態，
  // 狀態全部由資料判斷（有沒有量體重、有沒有抽血、飲食記了幾天），不做假勾選。
  function visitNoteHtml() {
    var d = nextVisitDays();
    if (d === null || d < 0 || d > 7) return "";
    var nv = state.profile.nextVisit;
    var ack = "";
    try { ack = localStorage.getItem(VISITACK_KEY) || ""; } catch (e) {}
    if (ack === nv) return "";
    var logged = 0;
    for (var i = 0; i < 30; i++) {
      if (dayTotal(shiftKey(todayKey(), -i)).kcal > 0) logged++;
    }
    // ① 體重：今天或最近 3 天量過就算完成
    var wKg = weightOf(todayKey()), wWhen = 0;
    if (!wKg) {
      for (var j = 1; j <= 3; j++) {
        var wk = shiftKey(todayKey(), -j);
        if (weightOf(wk)) { wKg = weightOf(wk); wWhen = j; break; }
      }
    }
    // ② 抽血：最近一筆檢驗離今天幾天
    var lk = labKeys().slice(-1)[0] || null;
    var lDays = lk ? Math.round((Date.parse(todayKey()) - Date.parse(lk)) / 86400000) : null;
    // ③ 飲食：這 30 天記了幾天（少於 20 天就叫你補）
    var rows = [];
    rows.push({
      ok: !!wKg, name: "量體重",
      txt: wKg ? (wWhen ? wKg.toFixed(1) + " kg（" + wWhen + " 天前量的）" : "今天已量 " + wKg.toFixed(1) + " kg")
        : "還沒量 · 出門前量一次，醫師看的是這個數字",
      act: wKg ? "" : { href: "#/body", label: "去量" }
    });
    rows.push({
      ok: lDays != null && lDays <= 60, name: "抽血",
      txt: lDays == null ? "還沒有檢驗紀錄" : (lDays <= 60 ? "最近一次 " + lk.slice(5).replace("-", "/") + "（" + lDays + " 天前）"
        : "上次抽血已經 " + lDays + " 天前"),
      act: (lDays != null && lDays <= 60) ? "" : { href: "#/body", label: lDays == null ? "記一筆" : "回診問抽血" }
    });
    rows.push({
      ok: logged >= 20, name: "飲食紀錄",
      txt: "這 30 天記了 " + logged + " 天" + (logged >= 20 ? "" : " · 少於 20 天，報表會太薄"),
      act: logged >= 20 ? "" : { href: "#/stats", label: "去補記" }
    });
    var doneN = rows.filter(function (r) { return r.ok; }).length;
    return '<div class="card visit vp">' +
      '<p class="card-title">📅 ' + esc(visitMd(nv)) + " 回診" +
        (d === 0 ? "（就是今天）" : " · 還有 " + d + " 天") + "</p>" +
      '<p class="small" style="line-height:1.65;margin:0 0 8px">出門前把這三件處理掉（' +
        doneN + "／3 完成），報表印好帶著就不用現場翻手機。</p>" +
      rows.map(function (r) {
        return '<div class="vp-row' + (r.ok ? " ok" : "") + '">' +
          '<span class="vp-mark">' + (r.ok ? "✓" : "○") + "</span>" +
          '<span class="vp-main"><b>' + esc(r.name) + "</b><span>" + esc(r.txt) + "</span></span>" +
          (r.act ? '<a class="mini-btn" href="' + r.act.href + '">' + esc(r.act.label) + "</a>" : "") +
        "</div>";
      }).join("") +
      '<div class="visit-row">' +
        '<button class="mini-btn" id="visit-print" type="button">印回診報表</button>' +
        '<button class="mini-btn" id="visit-ack" type="button">這週不提醒</button>' +
      "</div></div>";
  }

  // 每日狀況標記：聚餐／喝酒／出差…（可完全不填，統計會把有標記的日子分開算）
  // v117：收成「接下來」卡裡的一列（左邊一行摘要，點開才出現全部標籤）
  function tagRowHtml(dayKey) {
    var cur = tagsOf(dayKey);
    return '<div class="next-row" id="mini-tags">' +
      miniHead("tags", "🏷", "這天有",
        cur.length ? cur.join("、") : "沒標記",
        cur.length ? "統計會把這種日子分開算" : "聚餐／喝酒／出差… 點開勾選") +
      '<div class="mini-body"' + miniBodyOpen("tags") + ">" +
        '<div class="tag-strip">' +
          TAGS.map(function (t) {
            var on = cur.indexOf(t) > -1;
            return '<button type="button" class="tag-chip' + (on ? " on" : "") + '" data-tag="' + esc(t) +
              '" aria-pressed="' + on + '">' + esc(t) + "</button>";
          }).join("") +
        "</div>" +
        '<p class="small" style="margin:6px 2px 2px">不填也可以；填了統計會把有標記的日子分開算。</p>' +
      "</div>" +
    "</div>";
  }

  // 「今天記得太少？」：晚上 20:00 後若只記到目標一半，多半是漏記（赤字會被高估）
  var LOWACK_KEY = "diet.lowack.v1";
  function lowNoteHtml(dayKey, isToday, t, g) {
    if (!isToday || !t.kcal) return "";
    var h = new Date().getHours();
    if (h < 20) return "";
    if (!g.kcal || t.kcal > g.kcal * 0.5) return "";
    var ack = "";
    try { ack = localStorage.getItem(LOWACK_KEY) || ""; } catch (e) {}
    if (ack === dayKey) return "";
    return '<div class="low-note">' +
      '<b>今天只記了 ' + fmt(t.kcal) + " kcal</b>" +
      '<span>現在 ' + h + ":00，離目標還差 " + fmt(g.kcal - t.kcal) +
        " kcal。下午的飲料、晚餐如果還沒記，統計的赤字會被高估。</span>" +
      '<div class="low-row">' +
        '<a class="mini-btn" href="#/search">去補記</a>' +
        '<button class="mini-btn" id="low-ok" type="button">今天真的只吃這樣</button>' +
      "</div></div>";
  }

  // 今日頁的「一行摘要」小卡：預設收合，點＋才展開操作
  // done：今天這件事已經做完（喝水達標／體重已量／運動已記），在標題旁打一個勾

  // 今日頁「接下來」預設展開：現在這一餐還沒記就開最前面那個能用的列，否則開喝水（v166）
  function applyDefaultOpen(root, isToday, dayKey, waterBehind) {
    var cand = [];
    if (isToday) {
      var m = mealNowHour();
      var logged = entriesOf(dayKey).some(function (e) { return e.meal === m; });
      if (!logged) cand = ["sets", "sugg", "freq"];
      if (waterBehind) cand.push("water");
    }
    for (var i = 0; i < cand.length; i++) {
      var head = root.querySelector('.mini-head[data-mini="' + cand[i] + '"]');
      if (!head) continue;
      var body = head.parentNode && head.parentNode.querySelector(".mini-body");
      if (!body) continue;
      body.removeAttribute("hidden");
      head.setAttribute("aria-expanded", "true");
      var sign = head.querySelector(".mini-sign");
      if (sign) sign.textContent = "－";
      state.todayOpen[cand[i]] = true;
      return cand[i];
    }
    return "";
  }

  function miniHead(k, ico, title, val, tail, done) {
    var open = !!state.todayOpen[k];
    return '<button class="mini-head" data-mini="' + k + '" aria-expanded="' + (open ? "true" : "false") + '">' +
      '<span class="mini-ico" aria-hidden="true">' + ico + "</span>" +
      '<span class="mini-title">' + esc(title) +
        (done ? '<span class="mini-done" title="今天已完成">✓</span>' : "") + "</span>" +
      '<span class="mini-val">' + val + "</span>" +
      '<span class="mini-tail">' + esc(tail || "") + "</span>" +
      '<span class="mini-sign" aria-hidden="true">' + (open ? "－" : "＋") + "</span>" +
    "</button>";
  }
  function miniBodyOpen(k) { return state.todayOpen[k] ? "" : " hidden"; }

  // v129：這一餐「還沒記」時，直接給三樣你這個時段常吃、而且現在吃得下的東西，一鍵加
  // 不是新頁面、也不是排整日菜單：只在「那個餐、那一天、還沒記」時出現
  function addFromHistory(src, meal, date) {
    var e = {
      id: src.id, name: src.name, grams: src.grams, unit: src.unit, na: src.na,
      kcal: Number(src.kcal) || 0, p: Number(src.p) || 0, f: Number(src.f) || 0, c: Number(src.c) || 0,
      meal: meal, date: date || todayKey(), ts: newTs(), dish: !!src.dish
    };
    if (src.s != null) e.s = src.s;
    if (src.sugar != null) e.sugar = src.sugar;
    if (src.numId) e.numId = src.numId;
    if (src.src) e.src = src.src;
    state.entries.push(e);
    saveEntries();
    markAddNote(meal, date);
    return e;
  }
  function mealPickChips(mk, dayKey) {
    var goalK = Number(state.goals.kcal) || 0;
    var remaining = goalK ? goalK - dayTotal(dayKey).kcal : 0;
    var cutoff = shiftKey(todayKey(), -60);
    var byName = {}, order = [];
    state.entries.forEach(function (e) {
      if (e.meal !== mk || e.date < cutoff || e.date === dayKey) return;
      if (!(Number(e.kcal) > 0)) return;
      var k = String(e.name || "");
      if (!k) return;
      if (!byName[k]) { byName[k] = { name: k, n: 0, sum: 0, last: e }; order.push(k); }
      byName[k].n++;
      byName[k].sum += Number(e.kcal) || 0;
      if (!byName[k].last.ts || e.ts >= byName[k].last.ts) byName[k].last = e;
    });
    var cand = order.map(function (k) { return byName[k]; })
      .map(function (x) { x.kcal = Number(x.last.kcal) || (x.sum / x.n); return x; })
      .filter(function (x) {
        if (!goalK) return true;
        if (remaining > 120) return x.kcal <= remaining + 80;   // 還吃得下：別推超過額度的
        return x.kcal <= 260;                                    // 已經吃滿：只留小份
      })
      .sort(function (a, b) { return b.n - a.n; });
    if (!cand.length) return "";
    var pick = cand.slice(0, 3);
    return '<div class="mp-wrap"><span class="mp-lb">這餐常吃</span>' +
      pick.map(function (x) {
        return '<button class="mp-chip" type="button" data-mp-meal="' + mk + '"' +
          ' data-mp-name="' + esc(x.name) + '">' + esc(displayName(x.name)) +
          '<i>' + fmt(x.kcal) + "</i></button>";
      }).join("") + "</div>";
  }

  // ------------------------------ 回顧某一天：先給一句結論（v134）
  // 回顧頁原本只有數字；補一句「這天比平常多的在哪一餐」，才知道下次要改什麼。
  function dayReviewHtml(dayKey) {
    var list = entriesOf(dayKey), t = totalsOf(list);
    if (!list.length) {
      return '<div class="card rev">' +
        '<p class="rev-t">這天沒有紀錄</p>' +
        '<p class="rev-s">不記得吃什麼也沒關係；真的要補，就從下面任何一餐的「＋ 加」開始。</p>' +
      "</div>";
    }
    // 「平常」＝往前 60 天裡有紀錄的日子（不含這天），跟今日頁的比較基準一致
    var acc = 0, n = 0, base = new Date(dayKey + "T12:00:00").getTime();
    for (var i = 1; i <= 60; i++) {
      var dk = todayKey(new Date(base - i * 86400000));
      var tt = dayTotal(dk);
      if (tt.kcal > 0) { acc += tt.kcal; n++; }
    }
    var avg = n ? acc / n : 0;
    var diff = t.kcal - avg;
    // 哪一餐最貴、那餐裡最貴的兩樣（同品項合併算次數）
    var byMeal = MEALS.map(function (m) {
      var items = list.filter(function (e) { return e.meal === m.k; });
      var k = items.reduce(function (a, e) { return a + (Number(e.kcal) || 0); }, 0);
      var by = {};
      items.forEach(function (e) {
        var nm = displayName(e.name) || e.name;
        if (!by[nm]) by[nm] = { name: nm, n: 0, kcal: 0 };
        by[nm].n++; by[nm].kcal += Number(e.kcal) || 0;
      });
      var tops = Object.keys(by).map(function (x) { return by[x]; })
        .sort(function (a, b) { return b.kcal - a.kcal; }).slice(0, 2);
      return { k: m.k, label: m.label, kcal: k, tops: tops };
    }).sort(function (a, b) { return b.kcal - a.kcal; });
    var topMeal = byMeal[0];
    // 只點名「真的有份量」的那幾樣：一盤 45 kcal 的燙青菜不該被說成主因
    var nameBits = [];
    if (topMeal) {
      var thr = topMeal.kcal * 0.12, picked = 0;
      topMeal.tops.forEach(function (x) {
        if (picked >= 2) return;
        if (x.kcal < thr) return;
        nameBits.push(x.name + (x.n > 1 ? " ×" + x.n : ""));
        picked++;
      });
      if (!nameBits.length && topMeal.tops[0]) {
        nameBits.push(topMeal.tops[0].name + (topMeal.tops[0].n > 1 ? " ×" + topMeal.tops[0].n : ""));
      }
    }
    var topStr = nameBits.join("、");
    var pGoal = Number(state.goals.protein) || 0;
    var wG = state.goals.water || 2000, wMl = waterOf(dayKey);
    var burn = activityKcal(dayKey);

    var head;
    if (!n) {
      head = "這天 " + fmt(t.kcal) + " kcal。";
    } else if (diff >= 250) {
      head = "這天 " + fmt(t.kcal) + " kcal，比平常（" + fmt(avg) + "）多了 " + fmt(diff) +
        "；主要是" + topMeal.label + "的" + topStr + "。";
    } else if (diff >= 120) {
      head = "這天 " + fmt(t.kcal) + " kcal，比平常多 " + fmt(diff) + "，集中在" + topMeal.label + "（" + topStr + "）。";
    } else if (diff <= -250 && pGoal) {
      head = "這天 " + fmt(t.kcal) + " kcal，比平常少了 " + fmt(-diff) + "；蛋白質只有 " +
        fmt(t.protein, 0) + " g（目標 " + fmt(pGoal, 0) + " g）。";
    } else {
      head = "這天 " + fmt(t.kcal) + " kcal，跟平常（" + fmt(avg) + "）差不多。";
    }
    var bits = [];
    if (pGoal) bits.push("蛋白質 " + fmt(t.protein, 0) + "／" + fmt(pGoal, 0) + " g");
    bits.push("飲水 " + fmt(wMl) + "／" + fmt(wG) + " ml");
    if (burn) bits.push("運動消耗 " + fmt(burn) + " kcal");
    bits.push("記了 " + list.length + " 筆");
    // 一句「下次怎麼改」，只在真的吃多時給
    var tip = "";
    if (diff >= 250 && topMeal) {
      tip = "下次同一餐少一份「" + (topMeal.tops[0] ? topMeal.tops[0].name : "主食") +
        "」，或先夾菜再點主菜，這天就回來了。";
    } else if (diff <= -250 && pGoal && t.protein < pGoal * 0.8) {
      tip = "補回來不用大吃：一份雞胸或一杯豆漿就有 12 g 蛋白質。";
    }
    return '<div class="card rev">' +
      '<p class="rev-t">' + esc(head) + "</p>" +
      '<p class="rev-s">' + esc(bits.join(" · ")) + "</p>" +
      (tip ? '<p class="rev-tip">' + esc(tip) + "</p>" : "") +
    "</div>";
  }

  // v147：多數人天天吃類似的東西——把今天實際吃的直接套到明天同一餐
  function dayDishIds(date, meal) {
    var seen = {};
    entriesOf(date).filter(function (e) {
      return e.meal === meal && e.dish && isFinite(Number(e.id)) && dishByNumId(Number(e.id));
    }).forEach(function (e) { seen[Number(e.id)] = 1; });
    return Object.keys(seen).map(Number).slice(0, 3);
  }
  function setPlanMealFrom(date, meal, ids) {
    var day = ((state.plan || {}).days || []).filter(function (d) { return d.date === date; })[0];
    if (!day || !ids.length) return 0;
    day.items = (day.items || []).filter(function (it) { return it.meal !== meal; })
      .concat(ids.map(function (id) { return { dishId: id, meal: meal }; }));
    savePlan();
    return ids.length;
  }

  function renderToday() {
    var dayKey = viewDay();
    var isToday = dayKey === todayKey();
    var list = entriesOf(dayKey);
    var t = totalsOf(list);
    var g = state.goals;
    var pct = Math.min(100, g.kcal ? t.kcal / g.kcal * 100 : 0);
    var left = Math.max(0, g.kcal - t.kcal);

    // 一格一行：標籤在左、數字在右，下面一條細 bar（原本標籤獨佔一行，四格就吃掉 147px）
    var macro = function (label, value, goal, color) {
      var p = Math.min(100, goal ? value / goal * 100 : 0);
      return '<div class="macro">' +
        '<div class="macro-head">' +
          '<span class="macro-label">' + label + "</span>" +
          '<b class="macro-val">' + fmt(value, 0) + "g<small> / " + fmt(goal) + "g</small></b>" +
        "</div>" +
        '<div class="macro-bar"><i style="width:' + p + "%;background:" + color + '"></i></div>' +
      "</div>";
    };

    var yKey = shiftKey(dayKey, -1);
    var yesterday = entriesOf(yKey);
    var streak = streakDays();

    var wGoal = state.goals.water || 2000;
    var wMl = waterOf(dayKey);
    var wItems = waterItems(dayKey);
    var wPct = Math.min(100, wGoal ? wMl / wGoal * 100 : 0);
    var weightToday = weightOf(dayKey);
    var weightPrev = lastWeightBefore(dayKey);
    var actItems = activityOf(dayKey);
    var actBurn = activityKcal(dayKey);

    // v166：預設展開「現在最該做的一件事」，其餘維持一行摘要；使用者自己點過就完全照他的
    if (!state.todayOpenTouched) {
      state.todayOpenInited = true;
      state.todayOpen = {};
    }

    // 今日收支：只算「吃 vs 目標」，運動另外列（依你的要求，運動不併進每日目標）
    function balanceHtml() {
      if (!t.kcal && !actBurn) return "";
      var dnet = t.kcal - g.kcal;                    // 負＝赤字
      var perG = function (k) { return k / 7700 * 1000; };   // 7700 kcal ≈ 1 kg 脂肪
      var word = dnet < -15 ? "赤字" : dnet > 15 ? "盈餘" : "打平";
      var cls = dnet < -15 ? "ok" : dnet > 15 ? "hi" : "";
      // 收成一行：左邊「吃多少」，右邊「差多少 ≈ 幾克體重」，要看運動與換算再點明細
      var oneLine = '<div class="bal-row bal-line"><span>對目標</span>' +
        '<b class="' + cls + '">' + word +
          (Math.abs(dnet) >= 15
            ? " " + fmt(Math.abs(dnet)) + " kcal ≈ " + (dnet < 0 ? "−" : "＋") + fmt(Math.abs(perG(dnet)), 0) + " g"
            : "（±15 內）") + "</b>" +
        '<button class="bal-tog" data-bal="1" aria-expanded="' + (state.balOpen ? "true" : "false") + '">' +
          (state.balOpen ? "收起" : "明細") + "</button></div>";
      var more = "";
      if (actBurn) {
        var all = dnet - actBurn;
        more += '<div class="bal-row"><span>運動消耗（另外算）</span><b>' + fmt(actBurn) + " kcal</b></div>" +
          '<div class="bal-row"><span>兩項合計</span><b class="' + (all < 0 ? "ok" : "hi") + '">' +
            (all < 0 ? "赤字 " : "盈餘 ") + fmt(Math.abs(all)) + " kcal（≈ " +
            (all < 0 ? "−" : "＋") + fmt(Math.abs(perG(all)), 0) + " g）</b></div>";
      }
      more += '<p class="small" style="margin:6px 0 0">7700 kcal ≈ 1 kg 脂肪，這是估算。運動沒有併進每日目標，只算在這一格。</p>';
      return '<div class="balance">' + oneLine +
        '<div class="bal-more"' + (state.balOpen ? "" : " hidden") + ">" + more + "</div></div>";
    }

    // v143：今天這一餐菜單排的是什麼、跟實際吃的差多少（當下就看得出來）
    function planTodayMeal(meal) {
      var p = state.plan;
      if (!p || !Array.isArray(p.days)) return null;
      var day = p.days.filter(function (d) { return d.date === todayKey(); })[0];
      if (!day) return null;
      var its = (day.items || []).filter(function (it) { return it.meal === meal; });
      if (!its.length) return null;
      var ds = its.map(function (it) { return dishByNumId(it.dishId); }).filter(Boolean);
      if (!ds.length) return null;
      return {
        ids: ds.map(function (d) { return Number(d.numId); }),
        names: ds.map(function (d) { return d.name; }),
        kcal: ds.reduce(function (a, d) { return a + (Number(d.kcal) || 0); }, 0)
      };
    }
    function planNamesText(list, max) {
      var m = max || 2;
      return list.slice(0, m).join("、") + (list.length > m ? " 等 " + list.length + " 樣" : "");
    }
    function planMealLine(meal, items) {
      if (!isToday || !items.length) return "";
      var pl = planTodayMeal(meal);
      if (!pl) return "";
      var matched = items.filter(function (e) { return e.dish && pl.ids.indexOf(Number(e.id)) >= 0; }).length;
      var diff = totalsOf(items).kcal - pl.kcal;
      var diffTxt = diff === 0 ? "" : (diff > 0 ? "＋" : "−") + fmt(Math.abs(diff));
      if (matched === pl.ids.length && items.length === pl.ids.length) {
        return '<div class="pml ok"><span class="pml-tag">菜單</span>' +
          '<span class="pml-t">跟菜單一樣 · ' + fmt(pl.kcal) + " kcal</span></div>";
      }
      var actNames = items.map(function (e) { return displayName(e.name); });
      return '<div class="pml"><span class="pml-tag">菜單</span>' +
        '<span class="pml-t">' + esc(planNamesText(pl.names)) + " → 你吃了 " + esc(planNamesText(actNames)) +
        (diffTxt ? ' <b class="' + (diff > 0 ? "over" : "under") + '">' + diffTxt + " kcal</b>" : "") +
        (matched ? "" : ' <button class="pml-btn" type="button" data-apply-meal="' + meal + '">照菜單記這餐</button>') +
        "</span></div>";
    }
    // v118：四餐收成同一張卡，每餐一列；點那一列才展開明細（預設展開現在這一餐）
    if (!state.mealOpen) {
      state.mealOpen = {};
      var mkNow = isToday ? mealNowKey() : "";
      MEALS.forEach(function (m) { state.mealOpen[m.k] = m.k === mkNow; });
    }
    var mealRowUsed = false;
    var mealsHtml = '<div class="card meals-card" id="meals-card">' + MEALS.map(function (m) {
      var items = list.filter(function (e) { return e.meal === m.k; });
      if (!items.length) {
        // 還沒到那個時段就不列，免得早上就在催晚餐
        if (!isToday || !mealStarted(m.k)) return "";
        mealRowUsed = true;
        return '<div class="mrow is-empty">' +
          '<div class="mr-head plain"><span class="mr-name">' + m.label + "</span>" +
            '<span class="mr-sub"><span class="meal-none">還沒記</span></span>' +
            '<button class="mini-btn" data-add-meal="' + m.k + '" title="到搜尋頁，加入時直接記到' +
              m.label + '">＋ 加</button>' +
          "</div>" + lowStreakNote(m.k, dayKey) +
          (isToday && dayKey === todayKey()
            ? '<div class="mp-wrap">' + (function () {
                var pl0 = planTodayMeal(m.k);
                if (!pl0) return "";
                return '<button class="mp-chip mp-plan" type="button" data-apply-meal="' + m.k +
                  '" title="照著今天的菜單記這一餐">菜單：' +
                  esc(planNamesText(pl0.names, 3)) + "<i>" + fmt(pl0.kcal) + " kcal</i></button>";
              })() + (function () {
                var yi = yesterday.filter(function (e) { return e.meal === m.k; });
                if (!yi.length) return "";
                var yt = totalsOf(yi);
                return '<button class="mp-chip mp-y" type="button" data-copy="' + m.k +
                  '" data-copy-date="' + yKey + '" title="把昨天那一餐的品項與份量整組貼上">' +
                  "昨天：" + esc(yi.slice(0, 3).map(function (e) { return displayName(e.name); }).join("、") +
                    (yi.length > 3 ? " 等 " + yi.length + " 樣" : "")) +
                  "<i>" + fmt(yt.kcal) + " kcal</i></button>";
              })() +
              mealPickChips(m.k, dayKey) + "</div>"
            : "") + "</div>";
      }
      var sub = totalsOf(items);
      var open = !!state.mealOpen[m.k];
      var names = items.map(function (e) { return esc(displayName(e.name)); }).join("、");
      var yItems = yesterday.filter(function (e) { return e.meal === m.k; });
      // 四個餐各兩顆按鈕太吵，收成一顆 ⋯：點開才看到「存成組合」「複製昨天」
      var moreBtn = '<button class="meal-more" data-meal-menu="' + m.k + '" data-has-copy="' +
        (yItems.length ? "1" : "0") + '" data-ykey="' + yKey + '"' +
        ' aria-label="' + m.label + '的其他動作" title="存成組合、複製昨天">⋯</button>';
      return '<div class="mrow' + (open ? " is-open" : "") + '">' +
        '<button class="mr-head" data-meal-row="' + m.k + '" aria-expanded="' + (open ? "true" : "false") + '">' +
          '<span class="mr-name">' + m.label + "</span>" +
          '<span class="mr-sub">' + names + "</span>" +
          '<span class="mr-kcal">' + fmt(sub.kcal) + " kcal</span>" +
          '<span class="mr-tog" aria-hidden="true">' + (open ? "－" : "＋") + "</span>" +
        "</button>" +
        planMealLine(m.k, items) +
        '<div class="mr-body"' + (open ? "" : " hidden") + ">" +
          mealVsChip(m.k, dayKey) +
          items.map(function (e) {
            return '<div class="entry">' +
              '<div class="entry-main">' +
                '<div class="entry-name">' + esc(displayName(e.name)) + "</div>" +
                '<div class="entry-sub">' + (e.unit === "serving" ? fmt(e.grams, 1) + " 份" : fmt(e.grams) + " g") +
                  (e.na ? " · 品牌未公告三大營養素"
                    : " · 蛋白 " + fmt(e.p, 1) + " · 脂肪 " + fmt(e.f, 1) + " · 碳水 " + fmt(e.c, 1)) + "</div>" +
              "</div>" +
              '<div class="entry-kcal">' + fmt(e.kcal) + "</div>" +
              '<button class="icon-btn" data-edit="' + e.ts + '" aria-label="修改份量">✎</button>' +
              '<button class="icon-btn" data-del="' + e.ts + '" aria-label="刪除">✕</button>' +
            "</div>";
          }).join("") +
          lowStreakNote(m.k, dayKey) +
          mealVsPanel(m.k, dayKey) +
          '<div class="mr-foot">' + moreBtn +
            '<button class="mini-btn" data-add-meal="' + m.k + '" title="到搜尋頁，加入時直接記到' + m.label + '">＋ 加</button>' +
          "</div>" +
        "</div>" +
      "</div>";
    }).join("") + "</div>";

    // v122：晚上（或晚餐記完）在頁面最下面收一列「今天收尾」：還差什麼、一鍵補
    // v144：今天跟菜單的總結（只算有記的餐）
    function planTodaySummary(rows) {
      var p = state.plan;
      if (!p || !Array.isArray(p.days)) return null;
      var day = p.days.filter(function (d) { return d.date === todayKey(); })[0];
      if (!day) return null;
      var out = { slots: 0, same: 0, worst: null };
      ["breakfast", "lunch", "dinner", "snack"].forEach(function (m) {
        var its = (day.items || []).filter(function (it) { return it.meal === m; });
        if (!its.length) return;
        var ds = its.map(function (it) { return dishByNumId(it.dishId); }).filter(Boolean);
        if (!ds.length) return;
        var use = rows.filter(function (e) { return e.meal === m; });
        if (!use.length) return;
        out.slots++;
        var ids = ds.map(function (d) { return Number(d.numId); });
        var matched = use.filter(function (e) { return e.dish && ids.indexOf(Number(e.id)) >= 0; }).length;
        if (matched === ids.length && use.length === ids.length) out.same++;
        var planK = ds.reduce(function (a, d) { return a + (Number(d.kcal) || 0); }, 0);
        var diff = totalsOf(use).kcal - planK;
        if (!out.worst || Math.abs(diff) > Math.abs(out.worst.diff)) out.worst = { meal: m, diff: diff };
      });
      return out.slots ? out : null;
    }
    function planTodayLine() {
      var r = planTodaySummary(list);
      if (!r) return "";
      var txt, tip = "";
      var bigDiff = r.worst && Math.abs(r.worst.diff) >= 120;
      if (r.same === r.slots && bigDiff) {
        // 品項都對上，但份量吃多了（或少了）：也要講出來
        txt = "今天 " + r.slots + " 餐都是菜單上那幾道，" + mealLabel(r.worst.meal) +
          (r.worst.diff > 0 ? "份量比較大（多 " : "吃得比較少（少 ") + fmt(Math.abs(r.worst.diff)) + " kcal）。";
      } else if (r.same === r.slots) {
        txt = "今天這 " + r.slots + " 餐都照菜單吃。";
      } else {
        txt = "今天 " + r.slots + " 餐裡照著吃 " + r.same + " 餐";
        if (r.worst && Math.abs(r.worst.diff) >= 100) {
          txt += "，" + mealLabel(r.worst.meal) + (r.worst.diff > 0 ? "比菜單多 " : "比菜單少 ") +
            fmt(Math.abs(r.worst.diff)) + " kcal";
        }
        txt += "。";
      }
      var done = loadLighten()[todayKey()];
      if (bigDiff && r.worst.diff >= 120 && done && done.meal === "breakfast") {
        txt += " 明天早餐已經換清爽了" + (done.from ? "（" + done.from + " → " + done.name + "）" : "") + "。";
      } else if (bigDiff && r.worst.diff >= 120 && tomorrowPlanHas("breakfast")) {
        tip = "明天早餐換清爽一點，就補回來了。";
      }
      return '<p class="small pc-line" style="margin:0 0 8px;line-height:1.7">' + esc(txt) +
        (tip ? " " + esc(tip) : "") + "</p>" +
        (tip ? '<div class="close-acts"><button class="mini-btn" type="button" data-lighten="breakfast">明天早餐換清爽一點</button></div>' : "");
    }

    // v146：明天先看一眼——晚上最常問的就是「明天吃什麼」，不用切到菜單頁
    function tomorrowPlanCard(isToday) {
      if (!isToday) return "";
      var p = state.plan;
      if (!p || !Array.isArray(p.days) || !p.days.length) return "";
      var tk = todayKey(), tm = shiftKey(tk, 1);
      var day = p.days.filter(function (d) { return d.date === tm; })[0];
      if (!day || !day.items || !day.items.length) return "";
      var tot = planTotals(day.items);
      var gk = Number(state.goals.kcal) || 0;
      var wd = "日一二三四五六"[new Date(tm + "T12:00:00").getDay()];
      var light = loadLighten()[tk];
      var tkDishes = {};
      PLAN_MEALS.forEach(function (m) { tkDishes[m] = dayDishIds(tk, m); });
      var rows = PLAN_MEALS.map(function (m) {
        var its = day.items.filter(function (it) { return it.meal === m; });
        if (!its.length) return "";
        var ds = its.map(function (it) { return dishByNumId(it.dishId); }).filter(Boolean);
        if (!ds.length) return "";
        var k = ds.reduce(function (a, d) { return a + (Number(d.kcal) || 0); }, 0);
        var swapped = light && light.meal === m;
        // 今天的同一餐有實際吃的菜、而且跟明天排的不一樣 → 給「用今天的」
        var ids = tkDishes[m] || [];
        var planIds = ds.map(function (d) { return Number(d.numId); });
        var same = ids.length && ids.length === planIds.length &&
          ids.every(function (x) { return planIds.indexOf(x) >= 0; });
        var todayTxt = ids.length
          ? "今天：" + ids.map(function (id) { var dd = dishByNumId(id); return dd ? dd.name : "？"; }).join("、")
          : "";
        var use = ids.length && !same
          ? '<button type="button" class="tm-use" data-tmuse="' + tm + "|" + m + '">用今天的</button>' : "";
        return '<div class="tm-row">' +
          '<span class="tm-m">' + esc(mealLabel(m)) + "</span>" +
          '<span class="tm-main">' +
            '<span class="tm-n">' +
              (swapped ? '<i class="tm-tag">已換清爽</i>' : "") +
              esc(ds.map(function (d) { return d.name; }).join("、")) + "</span>" +
            '<span class="tm-k">' + fmt(k) + " kcal</span>" +
          "</span>" +
          (todayTxt ? '<span class="tm-sub"><i class="tm-src">' + esc(todayTxt) + "</i>" + use + "</span>" : "") +
        "</div>";
      }).join("");
      var gp = Number((state.goals || {}).protein) || 0;
      var pGap = gp ? gp - tot.p : 0;
      var pTxt = "蛋白 " + fmt(tot.p) + (gp ? "／" + fmt(gp) + " g" : " g");
      if (gp && pGap > 0) pTxt += "（差 " + fmt(pGap) + "）";
      var sub = "3 餐 " + fmt(tot.kcal) + " kcal";
      var vs = gk ? (tot.kcal - gk) : 0;
      var vsTxt = !gk ? "" : (Math.abs(vs) <= gk * 0.05 ? "（幾乎對到目標）"
        : (vs > 0 ? "（比目標多 " + fmt(vs) + "）" : "（比目標少 " + fmt(-vs) + "）"));
      return '<div class="card tm-card">' +
        '<p class="card-title">明天（' + (Number(tm.slice(5, 7))) + "/" + Number(tm.slice(8, 10)) + " 週" + wd + "）先看一眼</p>" +
        '<p class="card-sub">' + esc(fmt(tot.kcal) + " kcal" + vsTxt) + " · " + esc(pTxt) + "</p>" +
        rows +
        '<div class="tm-acts">' +
          '<button class="btn secondary" type="button" data-goplan="1" style="width:auto;padding:9px 14px;font-size:13.5px">看整週菜單</button>' +
          '<span class="tm-note">想調整就點「看整週菜單」，任何一餐都能換。</span>' +
        "</div>" +
      "</div>";
    }

    function closeOutHtml() {
      if (!isToday) return "";
      var hNow = new Date().getHours();
      var dinnerLogged = list.some(function (e) { return e.meal === "dinner"; });
      if (hNow < 13) return "";                      // 早上不用收尾
      if (hNow < 19 && !dinnerLogged) return "";       // 下午先記了晚餐也可以先收尾
      var dnet = t.kcal - (Number(g.kcal) || 0);
      var pGoal = Number(state.goals.protein) || 0;
      var pLeft = Math.max(0, pGoal - t.p);
      var wLeft = Math.max(0, wGoal - wMl);
      var val = fmt(t.kcal) + " kcal" +
        (dnet > 15 ? " · 超 " + fmt(dnet) : dnet < -15 ? " · 還可吃 " + fmt(-dnet) : " · 打平");
      var gaps = [], parts = [];
      if (pLeft >= 5) { gaps.push("蛋白質差 " + fmt(pLeft, 0) + " g"); parts.push("蛋白質 " + fmt(pLeft, 0) + " g"); }
      if (wLeft > 0) { gaps.push("水差 " + fmt(wLeft) + " ml"); parts.push("水 " + fmt(wLeft) + " ml"); }
      var tail = gaps.length ? gaps.join(" · ") : "該記的都記了";
      var okAll = !gaps.length;
      var body = '<p class="small" style="margin:0 0 8px;line-height:1.7">' +
        esc(okAll
          ? "今天熱量、蛋白質、喝水都到位，收工。明天照平常的吃法就好。"
          : "今天還差 " + parts.join("、") + "。補一樣就好，不用整餐補回來。") + "</p>" +
        planTodayLine() +
        '<div class="close-acts">' +
          (pLeft >= 5 ? '<button class="mini-btn" type="button" data-prot-add="1">＋ 無糖豆漿 400 ml<span class="tiny"> · 蛋白 12 g</span></button>' : "") +
          (wLeft > 0 ? '<button class="mini-btn" type="button" data-water="250">＋ 250 ml 水</button>' : "") +
          '<a class="mini-btn" href="#/stats" style="text-decoration:none">看這週統計</a>' +
        "</div>";
      return '<div class="card next-card" id="today-close">' +
        '<p class="next-title">今天收尾</p>' +
        '<div class="next-row">' +
          miniHead("close", "🏁", "今天這樣", val, tail) +
          '<div class="mini-body"' + miniBodyOpen("close") + ">" + body + "</div>" +
        "</div></div>";
    }

    var exQuickHtml = "";
    var exQuickHtml = "";

    // 跟自己的平常比：目標是固定的，但「今天算多還是少」要看自己的基準
    var avgNote = "";
    if (isToday && t.kcal > 0) {
      var s30 = 0, n30 = 0;
      for (var ii = 1; ii <= 30; ii++) {
        var kk = shiftKey(todayKey(), -ii);
        var tt30 = totalsOf(entriesOf(kk));
        if (tt30.kcal > 0) { s30 += tt30.kcal; n30++; }
      }
      if (n30 >= 3) {
        var av30 = s30 / n30, d30 = t.kcal - av30;
        avgNote = '<p class="hero-avg">你最近 ' + n30 + ' 天平均 ' + fmt(av30) + " kcal · 今天" +
          (Math.abs(d30) < 50 ? "差不多" : (d30 > 0 ? "多了 " : "少了 ") + fmt(Math.abs(d30))) + "</p>";
      }
    }

    // 四餐各吃掉多少：總量對不等於分配合理
    var mealSplitHtml = (function () {
      if (!list.length) return "";
      var mc = { breakfast: 0, lunch: 0, dinner: 0, snack: 0 };
      list.forEach(function (e) { if (mc[e.meal] != null) mc[e.meal] += Number(e.kcal) || 0; });
      var colors = { breakfast: "#f0b24a", lunch: "#2f7fd4", dinner: "#0f7b5f", snack: "#b06fc9" };
      var base = Math.max(g.kcal || 0, t.kcal || 0) || 1;
      var segs = MEALS.map(function (m) {
        return { k: m.k, label: m.label, v: mc[m.k] || 0 };
      });
      return '<div class="meal-split">' +
        '<div class="ms-bar">' + segs.map(function (x) {
          if (!x.v) return "";
          return '<i style="width:' + (x.v / base * 100).toFixed(2) + "%;background:" + colors[x.k] +
            '" title="' + x.label + " " + fmt(x.v) + ' kcal"></i>';
        }).join("") + "</div>" +
        '<div class="ms-legend">' + segs.map(function (x) {
          return '<span class="' + (x.v ? "" : "off") + '"><b style="background:' + colors[x.k] + '"></b>' +
            x.label + " " + (x.v ? fmt(x.v) : "0") + "</span>";
        }).join("") + "</div>" +
      "</div>";
    })();

    view.innerHTML =
      backupBarHtml() +
      '<div class="daybar">' +
        '<button class="day-nav" id="day-prev" aria-label="前一天">‹</button>' +
        '<div class="day-mid">' +
          '<div class="day-main">' + (isToday ? "今天" : dayLabel(dayKey)) + "</div>" +
          '<div class="day-sub">' + (isToday ? dayLabel(dayKey) : "回顧模式 · 可以直接補記或刪除") + "</div>" +
          '<input type="date" id="day-pick" class="day-pick" value="' + dayKey + '" max="' + todayKey() + '" aria-label="選日期" />' +
        "</div>" +
        '<button class="day-nav" id="day-next" aria-label="後一天"' + (isToday ? " disabled" : "") + ">›</button>" +
        (isToday ? "" : '<button class="mini-btn" id="day-today">回到今天</button>') +
      "</div>" +
      (isToday ? visitNoteHtml() : "") +
      '<div class="card hero">' +
        // v114：兩個主角數字並排——「還能吃」最大，「已吃」次之，目標縮成一行小字
        '<div class="hero-duo">' +
          '<div class="hd-i">' +
            '<span>已吃</span>' +
            '<b>' + fmt(t.kcal) + "</b><i>kcal</i>" +
          "</div>" +
          '<div class="hd-i main' + (t.kcal > g.kcal ? " over" : "") + '">' +
            '<span>' + (t.kcal > g.kcal ? "超出" : "還能吃") + "</span>" +
            '<b>' + fmt(t.kcal > g.kcal ? t.kcal - g.kcal : left) + "</b><i>kcal</i>" +
          "</div>" +
        "</div>" +
        '<div class="hero-cap">目標 ' + fmt(g.kcal) + " kcal" +
          (g.kcal ? " · 已吃 " + fmt(t.kcal / g.kcal * 100, 0) + "%" : "") + "</div>" +
        avgNote +
        (streak > 1 ? '<div class="streak">🔥 已連續記錄 ' + streak + " 天</div>" : "") +
        '<div class="progress"><i style="width:' + pct + "%;background:" + (t.kcal > g.kcal ? "#d98324" : "#0f7b5f") + '"></i></div>' +
        mealSplitHtml +
        '<div class="macros three">' +
          macro("蛋白質", t.protein, g.protein, "#2f7fd4") +
          macro("脂肪", t.fat, g.fat, "#b06fc9") +
          macro("碳水", t.carb, g.carb, "#37a06a") +
        "</div>" +
        (sugarNote(t) || "") +
        balanceHtml() +
        lowNoteHtml(dayKey, isToday, t, g) +
        '<p class="small" style="margin:10px 0 0;text-align:center">' +
          '<a href="#/plan" style="color:var(--accent);text-decoration:none">🍱 排一週菜單</a>' +
          '<span style="color:var(--line);margin:0 8px">|</span>' +
          '<a href="#/body" style="color:var(--accent);text-decoration:none">🩺 身體</a>' +
          '<a href="#/lab" style="color:var(--accent);text-decoration:none;margin-left:10px">🧪 檢驗</a></p>' +
      "</div>" +
      (isToday ? "" : dayReviewHtml(dayKey)) +
      // 運動：今日頁除了摘要，直接給「最近常做的幾種」一鍵記
      (function () {
        var by = {}, lastMin = {};
        for (var bi = 0; bi < 14; bi++) {
          var bk = shiftKey(todayKey(), -bi);
          (state.activity[bk] || []).forEach(function (a) {
            by[a.type] = (by[a.type] || 0) + 1;
            if (lastMin[a.type] == null) lastMin[a.type] = Number(a.min) || 30;
          });
        }
        var types = Object.keys(by).sort(function (a, b) { return by[b] - by[a]; }).slice(0, 3);
        if (!types.length) return "";
        exQuickHtml = '<div class="ex-quick">' + types.map(function (t) {
          // 去掉括號裡的補充（「快走（5.6 km/h）」→「快走」），不然 chip 太寬排不並排
          var lb = exLabel(t).replace(/（[^）]*）/g, "").replace(/\([^)]*\)/g, "").trim() || exLabel(t);
          var mm = lastMin[t] || 30;
          return '<button class="ex-chip" data-ex-quick="' + esc(t) + '" data-ex-qmin="' + mm + '" title="' + esc(exLabel(t)) + '">' +
            esc(lb) + '<small>' + fmt(mm) + " 分</small></button>";
        }).join("") + "</div>" +
          '<p class="small" style="margin-top:6px">最近 14 天最常做的運動，點一下就用上次的分鐘數記；其他都在「運動」頁。</p>';
        return "";
      })() +
      // 運動：今日頁只放摘要與入口，詳細內容在「運動」頁
      (state.quickFill === dayKey ? quickFillCardHtml(dayKey) : "") +
      (list.length || mealRowUsed || (state.quickFill === dayKey && quickFillItems().length) ? "" :
        '<div class="empty"><b>' + (isToday ? "今天" : "這一天") + '還沒有紀錄</b>' +
        (isToday ? "到「搜尋」找食物，加入早餐或午餐吧。" : "可以到「搜尋」找食物補記當時吃了什麼。") +
        '<br><br><a class="btn" href="#/search" style="text-decoration:none">去找食物</a></div>') +
      // v115：常用組合／蛋白質／還能吃什麼／最近常吃 收成同一張「接下來」卡
      '<div class="card next-card" id="next-card">' +
        '<p class="next-title">今天順手記</p>' +
      // 喝水：跟飲食同一套日期，統計頁一起看（預設收成一行，點＋才展開）
      '<div class="next-row" id="mini-water">' +
        miniHead("water", "💧", "喝水", fmt(wMl) + " / " + fmt(wGoal) + " ml",
          wMl >= wGoal ? "已達標" : "還差 " + fmt(wGoal - wMl), wMl >= wGoal) +
        '<div class="mini-body"' + miniBodyOpen("water") + ">" +
        // v119：這一列上面已經寫「1200 / 2000 ml 還差 800」，body 不再重複一次大數字，只留進度條與加水
        '<div class="water-bar" style="margin-top:2px"><i style="width:' + wPct.toFixed(0) + "%;" +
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
          ? '<p class="small" style="margin-top:10px;text-align:center">' + (isToday ? "今天 " : "這天 ") + wItems.length + " 次，共 " +
            fmt(wMl) + ' ml · <button class="link-btn" id="water-undo">撤銷上一次（' +
            fmt(wItems[wItems.length - 1].ml) + " ml）</button></p>"
          : '<p class="small" style="margin-top:10px;text-align:center">喝水也會算進統計頁；目標可在設定改。</p>') +
      "</div></div>" +
      // 體重：一天一筆，改了會覆蓋當天（預設收成一行）
      '<div class="next-row" id="mini-weight">' +
        miniHead("weight", "⚖", "體重",
          (weightToday === null ? "—" : fmt(weightToday, 1) + " kg"),
          (weightToday === null
            ? (weightPrev ? "上次 " + fmt(weightPrev.kg, 1) : "還沒量")
            : (weightPrev && weightToday !== weightPrev.kg
              ? (weightToday > weightPrev.kg ? "＋" : "−") + fmt(Math.abs(weightToday - weightPrev.kg), 1)
              : "跟上次一樣")), weightToday !== null) +
        '<div class="mini-body"' + miniBodyOpen("weight") + ">" +
        '<div class="field"><label>' + (isToday ? "今天" : "這天") + '（kg）</label>' +
          '<input id="weight-input" type="number" step="0.1" inputmode="decimal" placeholder="—" value="' +
            (weightToday === null ? "" : weightToday) + '" /></div>' +
        '<p class="card-sub" style="margin-top:10px">' +
          (weightPrev
            ? "上次 " + fmt(weightPrev.kg, 1) + " kg（" + weightPrev.key.slice(5).replace("-", "/") + "）· " +
              (weightToday === null ? (isToday ? "今天還沒量" : "這天沒量")
                : (weightToday === weightPrev.kg ? "跟上次一樣"
                  : (weightToday > weightPrev.kg ? "多了 " : "少了 ") +
                    fmt(Math.abs(weightToday - weightPrev.kg), 1) + " kg"))
            : "每天量一次就好，趨勢圖在「統計」頁。") +
        "</p>" +
        (function () {
          var pl = bodyStats() && bodyStats().plan;
          if (!pl) return "";
          var cur = weightToday === null ? (weightPrev ? weightPrev.kg : null) : weightToday;
          var left = cur === null ? pl.diff : pl.kg - cur;
          return '<p class="small" style="margin-top:4px">目標 ' + fmt(pl.kg, 1) + " kg · " +
            (Math.abs(left) < 0.05 ? "達成了" : "還差 " + fmt(Math.abs(left), 1) + " kg") + "</p>";
        })() +
      "</div></div>" +
      '<div class="next-row" id="ex-card">' +
        miniHead("ex", "🏃", "運動", fmt(actBurn) + " kcal",
          actItems.length
            ? (isToday ? "今天 " : "這天 ") + actItems.length + " 筆 · " +
              fmt(actItems.reduce(function (a, x) { return a + (Number(x.min) || 0); }, 0)) + " 分鐘"
            : (isToday ? "今天還沒記" : "這天沒記"), actItems.length > 0) +
        '<div class="mini-body"' + miniBodyOpen("ex") + ">" +
        '<div class="water-top">' +
          '<div class="water-num">' + fmt(actBurn) + "<span>kcal</span></div>" +
          '<div class="water-side">' + (isToday ? "今天" : "這天") + "消耗<br>" +
            (actItems.length
              ? actItems.length + " 筆 · " + fmt(actItems.reduce(function (a, x) { return a + (Number(x.min) || 0); }, 0)) + " 分鐘"
              : "還沒記錄") + "</div>" +
        "</div>" +
        exWeekBar() +
        exQuickHtml +
        (actItems.length
          ? '<div class="act-list">' + actItems.slice(-3).map(function (a) {
              return '<div class="act-item"><span>' + esc(exLabel(a.type)) +
                (/分鐘$/.test(exLabel(a.type)) ? "" : " · " + fmt(a.min) + " 分鐘") + "</span>" +
                '<span class="act-kcal">' + fmt(a.kcal) + " kcal</span></div>";
            }).join("") + "</div>"
          : "") +
        '<a class="btn secondary ex-jump" href="#/ex">去運動頁記一組 →</a>' +
        '<p class="small" style="margin-top:8px">238 種運動與情境組合都在「運動」頁；運動不併入每日目標熱量，只在統計另列。</p>' +
      "</div></div>" +
        '<p class="next-title">接下來</p>' +
      (function () {
        if (!state.sets.length) return "";
        var nowMeal = mealNowHour();
        // 現在這一餐的組合排最前面，其餘照建立順序
        var order = state.sets.map(function (x, i) { return { s: x, i: i }; })
          .sort(function (a, b) {
            var ra = a.s.meal === nowMeal ? 0 : 1, rb = b.s.meal === nowMeal ? 0 : 1;
            return ra - rb || a.i - b.i;
          });
        var hasNow = state.sets.some(function (x) { return x.meal === nowMeal; });
        var nowSet = order.filter(function (o) { return o.s.meal === nowMeal; })[0];
        var nowKcal = nowSet ? nowSet.s.items.reduce(function (a, it) { return a + (Number(it.kcal) || 0); }, 0) : 0;
        // v109：一行摘要（幾組、現在這一餐是哪一組），要套用再點開
        return '<div class="next-row sets" id="mini-sets">' +
          miniHead("sets", "🍱", "常用組合", state.sets.length + " 組",
            nowSet ? "現在" + mealLabel(nowMeal) + "：" + nowSet.s.name + " " + fmt(nowKcal) + " kcal"
                   : "點開把整組加進一餐") +
          '<div class="mini-body"' + miniBodyOpen("sets") + '>' +
          '<p class="card-sub" style="margin-top:0">一鍵把整組加進今天的那一餐' +
            (hasNow ? " · 現在是" + mealLabel(nowMeal) + "，相關的排最前面" : "") + "</p>" +
          '<div class="set-list">' +
          order.map(function (o) {
            var s2 = o.s, i = o.i;
            var kcal = s2.items.reduce(function (a, it) { return a + (Number(it.kcal) || 0); }, 0);
            return '<div class="set-row">' +
              '<span class="set-main">' +
                '<span class="set-name">' + esc(s2.name) +
                  (s2.meal === nowMeal ? '<span class="badge ok">現在</span>' : "") + "</span>" +
                '<span class="set-sub">' + mealLabel(s2.meal) + " · " + s2.items.length +
                  " 項 · " + fmt(kcal) + " kcal</span>" +
              "</span>" +
              '<button class="mini-btn" data-set="' + i + '">套用</button>' +
              '<button class="icon-btn" data-set-del="' + i + '" aria-label="刪除組合">✕</button>' +
            "</div>";
          }).join("") +
          "</div>" +
          "</div>" +
        "</div>";
      })() +
      protGapCard(t, g, isToday) +
      (function () {
        if (!list.length) return "";
        // 只有「今天」才依現在時段挑；補記過去日期時不分時段
        var sug = eatingSuggestions(t, g, 4, isToday ? mealNowHour() : null, state.suggTurn || 0);
        if (!sug.list.length) {
          if (sug.left < 0) return '<div class="next-row sugg"><div class="mini-head" style="cursor:default">' +
            '<span class="mini-ico" aria-hidden="true">🍽</span>' +
            '<span class="mini-title">今天先這樣就好</span><span class="mini-val">已超出目標</span>' +
            '<span class="mini-tail">想再吃就喝水或無糖茶，明天再從均衡一餐開始</span></div></div>';
          return "";
        }
        // 額度不到 350 kcal 時，這裡只是在補一個小東西，不該再湊「一餐」
        var tail = sug.left < 350;
        var head = tail
          ? "只剩 " + fmt(sug.left) + " kcal，大概夠補一份點心" +
            (sug.pGap >= 15 ? "（蛋白質還差 " + fmt(sug.pGap) + " g）" : "")
          : "還可以吃 " + fmt(sug.left) + " kcal" +
            (sug.pGap >= 15 ? "、蛋白質還差 " + fmt(sug.pGap) + " g" : "、蛋白質差不多夠了");
        var sumK = sug.list.reduce(function (a, d) { return a + (Number(d.kcal) || 0); }, 0);
        // 一次湊成「這一餐」：從推薦裡累加到吃得下為止（不超過還可吃的 92%，最多 3 道）
        var combo = sug.combo || [], comboK = sug.comboK || 0;
        var nowMealK = mealNowHour();
        // v109：收成一行（幾道、還可吃多少），要挑哪一道再點開
        return '<div class="next-row sugg" id="mini-sugg">' +
          miniHead("sugg", "🍽", "還能吃什麼", sug.list.length + " 道",
            (tail ? "只剩 " + fmt(sug.left) + " kcal" : "還可吃 " + fmt(sug.left) + " kcal") +
            (sug.remembered ? " · 上次也這樣吃"
              : sug.mealKey ? " · 現在是" + mealLabel(sug.mealKey) : "")) +
          '<div class="mini-body"' + miniBodyOpen("sugg") + '>' +
          '<p class="card-sub" style="margin-top:0">' + esc(head) + (tail
            ? " · 點一道直接加入就好，不用硬湊一餐"
            : " · 依這個缺口與時段挑的，點一道就開加入視窗") + "</p>" +
          '<div class="sugg-list">' +
            sug.list.map(function (d) {
              return '<button class="sugg-row" data-sugg-did="' + d.numId + '">' +
                '<span class="sugg-main">' +
                  '<span class="sugg-name">' + esc(d.name) + "</span>" +
                  '<span class="sugg-sub">' + esc(String(d.cat || "")) + " · " +
                    esc(d.serving || "1 份") + " · 蛋白 " + fmt(d.p, 1) + " g · " +
                    esc(dishSrcShort(d)) + "</span>" +
                "</span>" +
                '<span class="sugg-kcal">' + fmt(d.kcal) + "<small>kcal</small></span>" +
              "</button>";
            }).join("") +
          "</div>" +
          (combo.length >= 2 && !tail
            ? '<button class="combo-btn" data-eat-combo="' +
                combo.map(function (d) { return d.numId; }).join(",") + '" data-eat-meal="' +
                (sug.mealKey || nowMealK) + '">這一餐就這樣吃（' + combo.length + " 道 · " +
                fmt(comboK) + " kcal）</button>" +
              '<p class="combo-names">' + combo.map(function (d) { return esc(d.name); }).join(" ＋ ") + "</p>" : "") +
          '<button class="link-btn shuffle-btn" data-eat-shuffle="1">換一批</button>' +
          '<p class="small" style="margin-top:8px">' +
            (sug.remembered ? "這是上次同一餐吃的那組，不想要就按「換一批」。 " : "") +
            (tail
              ? "這個額度大約就是一份的量；想再加就點上面任一道。"
              : (combo.length && combo.length === sug.list.length
                ? "按鈕會把這 " + combo.length + " 道一次加進" + mealLabel(sug.mealKey || nowMealK) +
                  "（合計 " + fmt(comboK) + " kcal）；想改哪一道就單獨點它。"
                : "上面 " + sug.list.length + " 道合計 " + fmt(sumK) + " kcal、還可吃 " + fmt(sug.left) +
                  " kcal；按鈕只加吃得下的 " + combo.length + " 道，想自己配就一道一道點。") +
              "份量加入後都能再調。") +
            "</p>" +
          "</div>" +
        "</div>";
      })() +
      (function () {
        var freq = state.freqList = frequentFoods(14, 8);
        if (!freq.length) return "";
        return '<div class="next-row" id="mini-freq">' +
          miniHead("freq", "🔁", "最近常吃", freq.length + " 樣", "點一下用上次的份量加入") +
          '<div class="mini-body"' + miniBodyOpen("freq") + '>' +
          '<div class="freq-row">' + freq.map(function (x, i) {
            var nm = x.kind === "dish" ? x.d.name : displayName(x.f[F.name]);
            var amt = x.kind === "dish" && x.d.unit === "serving" ? fmt(x.grams, 1) + " 份" : fmt(x.grams) + " g";
            return '<button class="freq-chip" data-freq="' + i + '">' + esc(nm) +
              "<small>" + amt + "</small></button>";
          }).join("") + "</div>" +
          '<p class="small" style="margin-top:8px">依最近 14 天的紀錄排序，記越多次排越前面。' +
            "整餐常吃一樣的話，用上面餐別右邊「⋯」裡的「存成組合」更快。</p>" +
          "</div>" +
        "</div>";
      })() +
      tagRowHtml(dayKey) +
      "</div>" +
      mealsHtml +
      prepCardHtml(dayKey, isToday) +
      occCardHtml(dayKey) +
      closeOutHtml() +
      tomorrowPlanCard(isToday) +
      (function () {
        // 昨天有記、今天這一餐還是空的：直接給一顆「複製昨天」
        var missing = MEALS.filter(function (m) {
          return !list.some(function (e) { return e.meal === m.k; }) &&
                 yesterday.some(function (e) { return e.meal === m.k; });
        });
        if (!missing.length || isToday) return "";   // v130：今天已經直接在該餐列給「昨天：…」
        return '<div class="card quick">' +
          '<p class="card-title">' + (isToday ? "昨天吃過，今天還沒記" : "前一天吃過，這天還沒記") + "</p>" +
          missing.map(function (m) {
            var sub = totalsOf(yesterday.filter(function (e) { return e.meal === m.k; }));
            return '<div class="quick-row">' +
              '<span>' + m.label + ' <span class="muted-sm">' + fmt(sub.kcal) + " kcal</span></span>" +
              '<button class="mini-btn" data-copy="' + m.k + '" data-copy-date="' + yKey + '">複製</button>' +
            "</div>";
          }).join("") +
        "</div>";
      })();
    // 日期切換：可以回顧／補記過去幾天（不開放未來）
    // 快填：餐別、加入、取消
    view.querySelectorAll("[data-qf-meal]").forEach(function (b) {
      b.addEventListener("click", function () {
        state.qfMeal = b.getAttribute("data-qf-meal");
        render();
      });
    });
    var qfCancel = view.querySelector("[data-qf-cancel]");
    if (qfCancel) qfCancel.addEventListener("click", function () {
      var back = state.quickFillFrom;
      state.quickFill = null;
      state.quickFillFrom = null;
      if (back && back !== "#/today") { location.hash = back; } else { render(); }
      toast("好，先不補");
    });
    var qfAdd = view.querySelector("[data-qf-add]");
    if (qfAdd) qfAdd.addEventListener("click", function () {
      var items = quickFillItems();
      var mealPre = state.qfMeal || "lunch";
      var preNames = (qfPickMap()[mealPre] || []).filter(function (n) {
        return items.some(function (d) { return d.name === n; });
      });
      var ordered = preNames.map(function (n) {
        return items.filter(function (d) { return d.name === n; })[0];
      }).concat(items.filter(function (d) { return preNames.indexOf(d.name) < 0; }));
      var picked = [];
      view.querySelectorAll("input[data-qf]").forEach(function (cb) {
        if (cb.checked) picked.push(ordered[Number(cb.getAttribute("data-qf"))]);
      });
      picked = picked.filter(Boolean);
      if (!picked.length) { toast("先勾幾樣那天吃的"); return; }
      var meal = state.qfMeal || "lunch";   // 跟卡片預設一致
      var sum = 0;
      picked.forEach(function (d) {
        var amount = d.unit === "serving" ? 1 : (Number(d.grams) || 100);
        addDishEntry(d, amount, meal, dayKey);
        sum += Number(d.kcal) || 0;
      });
      saveQfPick(meal, picked.map(function (d) { return d.name; }));
      var back = state.quickFillFrom;
      state.quickFill = null;
      state.quickFillFrom = null;
      if (back && back !== "#/today") { location.hash = back; } else { render(); }
      var pAvg = statsPeriodAvg();
      var leftMiss = missTraceLeft();
      toast("已補記 " + picked.length + " 項到 " + mealLabel(meal) + " · " + fmt(sum) + " kcal" +
        (pAvg ? " · 這期日均 " + fmt(pAvg) : "") +
        " · " + (leftMiss ? "還有 " + leftMiss + " 天待補" : "這期有痕跡的都補完了"));
    });
    view.querySelectorAll("[data-ex-quick]").forEach(function (b) {
      b.addEventListener("click", function () {
        var t = b.getAttribute("data-ex-quick");
        var mm = Number(b.getAttribute("data-ex-qmin")) || 30;
        if (!currentBodyWeight()) { toast("先量一次體重或到設定填體重"); return; }
        var kc = addActivity(t, mm, dayKey);
        if (kc === null) { toast("資料不足，無法記錄"); return; }
        render();
        toast("已記 " + exLabel(t) + " " + fmt(mm) + " 分鐘 · " + fmt(kc) + " kcal");
      });
    });
    view.querySelectorAll("[data-prot-combo]").forEach(function (b) {
      b.addEventListener("click", function () {
        var spec = (b.getAttribute("data-prot-combo") || "").split(",").filter(Boolean);
        var meal = state.mealPreset || defaultMeal(), date = viewDay(), pk = 0, names = [];
        spec.forEach(function (sp) {
          var q = sp.split(":"), u = PROT_UNITS[Number(q[0])], n = Number(q[1]) || 0;
          if (!u || !n) return;
          state.entries.push({
            id: null, name: u.name, grams: u.grams * n, unit: "g",
            kcal: u.kcal * n, p: u.p * n, f: u.f * n, c: u.c * n,
            meal: meal, date: date, ts: newTs()
          });
          pk += u.p * n; names.push(u.name + (n > 1 ? " " + n + u.units : ""));
        });
        if (!names.length) return;
        saveEntries(); render();
        toast("已加入" + mealLabel(meal) + "：" + names.join("、") + " · 蛋白 +" + fmt(pk, 1) + " g");
      });
    });
    view.querySelectorAll("[data-prot-add]").forEach(function (b) {
      b.addEventListener("click", function () {
        addProtFix(Number(b.getAttribute("data-prot-add")));
      });
    });
    if ($("#visit-print")) $("#visit-print").addEventListener("click", function () {
      state.stats.period = "month";
      state.autoPrint = true;
      if (currentRoute() === "stats") render();
      else location.hash = "#/stats";
    });
    if ($("#visit-ack")) $("#visit-ack").addEventListener("click", function () {
      try { localStorage.setItem(VISITACK_KEY, state.profile.nextVisit || ""); } catch (e) {}
      render();
      toast("這次回診前不再提醒");
    });
    view.querySelectorAll("[data-add-meal]").forEach(function (b) {
      b.addEventListener("click", function () {
        state.mealPreset = b.getAttribute("data-add-meal");
        location.hash = "#/search";
        toast("接下來加入的會記到「" + mealLabel(state.mealPreset) + "」");
      });
    });
    view.querySelectorAll("[data-tag]").forEach(function (b) {
      b.addEventListener("click", function () {
        var tg = b.getAttribute("data-tag");
        toggleTag(viewDay(), tg);
        render();
        toast(hasTag(viewDay(), tg) ? "記下了：" + tg : "已取消：" + tg);
      });
    });
    if ($("#low-ok")) $("#low-ok").addEventListener("click", function () {
      try { localStorage.setItem(LOWACK_KEY, todayKey()); } catch (e) {}
      render();
      toast("好，今天不提醒了");
    });
    if (!state.todayOpenTouched) applyDefaultOpen(view, isToday, dayKey, wMl < wGoal);
    if ($("#day-prev")) $("#day-prev").addEventListener("click", function () {
      state.day = shiftKey(viewDay(), -1);
      render();
    });
    if ($("#day-next")) $("#day-next").addEventListener("click", function () {
      var next = shiftKey(viewDay(), 1);
      if (next > todayKey()) return;
      state.day = next === todayKey() ? null : next;
      render();
    });
    if ($("#day-pick")) $("#day-pick").addEventListener("change", function () {
      var v = this.value;
      if (!v) return;
      if (v > todayKey()) { toast("還沒到那天"); this.value = viewDay(); return; }
      state.day = v === todayKey() ? null : v;
      render();
    });
    // 四餐的列：點了就地展開／收起（不重畫整個頁，捲動位置不會跳）
    view.querySelectorAll("[data-meal-row]").forEach(function (b) {
      b.addEventListener("click", function () {
        var meal = b.getAttribute("data-meal-row");
        var row = b.closest(".mrow");
        var body = row && row.querySelector(".mr-body");
        if (!body) return;
        var willOpen = body.hasAttribute("hidden");
        if (willOpen) body.removeAttribute("hidden"); else body.setAttribute("hidden", "");
        row.classList.toggle("is-open", willOpen);
        b.setAttribute("aria-expanded", willOpen ? "true" : "false");
        var tg = b.querySelector(".mr-tog");
        if (tg) tg.textContent = willOpen ? "－" : "＋";
        state.mealOpen[meal] = willOpen;
      });
    });
    if ($("#day-today")) $("#day-today").addEventListener("click", function () {
      state.day = null;
      render();
    });

    view.querySelectorAll("[data-del]").forEach(function (b) {
      b.addEventListener("click", function () {
        var ts = Number(b.getAttribute("data-del"));
        var gone = state.entries.filter(function (e) { return e.ts === ts; })[0];
        if (!gone) return;
        var at = state.entries.indexOf(gone);
        removeEntry(ts);
        render();
        toastAction("已刪除：" + displayName(gone.name), "復原", function () {
          state.entries.splice(at, 0, gone);
          saveEntries();
          render();
          toast("已收回這一筆");
        });
      });
    });
    // 改：份量與餐別就地調整，熱量與三大營養素按比例重算
    view.querySelectorAll("[data-edit]").forEach(function (b) {
      b.addEventListener("click", function () {
        openEditEntry(Number(b.getAttribute("data-edit")));
      });
    });

    // 餐別標題的 ⋯：把「存成組合」「複製昨天」收進一個小面板
    view.querySelectorAll("[data-meal-menu]").forEach(function (b) {
      b.addEventListener("click", function () {
        var meal = b.getAttribute("data-meal-menu");
        var ySrc = b.getAttribute("data-has-copy") === "1";
        var yk = b.getAttribute("data-ykey");
        var mine = list.filter(function (e) { return e.meal === meal; });
        openSheetHtml(
          "<h2>" + mealLabel(meal) + "</h2>" +
          '<p class="sub">已記 ' + mine.length + " 筆 · " + fmt(totalsOf(mine).kcal) + " kcal</p>" +
          '<button class="btn" id="mm-set">存成常用組合</button>' +
          (ySrc
            ? '<button class="btn secondary" id="mm-copy" style="margin-top:8px">複製昨天這一餐</button>'
            : '<p class="small" style="margin:10px 2px">昨天這一餐沒有紀錄，沒有東西可以複製。</p>') +
          '<button class="btn secondary" id="mm-cancel" style="margin-top:8px">取消</button>'
        );
        $("#mm-cancel").addEventListener("click", closeSheet);
        $("#mm-set").addEventListener("click", function () { closeSheet(); openSaveSetSheet(meal); });
        var cp = $("#mm-copy");
        if (cp) cp.addEventListener("click", function () {
          closeSheet();
          copyMealFrom(yk, meal);
        });
      });
    });

    // 複製昨天同一餐（今天已經有同名同份量的就跳過，不會點兩下就變兩份）
    view.querySelectorAll("[data-copy]").forEach(function (b) {
      b.addEventListener("click", function () {
        copyMealFrom(b.getAttribute("data-copy-date"), b.getAttribute("data-copy"));
      });
    });

    // 週末先講好：設定／關掉
    view.querySelectorAll("[data-prep]").forEach(function (b) {
      b.addEventListener("click", function () {
        var act = b.getAttribute("data-prep");
        if (act === "set") {
          prepSet({ date: shiftKey(dayKey, 1), meal: "dinner", we: Math.round(mealWeekendAvg("dinner").we) });
          render();
          toast("記下了：明天晚餐先裝半碗飯 ＋ 一盤菜");
        } else {
          prepSet(null);
          render();
          toast("已關掉這個提醒");
        }
      });
    });
    // 先講好（自訂場合）：照這個裝／關掉
    view.querySelectorAll("[data-ocact]").forEach(function (b) {
      b.addEventListener("click", function () {
        var act = b.getAttribute("data-ocact");
        if (act === "body") { navigate("#/body"); return; }
        var want = act === "veg" ? "青菜" : "豆漿";
        var d = (state.dishes || []).filter(function (y) { return y.name.indexOf(want) >= 0; })[0];
        if (!d) { toast("找不到「" + want + "」，可以自己搜尋加入"); return; }
        addDishEntry(d, d.unit === "serving" ? 1 : (Number(d.grams) || 100), "dinner", dayKey);
        render();
        toast("已加" + mealLabel("dinner") + "：" + d.name + " · " + fmt(d.kcal) + " kcal");
      });
    });
    view.querySelectorAll("[data-ocdel]").forEach(function (b) {
      b.addEventListener("click", function () {
        if (b.hasAttribute("data-ocdel") && !b.closest("[data-ocact]")) {
          var dk = b.getAttribute("data-ocdel");
          occSave(occAll().filter(function (x) { return x.date !== dk; }));
          render();
          toast("已關掉這天的提醒");
        }
      });
    });
    // 「比平常多／少」點開：就地看少在哪、一鍵補
    view.querySelectorAll("[data-mvopen]").forEach(function (b) {
      b.addEventListener("click", function () {
        var meal = b.getAttribute("data-mvopen");
        state.mealVsOpen = state.mealVsOpen === meal ? "" : meal;
        render();
      });
    });
    view.querySelectorAll("[data-mvfill]").forEach(function (b) {
      b.addEventListener("click", function () {
        var meal = b.getAttribute("data-mvmeal"), date = b.getAttribute("data-mvdate");
        var name = b.getAttribute("data-mvfill");
        var d = (state.dishes || []).filter(function (y) { return y.name === name; })[0];
        if (!d) { toast("找不到這個品項"); return; }
        addDishEntry(d, d.unit === "serving" ? 1 : (Number(d.grams) || 100), meal, date);
        render();
        toast("已補" + mealLabel(meal) + "：" + d.name + " · " + fmt(d.kcal) + " kcal · 蛋白 " + fmt(d.p, 1) + " g");
      });
    });

    view.querySelectorAll("[data-act-del]").forEach(function (b) {
      b.addEventListener("click", function () {
        removeActivity(dayKey, Number(b.getAttribute("data-act-del")));
        render();
        toast("已刪除運動紀錄");
      });
    });

    // 喝水：快選、自訂、撤銷
    view.querySelectorAll("[data-water]").forEach(function (b) {
      b.addEventListener("click", function () {
        var ml = Number(b.getAttribute("data-water"));
        addWater(ml, dayKey);
        render();
        toast("已加 " + ml + " ml");
      });
    });
    if ($("#water-add")) {
      var addCustomWater = function () {
        var inp = $("#water-custom");
        var v = Number(inp.value);
        if (!(v > 0)) { toast("請輸入毫升數"); return; }
        addWater(v, dayKey);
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
        var ml = undoWater(dayKey);
        render();
        toast(ml ? "已撤銷 " + ml + " ml" : "今天還沒有紀錄");
      });
    }
    // 體重：改了就存（同一天再改＝覆蓋）
    if ($("#weight-input")) {
      var wi = $("#weight-input");
      wi.addEventListener("change", function () {
        var v = Number(wi.value);
        if (!isFinite(v) || v <= 0) { setWeight(dayKey, 0); render(); return; }
        if (v < 20 || v > 300) { toast("請輸入 20–300 之間的公斤數"); wi.value = weightOf(dayKey) || ""; return; }
        setWeight(dayKey, v);
        render();
        toast("已記錄 " + fmt(v, 1) + " kg");
      });
    }

    // 常用組合：存、套用、刪除
    view.querySelectorAll("[data-save-set]").forEach(function (b) {
      b.addEventListener("click", function () {
        openSaveSetSheet(b.getAttribute("data-save-set"));
      });
    });
    view.querySelectorAll("[data-set]").forEach(function (b) {
      b.addEventListener("click", function () {
        var st2 = state.sets[Number(b.getAttribute("data-set"))];
        if (!st2) return;
        var added = applySet(st2);
        render();
        toast(added ? "已加入 " + mealLabel(st2.meal) + "：" + st2.name + "（" + added + " 項）"
          : "這一餐已經有同樣的紀錄了");
      });
    });
    view.querySelectorAll("[data-set-del]").forEach(function (b) {
      b.addEventListener("click", function () {
        var i = Number(b.getAttribute("data-set-del"));
        if (!state.sets[i]) return;
        var nm = state.sets[i].name;
        state.sets.splice(i, 1);
        saveSets();
        render();
        toast("已刪除組合「" + nm + "」");
      });
    });

    // 還能吃什麼：換一批（同樣缺口換一組菜）
    view.querySelectorAll("[data-eat-shuffle]").forEach(function (b) {
      b.addEventListener("click", function () {
        state.suggTurn = ((state.suggTurn || 0) + 1) % 4;
        render();
      });
    });

    // 還能吃什麼：一次把整組加進這一餐
    view.querySelectorAll("[data-eat-combo]").forEach(function (b) {
      b.addEventListener("click", function () {
        var meal = b.getAttribute("data-eat-meal") || mealNowHour();
        var ids = String(b.getAttribute("data-eat-combo") || "").split(",");
        var sum = 0, cnt = 0;
        ids.forEach(function (id) {
          var d = dishByNumId(Number(id));
          if (!d) return;
          addDishEntry(d, d.unit === "serving" ? 1 : (Number(d.grams) || 100), meal, dayKey);
          sum += Number(d.kcal) || 0;
          cnt++;
        });
        if (!cnt) { toast("沒有可加入的品項"); return; }
        pushEatLog(meal, ids.map(Number), sum);
        render();
        toast("已加入" + mealLabel(meal) + " " + cnt + " 道 · " + fmt(sum) + " kcal · " + restTail(dayKey));
      });
    });

    // 還能吃什麼：點一下開加入視窗（預設 100 g）
    view.querySelectorAll("[data-sugg-did]").forEach(function (b) {
      b.addEventListener("click", function () {
        var d = dishByNumId(Number(b.getAttribute("data-sugg-did")));
        if (d) openDishSheet(d);
      });
    });

    // 最近常吃：帶入上次的份量與餐別
    view.querySelectorAll("[data-freq]").forEach(function (b) {
      b.addEventListener("click", function () {
        var x = (state.freqList || [])[Number(b.getAttribute("data-freq"))];
        if (!x) return;
        if (x.kind === "dish") { openDishSheet(x.d); return; }
        openSheet(x.f, { grams: x.grams, meal: x.meal });
      });
    });
  }

  // ---------------------------------------------------------------- 畫面：運動（獨立頁）
  function exHeroHtml(dayKey, isToday) {
    var actItems = (state.activity[dayKey] || []).slice();
    var actMin = actItems.reduce(function (a, x) { return a + (Number(x.min) || 0); }, 0);
    var actBurn = actItems.reduce(function (a, x) { return a + (Number(x.kcal) || 0); }, 0);
    var hasW = !!currentBodyWeight();
    return '<div class="card ex-hero">' +
      '<div class="ex-hero-num">' + fmt(actBurn) + '<span>kcal</span></div>' +
      '<div class="ex-hero-sub">' + (isToday ? "今天" : "這天") + "動了 " + fmt(actMin) + " 分鐘 · " + actItems.length + " 筆" +
        (hasW ? "" : " · 先填體重才畫得出熱量") + "</div>" +
      exWeekBar() +
      (actItems.length
        ? '<div class="act-list">' + actItems.map(function (a) {
            return '<div class="act-item"><span>' + esc(exLabel(a.type)) +
              (/分鐘$/.test(exLabel(a.type)) ? "" : " · " + fmt(a.min) + " 分鐘") + "</span>" +
              '<span class="act-kcal">' + fmt(a.kcal) + " kcal</span>" +
              '<button class="icon-btn" data-act-del="' + a.ts + '" aria-label="刪除">✕</button></div>';
          }).join("") + "</div>"
        : '<p class="ex-empty">' + (isToday ? "今天還沒記。下面挑一組按「加入今天」就好。" : "這天沒有運動紀錄。") + "</p>") +
    "</div>";
  }
  function exDaysHtml(dayKey) {
    var list = [];
    for (var i = 6; i >= 0; i--) {
      var k = shiftKey(dayKey, -i);
      var m = (state.activity[k] || []).reduce(function (a, x) { return a + (Number(x.min) || 0); }, 0);
      list.push({ k: k, min: m });
    }
    var max = Math.max.apply(null, list.map(function (d) { return d.min; }).concat([30]));
    var total = list.reduce(function (a, d) { return a + d.min; }, 0);
    var days = list.filter(function (d) { return d.min > 0; }).length;
    return '<div class="card">' +
      '<p class="card-title">最近 7 天</p>' +
      '<div class="ex-days">' + list.map(function (d) {
        var h = Math.min(100, d.min / max * 100);
        return '<div class="ex-day' + (d.min ? " on" : "") + '">' +
          '<span class="ex-day-bar"><i style="height:' + (d.min ? Math.max(8, Math.round(h)) : 2) + '%"></i></span>' +
          '<span class="ex-day-min">' + (d.min ? fmt(d.min) : "·") + "</span>" +
          '<span class="ex-day-lb">' + d.k.slice(5).replace("-", "/") + "</span>" +
        "</div>";
      }).join("") + "</div>" +
      '<p class="small" style="margin-top:8px">7 天共 ' + fmt(total) + " 分鐘、" + days + " 天有動" +
        (total >= 150 ? "（達到每週 150 分鐘）" : "；還差 " + fmt(Math.max(0, 150 - total)) + " 分鐘到 150") + "。</p>" +
    "</div>";
  }
  // 本週／往前幾週的範圍（週一起算；本週只到今天）
  function exWeekRange(off) {
    off = Math.max(0, Math.min(52, Number(off) || 0));
    var today = todayKey();
    var monThis = keyOf(startOfWeek(new Date(today + "T00:00:00")));
    var from = shiftKey(monThis, -7 * off);
    var to = shiftKey(from, 6);
    if (to > today) to = today;
    return { from: from, to: to, off: off };
  }
  // 逐筆紀錄：可往前翻週，一列一筆，可跳日、改分鐘、刪除
  function exWeekListHtml() {
    var w = exWeekRange(state.wkOff || 0);
    var rows = [];
    Object.keys(state.activity).forEach(function (k) {
      if (k < w.from || k > w.to) return;
      (state.activity[k] || []).slice().sort(function (a, b) { return a.ts - b.ts; }).forEach(function (a) {
        rows.push({ k: k, a: a });
      });
    });
    rows.sort(function (x, y) { return x.k === y.k ? x.a.ts - y.a.ts : (x.k < y.k ? 1 : -1); });
    var totalMin = rows.reduce(function (t, r) { return t + (Number(r.a.min) || 0); }, 0);
    var totalKcal = rows.reduce(function (t, r) { return t + (Number(r.a.kcal) || 0); }, 0);
    var range = w.from.slice(5).replace("-", "/") + " – " + w.to.slice(5).replace("-", "/");
    var title = w.off === 0 ? "本週紀錄" : (w.off === 1 ? "上週紀錄" : w.off + " 週前紀錄");
    var goal = totalMin >= 150
      ? '<span class="wk-badge ok">達標 150 分鐘</span>'
      : '<span class="wk-badge">差 ' + fmt(150 - totalMin) + " 分鐘到 150</span>";
    var nav = '<div class="wk-nav">' +
      '<button class="wk-btn" data-wk-prev="1" aria-label="往前一週">‹</button>' +
      '<button class="wk-btn" data-wk-next="1" aria-label="往後一週"' + (w.off === 0 ? " disabled" : "") + ">›</button>" +
    "</div>";
    var head = '<div class="wk-head"><div><p class="card-title">' + title + " " + goal + "</p>" +
      '<p class="card-sub">' + range + (w.off === 0 && w.to === todayKey() ? "（到現在）" : "") +
        " · " + rows.length + " 筆 · " + fmt(totalMin) + " 分鐘 · " + fmt(totalKcal) +
        " kcal；點日期跳到那天、✎ 改分鐘</p></div>" + nav + "</div>";
    if (!rows.length) {
      return '<div class="card" id="ex-week">' + head +
        '<p class="ex-empty">這一週' + (w.off === 0 ? "還沒有" : "沒有") + "運動紀錄。</p></div>";
    }
    var edit = state.editAct;
    var body = rows.map(function (r) {
      var k = r.k, a = r.a;
      var d = new Date(k + "T00:00:00");
      var dl = k.slice(5).replace("-", "/") + " 週" + WD[d.getDay()];
      var nm = exLabel(a.type).replace(/（[^）]*）/g, "").replace(/\([^)]*\)/g, "").trim() || exLabel(a.type);
      var editing = edit && edit.k === k && edit.ts === a.ts;
      if (editing) {
        return '<div class="wl-row wl-editing">' +
          '<div class="wl-main"><div class="wl-t">' + esc(nm) + '</div>' +
            '<div class="wl-s">' + esc(dl) + '</div></div>' +
          '<input class="wl-input" type="number" inputmode="numeric" min="1" step="5" value="' + fmt(a.min) +
            '" data-act-min="1" aria-label="分鐘數" />' +
          '<button class="mini-btn" data-act-save="1">存</button>' +
          '<button class="icon-btn" data-act-cancel="1" aria-label="取消">✕</button>' +
        "</div>";
      }
      return '<div class="wl-row">' +
        '<div class="wl-main">' +
          '<div class="wl-t">' + esc(nm) + '<span class="wl-k">' + fmt(a.kcal) + ' kcal</span></div>' +
          '<div class="wl-s"><button class="wl-day" data-act-day="' + k + '">' + esc(dl) + "</button>" +
            " · " + fmt(a.min) + " 分鐘</div>" +
        "</div>" +
        '<button class="icon-btn" data-act-edit="' + k + ":" + a.ts + '" aria-label="改分鐘">✎</button>' +
        '<button class="icon-btn" data-act-delw="' + k + ":" + a.ts + '" aria-label="刪除">✕</button>' +
      "</div>";
    }).join("");
    return '<div class="card" id="ex-week">' + head + '<div class="wl-list">' + body + "</div>" +
      '<p class="small" style="margin-top:8px">改分鐘會依體重與 MET 重算熱量；刪掉就從' +
        (w.off === 0 ? "這" : "那一") + "週的 150 分鐘一起扣。用右上 ‹ › 可以往前翻週。</p>" +
    "</div>";
  }
  function renderEx() {
    var dayKey = viewDay(), isToday = dayKey === todayKey();
    view.innerHTML =
      '<div id="ex-page">' +
        '<div class="daybar">' +
          '<button class="day-nav" id="ex-day-prev" aria-label="前一天">‹</button>' +
          '<div class="day-mid">' +
            '<div class="day-main">' + (isToday ? "今天" : dayLabel(dayKey)) + "</div>" +
            '<div class="day-sub">' + (isToday ? dayLabel(dayKey) : "回顧模式 · 可以補記或刪除") + "</div>" +
            '<input type="date" id="ex-day-pick" class="day-pick" value="' + dayKey + '" max="' + todayKey() + '" aria-label="選日期" />' +
          "</div>" +
          '<button class="day-nav" id="ex-day-next" aria-label="後一天"' + (isToday ? " disabled" : "") + ">›</button>" +
          (isToday ? "" : '<button class="mini-btn" id="ex-day-today">回到今天</button>') +
        "</div>" +
        exHeroHtml(dayKey, isToday) +
        exRecentHtml() +
        exDaysHtml(dayKey) +
        exWeekListHtml() +
        '<div class="card">' +
          '<p class="card-title">' + (isToday ? "今天做什麼" : "那天可做什麼") + "</p>" +
          '<p class="card-sub">先選目標、時間與腳的狀況，下面兩組直接按「加入」整組記進去</p>' +
          exModeRow("ex-goal", "目標", EX_GOALS, state.profile.exGoal) +
          exModeRow("ex-time", "時間", EX_TIMES, state.profile.exTime) +
          exModeRow("ex-foot", "腳況", EX_FEETS, state.profile.exFoot) +
          '<div id="ex-plans">' + exPlansHtml() + "</div>" +
        "</div>" +
        '<div class="card ex-browse">' +
          '<p class="card-title">自己挑</p>' +
          '<p class="card-sub">238 種運動，填分鐘按「＋」就記一筆</p>' +
          '<div class="ex-search">🔎 <input id="ex-q" type="search" placeholder="搜尋運動：快走、啞鈴、趕豬、腳踝、坐姿" value="' +
            esc(state.exQ) + '"></div>' +
          '<div class="chips wrap ex-cats" id="ex-cats">' +
            EX_CATS.map(function (c) {
              return '<button class="chip" data-ex-cat="' + esc(c) + '" aria-pressed="' +
                (c === state.exCat ? "true" : "false") + '">' + esc(c) + "</button>";
            }).join("") + "</div>" +
          '<div class="ex-list" id="ex-list">' + exListHtml() + "</div>" +
        "</div>" +
        '<p class="small" style="margin:4px 0 28px">熱量依體重與 MET 估算（kcal = MET × 3.5 × 體重 ÷ 200 × 分鐘），實際消耗因強度、地形而異。運動與飲食分開看，不併入每日目標熱量。</p>' +
      "</div>";
    bindEx(dayKey);
  }
  function bindEx(dayKey) {
    var page = $("#ex-page");
    if (!page) return;
    var needWeight = function () {
      if (currentBodyWeight()) return true;
      toast("先量一次體重或到設定填體重");
      return false;
    };
    var jumpDay = function (k) {
      state.day = (k >= todayKey() ? null : k);
      render();
    };
    if ($("#ex-day-prev")) $("#ex-day-prev").addEventListener("click", function () { jumpDay(shiftKey(viewDay(), -1)); });
    if ($("#ex-day-next")) $("#ex-day-next").addEventListener("click", function () {
      var next = shiftKey(viewDay(), 1);
      if (next > todayKey()) return;
      jumpDay(next);
    });
    if ($("#ex-day-today")) $("#ex-day-today").addEventListener("click", function () { jumpDay(todayKey()); });
    if ($("#ex-day-pick")) $("#ex-day-pick").addEventListener("change", function () {
      var v = this.value;
      if (!v) return;
      if (v > todayKey()) { toast("還沒到的日子不能記"); return; }
      jumpDay(v);
    });

    page.addEventListener("click", function (e) {
      var modeBtn = e.target.closest("[data-ex-mode]");
      if (modeBtn) {
        var kind = modeBtn.getAttribute("data-ex-mode");
        var val = modeBtn.getAttribute("data-ex-val");
        if (kind === "ex-goal") state.profile.exGoal = val;
        if (kind === "ex-time") state.profile.exTime = val;
        if (kind === "ex-foot") state.profile.exFoot = val;
        saveProfile();
        Array.prototype.forEach.call(modeBtn.parentNode.querySelectorAll("[data-ex-val]"), function (b) {
          b.setAttribute("aria-pressed", String(b.getAttribute("data-ex-val") === val));
        });
        $("#ex-plans").innerHTML = exPlansHtml();
        return;
      }
      var catBtn = e.target.closest("[data-ex-cat]");
      if (catBtn) {
        state.exCat = catBtn.getAttribute("data-ex-cat");
        Array.prototype.forEach.call($("#ex-cats").querySelectorAll("[data-ex-cat]"), function (b) {
          b.setAttribute("aria-pressed", String(b.getAttribute("data-ex-cat") === state.exCat));
        });
        $("#ex-list").innerHTML = exListHtml();
        return;
      }
      var packBtn = e.target.closest("[data-ex-pack]");
      if (packBtn) {
        var pk = exPacks()[Number(packBtn.getAttribute("data-ex-pack"))];
        if (!pk || !needWeight()) return;
        var total = 0;
        pk.items.forEach(function (it) { total += Number(addActivity(it[0], it[1], dayKey)) || 0; });
        render();
        toast("已加入「" + pk.t + "」：" + fmt(pk.min) + " 分鐘 · " + fmt(total) + " kcal");
        return;
      }
      var rcBtn = e.target.closest("[data-ex-recent]");
      if (rcBtn) {
        var rcType = rcBtn.getAttribute("data-ex-recent");
        var rcMin = Number(rcBtn.getAttribute("data-ex-recent-min")) || 10;
        if (!needWeight()) return;
        var rcKcal = addActivity(rcType, rcMin, dayKey);
        if (rcKcal === null) { toast("資料不足，無法記錄"); return; }
        render();
        toast("已記 " + exLabel(rcType) + " " + rcMin + " 分鐘 · " + fmt(rcKcal) + " kcal");
        return;
      }
      var addBtn = e.target.closest("[data-ex-add]");
      if (addBtn) {
        var type = addBtn.getAttribute("data-ex-add");
        var input = page.querySelector('[data-ex-min="' + type + '"]');
        var min = input && input.value ? Number(input.value) : 10;
        if (!(min > 0)) { toast("分鐘數要大於 0"); return; }
        if (!needWeight()) return;
        var kcal = addActivity(type, min, dayKey);
        if (kcal === null) { toast("資料不足，無法記錄"); return; }
        render();
        toast("已記 " + exLabel(type) + " " + min + " 分鐘 · " + fmt(kcal) + " kcal");
        return;
      }
      var wkPrev = e.target.closest("[data-wk-prev]");
      if (wkPrev) {
        state.wkOff = Math.min(52, (Number(state.wkOff) || 0) + 1);
        state.editAct = null;
        render();
        return;
      }
      var wkNext = e.target.closest("[data-wk-next]");
      if (wkNext) {
        state.wkOff = Math.max(0, (Number(state.wkOff) || 0) - 1);
        state.editAct = null;
        render();
        return;
      }
      var jumpBtn = e.target.closest("[data-act-day]");
      if (jumpBtn) { jumpDay(jumpBtn.getAttribute("data-act-day")); return; }
      var editBtn = e.target.closest("[data-act-edit]");
      if (editBtn) {
        var sp = editBtn.getAttribute("data-act-edit").split(":");
        state.editAct = { k: sp[0], ts: Number(sp[1]) };
        render();
        var inp = $("#ex-week input[data-act-min]");
        if (inp) { inp.focus(); try { inp.select(); } catch (err) {} }
        return;
      }
      var saveBtn = e.target.closest("[data-act-save]");
      if (saveBtn) {
        var box = $("#ex-week");
        var vi = box && box.querySelector("input[data-act-min]");
        var mm2 = vi ? Number(vi.value) : 0;
        if (!(mm2 > 0)) { toast("分鐘數要大於 0"); return; }
        var ed = state.editAct;
        if (!ed) return;
        var kc2 = updateActivityMin(ed.k, ed.ts, mm2);
        state.editAct = null;
        render();
        toast(kc2 === null ? "資料不足，無法重算" : "已改成 " + fmt(Math.round(mm2)) + " 分鐘 · " + fmt(kc2) + " kcal");
        return;
      }
      var cancelBtn = e.target.closest("[data-act-cancel]");
      if (cancelBtn) { state.editAct = null; render(); return; }
      var delwBtn = e.target.closest("[data-act-delw]");
      if (delwBtn) {
        var sw = delwBtn.getAttribute("data-act-delw").split(":");
        removeActivity(sw[0], Number(sw[1]));
        state.editAct = null;
        render();
        toast("已刪除運動紀錄");
        return;
      }
      var delBtn = e.target.closest("[data-act-del]");
      if (delBtn) {
        removeActivity(dayKey, Number(delBtn.getAttribute("data-act-del")));
        render();
        toast("已刪除運動紀錄");
        return;
      }
    });

    var qEl = $("#ex-q");
    if (qEl) {
      qEl.addEventListener("input", function () {
        state.exQ = qEl.value;
        clearTimeout(qEl._t);
        qEl._t = setTimeout(function () {
          var box = $("#ex-list");
          if (box) box.innerHTML = exListHtml();
          var next = $("#ex-q");
          if (next) { next.focus(); try { next.setSelectionRange(next.value.length, next.value.length); } catch (err) {} }
        }, 150);
      });
    }
    Array.prototype.forEach.call(page.querySelectorAll("#ex-week input[data-act-min]"), function (el) {
      el.addEventListener("keydown", function (ev) {
        if (ev.key !== "Enter") return;
        var sv = $("#ex-week [data-act-save]");
        if (sv) sv.click();
      });
    });
    Array.prototype.forEach.call(page.querySelectorAll("[data-ex-min]"), function (el) {
      el.addEventListener("keydown", function (ev) {
        if (ev.key !== "Enter") return;
        var btn = page.querySelector('[data-ex-add="' + el.getAttribute("data-ex-min") + '"]');
        if (btn) btn.click();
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
  function keyOf(d) {
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" +
      String(d.getDate()).padStart(2, "0");
  }
  // 期間內（含頭尾）的所有紀錄；日期是 YYYY-MM-DD，可以直接比字串大小
  function periodEntries(start, end) {
    var a = keyOf(start), b = keyOf(end);
    return state.entries.filter(function (e) {
      return e.date >= a && e.date <= b && Number(e.kcal) > 0;
    });
  }
  function sumKcal(list, meal) {
    return list.reduce(function (a, e) {
      return a + ((meal && e.meal !== meal) ? 0 : Number(e.kcal) || 0);
    }, 0);
  }
  function sumNutrient(list, key) {
    return list.reduce(function (a, e) { return a + (Number(e[key]) || 0); }, 0);
  }
  function loggedDayCount(list) {
    var seen = {};
    list.forEach(function (e) { seen[e.date] = 1; });
    return Object.keys(seen).length;
  }

  function dayTotal(key) {
    return totalsOf(entriesOf(key));
  }

  // 把一段日子切成「週」：週一起算，第一週可能只含月初幾天（v159 之後列印／CSV 也共用）

  // 這段期間「完全沒記飲食」的日子（今天以後不算），給報表用

  // 統計頁上方：把回診報表那幾條待辦直接搬到畫面上（v165）
  function todoCard(days, n, sumP) {
    var rows = reportTodo(days, n, sumP, state.goals.protein);
    if (!rows.length) return "";
    var miss = days.filter(function (d) { return !d.future && !d.kcal; });
    return '<div class="card todo-card">' +
      '<p class="card-title">回診前可以做的 <b>' + rows.length + "</b> 件事</p>" +
      rows.map(function (r, i) {
        // v170：第一條直接把「哪幾天」變成一排可點的日期，取代原本另開一張「沒記的日子」卡
        if (i === 0 && miss.length) {
          return '<div class="todo-row">' +
            '<span class="todo-n">1</span>' +
            '<span class="todo-txt"><b>' + esc(r[0]) + "</b>" +
              '<span class="miss-chips">' + miss.map(function (d) {
                return '<button class="vs-day miss-chip" data-day="' + d.key + '" data-qfill="1">' +
                  d.key.slice(5).replace("-", "/") + "</button>";
              }).join("") + "</span>" +
              "<em>點日期直接開那天的快填，補完這條就會跟著少</em>" +
            "</span>" +
          "</div>";
        }
        return '<div class="todo-row">' +
          '<span class="todo-n">' + (i + 1) + "</span>" +
          '<span class="todo-txt"><b>' + esc(r[0]) + "</b><em>" + esc(r[1]) + "</em></span>" +
        "</div>";
      }).join("") +
      '<p class="todo-foot">列印回診報表時，這幾條會放在最前面。</p>' +
    "</div>";
  }

  // 報表最上面那段「待辦」：把「該補什麼、該量什麼」寫成回診前可做的事（v164）
  function reportTodo(days, n, sumP, protGoal) {
    var out = [], today = todayKey();
    var miss = days.filter(function (d) { return !d.future && !d.kcal; });
    if (miss.length) {
      out.push(["補飲食紀錄 " + miss.length + " 天",
        miss.map(function (d) { return d.key.slice(5).replace("-", "/"); }).join("、") +
        "（統計頁「沒記的日子」點日期可直接補）"]);
    }
    // 體重：抓最近一次量體重的日子，離今天幾天
    var wk = weightKeys();
    if (wk.length) {
      var last = wk[wk.length - 1];
      var gap = Math.round((Date.parse(today + "T12:00:00") - Date.parse(last + "T12:00:00")) / 86400000);
      if (gap >= 3) {
        out.push(["量一次體重",
          "最後一次是 " + last.slice(5).replace("-", "/") + "（" + gap + " 天前）" +
          (gap >= 7 ? "；超過一週沒量，趨勢線會斷" : "")]);
      }
    } else {
      out.push(["開始記體重", "還沒有任何體重紀錄，先在體重頁填一個數字"]);
    }
    // 蛋白質：日均還差多少
    if (n && protGoal) {
      var pAvg = sumP / n, short = Math.round(protGoal - pAvg);
      if (short > 5) {
        out.push(["蛋白質補 " + short + " g／日",
          "日均 " + fmt(pAvg, 0) + " g，目標 " + fmt(protGoal, 0) + " g；一杯無糖豆漿＋一顆蛋約 20 g"]);
      }
    }
    // 檢驗：最近一次檢驗離今天幾週（糖化血色素通常 3 個月一次）
    var lk = labKeys();
    if (lk.length) {
      var lg = Math.round((Date.parse(today + "T12:00:00") - Date.parse(lk[lk.length - 1] + "T12:00:00")) / 604800000);
      out.push(["下次檢驗", "最近一次是 " + lk[lk.length - 1].slice(5).replace("-", "/") +
        "（" + (lg || 1) + " 週前）" + (lg >= 12 ? "；已經超過 3 個月，回診時可以問要不要再驗" : "")]);
    } else {
      out.push(["還沒有檢驗紀錄", "在「檢驗」頁記一筆，之後就能對照趨勢"]);
    }
    return out;
  }

  function missingDates(list) {
    return list.filter(function (d) { return !d.future && !d.kcal; })
      .map(function (d) { return d.key.slice(5).replace("-", "/"); });
  }


  function weekBuckets(list) {
    var out = [], cur = null;
    list.forEach(function (d, i) {
      var wd = new Date(d.key).getDay();
      if (i === 0 || wd === 1) {
        cur = { from: d.key, to: d.key, sum: 0, logged: 0, n: 0, future: !!d.future };
        out.push(cur);
      }
      if (!d.future) cur.n++;
      if (!d.future && d.kcal) { cur.sum += d.kcal; cur.logged++; }
      cur.to = d.key;
    });
    out.forEach(function (b, i) {
      b.i = i;
      b.avg = b.logged ? b.sum / b.logged : 0;
    });
    return out;
  }
  // 一句話講「哪一週最高、比目標多多少」
  function weekSentence(bs, goal) {
    var have = bs.filter(function (b) { return b.avg > 0; });
    if (!have.length) return "這段期間還沒有能算週均的紀錄。";
    var hi = have.slice().sort(function (a, b) { return b.avg - a.avg; })[0];
    var lo = have.slice().sort(function (a, b) { return a.avg - b.avg; })[0];
    var overCnt = have.filter(function (b) { return b.avg > goal; }).length;
    var which = havelen(have);
    var txt = "第" + (hi.i + 1) + "週最高 " + fmt(hi.avg) + "（比目標" +
      (hi.avg > goal ? "多 " + fmt(hi.avg - goal) : "少 " + fmt(goal - hi.avg)) + "／日）";
    if (overCnt === 0) txt += " · 每一週都在目標內";
    else if (overCnt === have.length) txt += " · " + which + "都超過，最低是第" + (lo.i + 1) + "週 " +
      fmt(lo.avg) + "（多 " + fmt(lo.avg - goal) + "／日）";
    else txt += " · 有 " + overCnt + " 週超過目標，最低是第" + (lo.i + 1) + "週 " + fmt(lo.avg) + "（" +
      (lo.avg > goal ? "多 " + fmt(lo.avg - goal) : "在目標內") + "）";
    return txt;
  }
  function havelen(have) {
    return have.length === 5 ? "五週" : have.length === 4 ? "四週" : have.length + " 週";
  }

  // 統計頁看的那一段（週／月）記在上次的位置，切回 App 不會跳回本期（v161）
  var STATSPOS_KEY = "diet.statspos.v1";   // { period:"month"|"week", anchor:"2026-12" 或 "2026-12-28" }
  function loadStatsPos() {
    try { return JSON.parse(localStorage.getItem(STATSPOS_KEY) || "null"); } catch (e) { return null; }
  }
  // 把「上次看的段落」還原成相對本期的 offset（只往回，未來的段落一律回到本期）
  function restoreStatsPos() {
    if (state.statsRestored) return;
    state.statsRestored = true;
    var pos = loadStatsPos();
    if (!pos) return;
    var now = new Date();
    if (pos.period === "month" && /^\d{4}-\d{2}$/.test(pos.anchor || "")) {
      var p = pos.anchor.split("-");
      var off = (Number(p[0]) - now.getFullYear()) * 12 + (Number(p[1]) - 1 - now.getMonth());
      state.stats.period = "month";
      state.stats.offset = off < 0 ? Math.max(off, -36) : 0;
    } else if (pos.period === "week" && /^\d{4}-\d{2}-\d{2}$/.test(pos.anchor || "")) {
      var ws = startOfWeek(now);
      var saved = startOfWeek(new Date(pos.anchor + "T12:00:00"));
      var woff = Math.round((saved - ws) / 604800000);   // 負數＝往回幾週
      state.stats.period = "week";
      state.stats.offset = woff < 0 ? Math.max(woff, -52) : 0;
    }
  }
  function saveStatsPos() {
    var r = statsRange(state.stats);
    var anchor = state.stats.period === "month"
      ? r.start.getFullYear() + "-" + String(r.start.getMonth() + 1).padStart(2, "0")
      : todayKey(r.start);
    try { localStorage.setItem(STATSPOS_KEY, JSON.stringify({ period: state.stats.period, anchor: anchor })); } catch (e) {}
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

  // 統計頁的分段跳轉條：頁面很長，先給一排標籤
  var STATS_NAV = [["s-sum", "摘要"], ["s-big", "吃多之後"], ["s-day", "逐日熱量"], ["s-miss", "沒補的"], ["s-top", "最貴的"], ["s-plan", "照菜單"],
    ["s-food", "最常吃"], ["s-prot", "蛋白"], ["s-ex", "運動"], ["s-cmp", "跟上期比"]];
  // 統計頁分段收合：標題列先給一行重點，想看細節再點開（v111）
  function secFold(id, title, sum, body) {
    if (!body) return "";
    var open = !!state.statsOpen[id];
    return '<div class="sec" id="s-' + id + '">' +
      '<button class="sec-head" type="button" data-sec="' + id + '" aria-expanded="' + (open ? "true" : "false") + '">' +
        '<span class="sec-t">' + esc(title) + "</span>" +
        '<span class="sec-s">' + sum + "</span>" +
        '<span class="sec-sign" aria-hidden="true">' + (open ? "－" : "＋") + "</span>" +
      "</button>" +
      '<div class="sec-body"' + (open ? "" : " hidden") + ">" + body + "</div>" +
    "</div>";
  }

  function statsNav() {
    return '<div class="statsnav noprint"><div class="sn-scroll">' +
      STATS_NAV.map(function (it) {
        return '<button type="button" data-jump="' + it[0] + '">' + it[1] + "</button>";
      }).join("") +
    "</div></div>";
  }
  // 跳到哪一區，那一個標籤就亮起來（捲動時即時更新）
  // v120：剛點過的標籤先維持亮著（1.2 秒），避免頁面太短、一捲就到最底而被改成亮最後一段
  var JUMP_HOLD = { id: "", until: 0 };
  var statsNavHandler = null;
  function initStatsNav() {
    var nav = document.querySelector(".statsnav");
    if (!nav) return;
    var btns = {}, sc = nav.querySelector(".sn-scroll") || nav;
    nav.querySelectorAll("[data-jump]").forEach(function (b) { btns[b.getAttribute("data-jump")] = b; });
    var secs = STATS_NAV.map(function (it) { return document.getElementById(it[0]); })
      .filter(function (el) { return !!el; });
    if (!secs.length) return;
    var last = "";
    var paint = function () {
      if (!document.body.contains(nav)) return;
      // 右邊被切一半代表「還能往右滑」，捲到底就把漸層收掉
      nav.classList.toggle("at-end", sc.scrollLeft + sc.clientWidth >= sc.scrollWidth - 6);
      var navBox = nav.getBoundingClientRect();
      var cur = secs[0].id;
      secs.forEach(function (sec) {
        if (sec.getBoundingClientRect().top <= navBox.bottom + 16) cur = sec.id;
      });
      // 已經捲到底：亮最後一區，避免最後一段太短永遠輪不到
      // v120：整頁不到一屏時（寬螢幕常見）不要硬亮最後一區，否則點「摘要」也會亮成最後一段
      if (document.documentElement.scrollHeight > window.innerHeight + 40 &&
          window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 8) {
        cur = secs[secs.length - 1].id;
      }
      if (JUMP_HOLD.id && JUMP_HOLD.until > Date.now() && document.getElementById(JUMP_HOLD.id)) {
        cur = JUMP_HOLD.id;
      }
      if (cur === last) return;
      last = cur;
      STATS_NAV.forEach(function (it) {
        var b = btns[it[0]];
        if (!b) return;
        if (it[0] === cur) b.setAttribute("aria-current", "true");
        else b.removeAttribute("aria-current");
      });
      var box = btns[cur] && btns[cur].getBoundingClientRect();
      if (box) {
        if (box.left < navBox.left + 12) nav.scrollLeft -= (navBox.left + 12 - box.left);
        else if (box.right > navBox.right - 30) nav.scrollLeft += (box.right - navBox.right + 36);
      }
    };
    if (statsNavHandler) window.removeEventListener("scroll", statsNavHandler);
    var raf = 0;
    statsNavHandler = function () {
      if (raf) return;
      raf = requestAnimationFrame(function () { raf = 0; paint(); });
    };
    window.addEventListener("scroll", statsNavHandler, { passive: true });
    nav.addEventListener("scroll", paint, { passive: true });
    paint();
  }
  // 身體與檢驗頁：一樣的分段跳轉（體重、回診、檢驗、對照各自很長）
  var BODY_NAV = [["b-est", "估算"], ["b-wt", "體重"], ["b-visit", "回診"],
    ["b-lab", "檢驗"], ["b-note", "提醒"]];
  function bodyNav() {
    var html = '<div class="bodynav noprint"><div class="sn-scroll">' +
      BODY_NAV.map(function (it) {
        return '<button type="button" data-jump="' + it[0] + '">' + it[1] + "</button>";
      }).join("") + "</div></div>";
    return html;
  }
  var bodyNavHandler = null;
  function initBodyNav() {
    var nav = document.querySelector(".bodynav");
    if (!nav) return;
    var btns = {}, sc = nav.querySelector(".sn-scroll") || nav;
    nav.querySelectorAll("[data-jump]").forEach(function (b) { btns[b.getAttribute("data-jump")] = b; });
    var secs = [];
    BODY_NAV.forEach(function (it) {
      var el = document.getElementById(it[0]);
      if (el) secs.push(el);
      else if (btns[it[0]]) btns[it[0]].style.display = "none";   // 沒有那張卡就不顯示標籤
    });
    if (!secs.length) return;
    var last = "";
    var paint = function () {
      if (!document.body.contains(nav)) return;
      // 右邊被切一半代表「還能往右滑」，捲到底就把漸層收掉
      nav.classList.toggle("at-end", sc.scrollLeft + sc.clientWidth >= sc.scrollWidth - 6);
      var navBox = nav.getBoundingClientRect();
      var cur = secs[0].id;
      secs.forEach(function (sec) {
        if (sec.getBoundingClientRect().top <= navBox.bottom + 16) cur = sec.id;
      });
      // v120：整頁不到一屏時（寬螢幕常見）不要硬亮最後一區，否則點「摘要」也會亮成最後一段
      if (document.documentElement.scrollHeight > window.innerHeight + 40 &&
          window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 8) {
        cur = secs[secs.length - 1].id;
      }
      if (JUMP_HOLD.id && JUMP_HOLD.until > Date.now() && document.getElementById(JUMP_HOLD.id)) {
        cur = JUMP_HOLD.id;
      }
      if (cur === last) return;
      last = cur;
      BODY_NAV.forEach(function (it) {
        var b = btns[it[0]];
        if (!b) return;
        if (it[0] === cur) b.setAttribute("aria-current", "true");
        else b.removeAttribute("aria-current");
      });
      var box = btns[cur] && btns[cur].getBoundingClientRect();
      if (box) {
        if (box.left < navBox.left + 12) nav.scrollLeft -= (navBox.left + 12 - box.left);
        else if (box.right > navBox.right - 30) nav.scrollLeft += (box.right - navBox.right + 36);
      }
    };
    if (bodyNavHandler) window.removeEventListener("scroll", bodyNavHandler);
    var raf = 0;
    bodyNavHandler = function () {
      if (raf) return;
      raf = requestAnimationFrame(function () { raf = 0; paint(); });
    };
    window.addEventListener("scroll", bodyNavHandler, { passive: true });
    nav.addEventListener("scroll", paint, { passive: true });
    paint();
  }
  // ------------------------------ 照菜單吃 vs 實際吃（v136）
  // 菜單排了、也一鍵記了，但實際常換菜或多點；這裡只對帳，不責備。
  var PH_TXT = { same: "照著吃", partial: "部分照", swapped: "整餐換掉", none: "沒記" };
  function planRecap(range) {
    var p = state.plan;
    if (!p || !Array.isArray(p.days) || !p.days.length) return null;
    var tk = todayKey();
    var from = todayKey(range.start), to = todayKey(range.end);
    var out = { slots: 0, same: 0, partial: 0, swapped: 0, none: 0,
      extraN: 0, extraK: 0, planK: 0, actK: 0, perDay: [], worst: null, rows: [],
      grid: [], byMeal: {} };
    p.days.forEach(function (day) {
      if (day.date < from || day.date > to) return;
      if (day.date > tk) return;                       // 還沒到的日子不比
      var act = entriesOf(day.date);
      var planT = planTotals(day.items);
      var actT = totalsOf(act);
      var d = { date: day.date, planK: planT.kcal, actK: actT.kcal, diff: actT.kcal - planT.kcal, logged: act.length > 0, cells: [] };
      out.planK += planT.kcal; out.actK += actT.kcal;
      PLAN_MEALS.forEach(function (m) {
        var its = day.items.filter(function (it) { return it.meal === m; });
        if (!its.length) return;
        out.slots++;
        var use = act.filter(function (e) { return e.meal === m; });
        var matched = its.filter(function (it) {
          return use.some(function (e) { return e.dish && Number(e.id) === Number(it.dishId); });
        });
        var bm = out.byMeal[m] || (out.byMeal[m] = { same: 0, partial: 0, swapped: 0, none: 0 });
        var st = "same";
        if (!use.length) { out.none++; bm.none++; st = "none"; }
        else if (matched.length === its.length) { out.same++; bm.same++; }
        else if (matched.length > 0) { out.partial++; bm.partial++; st = "partial"; }
        else { out.swapped++; bm.swapped++; st = "swapped"; }
        d.cells.push({ meal: m, st: st });
        if (st === "none") return;
        // 換掉的那一餐：菜單上是什麼、實際吃的是什麼，能把實際那道直接排進菜單的就給按鈕
        var planNames = its.map(function (it) {
          var d = dishByNumId(it.dishId); return d ? d.name : "？";
        });
        var actNames = use.map(function (e) { return e.name; });
        var fix = [];
        use.forEach(function (e) {
          if (!e.dish) return;
          var n = Number(e.id);
          if (!isFinite(n) || !dishByNumId(n)) return;
          if (fix.indexOf(n) < 0 && fix.length < 3) fix.push(n);
        });
        var actK = use.reduce(function (a, e) { return a + (Number(e.kcal) || 0); }, 0);
        var fixK = use.reduce(function (a, e) {
          return fix.indexOf(Number(e.id)) >= 0 ? a + (Number(e.kcal) || 0) : a;
        }, 0);
        if (!(st === "swapped" || Math.abs(actK - planTotals(its).kcal) >= 60)) return;
        out.rows.push({
          date: day.date, meal: m, planNames: planNames, actNames: actNames,
          diff: actK - planTotals(its).kcal, planK: planTotals(its).kcal,
          fix: fix, fixK: fixK
        });
        use.forEach(function (e) {
          var inPlan = its.some(function (it) { return e.dish && Number(e.id) === Number(it.dishId); });
          if (!inPlan && (Number(e.kcal) || 0) > 0) { out.extraN++; out.extraK += Number(e.kcal) || 0; }
        });
      });
      if (d.cells.length) out.grid.push(d);
      if (d.logged) out.perDay.push(d);
      if (d.logged && (!out.worst || Math.abs(d.diff) > Math.abs(out.worst.diff))) out.worst = d;
    });
    if (!out.slots) return out;                        // 有菜單但這段期間對不上
    return out;
  }
  var RECAP_RANGE = null;
  function planRecapCard(range) {
    RECAP_RANGE = range;
    var r = planRecap(range);
    if (!r) {
      return '<div class="card">' +
        '<p class="card-sub" style="margin:0">還沒排一週菜單，所以沒有「照著吃」可以比。</p>' +
        '<button class="btn secondary" id="go-plan" style="width:auto;padding:9px 14px;font-size:14px;margin-top:10px">去排一週菜單</button>' +
      "</div>";
    }
    if (!r.slots) {
      return '<div class="card"><p class="card-sub" style="margin:0">這段期間（' + esc(range.title) +
        "）沒有菜單上的日子，切回本週或本月再回來看。</p></div>";
    }
    var done = r.same + r.partial + r.swapped;
    var pct = done ? Math.round(r.same / done * 100) : 0;
    var head;
    if (!done) {
      head = "菜單上這 " + r.slots + " 餐，一餐都還沒記。";
    } else if (pct >= 70) {
      head = "菜單上這 " + r.slots + " 餐，照著吃 " + r.same + " 餐（" + pct + "%），排的菜有用。";
    } else if (pct >= 35) {
      head = "菜單上這 " + r.slots + " 餐，照著吃 " + r.same + " 餐（" + pct + "%），一半左右有照著走。";
    } else {
      head = "菜單上這 " + r.slots + " 餐，只有 " + r.same + " 餐照著吃（" + pct + "%），多數時候是臨時改的。";
    }
    var bits = ["照著 " + r.same, "部分照 " + r.partial, "整餐換掉 " + r.swapped, "沒記 " + r.none];
    if (r.extraN) bits.push("另外加點 " + r.extraN + " 筆（+" + fmt(r.extraK) + " kcal）");
    var worstLine = "";
    if (r.worst && Math.abs(r.worst.diff) >= 150) {
      var w = r.worst;
      var wk = "日一二三四五六"[new Date(w.date + "T12:00:00").getDay()];
      worstLine = "落差最大的是 " + w.date.slice(5).replace("-", "/") + " 週" + wk + "：" +
        (w.diff > 0 ? "比菜單多 " : "比菜單少 ") + fmt(Math.abs(w.diff)) + " kcal";
    }
    var tip = pct < 60 && r.swapped >= 2
      ? "常換掉的那幾餐，直接把它從菜單換成你實際吃的那道，下週就不用再改。"
      : r.extraN >= 3 ? "加點多半發生在晚上；把點心那一格排成「無糖豆漿＋水果」，加點的慾望會小一點。"
      : "";
    // 換掉的那幾餐：菜單 A → 實際 B，能一鍵「以後這餐就排 B」
    var rows = (r.rows || []).slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    var shown = rows.slice(0, 4);
    var list = shown.map(function (x) {
      var wk = "日一二三四五六"[new Date(x.date + "T12:00:00").getDay()];
      var dl = x.diff >= 0 ? "+" + fmt(x.diff) : "−" + fmt(Math.abs(x.diff));
      var plan = x.planNames.slice(0, 2).join("、") + (x.planNames.length > 2 ? " 等 " + x.planNames.length + " 樣" : "");
      var act = x.actNames.slice(0, 3).join("、") + (x.actNames.length > 3 ? " 等 " + x.actNames.length + " 樣" : "");
      return '<div class="pf-row">' +
        '<div class="pf-l">' +
          '<span class="pf-d">' + esc(x.date.slice(5).replace("-", "/") + " 週" + wk + " · " + mealLabel(x.meal)) + "</span>" +
          '<span class="pf-n"><s>' + esc(plan) + "</s> → " + esc(act) + "</span>" +
        "</div>" +
        '<div class="pf-r">' +
          '<span class="pf-k' + (x.diff > 0 ? " over" : "") + '">' + dl + "</span>" +
          (x.fix.length && x.fixK >= x.planK * 0.5
            ? '<button class="pf-btn" type="button" data-planfix="' + x.date + "|" + x.meal + "|" + x.fix.join(",") + '">以後這餐排它</button>'
            : '<span class="pf-note">' + (x.fix.length ? "這餐吃得比菜單少很多，菜單先留著" : "這些不是菜單上的菜，先不進菜單") + "</span>") +
        "</div>" +
      "</div>";
    }).join("");
    var more = rows.length > shown.length
      ? '<p class="pf-more">還有 ' + (rows.length - shown.length) + " 餐是換掉的，先把上面這幾餐定下來就好。</p>" : "";
    // 一鍵：把「能排進菜單」的那幾餐全部定進去（不只一餐一餐按）
    var fixable = rows.filter(function (x) { return x.fix.length && x.fixK >= x.planK * 0.5; });
    var batch = "";
    if (fixable.length >= 2) {
      var mealsTxt = {};
      fixable.forEach(function (x) { mealsTxt[x.meal] = (mealsTxt[x.meal] || 0) + 1; });
      var what = PLAN_MEALS.filter(function (m) { return mealsTxt[m]; })
        .map(function (m) { return mealLabel(m) + (mealsTxt[m] > 1 ? " " + mealsTxt[m] + " 餐" : ""); }).join("、");
      batch = '<div class="pf-all">' +
        '<button class="btn secondary" type="button" data-planfixall="1" style="width:auto;padding:9px 14px;font-size:13.5px">' +
          "這 " + fixable.length + " 餐就照著改菜單</button>" +
        '<p class="pf-more">一次把 ' + esc(what) + " 定成你實際吃的，之後重排就會排這些。</p>" +
      "</div>";
    }
    // 每一餐的照著率：一條堆疊長條（綠＝照著、黃＝部分、紅＝換掉、灰＝沒記）
    var bars = "";
    var barMeals = PLAN_MEALS.filter(function (m) {
      var b = r.byMeal[m];
      return b && (b.same + b.partial + b.swapped + b.none) >= 1;
    });
    if (barMeals.length) {
      bars = '<div class="pmb">' + barMeals.map(function (m) {
        var b = r.byMeal[m];
        var tot = b.same + b.partial + b.swapped + b.none;
        var seg = function (n, k) {
          return n ? '<i class="pmb-s st-' + k + '" style="flex:' + n + '"></i>' : "";
        };
        var tipB = "照著 " + b.same + "、部分照 " + b.partial + "、整餐換掉 " + b.swapped + "、沒記 " + b.none;
        var cls = b.same === tot ? " is-full" : (b.partial + b.swapped === 0 ? "" : " is-off");
        return '<div class="pmb-row' + cls + '" title="' + esc(tipB) + '">' +
          '<span class="pmb-m">' + esc(mealLabel(m)) + "</span>" +
          '<span class="pmb-bar">' + seg(b.same, "same") + seg(b.partial, "partial") +
            seg(b.swapped, "swapped") + seg(b.none, "none") + "</span>" +
          '<span class="pmb-n">' + b.same + "/" + tot +
            (b.partial ? '<em class="pmb-part">部分</em>' : "") + "</span>" +
        "</div>";
      }).join("") + "</div>" +
      '<p class="ph-leg" style="margin-top:6px"><i class="pmb-sw st-same"></i>照著　<i class="pmb-sw st-partial"></i>部分照　' +
        '<i class="pmb-sw st-swapped"></i>整餐換掉　<i class="pmb-sw st-none"></i>沒記</p>';
    }
    // 逐日 × 逐餐：一眼看出哪一天、哪一餐最容易跑掉（有兩天以上才畫，一天看不出趨勢）
    var heat = "";
    if (state.stats.period !== "month" && r.grid.length >= 2) {
      var MEAL_SHORT = { breakfast: "早", lunch: "午", dinner: "晚", snack: "點" };
      heat = '<div class="ph">' + r.grid.map(function (g) {
        var wd = "日一二三四五六"[new Date(g.date + "T12:00:00").getDay()];
        return '<div class="ph-row' + (g.date === todayKey() ? " is-today" : "") + '">' +
          '<span class="ph-d">' + g.date.slice(5).replace("-", "/") + " 週" + wd + "</span>" +
          '<span class="ph-cells">' + g.cells.map(function (c) {
            return '<i class="ph-c st-' + c.st + '" title="' + esc(mealLabel(c.meal) + "：" + PH_TXT[c.st]) +
              '">' + MEAL_SHORT[c.meal] + "</i>";
          }).join("") + "</span></div>";
      }).join("") + "</div>" +
      '<p class="ph-leg">' + '<i class="ph-c st-same">照</i> 照著吃　' +
        '<i class="ph-c st-partial">部</i> 部分照　<i class="ph-c st-swapped">換</i> 整餐換掉　' +
        '<i class="ph-c st-none">沒</i> 沒記</p>';
    }
    // 最容易跑掉的那一餐（兩次以上才說）
    var missTip = "";
    var miss = PLAN_MEALS.map(function (m) {
      var b = r.byMeal[m];
      return b ? { m: m, n: b.partial + b.swapped, total: b.same + b.partial + b.swapped + b.none } : null;
    }).filter(function (x) { return x && x.total >= 2; })
      .sort(function (a, b) { return b.n - a.n; })[0];
    if (miss && miss.n >= 2) {
      missTip = '<p class="ph-tip">最容易跑掉的是 ' + esc(mealLabel(miss.m)) + "（" + miss.total + " 次裡有 " + miss.n +
        " 次不是照菜單）。把那幾餐改成你實際吃的，這裡就會慢慢對上。</p>";
    }
    return '<div class="card">' +
      '<p class="rev-t">' + esc(head) + "</p>" +
      '<p class="rev-s">' + esc(bits.join(" · ")) + (worstLine ? " · " + esc(worstLine) : "") + "</p>" +
      bars + missTip + heat +
      (tip ? '<p class="rev-tip">' + esc(tip) + "</p>" : "") +
      (list ? '<div class="pf-list">' + list + "</div>" + more : "") +
      batch +
    "</div>";
  }

  function renderStats() {
    restoreStatsPos();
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
        sugar: t.sugar, sugarKcal: t.sugarKcal,
        label: month ? String(cursor.getDate()) : (cursor.getMonth() + 1) + "/" + cursor.getDate(),
        wd: "日一二三四五六"[cursor.getDay()],
        future: cursor > new Date()
      });
      cursor.setDate(cursor.getDate() + 1);
    }

    var goal = state.goals.kcal || 2000;
    // 本週／本月還在進行中：分母用「已經過去的天數」，不然會被後面還沒到的日子拖累
    var elapsedDays = days.filter(function (d) { return !d.future; }).length || 1;
    var max = Math.max(goal, Math.max.apply(null, days.map(function (x) { return x.kcal; })));
    var loggedDays = days.filter(function (d) { return d.kcal > 0; });
    var sum = days.reduce(function (a, b) { return a + b.kcal; }, 0);
    var sumP = days.reduce(function (a, b) { return a + b.protein; }, 0);
    var sumF = days.reduce(function (a, b) { return a + b.fat; }, 0);
    var sumC = days.reduce(function (a, b) { return a + b.carb; }, 0);
    var sumSug = days.reduce(function (a, b) { return a + b.sugar; }, 0);
    var sumSugKcal = days.reduce(function (a, b) { return a + b.sugarKcal; }, 0);
    var sumKcalAll = days.reduce(function (a, b) { return a + b.kcal; }, 0);
    var sugCover = sumKcalAll ? sumSugKcal / sumKcalAll : 0;
    var sugLogged = days.filter(function (d) { return d.sugarKcal > 0; }).length;
    var sugOver = days.filter(function (d) { return d.sugarKcal > 0 && d.sugar > SUGAR_GOAL; }).length;
    var n = loggedDays.length;
    var onTarget = loggedDays.filter(function (d) { return Math.abs(d.kcal - goal) <= goal * 0.1; }).length;
    var over = loggedDays.filter(function (d) { return d.kcal > goal * 1.1; }).length;
    // 超過 20% 才是真的「爆掉」：±10% 算正常波動，20% 以上一天就吃掉半公斤的赤字
    var over20 = loggedDays.filter(function (d) { return d.kcal > goal * 1.2; }).length;
    var sumOver20 = loggedDays.reduce(function (a, d) { return a + (d.kcal > goal * 1.2 ? d.kcal - goal : 0); }, 0);
    var best = loggedDays.slice().sort(function (a, b) { return b.kcal - a.kcal; })[0];
    // 蛋白質達標天數：這是他最常落後的一項，熱量對了但蛋白不夠，減重會掉肌肉
    var protGoal = Number((state.goals || {}).protein) || 0;
    var protDays = protGoal ? loggedDays.filter(function (d) {
      return (totalsOf(entriesOf(d.key)).protein || 0) >= protGoal * 0.9;
    }).length : 0;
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
    // 體重 7 日移動平均：單日 ±0.5 kg 多半是水，看趨勢才不會被嚇到
    var weightMA = [];
    if (weightPts.length >= 3) {
      weightPts.forEach(function (p) {
        var near = weightPts.filter(function (q) {
          return Math.abs((Date.parse(q.key) - Date.parse(p.key)) / 86400000) <= 3;
        });
        weightMA.push({ i: p.i, kg: near.reduce(function (a, q) { return a + q.kg; }, 0) / near.length });
      });
    }
    // 近 7 天 vs 前 7 天（從今天往回算，不受上方週／月切換影響）
    function weightAvgBetween(from, to) {
      var ks = weightKeys().filter(function (k) { return k >= from && k <= to; });
      if (!ks.length) return null;
      return {
        n: ks.length,
        kg: ks.reduce(function (a, k) { return a + Number(state.weight[k]); }, 0) / ks.length
      };
    }
    var wt7 = weightAvgBetween(dateKeyOffset(-6), todayKey());
    var wtPrev7 = weightAvgBetween(dateKeyOffset(-13), dateKeyOffset(-7));

    // ---- 期間內的逐筆紀錄：吃最多、外食比例、餐別分布
    var inRange = periodEntries(range.start, range.end);
    var periodKcal = sumKcal(inRange);
    var byName = {};
    var lastEat = [];                    // 每個品項「最近一次」的紀錄，給「再記一次」用
    inRange.forEach(function (e) {
      var it = byName[e.name];
      if (!it) {
        it = byName[e.name] = { name: e.name, count: 0, kcal: 0, out: false, last: e, idx: -1 };
      }
      it.count++;
      it.kcal += e.kcal;
      if (e.dish) it.out = true;       // 料理／品牌品項 → 算外食
      if (!it.last || e.ts >= it.last.ts) it.last = e;
    });
    var topEat = Object.keys(byName).map(function (k) { return byName[k]; })
      .sort(function (a, b) { return b.kcal - a.kcal; }).slice(0, 8);
    topEat.forEach(function (it, i) { it.idx = i; lastEat[i] = it.last; });
    var outKcal = inRange.filter(function (e) { return e.dish; })
      .reduce(function (a, e) { return a + e.kcal; }, 0);
    var outPct = periodKcal ? outKcal / periodKcal * 100 : 0;
    var byMealK = {};
    MEALS.forEach(function (m) { byMealK[m.k] = 0; });
    inRange.forEach(function (e) { byMealK[e.meal] = (byMealK[e.meal] || 0) + e.kcal; });

    var byMealKPrev = {};
    MEALS.forEach(function (m) { byMealKPrev[m.k] = 0; });
    inRange.forEach(function (e) { byMealKPrev[e.meal] = byMealKPrev[e.meal] || 0; });

    // ---- 蛋白質：目標是「顧肌肉」那條線，比熱量更容易被忽略
    var proGoal = state.goals.protein || 100;
    var proKcal = inRange.reduce(function (a, e) { return a + (e.na ? 0 : Number(e.kcal) || 0); }, 0);
    var proCover = periodKcal ? proKcal / periodKcal : 0;
    var proHit = loggedDays.filter(function (d) { return d.protein >= proGoal * 0.9; }).length;
    var proMax = Math.max(proGoal * 1.2, Math.max.apply(null, days.map(function (x) { return x.protein; })));
    var kgNow = (function () { var b = currentBodyWeight(); return b && b.kg > 0 ? b.kg : null; })();

    // ---- 體重 × 熱量對照：把「吃了多少」換成「應該掉多少」，再跟實際體重比
    var bsNow = bodyStats();
    var tdeeNow = bsNow ? bsNow.tdee : null;
    // 體重變化用頭尾各最多 3 筆平均，避免單日水分把結論帶偏
    var wDelta = (function () {
      if (weightPts.length < 2) return null;
      var k = Math.min(3, Math.floor(weightPts.length / 2));
      var mean = function (arr) { return arr.reduce(function (a, p) { return a + p.kg; }, 0) / arr.length; };
      return mean(weightPts.slice(weightPts.length - k)) - mean(weightPts.slice(0, k));
    })();
    var avgIntake = n ? sum / n : 0;
    var defSum = tdeeNow && n ? (avgIntake - tdeeNow) * n : null;   // 負＝赤字
    var expectedKg = defSum === null ? null : defSum / 7700;

    // ---- 上一期間（同一種週／月往前推一格）→ 做「跟上週／上月比」
    var prevRange = statsRange({ period: st.period, offset: st.offset - 1 });
    var prevIn = periodEntries(prevRange.start, prevRange.end);
    var prevKcal = sumKcal(prevIn);
    var prevDays = loggedDayCount(prevIn);
    var curDays = loggedDayCount(inRange);
    MEALS.forEach(function (m) { byMealKPrev[m.k] = 0; });
    prevIn.forEach(function (e) { byMealKPrev[e.meal] = (byMealKPrev[e.meal] || 0) + e.kcal; });
    var prevOut = prevIn.filter(function (e) { return e.dish; })
      .reduce(function (a, e) { return a + e.kcal; }, 0);
    var kDiff = periodKcal - prevKcal;
    var avgCur = curDays ? periodKcal / curDays : 0;
    var avgPrev = prevDays ? prevKcal / prevDays : 0;
    var avgDiff = avgCur - avgPrev;
    var pDiff = sumNutrient(inRange, "p") / (curDays || 1) - sumNutrient(prevIn, "p") / (prevDays || 1);
    // v120：摘要四格各補一行「上期是多少」，跟自己比才有意義（上週／上月）
    var pvLabel = month ? "上月" : "上週";
    var prevByDayK = {};
    prevIn.forEach(function (e) {
      prevByDayK[e.date] = (prevByDayK[e.date] || 0) + (Number(e.kcal) || 0);
    });
    var prevOver = 0, prevBestK = 0;
    Object.keys(prevByDayK).forEach(function (k) {
      var v = prevByDayK[k];
      if (v > goal * 1.1) prevOver++;
      if (v > prevBestK) prevBestK = v;
    });
    // 主因：增幅最大的那一餐 + 增幅最大的品項
    var mealDiff = MEALS.map(function (m) {
      return { label: m.label, d: (byMealK[m.k] || 0) - (byMealKPrev[m.k] || 0) };
    }).sort(function (a, b) { return b.d - a.d; })[0];
    var prevByName = {};
    prevIn.forEach(function (e) {
      prevByName[e.name] = (prevByName[e.name] || 0) + e.kcal;
    });
    var itemDiff = Object.keys(byName).map(function (k) {
      return { name: k, d: byName[k].kcal - (prevByName[k] || 0) };
    }).sort(function (a, b) { return b.d - a.d; })[0];

    // ---- 月視圖：把這個月切成「每一週」，月只看總量會被幾天撐起來，分週才看得出哪週失控
    var monthWeeks = [];
    if (month) {
      var wkMap = {};
      days.forEach(function (d) {
        var dt = new Date(d.key);
        dt.setDate(dt.getDate() - ((dt.getDay() + 6) % 7));   // 週一為一週起
        var w0 = todayKey(dt);
        if (!wkMap[w0]) wkMap[w0] = [];
        wkMap[w0].push(d);
      });
      monthWeeks = Object.keys(wkMap).sort().map(function (k) {
        var g = wkMap[k];
        var lg = g.filter(function (d) { return d.kcal > 0; });
        var cal = g.reduce(function (a, d) { return a + d.kcal; }, 0);
        var from = g[0].key, to = g[g.length - 1].key;
        var outK = inRange.filter(function (e) { return e.dish && e.date >= from && e.date <= to; })
          .reduce(function (a, e) { return a + (Number(e.kcal) || 0); }, 0);
        return {
          label: from.slice(5).replace("-", "/") + "–" + to.slice(5).replace("-", "/"),
          n: lg.length, total: g.length, kcal: cal,
          avg: lg.length ? cal / lg.length : 0,
          protein: lg.length ? g.reduce(function (a, d) { return a + d.protein; }, 0) / lg.length : 0,
          outPct: cal ? outK / cal * 100 : 0
        };
      });
    }

    // ---- 星期幾：同一個星期幾跨週平均，找出「週末爆吃」這種固定模式
    var dowAgg = [0, 1, 2, 3, 4, 5, 6].map(function (i) {
      return { i: i, n: 0, kcal: 0, p: 0, out: 0, w: 0 };
    });
    days.forEach(function (d) {
      if (!d.kcal) return;
      var a = dowAgg[new Date(d.key).getDay()];
      a.n++; a.kcal += d.kcal; a.p += d.protein; a.w += waterOf(d.key);
    });
    inRange.forEach(function (e) {
      if (!e.dish) return;
      dowAgg[new Date(e.date).getDay()].out += Number(e.kcal) || 0;
    });

    // 一眼結論：日均、跟目標差多少、有記幾天，以及跟上一個同期比（週比週、月比月）
    var verdict = (function () {
      var elapsed = elapsedDays;
      var prevR = statsRange({ period: st.period, offset: st.offset - 1 });
      var pSum = 0, pLogged = 0, pc = new Date(prevR.start);
      while (pc <= prevR.end) {
        var pk = todayKey(pc);
        if (pc <= new Date()) {
          var pt = dayTotal(pk);
          if (pt.kcal > 0) { pSum += pt.kcal; pLogged++; }
        }
        pc.setDate(pc.getDate() + 1);
      }
      var pAvg = pLogged ? pSum / pLogged : 0;
      var unit = month ? "月" : "週";
      if (!loggedDays.length) {
        return '<div class="stat-verdict empty"><span class="sv-main">這' + unit + '還沒有紀錄</span>' +
          '<span class="sv-meta">' + (pLogged ? "上" + unit + "日均 " + fmt(pAvg) + " kcal（有記 " + pLogged + " 天）" : "記了就開始有趨勢") +
          "</span></div>";
      }
      var avg = sum / loggedDays.length;
      var dGoal = avg - goal;
      var meta = "目標 " + fmt(goal) + " · " +
        (Math.abs(dGoal) < 30 ? "幾乎打平" : (dGoal > 0 ? "高 " : "低 ") + fmt(Math.abs(dGoal))) +
        " · 有記 " + loggedDays.length + "/" + elapsed + " 天";
      var delta = "";
      if (pLogged) {
        var dd = avg - pAvg;
        delta = Math.abs(dd) < 30
          ? "跟" + (month ? "上月" : "上週") + "差不多"
          : "比" + (month ? "上月" : "上週") + (dd > 0 ? "多 " : "少 ") + fmt(Math.abs(dd)) + " kcal";
      } else {
        delta = (month ? "上月" : "上週") + "沒紀錄";
      }
      var cls = !pLogged ? "" : (avg - pAvg < -30 ? "ok" : (avg - pAvg > 30 ? "hi" : ""));
      return '<div class="stat-verdict">' +
        '<span class="sv-main"><b>' + fmt(avg) + "</b><small>kcal／日</small></span>" +
        '<span class="sv-meta">' + meta + "</span>" +
        '<span class="sv-delta ' + cls + '">' + delta + "</span>" +
      "</div>";
    })();

    // 各段收合時要顯示的一行重點（先算好，標題列才不用再掃一次資料）
    var secSum = (function () {
      var out = {};
      var briefs = [bounceBrief(), recoverBrief(), bingeBrief()].filter(Boolean);
      out.big = briefs.length ? briefs.length + " 項 · " + briefs[0].label : "";
      var mx = loggedDays.slice().sort(function (a, b) { return b.kcal - a.kcal; })[0];
      out.day = loggedDays.length
        ? "有記 " + loggedDays.length + " 天 · 最多 " + fmt(mx.kcal) + "（" + mx.label + "）"
        : "這期還沒有紀錄";
      var mt = missTraceDays(days);
      out.miss = mt.length ? "待補 " + mt.length + " 天" : "都補齊了";
      var big5 = topSpendRows(inRange).filter(function (r) { return (Number(r.best.kcal) || 0) >= 100; }).slice(0, 5);
      var big5K = big5.reduce(function (a, r) { return a + r.sum; }, 0);
      var pAll = sumKcal(inRange);
      var rc = planRecap(range);
      out.plan = !rc ? "還沒排菜單"
        : !rc.slots ? "這段期間沒有菜單"
        : (rc.same + rc.partial + rc.swapped)
          ? "照著 " + rc.same + "／" + (rc.same + rc.partial + rc.swapped) + " 餐" +
            (rc.extraN ? " · 加點 " + rc.extraN + " 筆" : "")
          : "這 " + rc.slots + " 餐都還沒記";
      out.top = big5.length
        ? big5[0].name + " " + fmt(big5[0].best.kcal) + " · 前 5 樣占 " +
          (pAll ? Math.round(big5K / pAll * 100) : 0) + "%"
        : "還沒有紀錄";
      var byN = {};
      inRange.forEach(function (e) {
        var k = String(e.name || "");
        if (!k) return;
        byN[k] = (byN[k] || 0) + 1;
      });
      var top = Object.keys(byN).sort(function (a, b) { return byN[b] - byN[a]; }).slice(0, 2);
      out.food = top.length ? top.map(function (k) { return k + " ×" + byN[k]; }).join(" · ") : "還沒有紀錄";
      var pGoal = Number((state.goals || {}).protein) || 0;
      var pAvg = loggedDays.length ? sumP / loggedDays.length : 0;
      // v123：摺頁標題就講「差多少」，不用點開也知道這期要不要動
      var pPer = pGoal && loggedDays.length ? Math.abs(pGoal - pAvg) * loggedDays.length : 0;
      out.prot = pGoal
        ? "日均 " + fmt(pAvg, 0) + "／" + fmt(pGoal) + " g" +
          (loggedDays.length && pPer >= 1
            ? " · 這 " + loggedDays.length + " 天" + (pAvg < pGoal ? "少 " : "多 ") + fmt(pPer, 0) + " g"
            : (loggedDays.length ? " · 打平" : ""))
        : "先到設定填蛋白質目標";
      var exMin = 0, exKcal = 0, exDays = 0;
      days.forEach(function (d) {
        var dm = 0;
        (state.activity[d.key] || []).forEach(function (a) {
          exMin += Number(a.min) || 0; exKcal += Number(a.kcal) || 0; dm += Number(a.min) || 0;
        });
        if (dm > 0) exDays++;
      });
      out.ex = exMin ? exDays + " 天 · " + fmt(exMin) + " 分鐘 · " + fmt(exKcal) + " kcal" : "這期沒有運動紀錄";
      out.cmp = prevKcal ? "日均 " + signed(avgDiff) + " kcal／日 · 有記 " + curDays + " 天" : "上一段還沒有紀錄";
      return out;
    })();

    view.innerHTML =
      printSheetHtml() +
      '<div class="card noprint">' +
        '<div class="seg" id="period-seg" style="margin:0 0 12px">' +
          '<button data-period="week" aria-pressed="' + (month ? "false" : "true") + '">週</button>' +
          '<button data-period="month" aria-pressed="' + (month ? "true" : "false") + '">月</button>' +
        "</div>" +
        '<div class="period-nav">' +
          '<button id="prev-period" aria-label="上一段">‹</button>' +
          '<span class="label">' + esc(range.title) + "</span>" +
          '<button id="next-period" aria-label="下一段"' + (st.offset >= 0 ? " disabled" : "") + ">›</button>" +
        "</div>" +
        (st.offset < 0 ? '<div class="period-now"><button id="back-now" type="button">回到本' + (month ? "月" : "週") + "</button></div>" : "") +
        verdict +
        (month
          ? '<div class="bars month">' +
              '<div class="bars-yax">' +
                '<span style="bottom:12px">0</span>' +
                '<span class="g" style="bottom:' + (12 + Math.round(goal / max * plotH)) + 'px">' + fmt(goal) + "</span>" +
                '<span style="bottom:' + (12 + plotH) + 'px">' + fmt(max) + "</span>" +
              "</div>" +
              '<div class="bars-goal" style="bottom:' + (12 + Math.round(goal / max * plotH)) + 'px"></div>' +
              days.map(function (d) {
                var h = Math.round(d.kcal / max * plotH);
                var cls = !d.kcal ? " zero" : (d.kcal > goal * 1.1 ? " over" : "");
                var showLabel = (Number(d.label) % 5 === 0) || Number(d.label) === 1;
                return '<div class="bar-col' + (d.future ? "" : " can-jump") + '"' +
                  (d.future ? "" : ' data-day="' + d.key + '"') + ">" +
                  '<div class="bar-value"></div>' +
                  '<div class="bar' + cls + '" style="height:' + Math.max(3, h) +
                    'px" title="' + d.key + " " + fmt(d.kcal) + ' kcal"></div>' +
                  '<div class="bar-label">' + (showLabel ? esc(d.label) : "") + "</div>" +
                "</div>";
              }).join("") +
            "</div>"
          : kcalSvg(days, goal)) +
        '<p class="goal-line-note' + (month ? "" : " center") + '">' + (month ? "虛線是目標 " + fmt(goal) + " kcal／日" : "虛線是目標 " + fmt(goal) + " kcal／日 · 點長條看那一天") + "</p>" +
        (month && st.offset === 0 && days.filter(function (d) { return !d.future; }).length < 7
          ? '<p class="small" style="margin:6px 0 0">這個月才過 ' + days.filter(function (d) { return !d.future; }).length +
            " 天，日均與「跟上月比」都還會大幅變動，先看趨勢就好。</p>"
          : "") +
      "</div>" +
      statsNav() +
      (month ? (function () {
        // 月曆：31 根長條看不出「哪幾天整個沒記」，格子一眼就知道
        var pad0 = (function () {
          var d0 = new Date(days[0].key);
          return (d0.getDay() + 6) % 7;          // 週一 = 0
        })();
        var missed = days.filter(function (d) { return !d.future && !d.kcal; }).length;
        var overDays = days.filter(function (d) { return d.kcal > goal * 1.2; }).length;
        // v155：每週平均，才看得出「哪一週整週偏高」
        var wks = weekBuckets(days);
        var wkAvg = wks.map(function (b) { return b.avg; });
        var wkMax = Math.max.apply(null, wkAvg.concat([1]));
        // 點某一週就切到「週」模式看那一週；v157 畫上目標線
        var mon0 = new Date(days[0].key);
        var nowMon = startOfWeek(new Date());
        var wkTop = Math.max(wkMax, goal, 1);
        var goalY = Math.round(goal / wkTop * 58);
        var colHtml = wks.map(function (w, i) {
          var a = wkAvg[i];
          var md = new Date(mon0);
          md.setDate(md.getDate() + i * 7 - pad0);
          var off = Math.round((md.getTime() - nowMon.getTime()) / 6048e5);
          var live = off <= 0;
          var wttl = "看第" + (i + 1) + "週（" +
            (w.from ? w.from.slice(5).replace("-", "/") : "") + "–" +
            (w.to ? w.to.slice(5).replace("-", "/") : "") + "）的週模式";
          return '<button class="wk-bar-col' + (live ? " live" : "") + '" type="button"' +
            (live ? ' data-wk="' + off + '" title="' + wttl + '"' : " disabled") + ">" +
            '<span class="wk-v">' + (a ? fmt(a) : "—") + "</span>" +
            '<div class="wk-b' + (a > goal * 1.1 ? " over" : a ? "" : " none") +
              '" style="height:' + (a ? Math.max(6, Math.round(a / wkTop * 58)) : 3) + 'px"></div>' +
          "</button>";
        }).join("");
        var lblHtml = wks.map(function (w, i) {
          return '<span class="wk-ci"><b>第' + (i + 1) + "週</b><i>" +
            (w.from ? Number(w.from.slice(8)) : "") + "–" + (w.to ? Number(w.to.slice(8)) : "") + "</i></span>";
        }).join("");
        var wkBars = '<div class="wk-chart">' +
          '<div class="wk-plot">' +
            '<span class="wk-goal" style="bottom:' + goalY + 'px"><i>目標 ' + fmt(goal) + "</i></span>" +
            colHtml +
          "</div>" +
          '<div class="wk-lbls">' + lblHtml + "</div>" +
        "</div>";
        var wkSay = weekSentence(wks, goal);
        var cells = days.map(function (d) {
          var cls = d.future ? " future" : !d.kcal ? " none" : d.kcal > goal * 1.2 ? " over" : d.kcal > goal * 1.1 ? " high" : " ok";
          return '<button class="mc-cell ' + cls + (d.future ? "" : " can-jump") + '"' +
            (d.future ? "" : ' data-day="' + d.key + '"' + (!d.kcal ? ' data-blank="1" title="' + d.key + ' 那天沒記，點一下補"' : ' title="' + d.key + " " + fmt(d.kcal) + ' kcal"')) + ">" +
            '<span class="mc-n">' + Number(d.label) + "</span>" +
            '<span class="mc-k">' + (d.kcal ? fmt(d.kcal) : d.future ? "·" : "補") + "</span>" +
          "</button>";
        }).join("");
        return '<div class="card">' +
          '<p class="card-title">這個月的每一天</p>' +
          '<p class="card-sub">有記 ' + n + " 天 · 沒記 " + missed + " 天 · 超過目標 20% " + overDays + " 天</p>" +
          '<div class="mc-grid">' +
            '<span class="mc-head">一</span><span class="mc-head">二</span><span class="mc-head">三</span>' +
            '<span class="mc-head">四</span><span class="mc-head">五</span><span class="mc-head">六</span>' +
            '<span class="mc-head">日</span>' +
            Array.apply(null, Array(pad0)).map(function () { return '<span class="mc-pad"></span>'; }).join("") +
            cells +
          "</div>" +
          '<p class="card-sub" style="margin-top:14px">每週平均（只算有記的天，綠色＝週均沒超過目標）</p>' +
          wkBars +
          '<p class="wk-say">' + wkSay + "</p>" +
          '<div class="mc-legend">' +
            '<span class="ok">達標</span><span class="high">多 10%</span>' +
            '<span class="over">多 20%</span><span class="none">沒記</span>' +
          "</div>" +
        "</div>";
      })() : "") +
      todoCard(days, n, sumP) +
      '<div class="sec" id="s-sum"><div class="card">' +
        '<p class="card-title">摘要</p>' +
        '<div class="kpi">' +
          '<div class="kpi-i"><b>' + n + '</b><span>有記 / ' + elapsedDays + ' 天' +
            '<i>' + (elapsedDays < days.length ? "到今天" : "這期全算") +
              (prevDays ? " · " + pvLabel + " " + prevDays + " 天" : "") + '</i></span></div>' +
          '<div class="kpi-i"><b>' + (n ? fmt(sum / n) : "—") + '</b><span>日均 kcal' +
            (n ? '<i>' + (prevDays
                 ? pvLabel + " " + fmt(avgPrev) + " · " +
                   '<em class="kpi-d ' + (Math.abs(avgDiff) < 60 ? "" : avgDiff > 0 ? "hi" : "ok") + '">' + signed(avgDiff) + "</em>"
                 : "還沒有上期可比較") + '</i>'
               : '<i>還沒記</i>') + '</span></div>' +
          '<div class="kpi-i' + (over ? " hi" : "") + '"><b>' + (n ? over : "—") + '</b><span>超標 10% 以上<i>' +
            (n ? "共 " + over + " 天" + (prevDays ? " · " + pvLabel + " " + prevOver + " 天" : "")
               : "這期沒紀錄") + '</i></span></div>' +
          '<div class="kpi-i"><b>' + (best && n ? fmt(best.kcal) : "—") + '</b><span>吃最多<i>' +
            (best && n ? best.key.slice(5).replace("-", "/") +
              (prevDays && prevBestK ? " · " + pvLabel + "最高 " + fmt(prevBestK) : "") : "—") + '</i></span></div>' +
        '</div>' +
        '<button class="sum-more" data-sum-more="10" aria-expanded="' + (state.sumOpen ? "true" : "false") + '">' +
          (state.sumOpen ? "收起明細" : "看全部 10 項明細") + '</button>' +
        '<div class="sum-rows"' + (state.sumOpen ? "" : " hidden") + '>' +
        row("有紀錄的天數", n + " / " + elapsedDays + " 天" + (elapsedDays < days.length ? "（到今天）" : "")) +
        row("目前連續記錄", streakDays() + " 天") +
        (function () {
          var b = backfillInfo(days.map(function (d) { return d.key; }));
          if (!b.n) return row("本期補記", "—");
          var list = backfillList(days.map(function (d) { return d.key; }));
          var open = !!state.bfOpen;
          var html = row("本期補記",
            '<button class="vs-day" data-bf-open="1" aria-expanded="' + (open ? "true" : "false") + '">' +
              b.days + " 天 · " + b.n + " 筆</button>" +
            '<span class="tiny">（事後補的；點數字看是哪幾天）</span>');
          if (open) {
            html += '<div class="vs-list bf-list">' + list.map(function (r) {
              return '<div class="vs-row">' +
                '<button class="vs-day" data-day="' + r.date + '">' + r.date.slice(5).replace("-", "/") + " 週" + r.wd + "</button>" +
                '<span class="vs-sub">' + esc(r.name || "（未命名）") + " · " + mealLabel(r.meal) +
                  " · " + fmt(r.kcal) + " kcal</span>" +
                '<span class="vs-net">' + (r.late <= 0 ? "當天" : "晚 " + r.late + " 天") + "</span>" +
              "</div>";
            }).join("") + "</div>" +
            '<p class="small" style="margin-top:6px">「晚 N 天」＝幾天之後才補記的。點日期跳到那天看內容。</p>';
          }
          return html;
        })() +
        row("平均每日（有紀錄）", n ? fmt(sum / n) + " kcal" : "—") +
        row("期間總計", fmt(sum) + " kcal") +
        row("運動消耗", (function () {
          var burn = days.reduce(function (a, d) { return a + activityKcal(d.key); }, 0);
          return burn ? fmt(burn) + " kcal" : "—";
        })()) +
        row("落在目標 ±10%", n ? onTarget + " 天" : "—") +
        row("蛋白質達標（≥90%）", n && protGoal ? protDays + " / " + n + " 天" +
          '<span class="tiny">（目標 ' + fmt(protGoal, 0) + " g）</span>" : "—") +
        row("超過目標 10% 以上", n ? '<span style="color:' + (over ? "#b5761a" : "inherit") + ';font-weight:600">' + over + " 天</span>" : "—") +
        row("超過目標 20% 以上", n ? (over20
          ? '<span style="color:#c2521f;font-weight:600">' + over20 + " 天</span><span class=\"tiny\">（多 " + fmt(sumOver20) + " kcal）</span>"
          : '<span style="color:var(--accent);font-weight:600">0 天</span>') : "—") +
        (best && n ? row("吃最多的一天", best.key.slice(5).replace("-", "/") + "（" + fmt(best.kcal) + " kcal）") : "") +
        "</div>" +
      "</div></div>" +
      secFold("big", "吃多之後", secSum.big, afterBigCard()) +
      secFold("day", "逐日熱量", secSum.day, kcalStripCard(days)) +
      secFold("miss", "沒補的", secSum.miss, missTraceCard(days)) +
      secFold("top", "最貴的", secSum.top, topEntryCard(inRange, range)) +
      secFold("plan", "照菜單吃", secSum.plan, planRecapCard(range)) +
      secFold("food", "最常吃", secSum.food, topFoodsCard(inRange, periodKcal)) +
      secFold("prot", "蛋白質", secSum.prot, protGapLead(inRange, days, curDays, pvLabel, pDiff) + protStripCard(days) + protMealCard(days) + habitGapCard(days) + habitPatternCard(days)) +
      secFold("ex", "運動", secSum.ex, exStatsCard(days) + exVsEatCard(days)) +
      secFold("cmp", month ? "跟上個月比" : "跟上週比", secSum.cmp,
        '<div class="card">' +
        '<p class="card-sub" style="margin-top:0">' + esc(prevRange.title) + " → " + esc(range.title) + "</p>" +
        (prevKcal ? (
          row("期間總計", fmt(periodKcal) + " kcal<span class=\"tiny\">（上期 " + fmt(prevKcal) + "）</span>") +
          row("有紀錄天數", curDays + " 天<span class=\"tiny\">（上期 " + prevDays + " 天）</span>") +
          row("平均每日", fmt(avgCur) + " kcal<span class=\"tiny\">（" + signed(avgDiff) + " kcal／日）</span>") +
          row("外食熱量", fmt(outKcal) + " kcal<span class=\"tiny\">（上期 " + fmt(prevOut) + "）</span>") +
          row("蛋白質日均", fmt(sumNutrient(inRange, "p") / (curDays || 1), 0) +
            " g<span class=\"tiny\">（" + signed(pDiff, 0) + " g）</span>") +
          '<p class="verdict">' + verdictSentence() + "</p>"
        ) : '<p class="cmp-empty">上一段期間還沒有紀錄，再記幾天就能比。</p>') +
        "</div>") +
      // 後半段（分布、營養素、喝水、體重、對照圖）先收成一顆「更多數據」
      secFold("more", "更多數據（分布與營養素）", "吃最多 · 餐別 · 星期幾 · 標記日 · 三大營養素 · 蛋白質",
      // v150：體重有自己的頁了，這裡只留一句指路，不再讓人往下挖
      '<div class="card"><p class="card-title">體重趨勢在「體重」頁</p>' +
        '<p class="card-sub">折線圖、每週速度、還有幾週到目標、每天量了什麼，都在下面這頁；統計頁不再重複畫一次。</p>' +
        '<a class="btn secondary" href="#/weight" style="display:inline-block;width:auto;padding:9px 14px;font-size:14px;text-decoration:none">去看體重 →</a>' +
      "</div>" +
      (month && monthWeeks.length && monthWeeks.some(function (w) { return w.n > 0; }) ? (
      '<div class="card">' +
        '<p class="card-title">這個月的每一週</p>' +
        '<p class="card-sub">月總量會被幾天撐起來；分週看才知道哪一週失控、哪一週其實很穩。</p>' +
        monthWeeks.map(function (w) {
          var diff = w.avg - goal;
          var cls = !w.n ? "under" : Math.abs(diff) <= goal * 0.1 ? "ok" : diff > 0 ? "over" : "under";
          return '<div class="mw-row">' +
            '<span class="mw-label">' + esc(w.label) + "<em>" + w.n + "/" + w.total + " 天有記</em></span>" +
            '<span class="mw-track"><span class="mw-fill ' + cls + '" style="width:' +
              Math.max(2, Math.min(100, w.avg / (goal * 1.4) * 100)).toFixed(0) + '%"></span></span>' +
            '<span class="mw-val">' + (w.n ? fmt(w.avg) + "<small>kcal／日</small>" : "<small>沒有紀錄</small>") +
              (w.n && Math.abs(diff) >= 30
                ? '<span class="mw-diff ' + cls + '">' + signed(diff, 0) + " kcal</span>" : "") +
            "</span>" +
          "</div>";
        }).join("") +
        '<p class="goal-line-note">綠色＝日均落在目標 ±10%、橘＝超過、灰＝不足；右側是這週日均跟目標 ' +
          fmt(goal) + " 的差</p>" +
      "</div>") : "") +
      (inRange.length ? (
      '<div class="card">' +
        '<p class="card-title">吃最多的（依熱量）</p>' +
        '<p class="card-sub">' + esc(range.title) + " · " + inRange.length + " 筆紀錄、" +
          fmt(periodKcal) + " kcal · 點 ＋ 再記一次</p>" +
        topEat.map(function (it, i) {
          var pct = periodKcal ? it.kcal / periodKcal * 100 : 0;
          return '<div class="rank-row">' +
            '<span class="rank-no">' + (i + 1) + "</span>" +
            '<span class="rank-main">' +
              '<span class="rank-name">' + esc(it.name) +
                (it.out ? '<span class="badge brand">外食</span>' : "") + "</span>" +
              '<span class="rank-sub">' + it.count + " 次 · 每次平均 " +
                fmt(it.kcal / it.count) + " kcal</span>" +
              '<span class="rank-track"><span class="rank-fill" style="width:' +
                Math.max(2, pct).toFixed(0) + '%"></span></span>' +
            "</span>" +
            '<span class="rank-val">' + fmt(it.kcal) + "<small>kcal</small>" +
              '<span class="rank-pct">' + fmt(pct, 0) + "%</span></span>" +
            '<button class="re-btn" data-re="' + it.idx + '" title="再記一次到今日" ' +
              'aria-label="再記一次">＋</button>' +
          "</div>";
        }).join("") +
        '<div class="split-bar" aria-label="外食與自煮比例">' +
          '<span class="split-out" style="width:' + outPct.toFixed(0) + '%"></span>' +
        "</div>" +
        '<p class="split-note">外食（料理／品牌）' + fmt(outKcal) + " kcal（" + fmt(outPct, 0) +
          "%）· 食材／自煮 " + fmt(periodKcal - outKcal) + " kcal（" + fmt(100 - outPct, 0) + "%）</p>" +
      "</div>" +
      '<div class="card">' +
        '<p class="card-title">餐別分布</p>' +
        '<p class="card-sub">哪一餐在灌熱量，一眼看得出來</p>' +
        MEALS.map(function (m) {
          var v = byMealK[m.k] || 0;
          var pct = periodKcal ? v / periodKcal * 100 : 0;
          return '<div class="meal-row">' +
            '<span class="meal-name">' + m.label + "</span>" +
            '<span class="meal-track"><span class="meal-fill" style="width:' +
              Math.max(1.5, pct).toFixed(0) + '%"></span></span>' +
            '<span class="meal-val">' + fmt(v) + " kcal" +
              '<span class="meal-pct">' + fmt(pct, 0) + "%</span></span>" +
          "</div>";
        }).join("") +
        '<p class="small" style="margin-top:8px">晚餐通常該佔 30–35%；早餐低於 20% 容易下午爆吃。</p>' +
      "</div>") : "") +
      (loggedDays.length ? (function () {
        var names = ["日", "一", "二", "三", "四", "五", "六"];
        function agg(list) {
          var n = 0, k = 0, p = 0, out = 0, w = 0;
          list.forEach(function (a) { n += a.n; k += a.kcal; p += a.p; out += a.out; w += a.w; });
          return { n: n, kcal: n ? k / n : 0, p: n ? p / n : 0, outPct: k ? out / k * 100 : 0, water: n ? w / n : 0 };
        }
        var wd = agg([dowAgg[1], dowAgg[2], dowAgg[3], dowAgg[4], dowAgg[5]]);
        var we = agg([dowAgg[0], dowAgg[6]]);
        var maxDow = Math.max(goal, Math.max.apply(null, dowAgg.map(function (a) {
          return a.n ? a.kcal / a.n : 0;
        })));
        var cmpTxt;
        if (wd.n && we.n) {
          var dk = we.kcal - wd.kcal;
          cmpTxt = Math.abs(dk) < 80
            ? "週末跟平日幾乎一樣（差 " + fmt(Math.abs(dk)) + " kcal／日）。這種穩定比什麼都有效，繼續。"
            : dk > 0
              ? "週末平均比平日多 " + fmt(Math.abs(dk)) + " kcal／日（+" + fmt(wd.kcal ? dk / wd.kcal * 100 : 0, 0) +
                "%）。週末只要 2 天，這兩天多吃的就等於讓整週少掉 " + fmt(Math.abs(dk) * 2 / 7700, 2) +
                " kg 的效果，這也是體重卡住最常見的原因。"
              : "週末平均反而比平日少 " + fmt(Math.abs(dk)) + " kcal／日，平日才是要盯的那一段。";
        } else {
          cmpTxt = we.n ? "這段只有週末的紀錄，平日再多記幾天就能比。"
            : "這段還沒記到週末，記過一個週末就能看出模式。";
        }
        return '<div class="card">' +
          '<p class="card-title">星期幾最容易爆</p>' +
          '<p class="card-sub">同一個星期幾跨週平均（' + esc(range.title) + "，只算有紀錄的天）</p>" +
          [1, 2, 3, 4, 5, 6, 0].map(function (i) {
            var a = dowAgg[i], v = a.n ? a.kcal / a.n : 0;
            return '<div class="meal-row">' +
              '<span class="meal-name">週' + names[i] + "</span>" +
              '<span class="meal-track"><span class="meal-fill" style="width:' +
                Math.max(1.5, v / maxDow * 100).toFixed(0) + "%" +
                (v > goal * 1.1 ? ";background:#e2a33c" : "") + '"></span></span>' +
              '<span class="meal-val">' + (a.n ? fmt(v) + " kcal" + '<span class="meal-pct">' + a.n + " 天</span>" : "—") +
              "</span>" +
            "</div>";
          }).join("") +
          (wd.n ? '<div class="dow-sum"><span>平日</span><b>' + fmt(wd.kcal) + " kcal</b><em>" + wd.n + " 天</em></div>" : "") +
          (we.n ? '<div class="dow-sum"><span>週末</span><b>' + fmt(we.kcal) + " kcal</b><em>" + we.n + " 天</em></div>" : "") +
          (we.n ? '<div class="dow-sum"><span>外食</span><b>' + fmt(we.outPct, 0) + "%</b><em>平日 " + fmt(wd.outPct, 0) + "%</em></div>" : "") +
          '<p class="verdict">' + esc(cmpTxt) + "</p>" +
        "</div>";
      })() : "") +
      (function () {
        // 有標記的日子 vs 平常：把「為什麼爆」直接對到狀況上（聚餐、出差…）
        var kinds = {}, plain = { n: 0, kcal: 0 };
        loggedDays.forEach(function (d) {
          var ts = tagsOf(d.key);
          if (!ts.length) { plain.n++; plain.kcal += d.kcal; return; }
          ts.forEach(function (t) {
            if (!kinds[t]) kinds[t] = { n: 0, kcal: 0 };
            kinds[t].n++; kinds[t].kcal += d.kcal;
          });
        });
        var keys = Object.keys(kinds).sort(function (a, b) {
          return (kinds[b].kcal / kinds[b].n) - (kinds[a].kcal / kinds[a].n);
        });
        if (!keys.length) return "";
        var baseAvg = plain.n ? plain.kcal / plain.n : 0;
        var maxAvg = 0;
        keys.forEach(function (t) { maxAvg = Math.max(maxAvg, kinds[t].kcal / kinds[t].n); });
        var rows = keys.map(function (t) {
          var a = kinds[t], avg = a.kcal / a.n;
          var diff = baseAvg ? avg - baseAvg : 0;
          return '<div class="meal-row">' +
            '<span class="meal-name">' + esc(t) + "</span>" +
            '<span class="meal-track"><span class="meal-fill" style="width:' +
              Math.max(1.5, avg / (maxAvg || 1) * 100).toFixed(0) + "%" +
              (baseAvg && avg > baseAvg * 1.1 ? ";background:#e2a33c" : "") + '"></span></span>' +
            '<span class="meal-val">' + fmt(avg) + " kcal" +
              '<span class="meal-pct" style="display:block">' + a.n + " 天" + (baseAvg ? (diff >= 0 ? " +" : " −") + fmt(Math.abs(diff), 0) : "") + "</span>" +
            "</span></div>";
        }).join("");
        var top = keys[0], topAvg = kinds[top].kcal / kinds[top].n;
        var dTop = baseAvg ? topAvg - baseAvg : 0;
        var txt = !plain.n
          ? "這段每個有紀錄的日子都標了狀況，累積幾天平常日就能比出差多少。"
          : dTop > 80
            ? "「" + top + "」的日子平均多 " + fmt(dTop) + " kcal（+" + fmt(baseAvg ? dTop / baseAvg * 100 : 0, 0) + "%），這段共 " + kinds[top].n + " 天。要聚餐或出差的日子，前後一兩餐清淡一點，比事後補救容易。"
            : dTop < -80
              ? "「" + top + "」的日子平均反而少 " + fmt(Math.abs(dTop)) + " kcal，這期的熱量不是被這些狀況撐起來的。"
              : "標記的日子跟平常差不到 80 kcal／日，落差不在這些狀況上（可以看「星期幾最容易爆」）。";
        return '<div class="card">' +
          '<p class="card-title">有標記的日子</p>' +
          '<p class="card-sub">' + esc(range.title) + " · 平常日 " +
            (plain.n ? plain.n + " 天平均 " + fmt(baseAvg) + " kcal" : "還沒有") + "</p>" +
          rows +
          '<p class="verdict">' + esc(txt) + "</p>" +
        "</div>";
      })() +
      '<div class="card">' +
        '<p class="card-title">三大營養素</p>' +
        '<p class="card-sub">' + (n ? "平均每日（有紀錄）" : "還沒有紀錄") + "</p>" +
        bar("蛋白質", sumP / (n || 1), state.goals.protein, "g") +
        bar("脂肪", sumF / (n || 1), state.goals.fat, "g") +
        bar("碳水化合物", sumC / (n || 1), state.goals.carb, "g") +
      "</div>" +
      '<div class="card">' +
        '<p class="card-title">蛋白質</p>' +
        '<p class="card-sub">目標 ' + fmt(proGoal) + " g／日；減重時最容易吃不夠，肌肉掉不掉就看這條</p>" +
        '<div class="bars' + (month ? " month" : "") + '">' +
          days.map(function (d) {
            var v = d.protein;
            var h = Math.round(Math.min(v, proMax) / proMax * plotH);
            var showLabel = !month || (Number(d.label) % 5 === 0) || Number(d.label) === 1;
            var color = v >= proGoal ? "#0f7b5f" : v >= proGoal * 0.9 ? "#7bb7a4" : "#c3ccc7";
            return '<div class="bar-col' + (d.future ? "" : " can-jump") + '"' +
              (d.future ? "" : ' data-day="' + d.key + '"') + ">" +
              '<div class="bar-value">' + (month ? "" : (v ? fmt(v, 0) : "")) + "</div>" +
              '<div class="bar' + (v ? "" : " zero") + '" style="height:' + Math.max(3, h) + "px" +
                (v ? ";background:" + color : "") + '" title="' + d.key + " " + fmt(v, 0) + ' g"></div>' +
              '<div class="bar-label">' + (showLabel ? esc(d.label) : "") + "</div>" +
            "</div>";
          }).join("") +
        "</div>" +
        '<p class="goal-line-note">達標用深綠、90% 以上淺綠、沒到 90% 灰</p>' +
        row("有紀錄的天數", n + " / " + elapsedDays + " 天") +
        row("達標天數（≥ 90%）", proHit + " 天") +
        row("平均每日（有紀錄）", n ? fmt(sumP / n, 0) + " g" : "—") +
        row("期間總計", sumP ? fmt(sumP, 0) + " g" : "—") +
        (kgNow && n ? row("換算每公斤體重", fmt((sumP / n) / kgNow, 2) + " g/kg（建議 1.2–1.6）") : "") +
        (proCover >= 0.98 ? "" :
          '<p class="tiny" style="margin:8px 2px 0;line-height:1.5;color:#6b7873">只有 ' + fmt(proCover * 100, 0) +
          "% 的熱量有蛋白質資料（手搖飲等品牌沒公告三大營養素），所以實際蛋白質會比這個數字高。</p>") +
      "</div>") +
      secFold("more2", "喝水與對照", "喝水 · 糖 · 體重 · 熱量對照圖",
      '<div class="card">' +
        '<p class="card-title">喝水</p>' +
        '<p class="card-sub">目標 ' + fmt(wGoalS) + " ml／日" + (wMlTodayNote()) + "</p>" +
        '<div class="bars' + (month ? " month" : "") + '">' +
          days.map(function (d) {
            var v = waterOf(d.key);
            var h = Math.round(v / wMax * plotH);
            var showLabel = !month || (Number(d.label) % 5 === 0) || Number(d.label) === 1;
            return '<div class="bar-col' + (d.future ? "" : " can-jump") + '"' +
              (d.future ? "" : ' data-day="' + d.key + '"') + ">" +
              '<div class="bar-value">' + (month ? "" : (v ? fmt(v) : "")) + "</div>" +
              '<div class="bar' + (v ? "" : " zero") + '" style="height:' + Math.max(3, h) + "px" +
                (v ? ";background:#5aa9e6" : "") + '" title="' + d.key + " " + fmt(v) + ' ml"></div>' +
              '<div class="bar-label">' + (showLabel ? esc(d.label) : "") + "</div>" +
            "</div>";
          }).join("") +
        "</div>" +
        '<p class="goal-line-note">目標 ' + fmt(wGoalS) + " ml／日</p>" +
        row("有紀錄的天數", wLogged + " / " + elapsedDays + " 天") +
        row("達標天數", wHit + " 天") +
        row("平均每日（有紀錄）", wLogged ? fmt(wSum / wLogged) + " ml" : "—") +
        row("期間總計", wSum ? fmt(wSum / 1000, 1) + " 公升" : "—") +
      "</div>" +
      '<div class="card">' +
        '<p class="card-title">糖</p>' +
        '<p class="card-sub">參考線 ' + SUGAR_GOAL + " g／日（總糖；國健署建議添加糖 < 10% 熱量）</p>" +
        '<div class="bars' + (month ? " month" : "") + '">' +
          days.map(function (d) {
            var v = d.sugar;
            var h = Math.round(Math.min(v, SUGAR_GOAL * 2) / (SUGAR_GOAL * 2) * plotH);
            var showLabel = !month || (Number(d.label) % 5 === 0) || Number(d.label) === 1;
            var color = v > SUGAR_GOAL ? "#d98324" : "#8a6b4f";
            return '<div class="bar-col' + (d.future ? "" : " can-jump") + '"' +
              (d.future ? "" : ' data-day="' + d.key + '"') + ">" +
              '<div class="bar-value">' + (month ? "" : (v ? fmt(v, 0) : "")) + "</div>" +
              '<div class="bar' + (v ? "" : " zero") + '" style="height:' + Math.max(3, h) + "px" +
                (v ? ";background:" + color : "") + '" title="' + d.key + " " + fmt(v, 0) + ' g"></div>' +
              '<div class="bar-label">' + (showLabel ? esc(d.label) : "") + "</div>" +
            "</div>";
          }).join("") +
        "</div>" +
        '<p class="goal-line-note">超過 ' + SUGAR_GOAL + " g 的日子用橘色標</p>" +
        row("有糖資料的天數", sugLogged + " / " + days.length + " 天") +
        row("超過 " + SUGAR_GOAL + " g 的天數", sugOver + " 天") +
        row("平均每日（有糖資料）", sugLogged ? fmt(sumSug / sugLogged, 1) + " g" : "—") +
        row("期間總計", sumSug ? fmt(sumSug, 0) + " g" : "—") +
        row("資料覆蓋率", sugCover ? fmt(sugCover * 100, 0) + "%（佔總熱量）" : "—") +
        (sugCover >= 0.98 ? "" :
          '<p class="tiny" style="margin:8px 2px 0;line-height:1.5;color:#6b7873">只有 TFND 食材與品牌飲料有糖量；估算料理、品牌食品（麥當勞、八方雲集等）沒有，所以總糖是下限值，不是全部。</p>') +
      "</div>" +
      '<div class="card">' +
        '<p class="card-title">體重</p>' +
        '<p class="card-sub">' + weightSub() + "</p>" +
        weightSvg() +
        (weightMA.length >= 3 ? '<p class="goal-line-note">紫線＝每次量的體重，灰虛線＝7 日移動平均（看趨勢用）</p>' : "") +
        (weightPts.length ? (
          row("最新", fmt(weightPts[weightPts.length - 1].kg, 1) + " kg（" +
            weightPts[weightPts.length - 1].key.slice(5).replace("-", "/") + "）") +
          (wt7 ? row("近 7 天平均", fmt(wt7.kg, 1) + " kg（" + wt7.n + " 筆）") : "") +
          (wt7 && wtPrev7 ? row("跟前 7 天比", (function () {
              var d1 = wt7.kg - wtPrev7.kg;
              return (d1 > 0.05 ? "+" : d1 < -0.05 ? "−" : "±") + fmt(Math.abs(d1), 1) + " kg（" +
                fmt(wtPrev7.kg, 1) + " → " + fmt(wt7.kg, 1) + "）";
            })()) : "") +
          row("期間變化", weightPts.length > 1
            ? (function () {
                var d0 = weightPts[weightPts.length - 1].kg - weightPts[0].kg;
                return (d0 > 0 ? "+" : d0 < 0 ? "−" : "±") + fmt(Math.abs(d0), 1) + " kg";
              })()
            : "—") +
          row("最高／最低", fmt(Math.max.apply(null, weightPts.map(function (p) { return p.kg; })), 1) + "／" +
            fmt(Math.min.apply(null, weightPts.map(function (p) { return p.kg; })), 1) + " kg") +
          (function () {
            var pl = (bodyStats() || {}).plan;
            if (!pl) return "";
            var lastKg = weightPts[weightPts.length - 1].kg, left = pl.kg - lastKg;
            return row("距離目標", Math.abs(left) < 0.05 ? "達成了" : "還差 " + fmt(Math.abs(left), 1) + " kg（目標 " + fmt(pl.kg, 1) + "）");
          })()
        ) : "") +
        '<p class="small" style="margin:10px 0 0"><a href="#/body" style="color:var(--accent)">用這些體重回推你的真實消耗（熱量校準）→</a></p>' +
      "</div>" +
      chartCard()) +
      '<div class="card noprint">' +
        '<p class="card-title">匯出這期報表</p>' +
        '<p class="card-sub">' + esc(range.title) + " · 摘要／跟上期比／吃最多／餐別／每日，一頁帶走</p>" +
        '<button class="btn secondary" id="report-csv">下載 CSV 報表</button>' +
        '<button class="btn secondary" id="report-print" style="margin-top:8px">列印／存成 PDF</button>' +
        '<p class="small" style="margin-top:8px">列印時選「另存為 PDF」就是一頁報表；手機 Chrome／Safari 也有相同選項。</p>' +
      "</div>" +
      '<p class="small" style="text-align:center">建議熱量與飲水量為個人設定值，非醫療建議。</p>';

    // v121：回診報表最上面的一句話摘要（醫師三十秒看完；也寫進 CSV 第一段）
    function reportLead() {
      var out = [];
      var bfL = backfillInfo(days.map(function (d) { return d.key; }));
      var leadTot = elapsedDays || days.length;
      var t1 = "這期有記 " + n + "／" + leadTot + " 天" +
        (elapsedDays && elapsedDays < days.length ? "（到今天）" : "");
      if (bfL.days) t1 += "（其中 " + bfL.days + " 天是事後補記）";
      t1 += "，日均 " + (n ? fmt(sum / n) : "—") + " kcal" + (n ? "（目標 " + fmt(goal) + "）" : "");
      if (prevKcal && prevDays) t1 += "，比上期 " + signed(avgDiff) + " kcal／日";
      out.push(t1 + "。");
      if (n) {
        var wdC = [0, 0, 0, 0, 0, 0, 0];
        days.forEach(function (d) { if (d.kcal > goal * 1.1) wdC[new Date(d.key).getDay()]++; });
        var topC = Math.max.apply(null, wdC), topI = wdC.indexOf(topC);
        if (over) {
          out.push("超過目標 10% 以上 " + over + " 天" +
            (topC >= 2 ? "，最集中在週" + ["日", "一", "二", "三", "四", "五", "六"][topI] + "（" + topC + " 天）" : "") + "。");
        } else {
          out.push("沒有超過目標 10% 的日子。");
        }
      }
      var bits = [];
      if (n) {
        bits.push("蛋白質日均 " + fmt(sumP / (n || 1), 0) + " g" +
          (protGoal ? "（目標 " + fmt(protGoal, 0) + " g，達標 " + protDays + " 天）" : ""));
      }
      var burnL = days.reduce(function (a, d) { return a + activityKcal(d.key); }, 0);
      var exN = days.filter(function (d) { return activityKcal(d.key) > 0; }).length;
      if (burnL) bits.push("運動 " + exN + " 天共 " + fmt(burnL) + " kcal");
      if (bits.length) out.push(bits.join("；") + "。");
      // v142：菜單執行力也進一句話摘要（醫師常只看最上面幾句）
      var prL = planRecap(range);
      if (prL && prL.slots) {
        var doneL = prL.same + prL.partial + prL.swapped;
        if (doneL) {
          var pctL = Math.round(prL.same / doneL * 100);
          var bmL = {}, wmL = null;
          prL.rows.forEach(function (x) { bmL[x.meal] = (bmL[x.meal] || 0) + 1; });
          Object.keys(bmL).forEach(function (m) { if (!wmL || bmL[m] > bmL[wmL]) wmL = m; });
          var t5 = "菜單上 " + prL.slots + " 餐，照著吃 " + prL.same + " 餐（" + pctL + "%）";
          if (wmL) t5 += "，最常換掉" + mealLabel(wmL) + "（" + bmL[wmL] + " 餐）";
          if (pctL < 35) t5 += "；落差大，菜單已依實際吃的調整";
          out.push(t5 + "。");
        }
      }
      // v127：檢驗也進一句話摘要——回診時醫師最想看的是「有沒有變好」
      var labD = labVerdictData();
      if (labD) {
        out.push("檢驗 " + labD.lastKey.slice(5).replace("-", "/") + "：" + labD.head.replace("這次 ", "") +
          "；" + labD.cmp + "。");
      }
      if (weightPts.length) {
        var k0 = weightPts[0].kg, k1 = weightPts[weightPts.length - 1].kg;
        var t4 = "體重 " + fmt(k0, 1) + " → " + fmt(k1, 1) + " kg（" +
          (Math.abs(k1 - k0) < 0.05 ? "沒變" : (k1 > k0 ? "＋" : "−") + fmt(Math.abs(k1 - k0), 1)) + "）";
        var plL = (bodyStats() || {}).plan;
        if (plL) t4 += "，目標 " + fmt(plL.kg, 1) + " kg 還差 " + fmt(Math.abs(plL.kg - k1), 1) + " kg";
        out.push(t4 + "。");
      }
      return out;
    }

    function printSheetHtml() {
      function tbl(head, rows, cls) {
        return '<table class="p-tbl' + (cls ? " " + cls : "") + '"><thead><tr>' +
          head.map(function (h, i) { return "<th" + (i ? ' class="n"' : "") + ">" + esc(h) + "</th>"; }).join("") +
          "</tr></thead><tbody>" +
          rows.map(function (r) {
            return "<tr>" + r.map(function (c, i) {
              return "<td" + (i ? ' class="n"' : "") + ">" + c + "</td>";
            }).join("") + "</tr>";
          }).join("") + "</tbody></table>";
      }
      function h2(t) { return '<p class="p-h2">' + t + "</p>"; }
      var burnSum = days.reduce(function (a, d) { return a + activityKcal(d.key); }, 0);
      // 哪幾天是事後補的：讓回診時知道這些數字不是當天記的
      var bfDay = {};
      days.forEach(function (d) {
        if (entriesOf(d.key).some(isBackfillEntry)) bfDay[d.key] = 1;
      });
      var bf = backfillInfo(days.map(function (d) { return d.key; }));
      var out = '<div class="print-sheet">' +
        '<p class="p-h1">飲食紀錄報表</p>' +
        '<p class="p-sub">' + esc(range.title) + " · 產出 " + new Date().toLocaleDateString("zh-TW") + "</p>" +
        '<div class="p-lead"><span class="p-lead-h">一句話摘要</span>' +
          reportLead().map(function (t, i) {
            return '<p class="p-lead-i"><b>' + (i + 1) + "</b>" + esc(t) + "</p>";
          }).join("") +
        "</div>";

      var missD = missingDates(days);
      out += h2("摘要") + tbl(["項目", "值"], [
        ["有紀錄天數", n + " / " + days.length + " 天"],
        ["沒記飲食的日子", missD.length
          ? missD.join("、") + "（共 " + missD.length + " 天）"
          : "每一天都有紀錄"],
        ["其中事後補記", bf.days ? bf.days + " 天 · " + bf.n + " 筆（日期照實際吃的算）" : "—"],
        ["平均每日（有紀錄）", n ? fmt(sum / n) + " kcal" : "—"],
        ["期間總計", fmt(sum) + " kcal（目標 " + fmt(goal) + " kcal／日）"],
        ["落在目標 ±10%", onTarget + " 天"],
        ["蛋白質達標（≥90%）", (protDays || 0) + " / " + n + " 天"],
        ["超過目標 10%", over + " 天"],
        ["運動消耗", burnSum ? fmt(burnSum) + " kcal" : "—"],
        ["三大營養素（平均每日）", "蛋白質 " + fmt(sumP / (n || 1), 0) + " / " + fmt(state.goals.protein) +
          " g · 脂肪 " + fmt(sumF / (n || 1), 0) + " / " + fmt(state.goals.fat) +
          " g · 碳水 " + fmt(sumC / (n || 1), 0) + " / " + fmt(state.goals.carb) + " g"]
      ], "kv");

      var todoP = reportTodo(days, n, sumP, state.goals.protein);
      if (todoP.length) {
        out += h2("回診前可以做的 " + todoP.length + " 件事") + tbl(["要做的事", "內容"], todoP.map(function (r) {
          return [esc(r[0]), esc(r[1])];
        }), "kv");
      }

      // 每週平均（回診時看得到「哪一週整週偏高」，不是只有日均）
      var wksP = weekBuckets(days);
      if (wksP.length > 1 || wksP.some(function (b) { return b.avg > 0; })) {
        out += h2("每週平均（週一起算，只算有記的天）") +
          tbl(["週次", "日期", "有記天數", "週均 kcal", "跟目標比"], wksP.map(function (b) {
            var d = b.avg ? Math.round(b.avg - goal) : 0;
            return ["第" + (b.i + 1) + "週",
              b.from.slice(5).replace("-", "/") + "–" + b.to.slice(5).replace("-", "/"),
              b.logged + " / " + b.n + " 天",
              b.avg ? fmt(b.avg) : "—",
              !b.avg ? "—" : d > 0 ? "＋" + fmt(d) + " kcal／日" : d < 0 ? "−" + fmt(-d) + " kcal／日" : "打平"];
          })) +
          '<p class="p-note">' + esc(weekSentence(wksP, goal)) + "</p>";
      }

      var vdP = compareVerdict();

      // 菜單執行力：一週排了菜單到底有沒有照著吃（給醫師看得到「為什麼體重沒動」的一格）
      var pr = planRecap(range);
      out += h2("菜單執行力（" + range.title + "）");
      if (!pr || !pr.slots) {
        out += '<p class="p-note">' + (pr ? "這段期間沒有排菜單上的日子。" : "這段期間沒有排菜單，無法評估執行力。") + "</p>";
      } else {
        var pdone = pr.same + pr.partial + pr.swapped;
        var ppct = pdone ? Math.round(pr.same / pdone * 100) : 0;
        var byMeal = {};
        pr.rows.forEach(function (x) { byMeal[x.meal] = (byMeal[x.meal] || 0) + 1; });
        var worstMeal = null;
        Object.keys(byMeal).forEach(function (m) {
          if (!worstMeal || byMeal[m] > byMeal[worstMeal]) worstMeal = m;
        });
        var netDiff = pr.rows.reduce(function (a, x) { return a + x.diff; }, 0);
        out += tbl(["項目", "值"], [
          ["菜單上的餐數", pr.slots + " 餐（有紀錄的 " + pdone + " 餐）"],
          ["照著吃", pr.same + " 餐（" + ppct + "%）"],
          ["部分照／整餐換掉", pr.partial + " ／ " + pr.swapped + " 餐"],
          ["沒記", pr.none + " 餐"],
          ["最常換掉的餐別", worstMeal ? mealLabel(worstMeal) + "（" + byMeal[worstMeal] + " 餐）" : "—"],
          ["換掉的餐合計（vs 菜單）", netDiff
            ? (netDiff > 0 ? "＋" : "−") + fmt(Math.abs(netDiff)) + " kcal（比菜單" + (netDiff > 0 ? "多" : "少") + "）"
            : "—"],
          ["另外加點（菜單外）", pr.extraN ? pr.extraN + " 筆 · " + fmt(pr.extraK) + " kcal" : "—"]
        ], "kv") +
        '<p class="p-note">' + esc(
          ppct >= 70 ? "菜單排得進日常，多半照著吃，熱量估算可信度高。"
          : ppct >= 35 ? "菜單方向對，但常有臨時替換；看數字時請把「換掉的餐」一起考慮。"
          : "菜單與實際吃的落差大；已依實際吃的把菜單調整（可在菜單頁看目前的排法），不是沒有在控制。"
        ) + "</p>";
      }

      // 檢驗數值（不分期間，取最近 8 筆）：這張紙要能直接拿回診
      var labRows = labReportRows(8);
      var labHead = ["日期"].concat(LAB_FIELDS.map(function (f) { return f.label + "（" + f.unit + "）"; }));
      out += h2("檢驗數值（最近 8 筆，不分期間）") +
        (labRows.length
          ? tbl(labHead, labRows.map(function (r) {
              return [esc(r.key.slice(5).replace("-", "/"))].concat(r.cells.map(function (c) {
                return c.out ? esc(c.text) + '<span class="p-flag">＊</span>' : esc(c.text);
              }));
            }), "lab") +
            tbl(["檢驗前 30 天（事實）", "內容"], labRows.map(function (r) {
              return [esc(r.key.slice(5).replace("-", "/")) + "（" + esc(r.w.start.slice(5).replace("-", "/")) + "–" +
                esc(r.w.end.slice(5).replace("-", "/")) + "）", esc(labWindowText(r.w))];
            }), "facts")
          : '<p class="p-note">還沒有檢驗紀錄；在「身體資料」頁記一筆，下次列印就會出現在這裡。</p>') +
        (labRows.length ? '<p class="p-note">' + esc(labReportNote(labRows)) + "</p>" : "");

      out += h2("體重 × 熱量對照") +
        '<div class="p-chart">' + compareSvg() + "</div>" +
        tbl(["項目", "值"], [
          ["有紀錄天數", n + " / " + days.length + " 天"],
          ["平均每日攝取", n ? fmt(avgIntake) + " kcal" : "—"],
          ["對比 TDEE", tdeeNow ? fmt(tdeeNow) + " kcal／日" : "—（未填身體資料）"],
          ["累計" + (defSum !== null && defSum < 0 ? "赤字" : "盈餘"),
            defSum === null ? "—" : bigNum(defSum) + " kcal"],
          ["換成體重（預期）", expectedKg === null ? "—"
            : (expectedKg < 0 ? "−" : "＋") + fmt(Math.abs(expectedKg), 2) + " kg"],
          ["實際變化", wDelta === null ? "—"
            : (wDelta > 0 ? "＋" : wDelta < 0 ? "−" : "±") + fmt(Math.abs(wDelta), 2) + " kg"]
        ], "kv") +
        '<p class="p-note">' + esc(vdP.text) + "</p>";

      out += h2("跟上期比（" + prevRange.title + "）") + tbl(["項目", "本期", "上期"], [
        ["期間總計", fmt(periodKcal) + " kcal", fmt(prevKcal) + " kcal"],
        ["有紀錄天數", curDays + " 天", prevDays + " 天"],
        ["平均每日", fmt(avgCur) + " kcal", fmt(avgPrev) + " kcal"],
        ["外食熱量", fmt(outKcal) + " kcal", fmt(prevOut) + " kcal"],
        ["蛋白質日均", fmt(sumNutrient(inRange, "p") / (curDays || 1), 0) + " g",
          fmt(sumNutrient(prevIn, "p") / (prevDays || 1), 0) + " g"]
      ], "p-2col") +
        '<p class="p-note">' + (prevKcal ? verdictSentence() : "上一期沒有紀錄，無法比較。") + "</p>";

      out += h2("吃最多的（依熱量）· 外食占比 " + fmt(outPct, 0) + "%") +
        tbl(["#", "品項", "次數", "每次平均", "總熱量", "占比"], topEat.map(function (it, i) {
          return [String(i + 1) + (it.out ? " 外" : ""), esc(it.name), it.count + " 次",
            fmt(it.kcal / it.count) + " kcal", fmt(it.kcal) + " kcal",
            fmt(periodKcal ? it.kcal / periodKcal * 100 : 0, 0) + "%"];
        }));

      out += h2("餐別分布") + tbl(["餐別", "熱量", "占比"], MEALS.map(function (m) {
        var v = byMealK[m.k] || 0;
        return [m.label, fmt(v) + " kcal", fmt(periodKcal ? v / periodKcal * 100 : 0, 0) + "%"];
      }));

      out += h2("每日" + (bf.days ? "（※＝事後補記）" : "")) +
        tbl(["日期", "週", "熱量 kcal", "蛋白質 g", "脂肪 g", "碳水 g", "喝水 ml", "體重 kg"],
        days.map(function (d) {
          var kg = weightOf(d.key);
          return [d.key.slice(5).replace("-", "/") + (bfDay[d.key] ? "＊" : ""), d.wd, fmt(d.kcal), fmt(d.protein, 0),
            fmt(d.fat, 0), fmt(d.carb, 0), fmt(waterOf(d.key)) + " ml", kg ? fmt(kg, 1) + " kg" : "—"];
        }));

      out += '<p class="p-foot">' +
        (bf.days ? "＊＝該日紀錄是事後補的（不是當天記的），日期已照實際吃的算。 " : "") +
        "數字來自 TFND 食材資料與品牌公開標示，為估算值；建議熱量與飲水量為個人設定值，非醫療建議。</p>";
      return out + "</div>";
    }

    function buildReportCsv() {
      var L = [];
      function push() {
        L.push(Array.prototype.slice.call(arguments).map(csvCell).join(","));
      }
      var burnSum = days.reduce(function (a, d) { return a + activityKcal(d.key); }, 0);
      var bfC = backfillInfo(days.map(function (d) { return d.key; }));
      var bfDayC = {};
      days.forEach(function (d) {
        if (entriesOf(d.key).some(isBackfillEntry)) bfDayC[d.key] = 1;
      });
      push("# 飲食紀錄報表", range.title);
      push("產出時間", new Date().toLocaleString("zh-TW"));
      push("");
      push("[一句話摘要]");
      reportLead().forEach(function (t, i) { push(String(i + 1), t); });
      push("");
      push("[摘要]"); push("項目", "值");
      push("期間", range.title);
      push("有紀錄天數", n + " / " + days.length + " 天");
      var missDC = missingDates(days);
      push("沒記飲食的日子", missDC.length ? missDC.join("、") + "（共 " + missDC.length + " 天）" : "每一天都有紀錄");
      push("平均每日（有紀錄）", n ? fmt(sum / n) + " kcal" : "-");
      push("期間總計", fmt(sum) + " kcal");
      push("每日目標", fmt(goal) + " kcal");
      push("其中事後補記", bfC.days ? bfC.days + " 天 / " + bfC.n + " 筆" : "-");
      push("落在目標 ±10%", onTarget + " 天");
      push("超過目標 10%", over + " 天");
      push("運動消耗", burnSum ? fmt(burnSum) + " kcal" : "-");
      push("");
      var todoC = reportTodo(days, n, sumP, state.goals.protein);
      if (todoC.length) {
        push("[待辦]"); push("要做的事", "內容");
        todoC.forEach(function (r) { push(r[0], r[1]); });
        push("");
      }
      // 每週平均（v159）：回診時看得出哪一週整週偏高
      var wksC = weekBuckets(days);
      if (wksC.length) {
        push("[每週平均]"); push("週次", "日期", "有記天數", "週均(kcal)", "跟目標差(kcal/日)");
        wksC.forEach(function (b) {
          push("第" + (b.i + 1) + "週", b.from + " ~ " + b.to, b.logged + " / " + b.n + " 天",
            b.avg ? fmt(b.avg) : "-", b.avg ? fmt(Math.round(b.avg - goal)) : "-");
        });
        push("備註", weekSentence(wksC, goal));
        push("");
      }
      // 菜單執行力
      var prC = planRecap(range);
      push("[菜單執行力]");
      if (!prC || !prC.slots) {
        push("狀態", prC ? "這段期間沒有排菜單上的日子" : "這段期間沒有排菜單");
      } else {
        var pdC = prC.same + prC.partial + prC.swapped;
        var ppC = pdC ? Math.round(prC.same / pdC * 100) : 0;
        var byMealC = {};
        prC.rows.forEach(function (x) { byMealC[x.meal] = (byMealC[x.meal] || 0) + 1; });
        var wmC = null;
        Object.keys(byMealC).forEach(function (m) { if (!wmC || byMealC[m] > byMealC[wmC]) wmC = m; });
        var netC = prC.rows.reduce(function (a, x) { return a + x.diff; }, 0);
        push("項目", "值");
        push("菜單上的餐數", prC.slots + " 餐（有紀錄 " + pdC + " 餐）");
        push("照著吃", prC.same + " 餐 (" + ppC + "%)");
        push("部分照 / 整餐換掉", prC.partial + " / " + prC.swapped);
        push("沒記", prC.none);
        push("最常換掉的餐別", wmC ? mealLabel(wmC) + " (" + byMealC[wmC] + " 餐)" : "-");
        push("換掉的餐合計(vs 菜單 kcal)", netC ? (netC > 0 ? "+" : "-") + fmt(Math.abs(netC)) : "-");
        push("另外加點(筆 / kcal)", prC.extraN, fmt(prC.extraK));
        push("備註", ppC >= 70 ? "菜單排得進日常，多半照著吃" : ppC >= 35 ? "常有臨時替換" : "菜單與實際吃的落差大，已依實際吃的調整");
      }
      push("");
      // 檢驗數值（不分期間）：讓同一份 CSV 也能帶回診
      var labC = labReportRows(8);
      push("[檢驗數值（最近 8 筆，不分期間）]");
      push.apply(null, ["日期"].concat(LAB_FIELDS.map(function (f) { return f.label + "(" + f.unit + ")"; })));
      if (!labC.length) push("還沒有檢驗紀錄");
      labC.forEach(function (r) {
        push.apply(null, [r.key].concat(r.cells.map(function (c) { return c.out ? c.text + "*" : c.text; })));
      });
      if (labC.length) {
        push("");
        push("[檢驗前 30 天（事實）]"); push("檢驗日", "有紀錄天數", "平均熱量", "蛋白質", "碳水", "糖", "體重變化", "運動分鐘");
        labC.forEach(function (r) {
          var w = r.w;
          push(r.key, w.n + " 天", w.kcal == null ? "-" : fmt(w.kcal) + " kcal",
            w.p == null ? "-" : fmt(w.p, 0) + " g", w.c == null ? "-" : fmt(w.c, 0) + " g",
            w.s == null ? "-" : fmt(w.s, 0) + " g",
            (w.wFrom == null ? "-" : fmt(w.wFrom, 1) + " → " + fmt(w.wTo, 1) + " kg"),
            fmt(w.actMin) + " 分鐘");
        });
      }
      push("");
      push("[跟上期比]"); push("項目", "本期", "上期");
      push("期間總計(kcal)", fmt(periodKcal), fmt(prevKcal));
      push("有紀錄天數", curDays, prevDays);
      push("平均每日(kcal)", fmt(avgCur), fmt(avgPrev));
      push("外食熱量(kcal)", fmt(outKcal), fmt(prevOut));
      push("蛋白質日均(g)", fmt(sumNutrient(inRange, "p") / (curDays || 1), 0),
        fmt(sumNutrient(prevIn, "p") / (prevDays || 1), 0));
      push("備註", prevKcal ? verdictSentence() : "上一期沒有紀錄，無法比較");
      push("");
      push("[三大營養素：平均每日]"); push("項目", "攝取", "目標");
      push("蛋白質(g)", fmt(sumP / (n || 1), 0), fmt(state.goals.protein));
      push("脂肪(g)", fmt(sumF / (n || 1), 0), fmt(state.goals.fat));
      push("糖(g，僅有糖資料的品項)", fmt(sumSug / (sugLogged || 1), 0), SUGAR_GOAL + " (參考線)");
      push("碳水化合物(g)", fmt(sumC / (n || 1), 0), fmt(state.goals.carb));
      push("");
      push("[吃最多]"); push("名次", "品項", "次數", "每次平均(kcal)", "總熱量(kcal)", "占比%", "外食");
      topEat.forEach(function (it, i) {
        push(i + 1, it.name, it.count, fmt(it.kcal / it.count),
          fmt(it.kcal), fmt(periodKcal ? it.kcal / periodKcal * 100 : 0, 0),
          it.out ? "是" : "否");
      });
      push("外食占比", fmt(outPct, 0) + "%");
      push("");
      push("[餐別分布]"); push("餐別", "熱量(kcal)", "占比%");
      MEALS.forEach(function (m) {
        var v = byMealK[m.k] || 0;
        push(m.label, fmt(v), fmt(periodKcal ? v / periodKcal * 100 : 0, 0));
      });
      push("");
      push("[每日]"); push("日期", "星期", "熱量(kcal)", "蛋白質(g)", "脂肪(g)", "碳水(g)", "喝水(ml)", "體重(kg)", "事後補記");
      days.forEach(function (d) {
        var kg = weightOf(d.key);
        push(d.key, "週" + d.wd, fmt(d.kcal), fmt(d.protein, 1), fmt(d.fat, 1), fmt(d.carb, 1),
          fmt(waterOf(d.key)), kg ? fmt(kg, 1) : "", bfDayC[d.key] ? "是" : "");
      });
      return "\ufeff" + L.join("\r\n") + "\r\n";
    }

    if ($("#report-csv")) {
      $("#report-csv").addEventListener("click", function () {
        var csv = buildReportCsv();
        var name = "diet-report-" + (month
          ? range.start.getFullYear() + "-" + String(range.start.getMonth() + 1).padStart(2, "0")
          : keyOf(range.start) + "_week") + ".csv";
        if (window.self !== window.top) { showTextDialog("報表 CSV", csv, name); return; }
        try {
          var blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
          var url = URL.createObjectURL(blob);
          var a = document.createElement("a");
          a.href = url; a.download = name;
          document.body.appendChild(a); a.click();
          setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1500);
          toast("已匯出 " + name);
        } catch (err) {
          showTextDialog("報表 CSV", csv, name);
        }
      });
    }
    if ($("#report-print")) {
      $("#report-print").addEventListener("click", function () {
        if (!inRange.length) { toast("這期還沒有紀錄，先記幾天再印"); return; }
        window.print();
      });
    }
    if (state.autoPrint) {
      state.autoPrint = false;
      if (inRange.length) setTimeout(function () { window.print(); }, 320);
      else toast("這期還沒有紀錄，先記幾天再印");
    }

    function signed(v, dp) {
      if (!isFinite(v) || Math.abs(v) < 0.5) return "±0";
      return (v > 0 ? "+" : "−") + fmt(Math.abs(v), dp || 0);
    }
    // 一句話講完「這段跟上一段差在哪」
    function verdictSentence() {
      var pctAll = prevKcal ? kDiff / prevKcal * 100 : 0;
      if (Math.abs(kDiff) < 60) {
        return "跟上一段幾乎一樣（差 " + fmt(Math.abs(kDiff)) + " kcal）。";
      }
      var txt = "這段" + (kDiff > 0 ? "多" : "少") + "了 " + fmt(Math.abs(kDiff)) +
        " kcal（" + (kDiff > 0 ? "+" : "−") + fmt(Math.abs(pctAll), 0) + "%）";
      if (mealDiff && mealDiff.d > 0) {
        txt += "，主要在" + mealDiff.label + "（+" + fmt(mealDiff.d) + " kcal）";
      }
      if (itemDiff && itemDiff.d > 0) {
        txt += "，其中「" + itemDiff.name + "」多了 " + fmt(itemDiff.d) + " kcal";
      }
      return txt + "。";
    }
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
      var tw = Number(state.profile.targetWeight) || null;
      if (tw) kgs = kgs.concat([tw]);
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
        (weightMA.length >= 3
          ? '<polyline points="' + weightMA.map(function (p) {
              return x(p.i).toFixed(1) + "," + y(p.kg).toFixed(1);
            }).join(" ") + '" fill="none" stroke="#8fa6bb" stroke-width="1.6" ' +
            'stroke-dasharray="5 3" stroke-linejoin="round" stroke-linecap="round"></polyline>'
          : "") +
        dots +
        (tw
          ? '<line x1="' + padX + '" y1="' + y(tw).toFixed(1) + '" x2="' + (W - padX) + '" y2="' + y(tw).toFixed(1) +
              '" stroke="#b06fc9" stroke-width="1.2" stroke-dasharray="4 3" opacity="0.75"></line>' +
            '<text x="' + (W - padX - 2) + '" y="' + (y(tw) - 4).toFixed(1) + '" font-size="8.5" fill="#8a5fa0" text-anchor="end">目標 ' +
              fmt(tw, 1) + "</text>"
          : "") +
        '<text x="' + padX + '" y="11" font-size="9" fill="#6b7873">' + fmt(hi, 1) + "</text>" +
        '<text x="' + padX + '" y="' + (H - 3) + '" font-size="9" fill="#6b7873">' + fmt(lo, 1) + "</text>" +
        '<text x="' + (W - padX) + '" y="' + (H - 3) + '" font-size="9" fill="#6b7873" text-anchor="end">' +
          last.key.slice(5).replace("-", "/") + "</text>" +
      "</svg>";
    }
    // 預期 vs 實際的一句話結論（圖卡與列印報表共用）
    function compareVerdict() {
      var verdict = "", vColor = "var(--text)";
      if (wDelta === null || n < 3 || weightPts.length < 3) {
        verdict = "資料還不夠：這段至少要有 3 筆體重、3 天飲食紀錄，才對得起來（目前 " +
          weightPts.length + " 筆體重、" + n + " 天紀錄）。";
      } else if (Math.abs(expectedKg) < 0.15) {
        verdict = "這段累計的能量差很小（" + fmt(Math.abs(defSum)) + " kcal ≈ " + fmt(Math.abs(expectedKg), 2) +
          " kg），體重本來就不該明顯動，對得上。";
      } else if (Math.abs(wDelta - expectedKg) <= Math.max(0.3, Math.abs(expectedKg) * 0.4)) {
        verdict = "對得上：預期 " + (expectedKg < 0 ? "−" : "＋") + fmt(Math.abs(expectedKg), 2) + " kg、實際 " +
          (wDelta < 0 ? "−" : "＋") + fmt(Math.abs(wDelta), 2) + " kg。赤字是真的在作用。";
        vColor = "var(--accent)";
      } else if (Math.abs(wDelta) < Math.abs(expectedKg)) {
        verdict = "實際掉得比預期少（預期 " + (expectedKg < 0 ? "−" : "＋") + fmt(Math.abs(expectedKg), 2) +
          " kg、實際 " + (wDelta < 0 ? "−" : "＋") + fmt(Math.abs(wDelta), 2) +
          " kg）：常見原因是漏記（赤字被高估，實際吃比記的多），或 TDEE 沒那麼高。先看身體資料那張熱量校準。";
        vColor = "var(--kcal)";
      } else {
        verdict = "實際掉得比預期多（預期 " + (expectedKg < 0 ? "−" : "＋") + fmt(Math.abs(expectedKg), 2) +
          " kg、實際 " + (wDelta < 0 ? "−" : "＋") + fmt(Math.abs(wDelta), 2) +
          " kg）：可能這段活動量比設定的高，或減重初期先掉水分。持續兩三週還這樣，就把活動量往上調一級。";
      }
      return { text: verdict, color: vColor };
    }

    // 體重 × 熱量對照卡：同一張圖看「吃了多少」與「體重怎麼走」，再算「應該掉多少」
    function bigNum(v) {
      return String(Math.round(Math.abs(v))).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    }
    function chartCard() {
      if (!weightPts.length && !loggedDays.length) {
        return '<div class="card"><p class="card-title">體重 × 熱量對照</p>' +
          '<p class="card-sub">這段期間還沒有紀錄。開始記飲食、量體重之後，這裡會把兩條線放一起，' +
          '看熱量赤字有沒有真的反映在體重上。</p></div>';
      }
      var head = '<p class="card-title">體重 × 熱量對照</p>' +
        '<p class="card-sub">綠柱＝每日熱量（橘＝超過目標 10%）、紫線＝體重（右軸）、灰虛線＝7 日移動平均、綠虛線＝每日目標。</p>';
      var body = compareSvg() +
        '<p class="goal-line-note">左軸 kcal、右軸 kg（' + fmt(goal) + ' kcal 是每日目標）</p>';

      var rowHtml = function (k, v) {
        return '<div class="field"><span>' + k + '</span><span style="font-weight:600">' + v + "</span></div>";
      };
      if (!tdeeNow) {
        return '<div class="card">' + head + body +
          '<p class="small" style="margin:10px 0 0;line-height:1.6">要算「應該掉多少」需要 TDEE：' +
          '先到「設定 → 身體資料」填年齡、身高、體重。</p></div>';
      }
      var out = rowHtml("有紀錄的天數", n + " / " + days.length + " 天");
      out += rowHtml("平均每日攝取", n ? fmt(avgIntake) + " kcal" : "—");
      out += rowHtml("對比 TDEE", fmt(tdeeNow) + " kcal／日");
      if (n) {
        out += rowHtml("累計" + (defSum < 0 ? "赤字" : "盈餘"), bigNum(defSum) + " kcal" +
          "（" + (defSum < 0 ? "−" : "＋") + fmt(Math.abs(avgIntake - tdeeNow)) + "／日 × " + n + " 天）");
        out += rowHtml("換成體重（預期）", (expectedKg < 0 ? "−" : "＋") + fmt(Math.abs(expectedKg), 2) + " kg");
      }
      if (n) {
        out += rowHtml("超過目標 20% 的天數", over20
          ? '<span style="color:#c2521f;font-weight:600">' + over20 + " 天</span>（多吃的 " + fmt(sumOver20) + " kcal ≈ +" +
            fmt(sumOver20 / 7700, 2) + " kg）"
          : '<span style="color:var(--accent);font-weight:600">0 天</span>');
      }
      out += rowHtml("實際變化", wDelta === null ? "—（這段只有 1 筆體重）"
        : (wDelta > 0 ? "＋" : wDelta < 0 ? "−" : "±") + fmt(Math.abs(wDelta), 2) + " kg");

      var vd = compareVerdict();
      var verdict = vd.text, vColor = vd.color;
      return '<div class="card">' + head + body + out +
        '<p class="verdict" style="color:' + vColor + '">' + esc(verdict) + "</p>" +
        '<p class="tiny" style="margin:8px 0 0;line-height:1.5;color:#6b7873">' +
          "「預期」只算有紀錄的日子（漏記的日子沒算進去），所以赤字是下限；7700 kcal ≈ 1 kg 是估算值。</p>" +
      "</div>";
    }

    // 雙軸圖：熱量用柱（左軸）、體重用線（右軸）
    function compareSvg() {
      var W = 320, H = 136, padX = 18, padY = 18;
      var maxK = Math.max(goal * 1.05, Math.max.apply(null, days.map(function (d) { return d.kcal; })), 1);
      var kgs = weightPts.map(function (p) { return p.kg; });
      var lo = 0, hi = 0;
      if (kgs.length) {
        lo = Math.min.apply(null, kgs); hi = Math.max.apply(null, kgs);
        if (hi - lo < 1) { lo = lo - 0.5; hi = hi + 0.5; }
      }
      var step = (W - 2 * padX) / Math.max(1, days.length);
      var barW = Math.max(2, step * 0.6);
      var baseY = H - padY;
      var kH = function (v) { return Math.max(0, v / maxK * (H - 2 * padY)); };
      var wy = function (kg) { return baseY - (kg - lo) / Math.max(0.1, hi - lo) * (H - 2 * padY); };
      var cx = function (i) { return padX + (i + 0.5) * step; };
      var bars = days.map(function (d, i) {
        if (!d.kcal) return "";
        var h = Math.max(2, kH(d.kcal));
        var over = d.kcal > goal * 1.1;
        var lab = month ? (Number(d.label) % 5 === 0 || Number(d.label) === 1) : true;
        return '<rect x="' + (cx(i) - barW / 2).toFixed(1) + '" y="' + (baseY - h).toFixed(1) +
          '" width="' + barW.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="1.5" fill="' +
          (over ? "#d98324" : "#0f7b5f") + '" opacity="0.28"></rect>' +
          (lab ? '<text x="' + cx(i).toFixed(1) + '" y="' + (H - 4) + '" font-size="8" fill="#8b9691" text-anchor="middle">' +
            esc(d.label) + "</text>" : "");
      }).join("");
      var wline = "", wdots = "";
      if (weightPts.length) {
        wline = '<polyline points="' + weightPts.map(function (p) {
          return cx(p.i).toFixed(1) + "," + wy(p.kg).toFixed(1);
        }).join(" ") + '" fill="none" stroke="#b06fc9" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"></polyline>';
        wdots = weightPts.map(function (p) {
          return '<circle cx="' + cx(p.i).toFixed(1) + '" cy="' + wy(p.kg).toFixed(1) + '" r="2.8" fill="#b06fc9"></circle>';
        }).join("");
      }
      var ma = weightMA.length >= 3
        ? '<polyline points="' + weightMA.map(function (p) {
            return cx(p.i).toFixed(1) + "," + wy(p.kg).toFixed(1);
          }).join(" ") + '" fill="none" stroke="#8fa6bb" stroke-width="1.5" stroke-dasharray="5 3" ' +
          'stroke-linejoin="round" stroke-linecap="round"></polyline>'
        : "";
      return '<svg class="wchart dchart" viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none" role="img" ' +
        'aria-label="體重與熱量對照圖">' +
        '<line x1="' + padX + '" y1="' + baseY + '" x2="' + (W - padX) + '" y2="' + baseY +
          '" stroke="#e6ece8" stroke-width="1"></line>' +
        '<line x1="' + padX + '" y1="' + (baseY - kH(goal)).toFixed(1) + '" x2="' + (W - padX) + '" y2="' +
          (baseY - kH(goal)).toFixed(1) + '" stroke="#0f7b5f" stroke-width="1" stroke-dasharray="4 3" opacity="0.55"></line>' +
        bars + ma + wline + wdots +
        '<text x="' + padX + '" y="11" font-size="8.5" fill="#6b7873">' + fmt(maxK) + " kcal</text>" +
        (kgs.length
          ? '<text x="' + (W - padX) + '" y="11" font-size="8.5" fill="#8a5fa0" text-anchor="end">' +
              fmt(hi, 1) + "–" + fmt(lo, 1) + " kg</text>"
          : "") +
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

    Array.prototype.forEach.call(document.querySelectorAll(".re-btn"), function (btn) {
      btn.addEventListener("click", function () {
        var src = lastEat[Number(btn.getAttribute("data-re"))];
        if (!src) return;
        var copy = {};
        Object.keys(src).forEach(function (k) { copy[k] = src[k]; });
        copy.date = todayKey();
        copy.ts = Date.now();
        state.entries.push(copy);
        saveEntries();
        toast("已加入今日：" + src.name);
        render();
      });
    });

    $("#period-seg").addEventListener("click", function (e) {
      var b = e.target.closest("button[data-period]");
      if (!b) return;
      st.period = b.getAttribute("data-period");
      st.offset = 0;
      saveStatsPos();
      render();
    });
    if ($("#back-now")) $("#back-now").addEventListener("click", function () { st.offset = 0; saveStatsPos(); render(); });
    $("#prev-period").addEventListener("click", function () { st.offset--; saveStatsPos(); render(); });
    $("#next-period").addEventListener("click", function () {
      if (st.offset >= 0) return;
      st.offset++; saveStatsPos(); render();
    });
  }

  // ---------------------------------------------------------------- 一週菜單（依目標自動排）
  // 從內建料理挑組合出「三餐＋點心」，讓總熱量與蛋白質盡量貼近目標。
  // 只挑三大營養素齊全的品項（手搖飲沒有 P/F/C，排進來會讓蛋白質算不準），
  // 一週內同一道最多出現 2 次、同一天不重複。
  var PLAN_KEY = "diet.plan.v1";
  var PLAN_MEALS = ["breakfast", "lunch", "dinner", "snack"];
  var PLAN_SPLIT = { breakfast: 0.25, lunch: 0.33, dinner: 0.28, snack: 0.14 };
  var PLAN_CATS = {
    breakfast: ["早餐", "麵食點心"],
    main: ["飯類", "麵類", "連鎖品牌", "小吃"],
    side: ["配菜", "湯品"],
    drink: ["飲料"],
    snack: ["飲料", "小吃", "麵食點心"],
    protein: ["配菜", "飲料", "湯品"]
  };

  // v135：一週菜單先問「這週想怎麼吃」——同一組營養目標，三種排法差很多
  var PLAN_MODES = {
    easy: { label: "省事", tip: "一餐一道：便當、麵、連鎖品牌，不用想配菜", maxUse: 3 },
    balance: { label: "均衡", tip: "主餐＋一道菜或湯，熱量對到目標", maxUse: 2 },
    tasty: { label: "想吃好", tip: "主餐＋配菜＋湯或飲料，蛋白質優先", maxUse: 1 }
  };
  function planMode() {
    var m = state.plan && state.plan.mode;
    return PLAN_MODES[m] ? m : "balance";
  }

  function loadPlan() {
    try {
      var p = JSON.parse(localStorage.getItem(PLAN_KEY) || "null");
      state.plan = p && Array.isArray(p.days) ? p : null;
    } catch (e) { state.plan = null; }
  }
  function savePlan() {
    try { localStorage.setItem(PLAN_KEY, JSON.stringify(state.plan)); } catch (e) {}
  }
  // v138：記住「以後這餐排它」按過哪幾道 → 排菜單時優先排你真正會吃的
  var PLANFIT_KEY = "diet.planfit.v1";
  function loadPlanFit() {
    try {
      var o = JSON.parse(localStorage.getItem(PLANFIT_KEY) || "null");
      state.planFit = o && typeof o === "object" ? o : {};
    } catch (e) { state.planFit = {}; }
  }
  function savePlanFit() {
    try { localStorage.setItem(PLANFIT_KEY, JSON.stringify(state.planFit || {})); } catch (e) {}
  }
  function bumpPlanFit(meal, ids) {
    if (!meal || !ids || !ids.length) return;
    state.planFit = state.planFit || {};
    var m = state.planFit[meal] || (state.planFit[meal] = {});
    ids.forEach(function (n) {
      n = Number(n);
      if (!isFinite(n) || !dishByNumId(n)) return;
      m[n] = (m[n] || 0) + 1;
    });
    savePlanFit();
  }
  // 這一餐的偏好清單（次數多的在前），只留還在資料庫裡的
  function planFitList(meal) {
    var m = (state.planFit || {})[meal] || {};
    return Object.keys(m).map(function (k) {
      return { id: Number(k), n: Number(m[k]) || 0, dish: dishByNumId(Number(k)) };
    }).filter(function (x) { return x.dish && x.n > 0; })
      .sort(function (a, b) { return b.n - a.n || b.dish.kcal - a.dish.kcal; });
  }
  // v139：可以手動「固定排」某道，也可以把吃膩的清掉
  var LIGHTEN_KEY = "diet.lighten.v1";   // 收尾卡按過「明天早餐換清爽一點」的紀錄 {todayDate:{meal,from,name,removed}}
  function loadLighten() {
    try { var v = JSON.parse(localStorage.getItem(LIGHTEN_KEY)); return v && typeof v === "object" ? v : {}; }
    catch (e) { return {}; }
  }
  function saveLighten(v) { try { localStorage.setItem(LIGHTEN_KEY, JSON.stringify(v)); } catch (e) {} }
  var PLANPIN_KEY = "diet.planpin.v1";
  function loadPlanPin() {
    try {
      var o = JSON.parse(localStorage.getItem(PLANPIN_KEY) || "null");
      state.planPin = o && typeof o === "object" ? o : {};
    } catch (e) { state.planPin = {}; }
  }
  function savePlanPin() {
    try { localStorage.setItem(PLANPIN_KEY, JSON.stringify(state.planPin || {})); } catch (e) {}
  }
  function planPinList(meal) {
    var m = (state.planPin || {})[meal] || {};
    return Object.keys(m).map(function (k) { return { id: Number(k), dish: dishByNumId(Number(k)) }; })
      .filter(function (x) { return !!x.dish; });
  }
  function isPinned(meal, id) {
    var m = (state.planPin || {})[meal] || {};
    return !!m[Number(id)];
  }
  function togglePin(meal, id) {
    state.planPin = state.planPin || {};
    var m = state.planPin[meal] || (state.planPin[meal] = {});
    id = Number(id);
    if (m[id]) delete m[id]; else m[id] = 1;
    savePlanPin();
    return !!m[id];
  }
  function forgetFit(meal, id) {
    var m = (state.planFit || {})[meal] || {};
    delete m[Number(id)];
    state.planFit[meal] = m;
    savePlanFit();
    var p = (state.planPin || {})[meal] || {};
    if (p[Number(id)]) { delete p[Number(id)]; state.planPin[meal] = p; savePlanPin(); }
  }
  // 管理區：各餐別累積的菜、次數，可固定排／刪掉
  function planManageHtml() {
    var any = false;
    var blocks = PLAN_MEALS.map(function (m) {
      var fits = planFitList(m);
      var pins = planPinList(m);
      // 只有固定、沒有次數的也列出來
      var rows = fits.slice();
      pins.forEach(function (p) {
        if (!rows.some(function (x) { return x.id === p.id; })) rows.push({ id: p.id, n: 0, dish: p.dish });
      });
      if (!rows.length) return "";
      any = true;
      return '<div class="pfm-g">' +
        '<p class="pfm-h">' + esc(mealLabel(m)) + "</p>" +
        rows.map(function (x) {
          var pin = isPinned(m, x.id);
          return '<div class="pfm-row">' +
            '<span class="pfm-n">' + esc(x.dish.name) +
              (pin ? ' <span class="pfm-tag">固定</span>' : "") + "</span>" +
            '<span class="pfm-c">' + (x.n ? "× " + x.n : "—") + "</span>" +
            '<span class="pfm-acts">' +
              '<button class="pfm-btn' + (pin ? " on" : "") + '" data-pfpin="' + m + "|" + x.id + '">' +
                (pin ? "取消固定" : "固定排") + "</button>" +
              '<button class="pfm-btn del" data-pfdel="' + m + "|" + x.id + '">刪掉</button>' +
            "</span>" +
          "</div>";
        }).join("") +
      "</div>";
    }).join("");
    if (!any) {
      return '<div class="pfm">' +
        '<p class="small" style="margin:0">還沒有記到任何一道。在統計頁「照菜單吃」按幾次「以後這餐排它」，或直接在菜單的某一餐按「＋」記過，這裡就會出現。</p>' +
      "</div>";
    }
    return '<div class="pfm">' + blocks +
      '<p class="pfm-tip">「固定排」＝這一餐每次重排都排它（仍受一週最多 ' +
      PLAN_MODES[planMode()].maxUse + " 次的限制）；「刪掉」＝以後不再優先排。</p></div>";
  }
  function planFitNote() {
    var parts = [];
    ["breakfast", "lunch", "dinner", "snack"].forEach(function (m) {
      var list = planFitList(m);
      if (!list.length) return;
      parts.push(mealLabel(m) + " " + list.slice(0, 2).map(function (x) { return x.dish.name; }).join("、"));
    });
    var line = parts.length
      ? '你按過「以後這餐排它」，這幾道排菜單時會優先：' + esc(parts.join("；"))
      : "還沒記到偏好；按過「以後這餐排它」之後，這裡會記住你真正會吃的那幾道。";
    var pins = PLAN_MEALS.map(function (m) { return planPinList(m); })
      .filter(function (a) { return a.length; })
      .map(function (a) { return a.map(function (x) { return x.dish.name; }).join("、"); });
    var pinLine = pins.length ? '<br>已固定排：' + esc(pins.join("；")) : "";
    return '<p class="small" style="margin-top:8px">' + line + pinLine +
      '<button class="mini-btn" id="pf-manage-toggle" style="margin-left:6px">' +
      (state.planManage ? "收起" : "管理") + "</button></p>" +
      (state.planManage ? planManageHtml() : "");
  }
  // 目標：有身體資料就吃它算出來的（含目標體重、實測校正），否則用設定頁的每日目標
  // 用「設定頁每日目標」當基準，因為今日頁、統計頁都是跟它比；
  // 身體資料算出來的不一樣時，另外標在卡片上並給一鍵套用，避免兩邊數字打架。
  function planTargets() {
    var gk = state.goals.kcal || 2000, gp = state.goals.protein || 100;
    var out = { kcal: gk, pro: gp, src: "設定頁每日目標", alt: null };
    var st = bodyStats();
    if (st) {
      var tk = Math.round(st.target / 10) * 10, tp = Math.round(st.proG);
      if (Math.abs(tk - gk) >= 20 || Math.abs(tp - gp) >= 5) out.alt = { kcal: tk, pro: tp };
    }
    return out;
  }
  function planPool(cats) {
    return allDishes().filter(function (d) {
      return cats.indexOf(d.cat) > -1 && Number(d.kcal) > 0 && d.p !== null && d.p !== undefined &&
        d.f !== null && d.c !== null && Number(d.grams) > 0;
    });
  }
  // 挑一道：熱量貼近預算、蛋白質密度高的優先，前 6 名隨機取一個（所以「重新排」會換菜）
  function pickPlanDish(pool, budget, used, weekCount, preferPro, maxUse, meal) {
    var lim = maxUse || 2;
    var cands = pool.filter(function (d) {
      return !used[d.numId] && (weekCount[d.numId] || 0) < lim;
    });
    if (!cands.length) cands = pool.filter(function (d) { return !used[d.numId]; });
    if (!cands.length) return null;
    var fit = cands.filter(function (d) { return d.kcal >= budget * 0.45 && d.kcal <= budget * 1.6; });
    if (!fit.length) fit = cands.filter(function (d) { return d.kcal <= budget * 2.2; });
    if (!fit.length) fit = cands;
    var score = function (d) {
      var dens = Math.min(1, (Number(d.p) * 4) / Math.max(1, d.kcal)) / 0.45;
      return Math.abs(d.kcal - budget) / Math.max(1, budget) - (preferPro ? 1.1 : 0.4) * dens;
    };
    // 手動「固定排」的那道：這一餐就排它（仍受一週次數上限管制）
    if (meal) {
      var pins = planPinList(meal);
      for (var pi = 0; pi < pins.length; pi++) {
        var pd = pool.filter(function (y) { return y.numId === pins[pi].id; })[0];
        if (pd && !used[pd.numId] && (weekCount[pd.numId] || 0) < lim) return pd;
      }
    }
    // 你按過「以後這餐排它」的那幾道：這一餐有 70% 的機率直接排它（保留 30% 讓菜色有變化）
    if (meal) {
      var aff = planFitList(meal);
      if (aff.length) {
        var hit = [];
        aff.forEach(function (x) {
          var d = fit.filter(function (y) { return y.numId === x.id; })[0];
          if (d) hit.push({ d: d, n: x.n });
        });
        if (hit.length && Math.random() < 0.7) return hit[0].d;
      }
    }
    var top = fit.slice().sort(function (a, b) { return score(a) - score(b); }).slice(0, 6);
    return top[Math.floor(Math.random() * top.length)];
  }
  function planTotals(items) {
    var t = { kcal: 0, p: 0, f: 0, c: 0 };
    items.forEach(function (it) {
      var d = dishByNumId(it.dishId);
      if (!d) return;
      t.kcal += Number(d.kcal) || 0;
      t.p += Number(d.p) || 0;
      t.f += Number(d.f) || 0;
      t.c += Number(d.c) || 0;
    });
    return t;
  }
  function buildPlanDay(tg, weekCount, mode) {
    mode = mode || planMode();
    var items = [], used = {};
    var add = function (d, meal) {
      if (!d) return;
      used[d.numId] = 1;
      weekCount[d.numId] = (weekCount[d.numId] || 0) + 1;
      items.push({ dishId: d.numId, meal: meal });
    };
    var main = planPool(PLAN_CATS.main), side = planPool(PLAN_CATS.side),
        drink = planPool(PLAN_CATS.drink), bf = planPool(PLAN_CATS.breakfast),
        snack = planPool(PLAN_CATS.snack);

    var maxUse = PLAN_MODES[mode].maxUse;
    var bfDrink = drink.filter(function (d) { return /(豆漿|米漿|鮮奶|奶茶|咖啡|紅茶|綠茶|優酪乳)/.test(d.name); });
    if (mode === "easy") {
      // 省事：一餐一道。早餐挑「早餐店或連鎖」的一份主食，午晚餐挑整份的飯麵便當
      var quickBf = planPool(["早餐", "麵食點心", "連鎖品牌"]);
      add(pickPlanDish(quickBf, tg.kcal * PLAN_SPLIT.breakfast * 0.95, used, weekCount, false, maxUse, "breakfast"), "breakfast");
      var quickMain = planPool(["連鎖品牌", "小吃", "飯類", "麵類"]);
      var whole = quickMain.filter(function (d) { return Number(d.kcal) >= 380; });
      ["lunch", "dinner"].forEach(function (meal) {
        add(pickPlanDish(whole.length ? whole : quickMain, tg.kcal * PLAN_SPLIT[meal] * 1.05, used, weekCount, true, maxUse, meal), meal);
      });
      add(pickPlanDish(snack, tg.kcal * PLAN_SPLIT.snack * 0.8, used, weekCount, false, maxUse), "snack");
    } else {
      // 早餐：主體（蛋餅／吐司／饅頭）＋早餐會喝的飲料（手搖果汁不算早餐）
      add(pickPlanDish(bf, tg.kcal * PLAN_SPLIT.breakfast * 0.8, used, weekCount, false, maxUse, "breakfast"), "breakfast");
      add(pickPlanDish(bfDrink.length ? bfDrink : drink, tg.kcal * 0.08, used, weekCount, false, maxUse, "breakfast"), "breakfast");
      // 午餐／晚餐：主餐＋配菜或湯；「想吃好」再多一道湯或飲料
      var soup = planPool(["湯品"]);
      // 「想吃好」要裝得下三道：主餐的預算縮小，才排得進配菜與湯，熱量仍然守得住
      ["lunch", "dinner"].forEach(function (meal) {
        var tasty = mode === "tasty";
        add(pickPlanDish(main, tg.kcal * PLAN_SPLIT[meal] * (tasty ? 0.6 : 0.85), used, weekCount, true, maxUse, meal), meal);
        if (tasty) {
          // 一道菜（配菜優先，不足才退側菜）＋一道湯或飲料，避免兩碗湯配一份主餐
          var veg = planPool(["配菜"]);
          add(pickPlanDish(veg.length ? veg : side, tg.kcal * PLAN_SPLIT[meal] * 0.26,
            used, weekCount, false, maxUse), meal);
          add(pickPlanDish(soup.length ? soup : side, tg.kcal * PLAN_SPLIT[meal] * 0.15,
            used, weekCount, false, maxUse), meal);
        } else {
          add(pickPlanDish(side, tg.kcal * PLAN_SPLIT[meal] * 0.3, used, weekCount, false, maxUse), meal);
        }
      });
      add(pickPlanDish(snack, tg.kcal * PLAN_SPLIT.snack * 0.8, used, weekCount, false, maxUse), "snack");
    }

    // 收尾：蛋白質不夠 → 補高蛋白配菜／無糖豆漿；熱量還差很多 → 補點心
    var guard = 0;
    while (guard < 4) {
      guard++;
      var t = planTotals(items);
      var room = tg.kcal * 1.08 - t.kcal;
      // 蛋白質不足時，就算熱量已經到頂也允許再補一份「小份高蛋白」（最多到目標 +12%）
      if (t.p < tg.pro * 0.92) {
        var room2 = Math.max(tg.kcal * 1.12 - t.kcal, 220);
        var hiPro = planPool(PLAN_CATS.protein).filter(function (d) { return Number(d.p) >= 10; });
        var pickP = pickPlanDish(hiPro, Math.min(room2, 380), used, weekCount, true);
        if (pickP && pickP.kcal <= room2) { add(pickP, "snack"); continue; }
      }
      if (t.kcal < tg.kcal * 0.9 && room > 100) {
        var pickK = pickPlanDish(planPool(PLAN_CATS.snack).filter(function (d) { return d.kcal >= 100; }),
          Math.min(room, tg.kcal * 0.15), used, weekCount, false);
        if (pickK) { add(pickK, "snack"); continue; }
      }
      break;
    }
    // 超標太多 → 從點心、配菜下手砍（不動主餐）；砍了蛋白質會掉太多就不砍
    var guard2 = 0;
    while (guard2 < 3) {
      guard2++;
      var t2 = planTotals(items);
      if (t2.kcal <= tg.kcal * 1.06) break;
      // 砍的順序：點心、配菜、湯、飲料（主餐不動）；「想吃好」多排的那道湯也在這裡被收掉
      var spare = items.filter(function (it) {
        var d = dishByNumId(it.dishId);
        if (!d) return false;
        return it.meal === "snack" || d.cat === "配菜" || d.cat === "湯品" || d.cat === "飲料";
      });
      if (!spare.length) break;
      var worst = spare.map(function (it) { return { it: it, d: dishByNumId(it.dishId) }; })
        .filter(function (x) { return x.d; })
        .sort(function (a, b) { return (b.d.kcal - (b.d.p || 0) * 4) - (a.d.kcal - (a.d.p || 0) * 4); })[0];
      if (!worst) break;
      var after = planTotals(items.filter(function (it) { return it !== worst.it; }));
      if (after.p < tg.pro * 0.9) break;
      items.splice(items.indexOf(worst.it), 1);
    }
    return items;
  }
  // 換餐後重新拉回蛋白質：先補一份小份高蛋白，沒熱量空間就把點心換成高蛋白的
  function rebalanceDay(day, tg) {
    var guard = 0;
    while (guard < 3) {
      guard++;
      var t = planTotals(day.items);
      if (t.p >= tg.pro * 0.9) break;
      var snackIts = day.items.filter(function (it) { return it.meal === "snack"; });
      var used = {};
      day.items.forEach(function (it) { if (snackIts.indexOf(it) < 0) used[it.dishId] = 1; });
      var hiPro = planPool(PLAN_CATS.protein).filter(function (d) { return Number(d.p) >= 10; });
      var room = tg.kcal * 1.08 - t.kcal;
      if (room >= 120) {
        var add = pickPlanDish(hiPro, Math.min(room, 300), used, {}, true);
        if (add && add.kcal <= room) {
          day.items.push({ dishId: add.numId, meal: "snack" });
          continue;
        }
      }
      // 沒空間就用替換：點心換成熱量相近但蛋白質更高的
      if (snackIts.length) {
        var oldK = 0;
        snackIts.forEach(function (it) { var d = dishByNumId(it.dishId); oldK += d ? Number(d.kcal) || 0 : 0; });
        var rep = pickPlanDish(hiPro, Math.max(oldK * 0.9, 150), used, {}, true);
        if (rep && rep.kcal <= oldK + 80) {
          day.items = day.items.filter(function (it) { return snackIts.indexOf(it) < 0; });
          day.items.push({ dishId: rep.numId, meal: "snack" });
          continue;
        }
      }
      break;
    }
    return day;
  }
  function buildWeekPlan() {
    var tg = planTargets();
    var weekCount = {};
    var days = [];
    var mode = planMode();
    for (var i = 0; i < 7; i++) {
      days.push({ date: dateKeyOffset(i), items: buildPlanDay(tg, weekCount, mode) });
    }
    state.plan = { builtAt: Date.now(), mode: mode, kcal: tg.kcal, pro: tg.pro, days: days };
    savePlan();
    return state.plan;
  }
  // 沿用舊菜單的前提：起點是今天、7 天都在、每一筆品項還查得到
  function planFresh() {
    var p = state.plan;
    if (!p || !Array.isArray(p.days) || p.days.length !== 7) return false;
    if (p.days[0].date !== todayKey()) return false;
    return p.days.every(function (d) {
      return Array.isArray(d.items) && d.items.length &&
        d.items.every(function (it) { return !!dishByNumId(it.dishId); });
    });
  }
  function ensurePlan() {
    if (!planFresh()) buildWeekPlan();
    return state.plan;
  }
  function swapPlanMeal(date, meal) {
    var day = (state.plan.days || []).filter(function (d) { return d.date === date; })[0];
    if (!day) return;
    var tg = planTargets();
    var weekCount = {};
    (state.plan.days || []).forEach(function (d) {
      if (d.date === date) return;
      d.items.forEach(function (it) { weekCount[it.dishId] = (weekCount[it.dishId] || 0) + 1; });
    });
    var used = {};
    day.items.forEach(function (it) { used[it.dishId] = 1; });   // 連同原本這道一起排除，按「換」一定換掉
    var pools = {
      breakfast: planPool(PLAN_CATS.breakfast),
      lunch: planPool(PLAN_CATS.main), dinner: planPool(PLAN_CATS.main),
      snack: planPool(PLAN_CATS.snack)
    };
    var budget = tg.kcal * (PLAN_SPLIT[meal] || 0.2) * 0.85;
    var d2 = pickPlanDish(pools[meal], budget, used, weekCount, false);
    if (!d2) { toast("這餐沒別的道可以換了"); return; }
    day.items = day.items.filter(function (it) { return it.meal !== meal; });
    day.items.push({ dishId: d2.numId, meal: meal });
    rebalanceDay(day, tg);
    savePlan();
    return d2;
  }
  // 「以後這餐排它」：把那天那一餐的菜單，換成你實際吃到的那幾道（最多 3 道）
  function fixPlanMeal(date, meal, ids) {
    var day = (state.plan.days || []).filter(function (d) { return d.date === date; })[0];
    if (!day) return null;
    var keep = [];
    String(ids).split(",").forEach(function (x) {
      var n = Number(x);
      if (isFinite(n) && dishByNumId(n) && keep.indexOf(n) < 0) keep.push(n);
    });
    if (!keep.length) return null;
    day.items = day.items.filter(function (it) { return it.meal !== meal; });
    keep.forEach(function (n) { day.items.push({ dishId: n, meal: meal }); });
    savePlan();
    bumpPlanFit(meal, keep);
    return keep.map(function (n) { var d = dishByNumId(n); return d ? d.name : ""; })
      .filter(function (x) { return !!x; });
  }
  // v143：只照菜單記「這一餐」（那一餐還是空的時候用）
  // v144：明天那一餐的菜單在不在
  function tomorrowPlanHas(meal) {
    var d = ((state.plan || {}).days || []).filter(function (x) { return x.date === shiftKey(todayKey(), 1); })[0];
    if (!d) return false;
    return (d.items || []).some(function (it) { return it.meal === meal; });
  }
  // 把「明天那一餐」換清爽一點：先找同類更輕的一道，沒有就少一份（該餐還有別的東西時）
  // 依名稱判斷是不是喝的（分類粒度不夠細時用）
  function isDrinkish(d) {
    if (!d) return false;
    if (d.cat === "飲料" || d.cat === "手搖飲" || d.cat === "咖啡") return true;
    return /茶|咖啡|拿鐵|奶|豆漿|鮮乳|汁|飲|可樂|汽水|湯/.test(String(d.name || ""));
  }

  function lightenPlanMeal(meal) {
    var date = shiftKey(todayKey(), 1);
    var day = ((state.plan || {}).days || []).filter(function (d) { return d.date === date; })[0];
    if (!day) return null;
    var its = (day.items || []).filter(function (it) { return it.meal === meal; });
    if (!its.length) return null;
    var cur = its.map(function (it) { return { it: it, d: dishByNumId(it.dishId) }; })
      .filter(function (x) { return !!x.d; });
    if (!cur.length) return null;
    var big = cur.reduce(function (a, b) { return Number(b.d.kcal) > Number(a.d.kcal) ? b : a; });
    var bigK = Number(big.d.kcal) || 0;
    var bigP = Number(big.d.p) || 0;
    var used = {};
    ((state.plan || {}).days || []).forEach(function (d) {
      if (d.date === date) return;
      (d.items || []).forEach(function (it) { used[it.dishId] = 1; });
    });
    // 候選順序：同分類 → 早餐／麵食點心 → 連鎖品牌／配菜 → 主餐；熱量落在原本的 35–85%
    var relaxP = false;
    var ok = function (d) {
      if (d.numId === big.d.numId) return false;
      if (Number(d.kcal) < bigK * 0.35 || Number(d.kcal) > bigK * 0.85) return false;
      // 換輕但別把蛋白質換掉：原本蛋白質多的那道，替代品至少留 45%
      if (bigP >= 10 && !relaxP && Number(d.p) < bigP * 0.45) return false;
      if (!isDrinkish(big.d) && isDrinkish(d)) return false;              // 別把主食換成飲料
      if (meal === "breakfast" && /糖葫蘆|冰淇淋|蛋糕|布丁|珍珠|奶茶/.test(String(d.name || ""))) return false;
      return true;
    };
    var groups = [];
    if (big.d.cat) groups.push([big.d.cat]);
    groups.push(["早餐", "麵食點心"], ["連鎖品牌", "配菜", "湯品"], PLAN_CATS.main);
    var pool = [];
    var collect = function () {
      var out = [];
      for (var gi = 0; gi < groups.length && !out.length; gi++) {
        var seenG = {};
        out = planPool(groups[gi]).filter(function (d) {
          if (seenG[d.numId]) return false;
          seenG[d.numId] = 1;
          return ok(d);
        });
      }
      return out;
    };
    var pool = collect();
    if (!pool.length && bigP >= 10) { relaxP = true; pool = collect(); }   // 真的沒有同蛋白的，才放寬
    var pick = pool.sort(function (a, b) {
      var da = (Number(a.p) || 0) * 4 / Math.max(1, Number(a.kcal)),
          db = (Number(b.p) || 0) * 4 / Math.max(1, Number(b.kcal));
      var pina = used[a.numId] ? 1 : 0, pinb = used[b.numId] ? 1 : 0;
      return (pina - pinb) + (b.kcal - a.kcal) * 0.0008 + (db - da) * -55;
    })[0];
    if (pick) {
      var from = big.d.name, fromK = bigK;
      big.it.dishId = pick.numId;
      savePlan();
      return { from: from, name: pick.name, kcal: Number(pick.kcal) || 0, fromK: fromK };
    }
    // 沒有剛好的替代：先少一份「喝的」，再不然才少一份最大的
    var drop = cur.filter(function (x) { return isDrinkish(x.d) && Number(x.d.kcal) >= 80; })[0] || big;
    if (its.length < 2) return null;
    day.items = (day.items || []).filter(function (it) { return it !== drop.it; });
    savePlan();
    return { name: drop.d.name, removed: true, kcal: Number(drop.d.kcal) || 0, fromK: Number(drop.d.kcal) || 0 };
  }
  function applyPlanMeal(date, meal) {
    var day = ((state.plan || {}).days || []).filter(function (d) { return d.date === date; })[0];
    if (!day) return 0;
    if (entriesOf(date).some(function (e) { return e.meal === meal; })) { toast("這餐已經有紀錄了"); return 0; }
    var n = 0, k = 0;
    (day.items || []).filter(function (it) { return it.meal === meal; }).forEach(function (it) {
      var d = dishByNumId(it.dishId);
      if (!d) return;
      addDishEntry(d, d.unit === "serving" ? 1 : (Number(d.grams) || 100), meal, date);
      n++; k += Number(d.kcal) || 0;
    });
    if (!n) { toast("這餐的菜單品項找不到"); return 0; }
    render();
    toast("已照菜單記" + mealLabel(meal) + "：" + n + " 樣 · " + fmt(k) + " kcal");
    return n;
  }
  function applyPlanDay(date) {
    var day = (state.plan.days || []).filter(function (d) { return d.date === date; })[0];
    if (!day) return;
    if (entriesOf(date).length) { toast("這天已經有紀錄，先清掉再套用"); return; }
    var n = 0;
    day.items.forEach(function (it) {
      var d = dishByNumId(it.dishId);
      if (!d) return;
      addDishEntry(d, d.unit === "serving" ? 1 : (Number(d.grams) || 100), it.meal, date);
      n++;
    });
    state.day = null;
    toast("已記到 " + date.slice(5).replace("-", "/") + "：" + n + " 筆");
    render();
  }
  // 菜單上一道菜 → 直接記進某一天的某一餐
  function addPlanItem(date, meal, dishId) {
    if (date > todayKey()) { toast("還沒到那天，當天再加比較準"); return; }
    var d = dishByNumId(dishId);
    if (!d) { toast("這道菜已經不在資料裡"); return; }
    var dup = entriesOf(date).some(function (e) {
      return e.dish && Number(e.id) === Number(d.numId) && e.meal === meal;
    });
    if (dup) { toast("這一餐已經有「" + d.name + "」了"); return; }
    addDishEntry(d, d.unit === "serving" ? 1 : (Number(d.grams) || 100), meal, date);
    render();
    toast("已加入 " + dayLabel(date) + " " + mealLabel(meal) + "：" + d.name + " · " + fmt(d.kcal) + " kcal");
  }

  function renderPlan() {
    if (!state.dishes.length) {
      view.innerHTML = '<div class="empty"><b>正在載入料理資料…</b></div>';
      return;
    }
    var plan = ensurePlan();
    var tg = planTargets();
    view.innerHTML =
      '<div class="card">' +
        '<p class="card-title">一週菜單</p>' +
        '<p class="card-sub">依你的' + esc(tg.src) + "排：每天 " + fmt(tg.kcal) + " kcal、蛋白質 " + fmt(tg.pro) +
          " g。一週內同一道最多出現 " + PLAN_MODES[planMode()].maxUse + " 次。</p>" +
        '<div class="plan-mode pick-row" style="margin-top:10px">' +
          Object.keys(PLAN_MODES).map(function (k) {
            return '<button class="chip' + (planMode() === k ? " on" : "") + '" data-planmode="' + k +
              '" aria-pressed="' + (planMode() === k) + '">' + PLAN_MODES[k].label + "</button>";
          }).join("") +
        "</div>" +
        '<p class="small plan-mode-tip">' + esc(PLAN_MODES[planMode()].tip) + "。換一種排法會重排整週。</p>" +
        (tg.alt
          ? '<p class="small" style="margin:6px 0 0;padding:8px 10px;background:#f4f8f6;border-radius:10px">身體資料算出來是 ' +
            fmt(tg.alt.kcal) + " kcal／蛋白 " + fmt(tg.alt.pro) + " g。" +
            '<button class="mini-btn" id="plan-usebody" style="margin-left:6px">改用這組</button></p>'
          : "") +
        '<div style="display:flex;gap:8px;margin-top:10px">' +
          '<button class="btn" id="plan-regen" style="flex:1">重新排一週</button>' +
          '<button class="btn secondary" id="plan-today" style="flex:1">記今天的菜單</button>' +
        "</div>" +
        '<p class="small" style="margin-top:8px">排完可以逐餐按「換」，或直接記到某一天；已紀錄的日子不會被覆蓋。</p>' +
        planFitNote() +
      "</div>" +
      plan.days.map(function (day, idx) {
        var t = planTotals(day.items);
        var dk = t.kcal - tg.kcal, dp = t.p - tg.pro;
        var rec = entriesOf(day.date).length;
        return '<div class="card">' +
          '<div class="plan-day-hd">' +
            '<p class="card-title" style="margin:0">' + esc(dayLabel(day.date)) +
              (idx === 0 ? ' <span class="badge ok">今天</span>' : idx === 1 ? ' <span class="badge ok">明天</span>' : "") +
            "</p>" +
            '<span class="small">' + fmt(t.kcal) + " kcal</span>" +
          "</div>" +
          PLAN_MEALS.map(function (m) {
            var its = day.items.filter(function (it) { return it.meal === m; });
            if (!its.length) return "";
            var kcal = 0, pro = 0;
            var canAdd = day.date <= todayKey();
            its.forEach(function (it) {
              var d = dishByNumId(it.dishId);
              if (!d) return;
              kcal += Number(d.kcal) || 0; pro += Number(d.p) || 0;
            });
            return '<div class="plan-row">' +
                '<span class="plan-meal">' + mealLabel(m) + "</span>" +
                '<div class="plan-body">' +
                  its.map(function (it) {
                    var d = dishByNumId(it.dishId);
                    if (!d) return '<div class="plan-item"><span class="plan-name">（已移除）</span></div>';
                    var done = entriesOf(day.date).some(function (e) {
                      return e.dish && Number(e.id) === Number(d.numId) && e.meal === m;
                    });
                    var attrs = done
                      ? ' class="plan-item done"'
                      : canAdd
                        ? ' class="plan-item" role="button" tabindex="0" data-add-item="' + day.date + "|" + m + "|" + d.numId +
                          '" aria-label="把這道記到這天"'
                        : ' class="plan-item"';
                    return "<div" + attrs + ">" +
                      '<span class="plan-name">' + esc(d.name) + "</span>" +
                      '<span class="plan-kcal">' + fmt(d.kcal) + "</span>" +
                      (done ? '<span class="plan-done" title="這餐已經記過">✓</span>'
                        : canAdd ? '<span class="plan-add" aria-hidden="true">＋</span>' : "") +
                    "</div>";
                  }).join("") +
                  '<div class="plan-kcal plan-kcal-sum">' + fmt(kcal) + " kcal · 蛋白 " + fmt(pro, 0) + " g</div>" +
                "</div>" +
                '<button class="plan-swap" data-swap="' + day.date + "|" + m + '" aria-label="換這餐">換</button>' +
              "</div>";
          }).join("") +
          '<div class="field" style="margin-top:8px"><span>合計</span><span style="font-weight:700">' +
            fmt(t.kcal) + " kcal · 蛋白 " + fmt(t.p, 0) + " g</span></div>" +
          '<p class="small" style="margin:4px 0 8px">目標 ' + fmt(tg.kcal) + " kcal／蛋白 " + fmt(tg.pro) + " g → " +
            (Math.abs(dk) <= tg.kcal * 0.05 ? "熱量剛好" : (dk > 0 ? "多 " : "少 ") + fmt(Math.abs(dk)) + " kcal") + "、" +
            (Math.abs(dp) <= 6 ? "蛋白質剛好" : (dp > 0 ? "多 " : "少 ") + fmt(Math.abs(dp), 0) + " g") + "</p>" +
          (rec
            ? '<p class="plan-rec">這天已經記了 ' + rec + " 筆，不覆蓋</p>"
            : '<button class="btn" data-apply="' + day.date + '">記到這天</button>') +
        "</div>";
      }).join("") +
      '<p class="small" style="text-align:center">菜單是依營養數字挑的，不是餐廳配好的套餐；實際份量與烹調油量會讓熱量有落差。</p>';

    Array.prototype.forEach.call(document.querySelectorAll("[data-planmode]"), function (b) {
      b.addEventListener("click", function () {
        var m = b.getAttribute("data-planmode");
        if (m === planMode()) return;
        state.plan = { mode: m, days: [] };
        buildWeekPlan();
        render();
        toast("改成「" + PLAN_MODES[m].label + "」並重排一週");
      });
    });
    var regen = $("#plan-regen");
    if (regen) regen.addEventListener("click", function () {
      buildWeekPlan();
      toast("已重排一週菜單");
      render();
    });
    var useBody = $("#plan-usebody");
    if (useBody) useBody.addEventListener("click", function () {
      var st = bodyStats();
      if (!st) return;
      state.goals.kcal = Math.round(st.target / 10) * 10;
      state.goals.protein = Math.round(st.proG);
      state.goals.fat = Math.round(st.fatG);
      state.goals.carb = Math.round(st.carbG);
      state.goals.water = st.waterMl;
      saveGoals();
      buildWeekPlan();
      toast("已改用身體資料的數字並重排菜單");
      render();
    });
    var pfToggle = $("#pf-manage-toggle");
    if (pfToggle) pfToggle.addEventListener("click", function () {
      state.planManage = !state.planManage;
      render();
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-pfpin]"), function (b) {
      b.addEventListener("click", function () {
        var v = b.getAttribute("data-pfpin").split("|");
        var on = togglePin(v[0], v[1]);
        render();
        toast(on ? "已固定：" + mealLabel(v[0]) + " 每次重排都排它" : "已取消固定");
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-pfdel]"), function (b) {
      b.addEventListener("click", function () {
        var v = b.getAttribute("data-pfdel").split("|");
        forgetFit(v[0], v[1]);
        render();
        toast("已從偏好移除");
      });
    });
    var todayBtn = $("#plan-today");
    if (todayBtn) todayBtn.addEventListener("click", function () { applyPlanDay(todayKey()); });
    Array.prototype.forEach.call(document.querySelectorAll("[data-swap]"), function (b) {
      b.addEventListener("click", function () {
        var v = b.getAttribute("data-swap").split("|");
        var nd = swapPlanMeal(v[0], v[1]);
        render();
        if (nd) toast("已換成「" + nd.name + "」" + (Number(nd.kcal) ? " · " + fmt(nd.kcal) + " kcal" : ""));
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-apply]"), function (b) {
      b.addEventListener("click", function () { applyPlanDay(b.getAttribute("data-apply")); });
    });
    // 單獨把菜單上的一道菜記進某一天（不必整日套用）
    Array.prototype.forEach.call(document.querySelectorAll("[data-add-item]"), function (b) {
      b.addEventListener("click", function () {
        var v = b.getAttribute("data-add-item").split("|");
        addPlanItem(v[0], v[1], Number(v[2]));
      });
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
        '<p class="card-title">打開時先看</p>' +
        '<p class="card-sub">每次開 App（或加到主畫面後點開）先落在哪一頁</p>' +
        '<div class="chips wrap" id="start-route">' +
          [["search", "搜尋食物"], ["today", "今日"], ["ex", "運動"]].map(function (o) {
            return '<button class="chip" data-start="' + o[0] + '" aria-pressed="' +
              ((state.profile.startRoute || "search") === o[0] ? "true" : "false") + '">' + o[1] + "</button>";
          }).join("") +
        "</div>" +
        '<p class="small" style="margin-top:8px">預設是「搜尋食物」；若每天都是先記吃什麼、再查食物，改成「今日」會少按一次。</p>' +
      "</div>" +
      '<div class="card">' +
        '<p class="card-title">先講好' + (occAll().length ? "（" + occAll().length + "）" : "") + "</p>" +
        '<p class="card-sub">標好哪一天有聚餐、要回診量體重、或知道自己嘴饞，當天今日頁就會換成那天的裝法，隔天再看結果。</p>' +
        '<div class="field"><label>日期</label><input id="occ-date" type="date" value="' + esc(todayKey()) + '"></div>' +
        '<div class="chips wrap" id="occ-kind">' +
          OCC_KINDS.map(function (k) {
            return '<button class="chip" type="button" data-ockind="' + k.id + '" aria-pressed="' +
              (k.id === "gathering" ? "true" : "false") + '">' + k.label + "</button>";
          }).join("") +
        "</div>" +
        '<div class="field"><label>是什麼場合</label><input id="occ-note" type="text" placeholder="例如：同事尾牙、岳母生日" maxlength="20"></div>' +
        '<button class="btn" id="occ-add" style="margin-top:8px">標在這一天</button>' +
        (occAll().length
          ? '<div class="miss-list" style="margin-top:10px">' +
            occAll().slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; }).map(function (o) {
              return '<div class="miss-row">' +
                '<span class="miss-name">' + esc(o.date.slice(5).replace("-", "/")) + "　" +
                  esc(o.note || occKind(o.kind).label) + "</span>" +
                '<span class="miss-acts">' +
                  '<button class="icon-btn" data-occdel="' + esc(o.date) + '" aria-label="刪除">✕</button>' +
                "</span></div>";
            }).join("") + "</div>"
          : "") +
      "</div>" +
      '<div class="card">' +
        '<p class="card-title">身體資料</p>' +
        (function () {
          var bs = bodyStats();
          if (!bs) return '<p class="card-sub">填性別、年齡、身高、體重，就能算 BMI、基礎代謝與建議攝取。</p>';
          var pl = bs.plan;
          return '<div class="field"><span>BMI</span><span style="font-weight:600">' + fmt(bs.bmi, 1) +
            '（<span style="color:' + bs.tag.color + '">' + bs.tag.label + "</span>）</span></div>" +
            (pl ? '<div class="field"><span>目標體重</span><span style="font-weight:600">' + fmt(pl.kg, 1) + " kg" +
              (pl.dir === "keep" ? "（維持）" : "（還差 " + fmt(Math.abs(pl.diff), 1) + " kg）") + "</span></div>" : "") +
            '<div class="field"><span>建議攝取</span><span style="font-weight:600">' + fmt(bs.target) + " kcal／日</span></div>";
        })() +
        '<a class="btn secondary" href="#/body" style="text-decoration:none;margin-top:10px">身體資料與建議攝取</a>' +
      "</div>" +
      '<div class="card">' +
        '<p class="card-title">資料</p>' +
        '<div class="field"><span>食物筆數</span><span>' + (state.meta.count || 0) + "</span></div>" +
        '<div class="field"><span>資料版本</span><span>' + esc(state.meta.version || "—") + "</span></div>" +
        '<div class="field"><span>資料來源</span><span style="text-align:right;max-width:60%">' + esc(state.meta.source || "—") + "</span></div>" +
        '<div class="field"><span>份量校對表</span><span>' + (state.portionTable.meta.count || 0) + " 條（" + esc(state.portionTable.meta.version || "—") + "）</span></div>" +
        '<div class="field"><span>內建料理</span><span>' + state.dishes.length + " 道（" + esc(state.dishMeta.version || "—") + "）</span></div>" +
        '<p class="small" style="margin-top:10px">' + esc(state.meta.license || "") + "</p>" +
      "</div>" +
      '<div class="card">' +
        '<p class="card-title">自訂食物</p>' +
        '<div class="field"><span>已建立</span><span style="font-weight:600">' + state.custom.length + " 筆</span></div>" +
        '<button class="btn secondary" id="manage-custom" style="margin-top:8px">管理自訂食物</button>' +
        '<p class="small" style="margin-top:8px">自己煮的、市場買的、查不到的食物，填一次就能一直用。</p>' +
      "</div>" +
      '<div class="card">' +
        '<p class="card-title">料理（組合）</p>' +
        '<div class="field"><span>我的料理</span><span style="font-weight:600">' + state.myDishes.length + " 道</span></div>" +
        '<div class="field"><span>常用組合</span><span style="font-weight:600">' + state.sets.length + " 組</span></div>" +
        '<button class="btn secondary" id="manage-dishes" style="margin-top:8px">管理我的料理</button>' +
        '<button class="btn secondary" id="new-dish" style="margin-top:8px">＋ 組合一道料理</button>' +
        '<p class="small" style="margin-top:8px">一道料理＝食材 × 克數，熱量由食材資料加總，比單看白飯或滷肉更接近實際吃進去的量。</p>' +
      "</div>" +
      '<div class="card">' +
        '<p class="card-title">待補清單' + (state.misses.length ? "（" + state.misses.length + "）" : "") + "</p>" +
        (state.misses.length
          ? '<p class="card-sub">搜尋查不到時按「記下來」，就會收集到這裡；下次補資料照這張表補最快</p>' +
            '<div class="miss-list">' +
            state.misses.map(function (m, i) {
              return '<div class="miss-row">' +
                '<span class="miss-name">' + esc(m.name) +
                  (Number(m.n) > 1 ? '<span class="miss-n">×' + Number(m.n) + "</span>" : "") + "</span>" +
                '<span class="miss-acts">' +
                  '<button class="mini-btn" data-miss-food="' + i + '">＋食物</button>' +
                  '<button class="mini-btn" data-miss-dish="' + i + '">＋料理</button>' +
                  '<button class="icon-btn" data-miss-del="' + i + '" aria-label="刪除">✕</button>' +
                "</span>" +
              "</div>";
            }).join("") +
            "</div>" +
            '<button class="btn secondary" id="miss-copy" style="margin-top:10px">複製清單</button>' +
            '<button class="btn secondary" id="miss-clear" style="margin-top:8px">清空清單</button>'
          : '<p class="card-sub">還沒有記任何東西。搜尋食物或料理查不到時，按下方的「記下來，之後補」就會出現在這裡。</p>') +
      "</div>" +
      '<div class="card">' +
        '<p class="card-title">我的最愛' + (favCount() ? "（" + favCount() + "）" : "") + "</p>" +
        (favCount()
          ? '<p class="card-sub">在搜尋頁點品項右邊的 ☆ 就會釘到最上面；這裡可以逐筆移除</p>' +
            '<div class="miss-list">' +
            favFoods().map(function (f) {
              return '<div class="miss-row">' +
                '<span class="miss-name">' + esc(displayName(f[F.name])) + "</span>" +
                '<span class="miss-acts">' +
                  '<button class="icon-btn" data-fav-del="food:' + f[F.id] + '" aria-label="移除">✕</button>' +
                "</span></div>";
            }).join("") +
            favDishes().map(function (d) {
              return '<div class="miss-row">' +
                '<span class="miss-name">' + esc(d.name) + "</span>" +
                '<span class="miss-acts">' +
                  '<button class="icon-btn" data-fav-del="dish:' + d.numId + '" aria-label="移除">✕</button>' +
                "</span></div>";
            }).join("") +
            "</div>" +
            '<button class="btn secondary" id="fav-clear" style="margin-top:10px">清空我的最愛</button>'
          : '<p class="card-sub">還沒有最愛。在搜尋食物或料理時，點品項右邊的 ☆，常吃的就會固定在搜尋頁最上面，不必每次重搜。</p>') +
      "</div>" +
      '<div class="card">' +
        '<p class="card-title">紀錄備份</p>' +
        '<button class="btn secondary" id="export">匯出飲食 CSV</button>' +
        '<button class="btn secondary" id="export-json" style="margin-top:8px">匯出完整備份（JSON）</button>' +
        '<button class="btn secondary" id="import" style="margin-top:8px">匯入（CSV 或 JSON）</button>' +
        '<p class="small" id="backup-info" style="margin-top:8px"></p>' +
        '<p class="small" style="margin-top:6px">CSV 只有飲食紀錄、可直接用 Excel 看；<b>JSON 才是完整備份</b>，含自訂食物、喝水、體重與目標。' +
          (state.persist === true ? "本機儲存已申請持久化（瀏覽器較不會自動清掉）。"
            : state.persist === false ? "瀏覽器沒有授予持久化，建議定期備份。" : "") + "</p>" +
      "</div>" +
      '<div class="card">' +
        '<button class="btn danger" id="clear">清除所有紀錄</button>' +
        '<p class="small" style="margin-top:10px">紀錄只存在這台手機的瀏覽器裡，換裝置或清除瀏覽器資料就會消失。</p>' +
      "</div>" +
      '<div class="card">' +
        '<a class="link" href="#/about">關於資料來源與授權</a>' +
      "</div>";

    updateBackupCard();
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
    $("#start-route").addEventListener("click", function (e) {
      var b = e.target.closest("[data-start]");
      if (!b) return;
      state.profile.startRoute = b.getAttribute("data-start");
      saveProfile();
      Array.prototype.forEach.call(document.querySelectorAll("#start-route .chip"), function (x) {
        x.setAttribute("aria-pressed", String(x === b));
      });
      toast("下次打開會先到「" + b.textContent.trim() + "」");
    });
    // 先講好：場合標記
    $("#occ-kind").addEventListener("click", function (e) {
      var b = e.target.closest("[data-ockind]");
      if (!b) return;
      Array.prototype.forEach.call(document.querySelectorAll("#occ-kind .chip"), function (x) {
        x.setAttribute("aria-pressed", String(x === b));
      });
    });
    $("#occ-add").addEventListener("click", function () {
      var dk = $("#occ-date").value;
      if (!dk) { toast("先選一個日期"); return; }
      var chip = document.querySelector("#occ-kind .chip[aria-pressed='true']");
      var kind = chip ? chip.getAttribute("data-ockind") : "gathering";
      var note = ($("#occ-note").value || "").trim();
      var list = occAll().filter(function (x) { return x.date !== dk; });
      list.push({ date: dk, kind: kind, note: note });
      occSave(list);
      renderSettings();
      toast("已標記 " + dk.slice(5).replace("-", "/") + "：" + (note || occKind(kind).label));
    });
    view.querySelectorAll("[data-occdel]").forEach(function (b) {
      b.addEventListener("click", function () {
        var dk = b.getAttribute("data-occdel");
        occSave(occAll().filter(function (x) { return x.date !== dk; }));
        renderSettings();
        toast("已刪除");
      });
    });
    $("#export-json").addEventListener("click", exportJson);
    $("#manage-custom").addEventListener("click", function () { navigate("#/custom"); });
    view.querySelectorAll("[data-miss-food]").forEach(function (b) {
      b.addEventListener("click", function () {
        var m = state.misses[Number(b.getAttribute("data-miss-food"))];
        if (m) openCustomSheet(null, m.name);
      });
    });
    view.querySelectorAll("[data-miss-dish]").forEach(function (b) {
      b.addEventListener("click", function () {
        var m = state.misses[Number(b.getAttribute("data-miss-dish"))];
        if (!m) return;
        state.recipe = { id: null, name: m.name, serving: "", items: [] };
        state.recipeQ = "";
        navigate("#/recipe");
      });
    });
    view.querySelectorAll("[data-miss-del]").forEach(function (b) {
      b.addEventListener("click", function () {
        var i = Number(b.getAttribute("data-miss-del"));
        if (!(i >= 0) || !state.misses[i]) return;
        state.misses.splice(i, 1);
        saveMisses();
        renderSettings();
      });
    });
    if ($("#miss-copy")) {
      $("#miss-copy").addEventListener("click", function () {
        var text = state.misses.map(function (m) {
          return m.name + (Number(m.n) > 1 ? "\t" + Number(m.n) : "");
        }).join("\n");
        var done = function () { toast("已複製 " + state.misses.length + " 筆"); };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(done, function () {
            showTextDialog("待補清單", text, "misses.txt");
          });
        } else showTextDialog("待補清單", text, "misses.txt");
      });
    }
    if ($("#miss-clear")) {
      $("#miss-clear").addEventListener("click", function () {
        if (!state.misses.length) return;
        state.misses = [];
        saveMisses();
        renderSettings();
        toast("已清空待補清單");
      });
    }
    view.querySelectorAll("[data-fav-del]").forEach(function (b) {
      b.addEventListener("click", function () {
        var pair = String(b.getAttribute("data-fav-del")).split(":");
        var kind = pair[0] === "dish" ? "dish" : "food";
        if (isFav(kind, pair[1])) { toggleFav(kind, pair[1]); renderSettings(); toast("已從我的最愛移除"); }
      });
    });
    if ($("#fav-clear")) {
      $("#fav-clear").addEventListener("click", function () {
        state.favs = { foods: [], dishes: [] };
        saveFavs();
        renderSettings();
        toast("已清空我的最愛");
      });
    }
    $("#manage-dishes").addEventListener("click", function () {
      state.mode = "dish"; state.dishCat = "全部"; state.query = "";
      navigate("#/search");
    });
    $("#new-dish").addEventListener("click", function () {
      state.recipe = { id: null, name: "", serving: "", items: [] };
      state.recipeQ = "";
      navigate("#/recipe");
    });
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
        e.date, mealLabel(e.meal), e.name, displayName(e.name),
        fmt(e.grams, 1) + (e.unit === "serving" ? "份" : ""), fmt(e.kcal, 1),
        // 品牌未公告三大營養素就留空，不寫 0 假裝是零
        e.na ? "" : fmt(e.p, 1), e.na ? "" : fmt(e.f, 1), e.na ? "" : fmt(e.c, 1),
        new Date(e.ts).toISOString()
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
      entries: state.entries, custom: state.custom, dishes: state.myDishes, sets: state.sets,
      water: state.water, weight: state.weight, goals: state.goals,
      profile: state.profile, activity: state.activity, misses: state.misses,
      favs: state.favs
    };
  }
  function exportJson() {
    var empty = !state.entries.length && !Object.keys(state.water).length && !Object.keys(state.weight).length;
    if (empty) { toast("還沒有紀錄可以匯出"); return; }
    var json = JSON.stringify(backupObject(), null, 2);
    var name = "diet-backup-" + todayKey() + ".json";
    if (window.self !== window.top) { showTextDialog("匯出完整備份", json, name); markBackupDone(); return; }
    try {
      var blob = new Blob([json], { type: "application/json;charset=utf-8" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url; a.download = name;
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1500);
      toast("已匯出 " + name);
      markBackupDone();
    } catch (err) {
      showTextDialog("匯出完整備份", json, name);
      markBackupDone();
    }
  }

  function importJson(text) {
    var data;
    try { data = JSON.parse(text); }
    catch (err) { toast("JSON 格式錯誤，無法匯入"); return; }
    if (!data || typeof data !== "object") { toast("JSON 內容不是備份檔"); return; }

    var addedE = 0, addedW = 0, addedKg = 0, addedC = 0, addedD = 0, addedAct = 0, addedSet = 0, addedMiss = 0, addedFav = 0, addedProfile = false;

    // 飲食紀錄：用紀錄時間去重，不覆蓋既有資料
    if (Array.isArray(data.entries)) {
      var seen = {};
      state.entries.forEach(function (e) { seen[e.ts] = 1; });
      data.entries.forEach(function (e) {
        if (!e || !e.date || !e.name || seen[e.ts]) return;
        state.entries.push({
          id: Number(e.id) || 0, name: String(e.name), grams: Number(e.grams) || 0,
          unit: e.unit === "serving" ? "serving" : "g", na: !!e.na,
          kcal: Number(e.kcal) || 0, p: Number(e.p) || 0, f: Number(e.f) || 0,
          c: Number(e.c) || 0,
          // 糖與甜度：備份檔有就照搬，沒有就讓 backfillSugar 事後補
          s: (e.s === null || e.s === undefined || e.s === "") ? undefined : Number(e.s),
          sugar: (e.sugar === null || e.sugar === undefined) ? undefined : Number(e.sugar),
          sweet: e.sweet || undefined,
          dish: !!e.dish,
          meal: e.meal || "snack", date: e.date,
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

    // 常用組合：用名稱去重
    if (Array.isArray(data.sets)) {
      var sn = {};
      state.sets.forEach(function (x) { sn[x.name] = 1; });
      data.sets.forEach(function (x) {
        if (!x || !x.name || !Array.isArray(x.items) || !x.items.length || sn[x.name]) return;
        x.id = Date.now() + Math.floor(Math.random() * 1000);
        state.sets.push(x);
        sn[x.name] = 1;
        addedSet++;
      });
      saveSets();
    }

    // 我的料理：用名稱去重
    if (Array.isArray(data.dishes)) {
      var dn = {};
      state.myDishes.forEach(function (d) { dn[d.name] = 1; });
      data.dishes.forEach(function (d) {
        if (!d || !d.name || !Array.isArray(d.items) || !d.items.length || dn[d.name]) return;
        d.id = nextDishId();
        state.myDishes.push(d);
        dn[d.name] = 1;
        addedD++;
      });
      saveMyDishes();
    }

    // 身體資料與運動：直接補上（沒填過才寫入，不覆蓋手機上已填的）
    if (data.profile && typeof data.profile === "object") {
      var pf = state.profile;
      var blank = !Number(pf.age) && !Number(pf.height);
      if (blank) {
        state.profile = Object.assign({}, DEFAULT_PROFILE, data.profile);
        if (!Array.isArray(state.profile.conditions)) state.profile.conditions = [];
        saveProfile();
        addedProfile = true;
      }
    }
    if (data.activity && typeof data.activity === "object") {
      Object.keys(data.activity).forEach(function (k) {
        var list = Array.isArray(data.activity[k]) ? data.activity[k] : [];
        var seenA = {};
        (state.activity[k] || []).forEach(function (x) { seenA[x.ts] = 1; });
        list.forEach(function (x) {
          if (!x || !(Number(x.kcal) > 0) || seenA[x.ts]) return;
          if (!state.activity[k]) state.activity[k] = [];
          state.activity[k].push({ type: x.type || "walk", min: Number(x.min) || 0, kcal: Number(x.kcal), ts: Number(x.ts) || Date.now() });
          seenA[x.ts] = 1;
          addedAct++;
        });
      });
      saveActivity();
    }

    // 待補清單：同名合併次數
    if (Array.isArray(data.misses)) {
      data.misses.forEach(function (x) {
        if (!x || !x.name) return;
        var hit = state.misses.filter(function (m) { return m.name === x.name; })[0];
        if (hit) { hit.n = Math.max(Number(hit.n) || 1, Number(x.n) || 1); return; }
        state.misses.push({ name: String(x.name), n: Number(x.n) || 1, ts: Number(x.ts) || Date.now() });
        addedMiss++;
      });
      saveMisses();
    }

    // 我的最愛：備份有的話就併進來（取聯集、去重）
    if (data.favs && typeof data.favs === "object") {
      ["foods", "dishes"].forEach(function (k) {
        if (!Array.isArray(data.favs[k])) return;
        data.favs[k].forEach(function (x) {
          var n = Number(x);
          if (isNaN(n)) return;
          if (state.favs[k].indexOf(n) === -1) { state.favs[k].push(n); addedFav++; }
        });
      });
      if (addedFav) saveFavs();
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

    // 匯入的舊備份可能沒有糖量，這裡再補一次（匯入後才新增的資料才需要）
    var fixedImport = addedE ? backfillSugar(true) : 0;
    render();
    var bits = [];
    if (fixedImport) bits.push("補糖 " + fixedImport + " 筆");
    if (addedE) bits.push("飲食 " + addedE + " 筆");
    if (addedW) bits.push("喝水 " + addedW + " 次");
    if (addedKg) bits.push("體重 " + addedKg + " 天");
    if (addedC) bits.push("自訂食物 " + addedC + " 種");
    if (addedD) bits.push("我的料理 " + addedD + " 道");
    if (addedSet) bits.push("常用組合 " + addedSet + " 組");
    if (addedAct) bits.push("運動 " + addedAct + " 筆");
    if (addedMiss) bits.push("待補清單 " + addedMiss + " 筆");
    if (addedFav) bits.push("我的最愛 " + addedFav + " 筆");
    if (addedProfile) bits.push("身體資料");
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

    var remembered = (preset.grams && Number(preset.grams) > 0) ? null : lastGrams("food", f[F.id]);
    var initial = (preset.grams && Number(preset.grams) > 0) ? Number(preset.grams)
                : remembered ? remembered
                : (portions.length && portions[0].fromTable ? portions[0].grams
                : (f[F.dg] ? Number(f[F.dg]) : 100));
    state.sheet = { food: f, grams: initial, meal: preset.meal || state.mealPreset || defaultMeal() };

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
        ? '<p class="small" style="margin:6px 2px 0">份量為常見容器／食物代換表參考值，可自行改克數' +
          (remembered ? ' · 已帶入你上次的 ' + fmt(remembered) + " g" : "") + "</p>"
        : (remembered ? '<p class="small" style="margin:6px 2px 0">已帶入你上次吃的 ' + fmt(remembered) + " g</p>" : "")) +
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
      addEntry(f, g, meal, viewDay());
      saveLastGrams("food", f[F.id], g);
      state.mealPreset = null;
      closeSheet();
      toast("已加入" + mealLabel(meal) + "：" + displayName(f[F.name]) + " · " + restTail(viewDay()));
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

  // ---------------------------------------------------------------- 改既有紀錄（份量／餐別）
  function openEditEntry(ts) {
    var e = state.entries.filter(function (x) { return x.ts === ts; })[0];
    if (!e) return;
    var byServing = e.unit === "serving";
    var unit = byServing ? "份" : "公克";
    var baseG = Number(e.grams) || (byServing ? 1 : 100);
    var baseKcal = Number(e.kcal) || 0;
    var ratios = byServing
      ? [{ l: "0.5 份", r: 0.5 }, { l: "1 份", r: 1 }, { l: "1.5 份", r: 1.5 }, { l: "2 份", r: 2 }]
      : [{ l: "一半", r: 0.5 }, { l: "原本", r: 1 }, { l: "1.5 倍", r: 1.5 }, { l: "2 倍", r: 2 }];
    var meal = e.meal || defaultMeal();
    var entryDate = e.date || todayKey();
    state.sheet = { entryTs: ts, grams: baseG, meal: meal, date: entryDate };

    openSheetHtml(
      '<h2>改這一筆</h2>' +
      '<p class="sub">' + esc(displayName(e.name)) + " · 目前 " +
        (byServing ? fmt(baseG, 1) + " 份" : fmt(baseG) + " g") + "／" + fmt(baseKcal) + " kcal</p>" +
      '<div class="portion-row">' + ratios.map(function (x, k) {
        return '<button class="portion-chip" data-er="' + k + '" aria-pressed="' +
          (Math.abs(baseG * x.r - baseG) < 0.001 ? "true" : "false") + '">' + esc(x.l) + "</button>";
      }).join("") + "</div>" +
      '<div class="grams-row">' +
        '<input id="eg" type="number" inputmode="decimal" step="' + (byServing ? "0.1" : "1") + '" value="' + baseG + '" />' +
        '<span class="unit">' + unit + "</span>" +
      "</div>" +
      '<div class="seg" id="emeal-seg">' +
        MEALS.map(function (m) {
          return '<button data-emeal="' + m.k + '" aria-pressed="' + (m.k === meal ? "true" : "false") + '">' + m.label + "</button>";
        }).join("") +
      "</div>" +
      '<div class="field edit-date-field"><label>記在哪一天</label>' +
        '<input id="edate" type="date" value="' + entryDate + '" /></div>' +
      '<div class="edit-day-quick">' +
        '<button class="chip" data-eday="0">今天</button>' +
        '<button class="chip" data-eday="-1">昨天</button>' +
        '<button class="chip" data-eday="-2">前天</button>' +
      "</div>" +
      '<div class="preview"><span>改完熱量</span><b id="epreview">—</b></div>' +
      '<button class="btn" id="esave">存回這一天</button>' +
      '<button class="btn secondary" id="edel" style="margin-top:8px">刪掉這一筆</button>'
    );

    var input = $("#eg");
    function preview() {
      var g = Number(input.value);
      if (!isFinite(g) || g <= 0) { $("#epreview").textContent = "—"; return; }
      $("#epreview").textContent = fmt(baseKcal * (g / baseG)) + " kcal";
    }
    input.addEventListener("input", preview);
    preview();

    document.querySelectorAll("[data-er]").forEach(function (c) {
      c.addEventListener("click", function () {
        var x = ratios[Number(c.getAttribute("data-er"))];
        input.value = (byServing ? (baseG * x.r).toFixed(1) : Math.round(baseG * x.r));
        preview();
        document.querySelectorAll("[data-er]").forEach(function (y) { y.setAttribute("aria-pressed", String(y === c)); });
      });
    });
    function markDay() {
      document.querySelectorAll("[data-eday]").forEach(function (b) {
        var off = Number(b.getAttribute("data-eday"));
        b.classList.toggle("on", shiftKey(todayKey(), off) === entryDate);
      });
      var sv = $("#esave");
      if (sv) sv.textContent = entryDate === e.date ? "存回這一天" : "移到 " + dayLabel(entryDate);
    }
    markDay();
    $("#edate").addEventListener("change", function () {
      if (this.value) { entryDate = this.value; markDay(); }
    });
    document.querySelectorAll("[data-eday]").forEach(function (b) {
      b.addEventListener("click", function () {
        var off = Number(b.getAttribute("data-eday"));
        entryDate = shiftKey(todayKey(), off);
        $("#edate").value = entryDate;
        markDay();
      });
    });
    $("#emeal-seg").addEventListener("click", function (ev) {
      var b = ev.target.closest("button[data-emeal]");
      if (!b) return;
      meal = b.getAttribute("data-emeal");
      Array.prototype.forEach.call(document.querySelectorAll("#emeal-seg button"), function (x) {
        x.setAttribute("aria-pressed", String(x === b));
      });
    });
    $("#esave").addEventListener("click", function () {
      var g = Number(input.value);
      if (!isFinite(g) || g <= 0) { toast("份量要大於 0"); return; }
      var k = g / baseG;
      e.grams = byServing ? Math.round(g * 10) / 10 : Math.round(g);
      e.kcal = Math.round(baseKcal * k);
      ["p", "f", "c", "s"].forEach(function (n) {
        if (e[n] == null) return;
        e[n] = Math.round(Number(e[n]) * k * 10) / 10;
      });
      e.meal = meal;
      var moved = entryDate !== e.date;
      e.date = entryDate;
      saveEntries();
      if (e.id != null) saveLastGrams(e.dish ? "dish" : "food", e.id, e.grams);
      closeSheet();
      render();
      toast(moved
        ? "已移到 " + dayLabel(entryDate) + " · " + (byServing ? fmt(e.grams, 1) + " 份" : fmt(e.grams) + " g") + " · " + fmt(e.kcal) + " kcal"
        : "已改成 " + (byServing ? fmt(e.grams, 1) + " 份" : fmt(e.grams) + " g") + " · " + fmt(e.kcal) + " kcal");
    });
    $("#edel").addEventListener("click", function () {
      removeEntry(ts);
      closeSheet();
      render();
      toast("已刪除");
    });
  }

  // ---------------------------------------------------------------- 料理彈窗
  function openDishSheet(d) {
    // 品牌品項：官方只給「每份」數值、沒有食材克數 → 以份為單位
    var byServing = d.unit === "serving";
    var base = byServing ? 1 : (Number(d.grams) || 100);
    var lastD = lastGrams("dish", d.numId);
    var initG = lastD && lastD !== base ? lastD : base;
    var ratios = [{ l: "半份", r: 0.5 }, { l: "1 份", r: 1 }, { l: "1.5 份", r: 1.5 }, { l: "2 份", r: 2 }];
    var meal = state.mealPreset || defaultMeal();
    var chips = ratios.map(function (x, i) {
      var g = byServing ? x.r : Math.round(base * x.r);
      var txt = byServing ? x.r + " 份" : x.l + " · " + g + "g";
      return '<button class="portion-chip" data-r="' + i + '" aria-pressed="' +
        (Math.abs(g - base) < 0.5 || (byServing && x.r === 1) ? "true" : "false") + '">' + txt + "</button>";
    }).join("");
    var items = (d.items || []).map(function (i) {
      return '<div class="recipe-row"><span class="rr-name">' + esc(i.name) + "</span>" +
        '<span class="rr-g">' + fmt(i.g) + " g</span>" +
        '<span class="rr-k">' + fmt(i.kcal) + " kcal</span></div>";
    }).join("");

    openSheetHtml(
      "<h2>" + esc(d.name) + " " + dishBadge(d) + "</h2>" +
      '<p class="sub">' + esc(d.serving || "") + (dishWeightNote(d) ? " · " + dishWeightNote(d) : "") +
        (d.p === null || d.p === undefined ? "" : " · 蛋白 " + fmt(d.p, 1) + "g · 脂肪 " + fmt(d.f, 1) + "g · 碳水 " + fmt(d.c, 1) + "g") + "</p>" +
      (d.note ? '<p class="small" style="margin:0 2px 8px;line-height:1.55">' + esc(d.note) + "</p>" : "") +
      (items ? '<details class="dish-items"><summary>看食材組成（' + (d.items || []).length + " 項）</summary>" + items + "</details>" : "") +
      (d.sugar ?
        '<div class="sweet-block">' +
          '<div class="sweet-head"><span>甜度</span>' +
            '<span class="muted-sm" id="d-sugar-note">總糖量 ' + fmt(d.sugar) + " g</span></div>" +
          '<div class="seg" id="d-sweet-seg">' +
            SWEETS.map(function (w, i) {
              return '<button data-sw="' + i + '" aria-pressed="' + (i === 0 ? "true" : "false") + '">' + w.label + "</button>";
            }).join("") +
          "</div>" +
          '<p class="tiny" style="margin:6px 2px 0;line-height:1.5">品牌只公告全糖數值；換算方式＝全糖熱量 −（少掉的糖 × 4 kcal）。冰塊不影響熱量；珍珠、果漿、冰淇淋這類配料的糖不是外加糖，所以「無糖」只扣掉茶湯與糖水那部分。</p>' +
        "</div>" : "") +
      '<div class="portion-row">' + chips + "</div>" +
      '<div class="grams-row">' +
        '<input id="d-grams" type="number" inputmode="decimal" step="' + (byServing ? "0.5" : "1") +
          '" value="' + initG + '" />' +
        '<span class="unit">' + (byServing ? "份" : "公克") + "</span>" +
      "</div>" +
      (lastD && lastD !== base
        ? '<p class="small" style="margin:0 2px 6px">已帶入你上次' + (byServing ? "喝的 " + fmt(lastD) + " 份" :
            "吃的 " + fmt(lastD) + " g（一份＝" + fmt(base) + " g）") + "</p>"
        : "") +
      '<div class="seg" id="d-meal-seg">' +
        MEALS.map(function (m) {
          return '<button data-meal="' + m.k + '" aria-pressed="' + (m.k === meal ? "true" : "false") + '">' + m.label + "</button>";
        }).join("") +
      "</div>" +
      '<div class="preview"><span>這份熱量</span><b id="d-preview-kcal">—</b></div>' +
      '<button class="btn" id="d-add">加入今日紀錄</button>' +
      (d.builtin ? "" :
        '<button class="btn secondary" id="d-edit" style="margin-top:8px">編輯這道組合</button>' +
        '<button class="btn danger" id="d-del" style="margin-top:8px">刪除這道料理</button>')
    );

    var gramsInput = $("#d-grams");
    var sweetIdx = 0;
    function perServing() {
      // 一份（大杯）在目前甜度下的熱量；甜度只影響糖，糖 1 g = 4 kcal
      var sw = SWEETS[sweetIdx].r;
      return (d.kcal || 0) - (d.sugar || 0) * (1 - sw) * 4;
    }
    function refresh() {
      var g = Number(gramsInput.value);
      if (!isFinite(g) || g <= 0) g = 0;
      var r = g / base;
      var kcal = perServing() * r;
      var sugarNow = (d.sugar || 0) * SWEETS[sweetIdx].r * r;
      $("#d-preview-kcal").innerHTML = fmt(kcal) + ' kcal<span class="tiny">（' +
        (d.p === null || d.p === undefined ? "品牌未公告三大營養素" :
          "蛋白 " + fmt((d.p || 0) * r, 1) + "g · 脂肪 " + fmt((d.f || 0) * r, 1) +
          "g · 碳水 " + fmt((d.c || 0) * r, 1) + "g") +
        (d.sugar ? " · 糖 " + fmt(sugarNow) + "g" : "") + "）</span>";
      if (d.sugar) {
        $("#d-sugar-note").innerHTML = "總糖量 " + fmt(sugarNow) + " g" +
          (SWEETS[sweetIdx].r === 1 ? "" : "（全糖 " + fmt(d.sugar * r) + " g）");
      }
      Array.prototype.forEach.call(document.querySelectorAll(".portion-chip"), function (c) {
        var x = ratios[Number(c.getAttribute("data-r"))];
        var g2 = byServing ? x.r : Math.round(base * x.r);
        c.setAttribute("aria-pressed", Math.abs(g2 - g) < 0.5 ? "true" : "false");
      });
    }
    gramsInput.addEventListener("input", refresh);
    refresh();

    Array.prototype.forEach.call(document.querySelectorAll(".portion-chip"), function (c) {
      c.addEventListener("click", function () {
        var x = ratios[Number(c.getAttribute("data-r"))];
        gramsInput.value = byServing ? x.r : Math.round(base * x.r);
        refresh();
      });
    });
    var segSw = $("#d-sweet-seg");
    if (segSw) {
      segSw.addEventListener("click", function (e) {
        var b = e.target.closest("button[data-sw]");
        if (!b) return;
        sweetIdx = Number(b.getAttribute("data-sw"));
        Array.prototype.forEach.call(segSw.querySelectorAll("button"), function (x) {
          x.setAttribute("aria-pressed", x === b ? "true" : "false");
        });
        refresh();
      });
    }
    $("#d-meal-seg").addEventListener("click", function (e) {
      var b = e.target.closest("button[data-meal]");
      if (!b) return;
      meal = b.getAttribute("data-meal");
      Array.prototype.forEach.call(document.querySelectorAll("#d-meal-seg button"), function (x) {
        x.setAttribute("aria-pressed", x === b ? "true" : "false");
      });
    });
    $("#d-add").addEventListener("click", function () {
      var g = Number(gramsInput.value);
      if (!isFinite(g) || g <= 0) { toast("請輸入份量"); return; }
      var opt = null;
      if (d.sugar) {
        opt = { kcal: perServing(), sweet: SWEETS[sweetIdx].label,
                sugar: d.sugar * SWEETS[sweetIdx].r, name: SWEETS[sweetIdx].r === 1 ? "" : "（" + SWEETS[sweetIdx].label + "）" };
      }
      addDishEntry(d, g, meal, viewDay(), opt);
      saveLastGrams("dish", d.numId, g);
      state.mealPreset = null;
      closeSheet();
      toast("已加入" + mealLabel(meal) + "：" + d.name + (opt && opt.name ? opt.name : "") +
        " · " + restTail(viewDay()));
      if (currentRoute() === "today") render();
      else updateDishResults();
    });
    if (!d.builtin) {
      $("#d-edit").addEventListener("click", function () {
        var raw = state.myDishes.filter(function (x) { return x.id === (d.numId + 500000); })[0];
        if (!raw) { toast("找不到這道料理"); return; }
        state.recipe = {
          id: raw.id, name: raw.name, serving: raw.serving || "",
          items: (raw.items || []).map(function (i) { return { code: i.code || "", name: i.name, g: i.g, k: i.kcal, p: i.p, f: i.f, c: i.c }; })
        };
        state.recipeQ = "";
        closeSheet();
        navigate("#/recipe");
      });
      $("#d-del").addEventListener("click", function () {
        state.myDishes = state.myDishes.filter(function (x) { return x.id !== (d.numId + 500000); });
        saveMyDishes();
        closeSheet();
        toast("已刪除這道料理");
        render();
      });
    }
  }

  // ---------------------------------------------------------------- 畫面：組合料理建立器
  function renderRecipe() {
    var r = state.recipe || (state.recipe = { id: null, name: "", serving: "", items: [] });
    view.innerHTML =
      '<div class="card">' +
        '<p class="card-title">' + (r.id ? "編輯組合料理" : "組合一道料理") + "</p>" +
        '<p class="card-sub">選食材＋填克數，熱量與三大營養素會從資料庫即時算出來；存起來就能一鍵記錄。</p>' +
        '<div class="field"><label>名稱</label>' +
          '<input id="r-name" type="text" value="' + esc(r.name) + '" placeholder="例如：阿嬤的番茄炒蛋" /></div>' +
        '<div class="field"><label>份量說明</label>' +
          '<input id="r-serving" type="text" value="' + esc(r.serving) + '" placeholder="1 盤（約 350 g），可留空" /></div>' +
      "</div>" +
      '<div class="card">' +
        '<p class="card-title">加食材</p>' +
        '<div class="search-box" style="margin:0 0 10px">' +
          '<span class="icon">🔍</span>' +
          '<input id="ing-q" type="search" inputmode="search" autocomplete="off" placeholder="搜尋食材，例如：雞蛋、白飯" />' +
        "</div>" +
        '<div id="ing-list"></div>' +
      "</div>" +
      '<div class="card">' +
        '<p class="card-title">這道菜的組成</p>' +
        '<div id="rrows"></div>' +
        '<div class="recipe-total" id="rtotal"></div>' +
      "</div>" +
      '<button class="btn" id="save-recipe-add">儲存並加入今日</button>' +
      '<button class="btn secondary" id="save-recipe" style="margin-top:8px">只儲存</button>' +
      '<button class="btn secondary" id="cancel-recipe" style="margin-top:8px">取消</button>' +
      '<p class="small" style="text-align:center;margin-top:10px">我的料理只存在這台手機；匯出完整備份（JSON）會一起帶走。</p>';

    $("#r-name").addEventListener("input", function () { r.name = this.value; });
    $("#r-serving").addEventListener("input", function () { r.serving = this.value; });

    function paintRows() {
      var box = $("#rrows");
      if (!r.items.length) {
        box.innerHTML = '<div class="empty" style="padding:18px 0"><b>還沒有食材</b>上面搜尋食材，點一下就會加進來。</div>';
      } else {
        box.innerHTML = r.items.map(function (it, i) {
          return '<div class="recipe-row">' +
            '<span class="rr-name">' + esc(it.name) + "</span>" +
            '<input class="rr-in" data-i="' + i + '" type="number" inputmode="decimal" value="' + fmt(it.g) + '" />' +
            '<span class="rr-g unit">g</span>' +
            '<span class="rr-k">' + fmt(it.k) + " kcal</span>" +
            '<button class="rr-del" data-del="' + i + '" aria-label="移除">✕</button>' +
          "</div>";
        }).join("");
      }
      var t = recipeTotal(r);
      $("#rtotal").innerHTML = '<div class="rt-main"><span>整道菜（約 ' + fmt(t.grams) + " g）</span>" +
        "<b>" + fmt(t.kcal) + " kcal</b></div>" +
        '<div class="rt-sub">蛋白 ' + fmt(t.p, 1) + "g · 脂肪 " + fmt(t.f, 1) + "g · 碳水 " + fmt(t.c, 1) + "g</div>";
      var inputs = box.querySelectorAll(".rr-in");
      Array.prototype.forEach.call(inputs, function (inp) {
        inp.addEventListener("change", function () {
          var i = Number(inp.getAttribute("data-i"));
          var it = r.items[i];
          var ng = Number(inp.value);
          if (!isFinite(ng) || ng <= 0) { inp.value = fmt(it.g); return; }
          var ratio = it.g > 0 ? ng / it.g : 0;
          it.k = Math.round(it.k * ratio * 10) / 10;
          it.p = Math.round(it.p * ratio * 10) / 10;
          it.f = Math.round(it.f * ratio * 10) / 10;
          it.c = Math.round(it.c * ratio * 10) / 10;
          it.g = ng;
          paintRows();
        });
      });
      Array.prototype.forEach.call(box.querySelectorAll(".rr-del"), function (b) {
        b.addEventListener("click", function () {
          r.items.splice(Number(b.getAttribute("data-del")), 1);
          paintRows();
        });
      });
    }

    paintRows();

    var q = $("#ing-q");
    q.value = state.recipeQ || "";
    function paintIng() {
      var text = q.value.trim();
      state.recipeQ = text;
      var box = $("#ing-list");
      if (!text) { box.innerHTML = '<p class="small" style="margin:0">輸入關鍵字才會列出食材。</p>'; return; }
      var list = searchFoods(text, "全部").slice(0, 8);
      if (!list.length) { box.innerHTML = '<p class="small" style="margin:0">查不到「' + esc(text) + "」，可以先用「自訂食物」建一筆。</p>"; return; }
      box.innerHTML = list.map(function (f) {
        return '<button class="food" data-ing="' + f[F.id] + '">' +
          '<span class="food-main">' +
            '<span class="food-name">' + esc(displayName(f[F.name])) + "</span>" +
            '<span class="food-sub">' + esc(f[F.cat] || "") + "</span>" +
          "</span>" +
          '<span class="food-kcal">' + fmt(f[F.kcal]) + "<small>kcal / 100g</small></span>" +
        "</button>";
      }).join("");
    }
    q.addEventListener("input", paintIng);
    paintIng();

    $("#ing-list").addEventListener("click", function (e) {
      var row = e.target.closest(".food");
      if (!row) return;
      var id = Number(row.getAttribute("data-ing"));
      var f = state.foods.filter(function (x) { return x[F.id] === id; })[0];
      if (!f) return;
      var g = Number(f[F.dg]) || 100;
      r.items.push({
        code: f[F.id], name: displayName(f[F.name]), g: g,
        k: Math.round((f[F.kcal] || 0) * g / 100 * 10) / 10,
        p: Math.round((f[F.protein] || 0) * g / 100 * 10) / 10,
        f: Math.round((f[F.fat] || 0) * g / 100 * 10) / 10,
        c: Math.round((f[F.carb] || 0) * g / 100 * 10) / 10
      });
      paintRows();
      toast("已加入 " + displayName(f[F.name]) + " " + g + " g");
    });

    function commit(addToday) {
      r.name = ($("#r-name").value || "").trim();
      r.serving = ($("#r-serving").value || "").trim();
      if (!r.name) { toast("請先填料理名稱"); return; }
      if (!r.items.length) { toast("至少要加一項食材"); return; }
      var t = recipeTotal(r);
      var rec = {
        id: r.id || nextDishId(), name: r.name,
        serving: r.serving || "1 份（約 " + Math.round(t.grams) + " g）",
        items: r.items.map(function (i) {
          return { code: i.code || "", name: i.name, g: i.g, kcal: i.k, p: i.p, f: i.f, c: i.c };
        }),
        ts: Date.now()
      };
      var idx = -1;
      state.myDishes.forEach(function (d, n) { if (d.id === rec.id) idx = n; });
      if (idx < 0) state.myDishes.push(rec); else state.myDishes[idx] = rec;
      saveMyDishes();
      var saved = state.myDishes.filter(function (d) { return d.id === rec.id; })[0];
      if (addToday) {
        var d2 = dishByNumId(saved.id - 500000);
        if (d2) addDishEntry(d2, d2.grams, defaultMeal(), viewDay());
      }
      var clearedD = removeMiss(rec.name);
      state.recipe = null;
      state.recipeQ = "";
      state.query = "";
      state.mode = "dish";
      state.dishCat = "我的料理";
      navigate("#/search");
      toast((addToday ? "已儲存並加入今日：" + saved.name : "已儲存：" + saved.name) +
            (clearedD ? "，並從待補清單移除" : ""));
    }
    $("#save-recipe").addEventListener("click", function () { commit(false); });
    $("#save-recipe-add").addEventListener("click", function () { commit(true); });
    $("#cancel-recipe").addEventListener("click", function () {
      state.recipe = null; state.recipeQ = "";
      state.mode = "dish";
      navigate("#/search");
    });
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
      var cleared = removeMiss(o.name);
      closeSheet();
      toast((isNew ? "已新增「" + o.name + "」" : "已更新「" + o.name + "」") +
            (cleared ? "，並從待補清單移除" : ""));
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
  var ROUTES = { search: renderSearch, today: renderToday, ex: renderEx, stats: renderStats,
                 settings: renderSettings, custom: renderCustom, about: renderAbout,
                 body: renderBody, water: renderWater, recipe: renderRecipe, plan: renderPlan,
                 weight: renderWeight, lab: renderLab };
  var TITLES = { search: "搜尋食物", today: "今日", ex: "運動", stats: "統計",
                 settings: "設定", custom: "自訂食物", about: "關於", body: "身體",
                 water: "飲水", recipe: "組合料理", plan: "一週菜單", weight: "體重", lab: "檢驗" };

  function currentRoute() {
    var h = (location.hash || "").replace(/^#\/?/, "");
    var key = h.split("?")[0];
    return ROUTES[key] ? key : "search";
  }


  // 用 file:// 直接開檔時，瀏覽器會擋掉 fetch(data/*.json)；這裡給得動的解法，不要只丟 TypeError
  function dataErrorHtml() {
    var isFile = location.protocol === "file:";
    if (!isFile) {
      return '<div class="empty"><b>資料載入失敗</b>' +
        "請確認 data/foods.json 存在、檔名大小寫正確，而且是用網址開啟（不能雙擊檔案）。" +
        '<p class="small" style="margin-top:10px">' + esc(String(state.dataError || "unknown")) + "</p></div>";
    }
    return '<div class="empty">' +
      "<b>要用「網址」開啟，不能雙擊 index.html</b>" +
      '<p class="small" style="margin:2px 0 0">你現在是直接開檔案（file://），瀏覽器會基於安全限制擋掉讀取 <b>data/foods.json</b>，所以畫面是空的。檔案本身沒有壞。</p>' +
      '<ol class="err-help">' +
        "<li><b>先在本機看</b>：資料夾裡雙擊「本機預覽.command」（macOS）或「本機預覽.bat」（Windows），它會自動開 http://localhost:8765 。</li>" +
        "<li><b>手動</b>：在這個資料夾開終端機，執行 <b>python3 -m http.server 8765</b>，再瀏覽 <b>http://localhost:8765</b> 。（Windows 把 python3 換成 python）</li>" +
        "<li><b>直接上線</b>：傳到 GitHub Pages，用網址開就正常（你原本就要做的）。</li>" +
        "<li><b>手機想先看</b>：電腦跑上面的指令，手機連同一個 Wi-Fi 開 <b>http://電腦IP:8765</b> 。</li>" +
      "</ol>" +
      '<p class="small" style="margin-top:12px">原始錯誤：' + esc(String(state.dataError || "unknown")) + "</p>" +
    "</div>";
  }

  function render() {
    if (state.dataError) { view.innerHTML = dataErrorHtml(); return; }
    var route = currentRoute();
    if (route !== state.route) {
      state.route = route;
      closeSheet();
      view.innerHTML = "";
    }
    ROUTES[route]();
    view.className = "view route-" + route + ((state.pick && state.pick.on && route === "search") ? " picking" : "");
    // 今日頁不需要右側摘要（內容重複），桌機把右欄讓給主內容
    var lay = document.querySelector(".layout");
    if (lay) lay.classList.toggle("no-side", route === "today" || route === "ex");
    renderSide();
    state.lastRendered = location.hash;

    $("#page-title").textContent = (route === "today" && state.day && state.day !== todayKey())
      ? "回顧 " + dayLabel(state.day) : (TITLES[route] || "");
    document.querySelectorAll(".tab").forEach(function (a) {
      a.classList.toggle("active", a.getAttribute("data-tab") === route);
    });
    window.scrollTo(0, 0);
    if (route === "stats") initStatsNav();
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
        (function () {
          var bs = bodyStats(), pl = bs && bs.plan;
          if (!pl) return "";
          var cur = kg === null ? (prev ? prev.kg : null) : kg;
          var left = cur === null ? pl.diff : pl.kg - cur;
          return '<div class="side-sub">目標 ' + fmt(pl.kg, 1) + " kg · " +
            (Math.abs(left) < 0.05 ? "達成了" : "還差 " + fmt(Math.abs(left), 1) + " kg") + "</div>";
        })() +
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
  // 分段跳轉條（統計頁／身體頁）：掛在 document 只註冊一次，換頁也不會累積
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-jump]");
    if (!b) return;
    var sec = document.getElementById(b.getAttribute("data-jump"));
    if (!sec) return;
    // 跳到收合著的段落時先展開，不然只會看到一顆標題
    var body = sec.querySelector(".sec-body[hidden]");
    if (body) {
      var head = sec.querySelector(".sec-head");
      body.removeAttribute("hidden");
      if (head) {
        head.setAttribute("aria-expanded", "true");
        var sg = head.querySelector(".sec-sign");
        if (sg) sg.textContent = "－";
        state.statsOpen[head.getAttribute("data-sec")] = true;
      }
    }
    JUMP_HOLD = { id: b.getAttribute("data-jump"), until: Date.now() + 1200 };
    sec.scrollIntoView({ behavior: "smooth", block: "start" });
    // 讓剛點的標籤立刻亮（捲動事件不一定會觸發，例如頁面已經在最底）
    var navEl = b.parentNode;
    if (navEl && navEl.querySelectorAll) {
      navEl.querySelectorAll("[data-jump]").forEach(function (x) {
        if (x === b) x.setAttribute("aria-current", "true");
        else x.removeAttribute("aria-current");
      });
    }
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
    // 今日頁小卡：點標題列展開／收合（直接改 DOM，不重繪，免得打到正在輸入的欄位）
    view.addEventListener("click", function (e) {
      var head = e.target.closest && e.target.closest("[data-mini]");
      if (!head || e.target.closest("input,button.link-btn")) return;
      var k = head.getAttribute("data-mini");
      // v115：卡片已合併成一張「接下來」，body 改從自己所屬的列（或卡）裡找
      var row = head.parentNode;
      var body = row && row.querySelector && row.querySelector(".mini-body");
      if (!body) return;
      var open = body.hasAttribute("hidden");
      if (open) body.removeAttribute("hidden"); else body.setAttribute("hidden", "");
      head.setAttribute("aria-expanded", open ? "true" : "false");
      var sign = head.querySelector(".mini-sign");
      if (sign) sign.textContent = open ? "－" : "＋";
      state.todayOpen[k] = open;
      state.todayOpenTouched = true;
    });
    // 統計頁段落：點標題列收合／展開（直接改 DOM）
    view.addEventListener("click", function (e) {
      var head = e.target.closest && e.target.closest("[data-sec]");
      if (!head) return;
      var k = head.getAttribute("data-sec");
      var body = head.parentNode.querySelector(".sec-body");
      if (!body) return;
      var open = body.hasAttribute("hidden");
      if (open) body.removeAttribute("hidden"); else body.setAttribute("hidden", "");
      head.setAttribute("aria-expanded", open ? "true" : "false");
      var sg = head.querySelector(".sec-sign");
      if (sg) sg.textContent = open ? "－" : "＋";
      state.statsOpen[k] = open;
    });
    // 統計摘要：四格 KPI 上方，明細收在「看全部」後面（v113）
    view.addEventListener("click", function (e) {
      var tg = e.target.closest && e.target.closest("[data-sum-more]");
      if (!tg) return;
      var card = tg.closest(".card");
      var box = card && card.querySelector(".sum-rows");
      if (!box) return;
      var open = box.hasAttribute("hidden");
      if (open) box.removeAttribute("hidden"); else box.setAttribute("hidden", "");
      state.sumOpen = open;
      tg.setAttribute("aria-expanded", open ? "true" : "false");
      tg.textContent = open ? "收起明細" : "看全部 " + tg.getAttribute("data-sum-more") + " 項明細";
    });
    // 今日收支：一行摘要，點「明細」才展開運動與 7700 kcal 說明
    view.addEventListener("click", function (e) {
      var tg = e.target.closest && e.target.closest("[data-bal]");
      if (!tg) return;
      var box = tg.closest(".balance");
      var more = box && box.querySelector(".bal-more");
      if (!more) return;
      var open = more.hasAttribute("hidden");
      if (open) more.removeAttribute("hidden"); else more.setAttribute("hidden", "");
      state.balOpen = open;
      tg.textContent = open ? "收起" : "明細";
      tg.setAttribute("aria-expanded", open ? "true" : "false");
    });
    // 備份提醒條：下載備份／3 天後再說
    view.addEventListener("click", function (e) {
      if (e.target.id === "bk-now") { exportJson(); render(); return; }
      if (e.target.id === "bk-later") {
        var b = backupState();
        b.snooze = Date.now() + 3 * 86400000;
        saveBackupState(b);
        render();
        toast("3 天內不會再提醒");
      }
    });
    // 多選加入：切換、餐別、清除、加入（掛在 #view 上只註冊一次）
    view.addEventListener("click", function (e) {
      if (e.target.id === "pick-toggle") {
        state.pick.on = !state.pick.on;
        state.pick.ids = [];
        state.pick.dids = [];
        render();
        return;
      }
      var pm = e.target.closest && e.target.closest("[data-pb-meal]");
      if (pm) {
        state.pick.meal = pm.getAttribute("data-pb-meal");
        renderPickBar();
        return;
      }
      if (e.target.id === "pick-clear") {
        state.pick.ids = [];
        state.pick.dids = [];
        render();
        return;
      }
      if (e.target.id === "pick-add") { addPicked(); return; }
    });
    // 統計頁長條 → 直接跳到那一天的今日頁（不用一天一天按 ‹ ›）
    view.addEventListener("click", function (e) {
      var vsBtn = e.target.closest && e.target.closest("[data-ex-vs]");
      if (vsBtn) { state.exVsOpen = !state.exVsOpen; render(); return; }
      var bfBtn = e.target.closest && e.target.closest("[data-bf-open]");
      if (bfBtn) {
        state.bfOpen = !state.bfOpen; render();
        var keep = document.querySelector(".bf-list, [data-bf-open]");
        if (state.bfOpen && keep) keep.scrollIntoView({ block: "nearest" });
        return;
      }
      var tpo = e.target.closest && e.target.closest("[data-topopen]");
      if (tpo) {
        var tk2 = tpo.getAttribute("data-topopen");
        state.topOpen = state.topOpen === tk2 ? null : tk2;
        render();
        var keepEl = document.querySelector(".top-row.open");
        if (keepEl) keepEl.scrollIntoView({ block: "nearest" });
        return;
      }
      var abBtn = e.target.closest && e.target.closest("[data-after]");
      if (abBtn) {
        var aid = abBtn.getAttribute("data-after");
        state.afterOpen = state.afterOpen === aid ? null : aid;
        render();
        var keepAb = document.querySelector('.ab-row[aria-expanded="true"]');
        if (keepAb) keepAb.scrollIntoView({ block: "nearest" });
        return;
      }
      var hpBtn = e.target.closest && e.target.closest("[data-hpact]");
      if (hpBtn) {
        var spec = hpBtn.getAttribute("data-hpact").split(":");
        var kind = spec[0], hm2 = spec[1];
        if (kind === "veggie") {
          var vd = (state.dishes || []).filter(function (y) { return y.name === "燙青菜（一盤）"; })[0];
          if (!vd) { toast("找不到「燙青菜」這道"); return; }
          addDishEntry(vd, vd.unit === "serving" ? 1 : (Number(vd.grams) || 100), hm2, todayKey());
          addNote = null;
          render();
          toast("已加一盤青菜到今天的" + mealLabel(hm2) + " · " + fmt(vd.kcal) + " kcal");
          return;
        }
        if (kind === "qf") {
          state.quickFill = todayKey();
          state.qfMeal = hm2;
          state.quickFillFrom = location.hash || "#/stats";
          if (location.hash === "#/today") render();
          else location.hash = "#/today";
          return;
        }
      }
      var mpBtn = e.target.closest && e.target.closest("[data-mp-meal]");
      if (mpBtn) {
        var mpM = mpBtn.getAttribute("data-mp-meal"), mpN = mpBtn.getAttribute("data-mp-name");
        var cutoff = shiftKey(todayKey(), -60);
        var src = null;
        state.entries.forEach(function (x) {
          if (x.meal !== mpM || x.date < cutoff || x.name !== mpN) return;
          if (!src || (x.ts || 0) >= (src.ts || 0)) src = x;
        });
        if (!src) { toast("找不到這一筆，用「＋ 加」手動加"); return; }
        var e2 = addFromHistory(src, mpM, viewDay());
        render();
        toast("已記到" + mealLabel(mpM) + "：" + displayName(e2.name) + " · " + fmt(e2.kcal) + " kcal");
        return;
      }
      var hgBtn = e.target.closest && e.target.closest("[data-hgfill]");
      if (hgBtn) {
        var hm = hgBtn.getAttribute("data-hgfill");
        var pick = mvFixList(true).slice(0, 2), added = [], pk = 0;
        pick.forEach(function (nm) {
          var d = (state.dishes || []).filter(function (y) { return y.name === nm; })[0];
          if (!d) return;
          addDishEntry(d, d.unit === "serving" ? 1 : (Number(d.grams) || 100), hm, todayKey());
          added.push(d.name); pk += Number(d.p) || 0;
        });
        if (!added.length) { toast("找不到可以補的品項"); return; }
        addNote = null;                                  // 這句是「補缺口」，不用再講比平常多
        render();
        toast("已補今天" + mealLabel(hm) + "：" + added.join("、") + " · 蛋白 +" + fmt(pk, 1) + " g");
        return;
      }
      var pfa = e.target.closest && e.target.closest("[data-planfixall]");
      if (pfa) {
        var rg = RECAP_RANGE;
        if (!rg) return;
        var rc0 = planRecap(rg);
        var targets = ((rc0 && rc0.rows) || []).filter(function (x) {
          return x.fix.length && x.fixK >= x.planK * 0.5;
        });
        if (!targets.length) { toast("這些餐排不進菜單"); return; }
        var n = 0, lastNames = [];
        targets.forEach(function (x) {
          var nm = fixPlanMeal(x.date, x.meal, x.fix.join(","));
          if (nm && nm.length) { n++; lastNames = nm; }
        });
        if (!n) { toast("這些餐排不進菜單"); return; }
        render();
        var sec2 = document.getElementById("s-plan");
        if (sec2) sec2.scrollIntoView({ block: "start" });
        toast("已把 " + n + " 餐定進菜單，之後重排會排這些");
        return;
      }
      var lt = e.target.closest && e.target.closest("[data-lighten]");
      if (lt) {
        var lm2 = lt.getAttribute("data-lighten");
        var r2 = lightenPlanMeal(lm2);
        if (!r2) { toast("明天這餐找不到更輕的替代"); return; }
        var lg = loadLighten();
        lg[todayKey()] = { meal: lm2, from: r2.from || "", name: r2.name, removed: !!r2.removed };
        saveLighten(lg);
        render();
        var s3 = document.getElementById("today-close");
        if (s3) s3.scrollIntoView({ block: "center" });
        toast(r2.removed ? "明天" + mealLabel(lt.getAttribute("data-lighten")) + "少一份 " + r2.name
          : "明天" + mealLabel(lt.getAttribute("data-lighten")) + "換成 " + r2.name);
        return;
      }
      var pmm = e.target.closest && e.target.closest("[data-apply-meal]");
      if (pmm) {
        applyPlanMeal(todayKey(), pmm.getAttribute("data-apply-meal"));
        return;
      }
      var pf = e.target.closest && e.target.closest("[data-planfix]");
      if (pf) {
        var pv = String(pf.getAttribute("data-planfix") || "").split("|");
        var done2 = fixPlanMeal(pv[0], pv[1], pv[2]);
        if (!done2) { toast("這餐排不進菜單"); return; }
        render();
        var sec = document.getElementById("s-plan");
        if (sec) sec.scrollIntoView({ block: "start" });
        toast("以後" + mealLabel(pv[1]) + "就排：" + done2.join("、"));
        return;
      }
      var tu = e.target.closest && e.target.closest("[data-tmuse]");
      if (tu) {
        var pair = String(tu.getAttribute("data-tmuse")).split("|");
        var ids2 = dayDishIds(todayKey(), pair[1]);
        var n2 = setPlanMealFrom(pair[0], pair[1], ids2);
        if (!n2) { toast("今天這餐沒有可以套用的紀錄"); return; }
        render();
        toast("明天" + mealLabel(pair[1]) + "改成今天吃的 " + n2 + " 道");
        return;
      }
      var gp = e.target.closest && e.target.closest("[data-goplan]");
      if (gp) {
        if (location.hash === "#/plan") render();
        else location.hash = "#/plan";
        return;
      }
      var gd = e.target.closest && e.target.closest("[data-goday]");
      if (gd) {
        var gk = gd.getAttribute("data-goday");
        if (gk) { state.day = gk >= todayKey() ? null : gk; navigate("#/today"); }
        return;
      }
      var wkb = e.target.closest && e.target.closest("[data-wk]");
      if (wkb) {
        // 月模式點某一週 → 切到週模式，並捲到「逐日熱量」讓他自己看那一週
        state.stats.period = "week";
        state.stats.offset = Number(wkb.getAttribute("data-wk")) || 0;
        saveStatsPos();
        state.statsOpen.day = true;      // 直接展開「逐日熱量」，一鍵就看到那一週
        render();
        var daySec = document.getElementById("s-day");
        if (daySec) daySec.scrollIntoView({ block: "start", behavior: "smooth" });
        return;
      }
      var col = e.target.closest && e.target.closest(".bar-col[data-day], .kbar[data-day], .mc-cell[data-day], .vs-day[data-day], .todo-row[data-day]");
      if (!col) return;
      var key = col.getAttribute("data-day");
      if (!key) return;
      state.day = key;
      if (col.getAttribute("data-qfill") || col.getAttribute("data-blank")) {
        // 從「有動但沒記」或月曆空白格點進來 → 今日頁直接開快填
        state.quickFill = key;
        state.qfMeal = null;
        state.quickFillFrom = location.hash || "#/stats";
      }
      if (location.hash === "#/today") render();
      else location.hash = "#/today";
      toast("正在看 " + dayLabel(key));
    });
    setTodayChip();
    loadLocal();
    requestPersist();
    loadWaterWeight();
    loadMisses();
    loadFavs();
    loadProfile();
    loadViewSpan();
    loadLabs();
    loadTags();
    loadCustom();
    loadMyDishes();
    loadSets();
    loadPlan();
    loadPlanFit();
    loadPlanPin();
    view.innerHTML = '<div class="empty"><b>正在載入食物資料…</b>第一次開啟需要幾秒鐘。</div>';
    Promise.all([loadData(), loadPortionTable(), loadDishes()]).then(function () {
      if (state.dataError) {
        view.innerHTML = dataErrorHtml();
        return;
      }
      mergeCustom();
      pruneFavs();
      var fixedS = backfillSugar();
      if (fixedS) toast("已幫舊紀錄補上糖量：" + fixedS + " 筆");
      if (!location.hash) {
        var sr = state.profile.startRoute;
        location.hash = sr === "today" ? "#/today" : (sr === "ex" ? "#/ex" : "#/search");
      }
      render();
    });
  }

  document.addEventListener("DOMContentLoaded", boot);

  // 離線快取（只有 https 且為頂層頁面時才註冊）
  // 順便偵測新版本：sw.js 一改、Deploy 之後，這裡會跳出「有新版本可用」，按一下就用新版重新載入
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    window.addEventListener("load", function () {
      var bar = document.getElementById("updbar");
      function showUpdate() {
        if (!bar) return;
        bar.hidden = false;
      }
      navigator.serviceWorker.register("sw.js").then(function (reg) {
        if (reg.waiting && navigator.serviceWorker.controller) showUpdate();  // 上次沒按更新
        reg.addEventListener("updatefound", function () {
          var nw = reg.installing;
          if (!nw) return;
          nw.addEventListener("statechange", function () {
            if (nw.state === "installed" && navigator.serviceWorker.controller) showUpdate();
          });
        });
        // 回到前景時主動檢查一次，避免一直開著沒發現新版
        document.addEventListener("visibilitychange", function () {
          if (!document.hidden) reg.update().catch(function () {});
        });
        setInterval(function () { if (!document.hidden) reg.update().catch(function () {}); }, 30 * 60 * 1000);
      }).catch(function () {});

      if (bar) {
        document.getElementById("upd-go").addEventListener("click", function () {
          // sw.js 用 skipWaiting + clients.claim、且快取名有版本號，重新載入即取到新檔案
          location.reload();
        });
        document.getElementById("upd-x").addEventListener("click", function () { bar.hidden = true; });
      }
    });
  }
})();
