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
  var DEFAULT_GOALS = { kcal: 2000, protein: 100, fat: 60, carb: 260, water: 2000 };

  var DEFAULT_PROFILE = {
    sex: "male", age: null, height: null, weight: null,
    level: "1.375", goal: "maintain", conditions: [],
    targetWeight: null, targetWeeks: null,  // 目標體重（kg）與希望用幾週達成（留空＝安全速度）
    exGoal: "glucose_weight_recovery", exTime: "standard", exFoot: "auto"  // 運動情境：目標／時間／腳況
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
    mode: "food", dishCat: "全部",            // 搜尋頁：食物／料理
    recipe: null, recipeQ: "",                // 組合料理建立器
    disp: {},                   // 官方名稱 → 顯示名稱
    water: {}, weight: {},      // 喝水（ml，按日期）／體重（kg，按日期）
    misses: [],                 // 查不到的品名（待補清單）
    plan: null,                 // 一週菜單（diet.plan.v1），起點是今天
    shop: null,                 // 買菜清單的勾選狀態（diet.shop.v1）
    favs: { foods: [], dishes: [] },   // 我的最愛（釘在搜尋首頁）
    profile: Object.assign({}, DEFAULT_PROFILE), activity: {},
    stats: { period: "week", offset: 0 },
    exQ: "", exCat: "全部",     // 運動頁：搜尋字串與分類
    labs: {},                   // 檢驗數值（只做記錄與趨勢）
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

  // 一列食物（可帶星標）
  function foodRowHtml(f, opts) {
    opts = opts || {};
    var sub = [];
    if (isOfficialDiff(f)) sub.push("官方 " + f[F.name]);
    if (f[F.protein] !== null) sub.push("蛋白 " + fmt(f[F.protein], 1) + "g");
    if (f[F.fat] !== null) sub.push("脂肪 " + fmt(f[F.fat], 1) + "g");
    if (f[F.carb] !== null) sub.push("碳水 " + fmt(f[F.carb], 1) + "g");
    var fav = isFav("food", f[F.id]);
    return '<div class="food" role="button" tabindex="0" data-id="' + f[F.id] + '">' +
      '<span class="food-main">' +
        '<span class="food-name">' + esc(displayName(f[F.name])) + flagHtml(foodFlags(f)) + "</span>" +
        '<span class="food-sub">' + esc(sub.join(" · ")) + "</span>" +
      "</span>" +
      '<span class="food-kcal">' + fmt(f[F.kcal]) +
        "<small>" + (opts.per100 === false ? "kcal / 份" : "kcal / 100g") + "</small></span>" +
      '<button class="fav" data-fav-kind="food" data-fav-id="' + f[F.id] + '" aria-pressed="' + fav +
        '" title="' + (fav ? "從我的最愛移除" : "加到我的最愛") + '">' + (fav ? "★" : "☆") + "</button>" +
      "</div>";
  }

  // 一列料理（可帶星標）
  function dishRowHtml(d) {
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
    return '<div class="food" role="button" tabindex="0" data-did="' + d.numId + '">' +
      '<span class="food-main">' +
        '<span class="food-name">' + esc(d.name) + dishBadge(d) + flagHtml(dishFlags(d)) + "</span>" +
        '<span class="food-sub">' + esc(sub.join(" · ")) + "</span>" +
      "</span>" +
      '<span class="food-kcal">' + fmt(d.kcal) + "<small>kcal / 份</small></span>" +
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
        : "還差 " + fmt(150 - w.min) + " 分鐘（約 " + Math.ceil((150 - w.min) / 10) + " 天各 10 分鐘）") +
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
      '<p class="card-sub">只做記錄、趨勢與「檢驗前 30 天吃了什麼」，不做判讀。參考區間為常用值，實際以你的檢驗報告為準。</p>' +
      form +
      (keys.length ? '<div class="lab-now"><p class="small" style="margin:12px 0 6px">最新一筆 ' +
        esc(latest.slice(5).replace("-", "/")) + (prev ? "（▲▼ 對比 " + esc(prev.slice(5).replace("-", "/")) + "）" : "（還沒有上一筆可比）") +
        "</p>" + latestRows + "</div>" : "") +
      (keys.length ? '<div class="lab-history">' + history + "</div>" : "") +
      '<p class="small" style="margin-top:10px">檢驗日期與數值存在這台手機（' + LAB_KEY + "），不會上傳。數值異常請回診，App 不做診斷。</p>" +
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
        id: Date.now(), name: nm, meal: meal, ts: Date.now(),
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
  var DISH_CAT_ORDER = ["連鎖品牌", "早餐", "飯類", "麵類", "麵食點心", "小吃", "湯品", "配菜", "飲料", "我的料理"];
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
  function searchDishes(q, cat) {
    var s = String(q || "").trim().toLowerCase();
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
      meal: meal, date: date || todayKey(), ts: Date.now(), dish: true
    };
    if (opt && opt.sweet) { e.sweet = opt.sweet; e.sugar = opt.sugar * r; }
    // 品牌飲料有糖量；品牌食品（麥當勞等）與估算料理沒有糖資料 → 留 undefined，統計時視為「未知」
    if (opt && opt.sugar !== undefined) e.s = opt.sugar * r;
    state.entries.push(e);
    saveEntries();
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
  function dishBadge(d) {
    if (d.source === "brand") {
      return '<span class="badge brand">' + esc(d.brand || "品牌") + "</span>";
    }
    var cls = d.source === "official" ? "ok" : (d.source === "mine" ? "mine" : "est");
    return '<span class="badge ' + cls + '">' + esc(d.sourceLabel || "") + "</span>";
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
      ? "這台裝置還沒備份過，目前有 " + state.entries.length + " 筆飲食紀錄。"
      : "已經 " + d + " 天沒備份了，現在有 " + state.entries.length + " 筆飲食紀錄。";
    return '<div class="notice warn backup-bar">' +
      "<div style=\"flex:1;min-width:180px\"><b>建議先備份</b><br>" + esc(txt) +
      "瀏覽器（尤其 iPhone）久沒開可能會清掉本機資料。</div>" +
      '<div class="backup-acts">' +
        '<button class="mini-btn solid" id="bk-now">下載備份</button>' +
        '<button class="mini-btn" id="bk-later">3 天後再說</button>' +
      "</div></div>";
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
    return '<p class="tiny" style="margin:8px 2px 0;line-height:1.5;color:#6b7873">糖只計算有糖資料的品項（約佔今天熱量的 ' +
      fmt(cover * 100, 0) + "%），估算料理與部分品牌食品沒有糖資料，所以實際糖量會比這個數字高。</p>";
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
  function renderBody() {
    var p = state.profile;
    view.innerHTML =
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
        '<p class="card-title">運動紀錄</p>' +
        '<p class="card-sub">運動已經移到「今日」頁：238 種運動、情境組合與本週 150 分鐘進度都在那裡，這裡不重複一份。</p>' +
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
      '<div class="card">' +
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
      "</div>" +
      planCard(st) +
      paceCard(st) +
      calCard(st) +
      labsCard() +
      '<div class="card">' +
        '<p class="card-title">依你的狀況提醒</p>' +
        conditionNotes(st).map(function (t) { return '<p class="small" style="margin:0 0 8px;line-height:1.6">• ' + esc(t) + "</p>"; }).join("") +
      "</div>";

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
  function bindDayHint() {
    var b = $("#hint-today");
    if (b) b.addEventListener("click", function () {
      state.day = null;
      toast("已回到今天");
      render();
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

  function renderSearchFoods() {
    var cats = ["全部"].concat(state.categories);
    view.innerHTML = modeSeg() + dayHintBar() +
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

    bindModeSeg();
    bindDayHint();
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
      var star = e.target.closest(".fav");
      if (star) {
        e.preventDefault(); e.stopPropagation();
        var added = toggleFav("food", star.getAttribute("data-fav-id"));
        toast(added ? "已加到我的最愛" : "已從我的最愛移除");
        updateResults();
        return;
      }
      var row = e.target.closest(".food");
      if (!row) return;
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
    view.innerHTML = modeSeg() + dayHintBar() +
      '<div class="search-box">' +
        '<span class="icon">🍜</span>' +
        '<input id="q" type="search" inputmode="search" autocomplete="off" ' +
          'placeholder="搜尋料理，例如：滷肉飯、牛肉麵、珍奶" value="' + esc(state.query) + '" />' +
        '<button class="clear" id="clear-q" aria-label="清除">×</button>' +
      "</div>" +
      '<div class="chips" id="dcats">' +
        cats.map(function (c) {
          return '<button class="chip" data-dcat="' + esc(c) + '" aria-pressed="' +
            (state.dishCat === c ? "true" : "false") + '">' + esc(c) + "</button>";
        }).join("") +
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
    $("#new-recipe").addEventListener("click", function () {
      state.recipe = { id: null, name: "", serving: "", items: [] };
      state.recipeQ = "";
      navigate("#/recipe");
    });
    $("#dresults").addEventListener("click", function (e) {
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
    var list, title = "", favBlock = "";
    if (!state.query.trim() && state.dishCat === "全部") {
      var fds = favDishes();
      if (fds.length) {
        favBlock = '<div class="section-title">我的最愛（' + fds.length + "）</div>" +
          fds.map(dishRowHtml).join("");
      } else {
        favBlock = '<div class="fav-tip">☆ 在料理右邊點星星，常吃的就會釘在這裡</div>';
      }
      list = recentDishes(6);
      title = list.length ? "最近記錄" : "全部料理";
      if (!list.length) list = sortDishes(allDishes());
    } else {
      list = searchDishes(state.query, state.dishCat);
      title = state.query.trim() ? "搜尋結果" : state.dishCat;
    }
    var html = favBlock;
    if (title) {
      html += '<div class="section-title">' + esc(title) +
        (state.query.trim() || state.dishCat !== "全部" ? "（" + list.length + "）" : "") + "</div>";
    }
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
      html += list.map(function (d) { return dishRowHtml(d); }).join("");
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

  function updateResults() {
    var box = $("#results");
    if (!box) return;
    var list, title = "", favBlock = "";
    var browsing = !state.query.trim() && state.cat === "全部";
    if (browsing) {
      // 我的最愛：常用的食物釘在最上面，不必每次搜
      var ff = favFoods(), fd = favDishes();
      if (ff.length || fd.length) {
        favBlock = '<div class="section-title">我的最愛（' + (ff.length + fd.length) + "）</div>" +
          ff.map(function (f) { return foodRowHtml(f); }).join("") +
          fd.map(function (d) { return dishRowHtml(d); }).join("");
      } else {
        favBlock = '<div class="fav-tip">☆ 在品項右邊點星星，常吃的就會釘在這裡最上面</div>';
      }
      list = recentFoods(8);
      title = list.length ? "最近記錄" : "全部食物";
      if (!list.length) list = searchFoods("", "全部");
    } else {
      list = searchFoods(state.query, state.cat);
      title = state.query.trim() ? "搜尋結果" : state.cat;
    }
    var html = favBlock;
    if (title) html += '<div class="section-title">' + esc(title) + (state.query.trim() || state.cat !== "全部" ? "（" + list.length + "）" : "") + "</div>";
    if (!list.length) {
      var missN = missCount(state.query.trim());
      html += '<div class="empty"><b>查不到這個食物</b>換個關鍵字，或自己新增一筆。<br><br>' +
              '<button class="btn" id="empty-add" style="width:auto;padding:10px 18px;font-size:15px">＋ 新增「' +
              esc(state.query.trim() || "自訂食物") + "」</button>" +
              (state.query.trim()
                ? '<br><button class="btn secondary" id="empty-miss" style="width:auto;padding:9px 16px;font-size:14px;margin-top:8px">' +
                  (missN ? "已記下（第 " + missN + " 次）" : "＋ 記下來，之後補") + "</button>"
                : "") +
              "</div>";
    } else {
      html += list.map(function (f) { return foodRowHtml(f); }).join("");
    }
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
  function eatingSuggestions(t, g, limit) {
    var left = g.kcal - t.kcal;
    var pGap = Math.max(0, (g.protein || 0) - t.protein);
    if (left < 150) return { left: left, pGap: pGap, list: [] };
    var cap = Math.min(left * 0.85, 900);
    // 建議「一道菜」而不是生食材：從內建料理＋品牌＋我的料理裡挑，
    // 一份的熱量要吃得下（不超過剩餘的 85%），三大營養素齊全才納入
    var pool = allDishes().filter(function (d) {
      var k = Number(d.kcal);
      if (!(k > 0) || k > cap) return false;
      if (d.p === null || d.p === undefined) return false;
      return true;
    });
    var picked = [], usedCat = {};
    var take = function (list) {
      list.forEach(function (d) {
        if (picked.length >= (limit || 4)) return;
        var c = String(d.cat || "");
        if ((usedCat[c] || 0) >= 1) return;
        usedCat[c] = 1;
        picked.push(d);
      });
    };
    if (pGap >= 15) {
      // 蛋白質還差很多 → 每 1 kcal 能給多少蛋白質高者優先（肉類、魚、豆製品的主菜）
      take(pool.filter(function (d) { return Number(d.p) >= 10; })
        .sort(function (a, b) {
          return (Number(b.p) / Number(b.kcal)) - (Number(a.p) / Number(a.kcal));
        }));
    } else {
      // 蛋白質差不多 → 挑熱量剛好補上剩一半的那一道
      var target = left / 2;
      take(pool.slice().sort(function (a, b) {
        return Math.abs(Number(a.kcal) - target) - Math.abs(Number(b.kcal) - target);
      }));
    }
    return { left: left, pGap: pGap, list: picked };
  }

  // ---------------------------------------------------------------- 畫面：今日
  function renderToday() {
    var dayKey = viewDay();
    var isToday = dayKey === todayKey();
    var list = entriesOf(dayKey);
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

    // 今日頁那一行：本週還剩多少額度、今天建議吃多少（週預算制）
    function weekNote() {
      var wb = weekBudget(todayKey());
      if (!wb.logged) return "";
      var ahead = wb.diff > wb.goal * 0.15;
      return '<div class="weeknote">' +
        '本週額度還剩 <b>' + fmt(Math.max(0, wb.left)) + " kcal</b>（還有 " + wb.daysLeft + " 天）" +
        (ahead ? '· 已超前 <b class="hi">' + fmt(wb.diff) + " kcal</b>"
          : (Math.abs(wb.diff) <= wb.goal * 0.15 ? "· 進度正常" : "")) +
        '<span class="wk-more"><a href="#/stats">看本週額度 →</a></span>' +
      "</div>";
    }

    // 今日收支：只算「吃 vs 目標」，運動另外列（依你的要求，運動不併進每日目標）
    function balanceHtml() {
      if (!t.kcal && !actBurn) return "";
      var dnet = t.kcal - g.kcal;                    // 負＝赤字
      var perG = function (k) { return k / 7700 * 1000; };   // 7700 kcal ≈ 1 kg 脂肪
      var word = dnet < -15 ? "赤字" : dnet > 15 ? "盈餘" : "打平";
      var cls = dnet < -15 ? "ok" : dnet > 15 ? "hi" : "";
      var rows = '<div class="bal-row"><span>吃 ' + fmt(t.kcal) + " − 目標 " + fmt(g.kcal) + "</span>" +
        '<b class="' + cls + '">' + word +
          (Math.abs(dnet) >= 15 ? " " + fmt(Math.abs(dnet)) + " kcal" : "（±15 內）") + "</b></div>";
      if (Math.abs(dnet) >= 15) {
        rows += '<div class="bal-row"><span>對體重的影響</span><b class="' + cls + '">' +
          (dnet < 0 ? "−" : "＋") + fmt(Math.abs(perG(dnet)), 0) + " g／日</b></div>";
      }
      if (actBurn) {
        var all = dnet - actBurn;
        rows += '<div class="bal-row"><span>運動消耗（另外算）</span><b>' + fmt(actBurn) + " kcal</b></div>" +
          '<div class="bal-row"><span>兩項合計</span><b class="' + (all < 0 ? "ok" : "hi") + '">' +
            (all < 0 ? "赤字 " : "盈餘 ") + fmt(Math.abs(all)) + " kcal（≈ " +
            (all < 0 ? "−" : "＋") + fmt(Math.abs(perG(all)), 0) + " g）</b></div>";
      }
      return '<div class="balance">' + rows +
        '<p class="small" style="margin:6px 0 0">7700 kcal ≈ 1 kg 脂肪，這是估算。運動沒有併進每日目標，只算在這一格。</p></div>';
    }

    var mealsHtml = MEALS.map(function (m) {
      var items = list.filter(function (e) { return e.meal === m.k; });
      if (!items.length) return "";
      var sub = totalsOf(items);
      var yItems = yesterday.filter(function (e) { return e.meal === m.k; });
      var copyBtn = yItems.length
        ? '<button class="mini-btn" data-copy="' + m.k + '" data-copy-date="' + yKey + '"' +
          ' title="把昨天的' + m.label + '再加一次">複製昨天</button>'
        : "";
      var setBtn = '<button class="mini-btn" data-save-set="' + m.k + '"' +
        ' title="把這一餐存成常用組合，之後一鍵加回">存成組合</button>';
      return '<div class="meal">' +
        '<div class="meal-head"><span>' + m.label + "</span>" +
          '<span class="meal-head-right">' + fmt(sub.kcal) + " kcal" + setBtn + copyBtn + "</span></div>" +
        items.map(function (e) {
          return '<div class="entry">' +
            '<div class="entry-main">' +
              '<div class="entry-name">' + esc(displayName(e.name)) + "</div>" +
              '<div class="entry-sub">' + (e.unit === "serving" ? fmt(e.grams, 1) + " 份" : fmt(e.grams) + " g") +
                (e.na ? " · 品牌未公告三大營養素"
                  : " · 蛋白 " + fmt(e.p, 1) + " · 脂肪 " + fmt(e.f, 1) + " · 碳水 " + fmt(e.c, 1)) + "</div>" +
            "</div>" +
            '<div class="entry-kcal">' + fmt(e.kcal) + "</div>" +
            '<button class="icon-btn" data-del="' + e.ts + '" aria-label="刪除">✕</button>' +
          "</div>";
        }).join("") +
      "</div>";
    }).join("");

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
      '<div class="card hero">' +
        '<div class="hero-kcal">' + fmt(t.kcal) + "<span>kcal</span></div>" +
        '<div class="hero-sub">目標 ' + fmt(g.kcal) + " kcal · " + (t.kcal > g.kcal ? "超出 " + fmt(t.kcal - g.kcal) + " kcal" : "還可以吃 " + fmt(left) + " kcal") + "</div>" +
        (streak > 1 ? '<div class="streak">🔥 已連續記錄 ' + streak + " 天</div>" : "") +
        '<div class="progress"><i style="width:' + pct + "%;background:" + (t.kcal > g.kcal ? "#d98324" : "#0f7b5f") + '"></i></div>' +
        '<div class="macros">' +
          macro("蛋白質", t.protein, g.protein, "#2f7fd4") +
          macro("脂肪", t.fat, g.fat, "#b06fc9") +
          macro("碳水", t.carb, g.carb, "#37a06a") +
          macro("糖", t.sugar, SUGAR_GOAL, t.sugar > SUGAR_GOAL ? "#d98324" : "#e08c3a") +
        "</div>" +
        (sugarNote(t) || "") +
        balanceHtml() +
        weekNote() +
      "</div>" +
      (list.length ? "" :
        '<div class="empty"><b>' + (isToday ? "今天" : "這一天") + '還沒有紀錄</b>' +
        (isToday ? "到「搜尋」找食物，加入早餐或午餐吧。" : "可以到「搜尋」找食物補記當時吃了什麼。") +
        '<br><br><a class="btn" href="#/search" style="text-decoration:none">去找食物</a></div>') +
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
        return '<div class="card sets">' +
          '<p class="card-title">常用組合</p>' +
          '<p class="card-sub">一鍵把整組加進今天的那一餐' +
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
        "</div>";
      })() +
      mealsHtml +
      (function () {
        if (!list.length) return "";
        var sug = eatingSuggestions(t, g, 4);
        if (!sug.list.length) {
          if (sug.left < 0) return '<div class="card sugg"><p class="card-title">今天已經超過目標</p>' +
            '<p class="card-sub">超出 ' + fmt(-sug.left) + " kcal。想吃東西的話，先喝水或選無糖茶，" +
            "明天再從均衡的一餐開始就好。</p></div>";
          return "";
        }
        var head = "還可以吃 " + fmt(sug.left) + " kcal" +
          (sug.pGap >= 15 ? "、蛋白質還差 " + fmt(sug.pGap) + " g" : "、蛋白質差不多夠了");
        var sumK = sug.list.reduce(function (a, d) { return a + (Number(d.kcal) || 0); }, 0);
        return '<div class="card sugg">' +
          '<p class="card-title">還能吃什麼</p>' +
          '<p class="card-sub">' + esc(head) + " · 依這個缺口挑的，點一下直接加入</p>" +
          '<div class="sugg-list">' +
            sug.list.map(function (d) {
              return '<button class="sugg-row" data-sugg-did="' + d.numId + '">' +
                '<span class="sugg-main">' +
                  '<span class="sugg-name">' + esc(d.name) + dishBadge(d) + "</span>" +
                  '<span class="sugg-sub">' + esc(String(d.cat || "")) + " · " +
                    esc(d.serving || "1 份") + " · 蛋白 " + fmt(d.p, 1) + " g</span>" +
                "</span>" +
                '<span class="sugg-kcal">' + fmt(d.kcal) + "<small>kcal</small></span>" +
              "</button>";
            }).join("") +
          "</div>" +
          '<p class="small" style="margin-top:8px">這幾道合計 ' + fmt(sumK) + " kcal，還剩 " +
            fmt(Math.max(0, sug.left - sumK)) + " kcal 可再挑；一份的熱量都算進剩餘額度，" +
            "加入後份量可再調。</p>" +
        "</div>";
      })() +
      (function () {
        // 昨天有記、今天這一餐還是空的：直接給一顆「複製昨天」
        var missing = MEALS.filter(function (m) {
          return !list.some(function (e) { return e.meal === m.k; }) &&
                 yesterday.some(function (e) { return e.meal === m.k; });
        });
        if (!missing.length) return "";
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
          '<p class="small" style="margin-top:8px">依最近 14 天的紀錄排序，記越多次排越前面。' +
            "整餐常吃一樣的話，用上面餐別標題的「存成組合」更快。</p>" +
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
          ? '<p class="small" style="margin-top:10px;text-align:center">' + (isToday ? "今天 " : "這天 ") + wItems.length + " 次，共 " +
            fmt(wMl) + ' ml · <button class="link-btn" id="water-undo">撤銷上一次（' +
            fmt(wItems[wItems.length - 1].ml) + " ml）</button></p>"
          : '<p class="small" style="margin-top:10px;text-align:center">喝水也會算進統計頁；目標可在設定改。</p>') +
      "</div>" +
      // 體重：一天一筆，改了會覆蓋當天
      '<div class="card">' +
        '<p class="card-title">體重</p>' +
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
      "</div>" +
      // 運動：238 種運動庫＋情境組合（依體重與 MET 估算）
      '<div class="card" id="ex-card">' +
        '<p class="card-title">運動</p>' +
        '<div class="water-top">' +
          '<div class="water-num">' + fmt(actBurn) + "<span>kcal</span></div>" +
          '<div class="water-side">' + (isToday ? "今天" : "這天") + "消耗<br>" +
            (actItems.length ? actItems.length + " 筆紀錄" : "還沒記錄") + "</div>" +
        "</div>" +
        exWeekBar() +
        (actItems.length
          ? '<div class="act-list">' + actItems.map(function (a) {
              return '<div class="act-item"><span>' + esc(exLabel(a.type)) + " · " + fmt(a.min) + " 分鐘</span>" +
                '<span class="act-kcal">' + fmt(a.kcal) + " kcal</span>" +
                '<button class="icon-btn" data-act-del="' + a.ts + '" aria-label="刪除">✕</button></div>';
            }).join("") + "</div>"
          : "") +
        '<div class="ex-planblock">' +
          '<p class="card-title">今天做什麼</p>' +
          exModeRow("ex-goal", "目標", EX_GOALS, state.profile.exGoal) +
          exModeRow("ex-time", "時間", EX_TIMES, state.profile.exTime) +
          exModeRow("ex-foot", "腳況", EX_FEETS, state.profile.exFoot) +
          '<div id="ex-plans">' + exPlansHtml() + "</div>" +
        "</div>" +
        '<div class="ex-browse">' +
          '<p class="card-title">自己挑</p>' +
          '<div class="ex-search">🔎 <input id="ex-q" type="search" placeholder="搜尋運動：快走、啞鈴、趕豬、腳踝、坐姿" value="' +
            esc(state.exQ) + '"></div>' +
          '<div class="chips wrap ex-cats" id="ex-cats">' +
            EX_CATS.map(function (c) {
              return '<button class="chip" data-ex-cat="' + esc(c) + '" aria-pressed="' +
                (c === state.exCat ? "true" : "false") + '">' + esc(c) + "</button>";
            }).join("") + "</div>" +
          '<div class="ex-list" id="ex-list">' + exListHtml() + "</div>" +
        "</div>" +
        '<p class="small" style="margin-top:8px">依體重與 MET 估算，實際消耗因強度、地形而異；運動不併入每日目標熱量，只在「統計」另列。</p>' +
      "</div>";
    // 日期切換：可以回顧／補記過去幾天（不開放未來）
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
    if ($("#day-today")) $("#day-today").addEventListener("click", function () {
      state.day = null;
      render();
    });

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
        var today = entriesOf(dayKey);
        var added = 0, ts = Date.now();
        src.forEach(function (e, i) {
          var dup = today.some(function (t2) {
            return t2.meal === meal && t2.name === e.name && Math.abs(t2.grams - e.grams) < 0.5;
          });
          if (dup) return;
          state.entries.push(cloneEntry(e, dayKey, meal, ts + i));
          added++;
        });
        saveEntries();
        render();
        toast(added ? "已加入 " + mealLabel(meal) + " " + added + " 筆" : "這餐昨天記的今天已經有了");
      });
    });

    // 運動：情境切換、整組加入、單筆加入（事件用委派，局部重繪不會掉）
    var exCard = $("#ex-card");
    if (exCard) {
      var needWeight = function () {
        if (currentBodyWeight()) return true;
        toast("先量一次體重或到設定填體重");
        return false;
      };
      var addOne = function (type, min) {
        if (!(min > 0)) { toast("請輸入分鐘數"); return false; }
        if (!needWeight()) return false;
        var kcal = addActivity(type, min, dayKey);
        if (kcal === null) { toast("資料不足，無法記錄"); return false; }
        return kcal;
      };
      exCard.addEventListener("click", function (e) {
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
        var packBtn = e.target.closest("[data-ex-pack]");
        if (packBtn) {
          var packs = exPacks();
          var pk = packs[Number(packBtn.getAttribute("data-ex-pack"))];
          if (!pk || !needWeight()) return;
          var total = 0;
          pk.items.forEach(function (it) {
            var k = addActivity(it[0], it[1], dayKey);
            total += Number(k) || 0;
          });
          render();
          toast("已加入「" + pk.t + "」： " + fmt(pk.min) + " 分鐘 · " + fmt(total) + " kcal");
          return;
        }
        var addBtn = e.target.closest("[data-ex-add]");
        if (addBtn) {
          var type = addBtn.getAttribute("data-ex-add");
          var input = exCard.querySelector('[data-ex-min="' + type + '"]');
          var min = input && input.value ? Number(input.value) : 10;
          if (!(min > 0)) { toast("分鐘數要大於 0"); return; }
          var kcal = addOne(type, min);
          if (kcal) { render(); toast("已記 " + esc(exLabel(type)) + " " + min + " 分鐘 · " + fmt(kcal) + " kcal"); }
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
      });
      var renderExList = function () { var box = $("#ex-list"); if (box) box.innerHTML = exListHtml(); };
      var qEl = $("#ex-q");
      if (qEl) {
        qEl.addEventListener("input", function () {
          state.exQ = qEl.value;
          clearTimeout(qEl._t);
          qEl._t = setTimeout(function () {
            renderExList();
            var next = $("#ex-q");
            if (next) { next.focus(); try { next.setSelectionRange(next.value.length, next.value.length); } catch (err) {} }
          }, 150);
        });
      }
      var minEls = exCard.querySelectorAll("[data-ex-min]");
      Array.prototype.forEach.call(minEls, function (el) {
        el.addEventListener("keydown", function (ev) {
          if (ev.key !== "Enter") return;
          var btn = exCard.querySelector('[data-ex-add="' + el.getAttribute("data-ex-min") + '"]');
          if (btn) btn.click();
        });
      });
    }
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
  // 週額度：把「每日目標 × 7」當成一週預算，看現在超前或落後，換算今天建議吃多少
  // 這樣週末聚餐、生日可以挪用，不必因為一天爆掉就整週放棄
  function weekBudget(refKey) {
    var ref = refKey || todayKey();
    var p = String(ref).split("-");
    var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    var wd = (d.getDay() + 6) % 7;                       // 週一 = 0
    var startKey = shiftKey(ref, -wd);
    var goal = state.goals.kcal || 2000;
    var used = 0, logged = 0;
    for (var i = 0; i < 7; i++) {
      var k = shiftKey(startKey, i);
      var t = dayTotal(k);
      if (t.kcal > 0) { used += t.kcal; logged++; }
    }
    var daysGone = wd + 1;                                // 含今天
    var expect = goal * daysGone;
    var left = goal * 7 - used;
    var daysLeft = 7 - daysGone + 1;                      // 含今天
    return {
      ref: ref, startKey: startKey, endKey: shiftKey(startKey, 6),
      goal: goal, wkGoal: goal * 7, used: used, logged: logged,
      daysGone: daysGone, daysLeft: daysLeft,
      expect: expect, diff: used - expect,                 // 正＝超前（吃多了）
      left: left, perDay: Math.max(0, Math.round(left / daysLeft / 10) * 10),
      isCurrent: ref === todayKey()
    };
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
        sugar: t.sugar, sugarKcal: t.sugarKcal,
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
    var sumSug = days.reduce(function (a, b) { return a + b.sugar; }, 0);
    var sumSugKcal = days.reduce(function (a, b) { return a + b.sugarKcal; }, 0);
    var sumKcalAll = days.reduce(function (a, b) { return a + b.kcal; }, 0);
    var sugCover = sumKcalAll ? sumSugKcal / sumKcalAll : 0;
    var sugLogged = days.filter(function (d) { return d.sugarKcal > 0; }).length;
    var sugOver = days.filter(function (d) { return d.sugarKcal > 0 && d.sugar > SUGAR_GOAL; }).length;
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
        '<div class="bars' + (month ? " month" : "") + '">' +
          days.map(function (d) {
            // 固定用 px 算高度：% 會被同欄的數字／標籤吃掉空間，長條比例就不準
            var h = Math.round(d.kcal / max * plotH);
            var cls = !d.kcal ? " zero" : (d.kcal > goal * 1.1 ? " over" : "");
            var showLabel = !month || (Number(d.label) % 5 === 0) || Number(d.label) === 1;
            return '<div class="bar-col' + (d.future ? "" : " can-jump") + '"' +
              (d.future ? "" : ' data-day="' + d.key + '"') + ">" +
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
        row("運動消耗", (function () {
          var burn = days.reduce(function (a, d) { return a + activityKcal(d.key); }, 0);
          return burn ? fmt(burn) + " kcal" : "—";
        })()) +
        row("落在目標 ±10%", n ? onTarget + " 天" : "—") +
        row("超過目標 10% 以上", n ? over + " 天" : "—") +
        (best && n ? row("吃最多的一天", best.key.slice(5).replace("-", "/") + "（" + fmt(best.kcal) + " kcal）") : "") +
      "</div>" +
      exStatsCard(days) +
      (month ? "" : weekBudgetCard()) +
      '<div class="card">' +
        '<p class="card-title">' + (month ? "跟上個月比" : "跟上週比") + "</p>" +
        '<p class="card-sub">' + esc(prevRange.title) + " → " + esc(range.title) + "</p>" +
        (prevKcal ? (
          row("期間總計", fmt(periodKcal) + " kcal<span class=\"tiny\">（上期 " + fmt(prevKcal) + "）</span>") +
          row("有紀錄天數", curDays + " 天<span class=\"tiny\">（上期 " + prevDays + " 天）</span>") +
          row("平均每日", fmt(avgCur) + " kcal<span class=\"tiny\">（" + signed(avgDiff) + " kcal／日）</span>") +
          row("外食熱量", fmt(outKcal) + " kcal<span class=\"tiny\">（上期 " + fmt(prevOut) + "）</span>") +
          row("蛋白質日均", fmt(sumNutrient(inRange, "p") / (curDays || 1), 0) +
            " g<span class=\"tiny\">（" + signed(pDiff, 0) + " g）</span>") +
          '<p class="verdict">' + verdictSentence() + "</p>"
        ) : '<p class="cmp-empty">上一段期間還沒有紀錄，再記幾天就能比。</p>') +
      "</div>" +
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
        row("有紀錄的天數", n + " / " + days.length + " 天") +
        row("達標天數（≥ 90%）", proHit + " 天") +
        row("平均每日（有紀錄）", n ? fmt(sumP / n, 0) + " g" : "—") +
        row("期間總計", sumP ? fmt(sumP, 0) + " g" : "—") +
        (kgNow && n ? row("換算每公斤體重", fmt((sumP / n) / kgNow, 2) + " g/kg（建議 1.2–1.6）") : "") +
        (proCover >= 0.98 ? "" :
          '<p class="tiny" style="margin:8px 2px 0;line-height:1.5;color:#6b7873">只有 ' + fmt(proCover * 100, 0) +
          "% 的熱量有蛋白質資料（手搖飲等品牌沒公告三大營養素），所以實際蛋白質會比這個數字高。</p>") +
      "</div>" +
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
        row("有紀錄的天數", wLogged + " / " + days.length + " 天") +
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
      chartCard() +
      '<div class="card noprint">' +
        '<p class="card-title">匯出這期報表</p>' +
        '<p class="card-sub">' + esc(range.title) + " · 摘要／跟上期比／吃最多／餐別／每日，一頁帶走</p>" +
        '<button class="btn secondary" id="report-csv">下載 CSV 報表</button>' +
        '<button class="btn secondary" id="report-print" style="margin-top:8px">列印／存成 PDF</button>' +
        '<p class="small" style="margin-top:8px">列印時選「另存為 PDF」就是一頁報表；手機 Chrome／Safari 也有相同選項。</p>' +
      "</div>" +
      '<p class="small" style="text-align:center">建議熱量與飲水量為個人設定值，非醫療建議。</p>';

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
      var out = '<div class="print-sheet">' +
        '<p class="p-h1">飲食紀錄報表</p>' +
        '<p class="p-sub">' + esc(range.title) + " · 產出 " + new Date().toLocaleDateString("zh-TW") + "</p>";

      out += h2("摘要") + tbl(["項目", "值"], [
        ["有紀錄天數", n + " / " + days.length + " 天"],
        ["平均每日（有紀錄）", n ? fmt(sum / n) + " kcal" : "—"],
        ["期間總計", fmt(sum) + " kcal（目標 " + fmt(goal) + " kcal／日）"],
        ["落在目標 ±10%", onTarget + " 天"],
        ["超過目標 10%", over + " 天"],
        ["運動消耗", burnSum ? fmt(burnSum) + " kcal" : "—"],
        ["三大營養素（平均每日）", "蛋白質 " + fmt(sumP / (n || 1), 0) + " / " + fmt(state.goals.protein) +
          " g · 脂肪 " + fmt(sumF / (n || 1), 0) + " / " + fmt(state.goals.fat) +
          " g · 碳水 " + fmt(sumC / (n || 1), 0) + " / " + fmt(state.goals.carb) + " g"]
      ], "kv");

      var vdP = compareVerdict();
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

      out += h2("每日") + tbl(["日期", "週", "熱量 kcal", "蛋白質 g", "脂肪 g", "碳水 g", "喝水 ml", "體重 kg"],
        days.map(function (d) {
          var kg = weightOf(d.key);
          return [d.key.slice(5).replace("-", "/"), d.wd, fmt(d.kcal), fmt(d.protein, 0),
            fmt(d.fat, 0), fmt(d.carb, 0), fmt(waterOf(d.key)) + " ml", kg ? fmt(kg, 1) + " kg" : "—"];
        }));

      out += '<p class="p-foot">數字來自 TFND 食材資料與品牌公開標示，為估算值；建議熱量與飲水量為個人設定值，非醫療建議。</p>';
      return out + "</div>";
    }

    function buildReportCsv() {
      var L = [];
      function push() {
        L.push(Array.prototype.slice.call(arguments).map(csvCell).join(","));
      }
      var burnSum = days.reduce(function (a, d) { return a + activityKcal(d.key); }, 0);
      push("# 飲食紀錄報表", range.title);
      push("產出時間", new Date().toLocaleString("zh-TW"));
      push("");
      push("[摘要]"); push("項目", "值");
      push("期間", range.title);
      push("有紀錄天數", n + " / " + days.length + " 天");
      push("平均每日（有紀錄）", n ? fmt(sum / n) + " kcal" : "-");
      push("期間總計", fmt(sum) + " kcal");
      push("每日目標", fmt(goal) + " kcal");
      push("落在目標 ±10%", onTarget + " 天");
      push("超過目標 10%", over + " 天");
      push("運動消耗", burnSum ? fmt(burnSum) + " kcal" : "-");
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
      push("[每日]"); push("日期", "星期", "熱量(kcal)", "蛋白質(g)", "脂肪(g)", "碳水(g)", "喝水(ml)", "體重(kg)");
      days.forEach(function (d) {
        var kg = weightOf(d.key);
        push(d.key, "週" + d.wd, fmt(d.kcal), fmt(d.protein, 1), fmt(d.fat, 1), fmt(d.carb, 1),
          fmt(waterOf(d.key)), kg ? fmt(kg, 1) : "");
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
    // 本週額度卡：週預算制，讓週末可以挪用
    function weekBudgetCard() {
      // 顯示中的那一週：過去的週用週末當基準（整週已結束），本週用今天
      var refKey = new Date(range.start) > new Date() ? keyOf(range.start)
        : (keyOf(range.end) < todayKey() ? keyOf(range.end) : todayKey());
      var b = weekBudget(refKey);
      if (!b.logged && !b.isCurrent) {
        return '<div class="card"><p class="card-title">本週額度</p>' +
          '<p class="card-sub">這一週還沒有紀錄，先記一天就會出現額度。</p></div>';
      }
      var ahead = b.diff > 0;
      var absD = Math.abs(b.diff);
      var cls = Math.abs(b.diff) <= b.goal * 0.15 ? "" : (ahead ? "hi" : "ok");
      var out = row("一週預算", fmt(b.wkGoal) + " kcal（" + fmt(b.goal) + " × 7 天）") +
        row("已吃", fmt(b.used) + " kcal（" + b.logged + " 天有紀錄）") +
        row("到今天應該吃", fmt(b.expect) + " kcal（" + b.daysGone + " 天）") +
        '<div class="field"><span>' + (ahead ? "超前" : "落後") + "</span>" +
          '<span style="font-weight:700;color:' + (cls === "hi" ? "var(--kcal)" : "var(--text)") + '">' +
          fmt(absD) + " kcal" + (absD <= b.goal * 0.15 ? "（在容許範圍）" : "") + "</span></div>" +
        row("這週還剩", fmt(Math.max(0, b.left)) + " kcal（還有 " + b.daysLeft + " 天含今天）") +
        (b.isCurrent
          ? '<div class="field"><span>今天總共可吃到</span><span style="font-weight:700;color:var(--accent);font-size:18px">' +
            fmt(b.perDay) + " kcal</span></div>" +
            '<p class="small" style="margin:2px 0 10px">今天已吃 ' + fmt(dayTotal(todayKey()).kcal) +
            " kcal，還能再吃 " + fmt(Math.max(0, b.perDay - dayTotal(todayKey()).kcal)) + " kcal</p>"
          : row("整週結果", (b.left >= 0 ? "還剩 " : "超出 ") + fmt(Math.abs(b.left)) + " kcal")) +
        '<p class="small" style="margin:10px 0 0;line-height:1.6">' +
          (b.isCurrent
            ? "週末聚餐、臨時應酬可以從這裡挪用，不必因為某一天爆掉就整週放棄。" +
              "但別連續兩天超 30%，身體記的是平均，不是單日。"
            : "過去的那一週已經結束，用來看「整週平均」是不是落在預算內。") +
        "</p>";
      return '<div class="card"><p class="card-title">本週額度（彈性吃）</p>' +
        '<p class="card-sub">把每日目標 × 7 當成一週預算，允許某天多吃、另一天補回來。</p>' + out + "</div>";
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
      render();
    });
    $("#prev-period").addEventListener("click", function () { st.offset--; render(); });
    $("#next-period").addEventListener("click", function () {
      if (st.offset >= 0) return;
      st.offset++; render();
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
    snack: ["小吃", "飲料", "配菜"],
    protein: ["配菜", "飲料", "湯品"]
  };

  function loadPlan() {
    try {
      var p = JSON.parse(localStorage.getItem(PLAN_KEY) || "null");
      state.plan = p && Array.isArray(p.days) ? p : null;
    } catch (e) { state.plan = null; }
  }
  function savePlan() {
    try { localStorage.setItem(PLAN_KEY, JSON.stringify(state.plan)); } catch (e) {}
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
  function pickPlanDish(pool, budget, used, weekCount, preferPro, maxUse) {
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
  function buildPlanDay(tg, weekCount) {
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

    // 早餐：主體（蛋餅／吐司／饅頭）＋早餐會喝的飲料（手搖果汁不算早餐）
    var bfDrink = drink.filter(function (d) { return /(豆漿|米漿|鮮奶|奶茶|咖啡|紅茶|綠茶|優酪乳)/.test(d.name); });
    add(pickPlanDish(bf, tg.kcal * PLAN_SPLIT.breakfast * 0.8, used, weekCount, false, 1), "breakfast");
    add(pickPlanDish(bfDrink.length ? bfDrink : drink, tg.kcal * 0.08, used, weekCount, false), "breakfast");
    // 午餐／晚餐：主餐＋配菜或湯
    ["lunch", "dinner"].forEach(function (meal) {
      add(pickPlanDish(main, tg.kcal * PLAN_SPLIT[meal] * 0.85, used, weekCount, true, 1), meal);
      add(pickPlanDish(side, tg.kcal * PLAN_SPLIT[meal] * 0.3, used, weekCount, false), meal);
    });
    // 點心
    add(pickPlanDish(snack, tg.kcal * PLAN_SPLIT.snack * 0.8, used, weekCount, false), "snack");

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
      var spare = items.filter(function (it) { return it.meal === "snack"; });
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
    for (var i = 0; i < 7; i++) {
      days.push({ date: dateKeyOffset(i), items: buildPlanDay(tg, weekCount) });
    }
    state.plan = { builtAt: Date.now(), kcal: tg.kcal, pro: tg.pro, days: days };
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
          " g。菜色全部來自內建料理，一週內同一道最多出現 2 次。</p>" +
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
            var names = its.map(function (it) {
              var d = dishByNumId(it.dishId);
              return d ? d.name : "（已移除）";
            }).join(" ＋ ");
            var kcal = 0, pro = 0;
            its.forEach(function (it) {
              var d = dishByNumId(it.dishId);
              if (!d) return;
              kcal += Number(d.kcal) || 0; pro += Number(d.p) || 0;
            });
            return '<div class="plan-row">' +
                '<span class="plan-meal">' + mealLabel(m) + "</span>" +
                '<div class="plan-body">' +
                  '<div class="plan-name">' + esc(names) + "</div>" +
                  '<div class="plan-kcal">' + fmt(kcal) + " kcal · 蛋白 " + fmt(pro, 0) + " g</div>" +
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
            ? '<button class="btn secondary" disabled>這天已經記了 ' + rec + " 筆</button>"
            : '<button class="btn" data-apply="' + day.date + '">記到這天</button>') +
        "</div>";
      }).join("") +
      '<p class="small" style="text-align:center">菜單是依營養數字挑的，不是餐廳配好的套餐；實際份量與烹調油量會讓熱量有落差。</p>';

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
    var todayBtn = $("#plan-today");
    if (todayBtn) todayBtn.addEventListener("click", function () { applyPlanDay(todayKey()); });
    Array.prototype.forEach.call(document.querySelectorAll("[data-swap]"), function (b) {
      b.addEventListener("click", function () {
        var v = b.getAttribute("data-swap").split("|");
        var nd = swapPlanMeal(v[0], v[1]);
        render();
        if (nd) toast("已換成「" + nd.name + "」，買菜清單也跟著更新");
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-apply]"), function (b) {
      b.addEventListener("click", function () { applyPlanDay(b.getAttribute("data-apply")); });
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
      addEntry(f, g, meal, viewDay());
      closeSheet();
      toast("已加入" + mealLabel(meal) +
        (viewDay() === todayKey() ? "" : "（" + dayLabel(viewDay()) + "）"));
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

  // ---------------------------------------------------------------- 料理彈窗
  function openDishSheet(d) {
    // 品牌品項：官方只給「每份」數值、沒有食材克數 → 以份為單位
    var byServing = d.unit === "serving";
    var base = byServing ? 1 : (Number(d.grams) || 100);
    var ratios = [{ l: "半份", r: 0.5 }, { l: "1 份", r: 1 }, { l: "1.5 份", r: 1.5 }, { l: "2 份", r: 2 }];
    var meal = defaultMeal();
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
          '" value="' + base + '" />' +
        '<span class="unit">' + (byServing ? "份" : "公克") + "</span>" +
      "</div>" +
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
      closeSheet();
      toast("已加入" + mealLabel(meal) + "：" + d.name + (opt && opt.name ? opt.name : "") +
        (viewDay() === todayKey() ? "" : "（" + dayLabel(viewDay()) + "）"));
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
          '<input id="ing-q" type="search" inputmode="search" autocomplete="off" placeholder="搜尋食材，例如：雞蛋、白飯、高麗菜" />' +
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
  var ROUTES = { search: renderSearch, today: renderToday, stats: renderStats,
                 settings: renderSettings, custom: renderCustom, about: renderAbout,
                 body: renderBody, recipe: renderRecipe, plan: renderPlan };
  var TITLES = { search: "搜尋食物", today: "今日", stats: "統計",
                 settings: "設定", custom: "自訂食物", about: "關於", body: "身體資料",
                 recipe: "組合料理", plan: "一週菜單" };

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
    // 今日頁不需要右側摘要（內容重複），桌機把右欄讓給主內容
    var lay = document.querySelector(".layout");
    if (lay) lay.classList.toggle("no-side", route === "today");
    renderSide();
    state.lastRendered = location.hash;

    $("#page-title").textContent = (route === "today" && state.day && state.day !== todayKey())
      ? "回顧 " + dayLabel(state.day) : (TITLES[route] || "");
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
    // 統計頁長條 → 直接跳到那一天的今日頁（不用一天一天按 ‹ ›）
    view.addEventListener("click", function (e) {
      var col = e.target.closest && e.target.closest(".bar-col[data-day]");
      if (!col) return;
      var key = col.getAttribute("data-day");
      if (!key) return;
      state.day = key;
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
    loadLabs();
    loadCustom();
    loadMyDishes();
    loadSets();
    loadPlan();
    view.innerHTML = '<div class="empty"><b>正在載入食物資料…</b>第一次開啟需要幾秒鐘。</div>';
    Promise.all([loadData(), loadPortionTable(), loadDishes()]).then(function () {
      if (state.dataError) {
        view.innerHTML = '<div class="empty"><b>資料載入失敗</b>' +
          "請確認 data/foods.json 存在且路徑正確。<br><br>" +
          '<span class="small">' + esc(String(state.dataError)) + "</span></div>";
        return;
      }
      mergeCustom();
      pruneFavs();
      var fixedS = backfillSugar();
      if (fixedS) toast("已幫舊紀錄補上糖量：" + fixedS + " 筆");
      if (!location.hash) {
        location.hash = "#/search";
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
