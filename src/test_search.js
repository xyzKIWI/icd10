// 驗證搜尋核心 + 效能：跑急診常見查詢案例
const fs = require("fs"), path = require("path");
const C = require("./search_core.js");
const DB = JSON.parse(fs.readFileSync(path.join(__dirname,"../build/icd_data.json"),"utf8"));
const IDX = DB.entries.map(e=>C.indexEntry(e,e.k));

function top(q,n=3){
  return C.searchCore(IDX,q,"all").slice(0,n).map(([sc,it])=>{
    const ch = it.e.s7 ? (it.e.s7.includes("A")?"A":it.e.s7[0]) : "";
    return {code:C.buildCode(it.e.c,ch), zh:it.e.zh, en:it.e.en, s7:it.e.s7||"", score:+sc.toFixed(2)};
  });
}

const cases = [
  ["contusion of left forearm","S50.12"],
  ["contusoin lt forearm","S50.12"],
  ["lt radial fx","S52"],
  ["頭部撕裂傷","S01"],
  ["前臂挫傷","S50"],
  ["ankle sprain right","S93"],
  ["cellulitis","L03"],
  ["cellulitis of left leg","L03.116"],
  ["liver abscess","K75.0"],
  ["bronchopneumonia","J18.0"],
  ["severe sepsis with septic shock","R65.21"],
  ["sepsis","A41.9"],
  ["cat bite","W55.01"],
  ["cat bitten","W55.01"],
  ["dog bite","W54.0"],
  ["bee sting","T63.4"],
  ["chest pain","R07"],
  ["腹痛","R10"],
  ["UTI","N39.0"],
  ["pneumonia","J18.9"],
  ["acute appendicitis","K35"],
  ["糖尿病","E11"],
  ["traumatic intracerebral hemorrhage","S06.3"],
  ["ICH, traumatic","S06.3"],
  ["nontraumatic intracerebral hemorrhage","I61"],
  ["GB stone","K80"],
  ["kidney stone","N20.0"],
  ["renal calculus","N20.0"],
  ["ureteral stone","N20.1"],
  ["SAH","I60"],
  ["N20.1","N20.1"],        // 代碼反查
  ["N20","N20"],            // 代碼前綴 → 列出該段
  ["S50.12XA","S50.12"],    // 完整碼(含第7碼)→ 主幹
  ["abscess anus","K61.0"],       // 字母索引：俗稱→碼
  ["perianal abscess","K61.0"],   // 字母索引別名
  ["anal fissure","K60.2"],       // 字母索引
  ["right middle finger laceration","S61.21"],  // 單純傷口應勝肌腱傷
  ["right ring finger laceration","S61.2"],      // 不同手指
  ["lt index finger laceration","S61.2"],
  ["rt middle toe laceration","S91.11"],         // 腳趾：middle toe→lesser toe 撕裂傷
  ["big toe laceration","S91.11"],               // great toe
  ["toe laceration","S91.1"],
  ["fracture left tibia","S82"],
  ["fracture left fibula","S82"],
  ["radius fracture","S52"],
  ["ulna fracture","S52"],
  ["both bone forearm fracture","S52"],
  ["olecranon fracture","S52.0"],
  ["radial head fracture","S52.12"],
  ["radial neck fracture","S52.13"],
  ["distal humerus fracture","S42.4"],
  ["metacarpal fracture","S62.3"],
  ["thumb phalanx fracture","S62.5"],
  ["index finger phalanx fracture","S62.6"],
  ["middle finger phalanx fracture","S62.6"],
  ["ring finger phalanx fracture","S62.6"],
  ["little finger phalanx fracture","S62.6"],
  ["metatarsal fracture","S92.3"],
  ["great toe fracture","S92.4"],
  ["lesser toe fracture","S92.5"],
  // 急診常見措辭（縮寫/尾綴/連字號）
  ["pn","J18.9"],                       // 本站慣用 PN = pneumonia，直接查詢。
  ["ugi bleeding","K92"],
  ["covid-19","U07.1"],
  ["fever, cause to be determined","R50.9"],
  ["dizzy","R42"],
  ["chest pain, cause to be determined","R07"],
  ["epigastralgia","R10"],
  ["lbp","M54"],
  ["apn","N10"],
  ["psvt","I47.1"],
  // ask-all 縮寫稽核 + P0 臨床安全(2026-06-23)
  ["aod","I71.0"],                  // 主動脈剝離
  ["aom","H66.0"],                  // 急性化膿性中耳炎(非 H65 漿液性)
  ["ptx","J93"],["htx","J94.2"],
  ["vf","I49.01"],["ha","R51.9"],
  ["appy","K35"],["bppv","H81.1"],
  ["brbpr","K62.5"],
  ["nv","R11.2"],["n/v","R11.2"],   // n/v 不再誤命中眼科 V pattern
  ["coma","R40.20"],                // 不再被 DKA 蓋過
  ["stroke","I63.9"],               // 腦梗塞(非中風症候群/家族史)
  ["overdose","T50.90"],["drug overdose","T50.90"],
  ["unconscious","R41.82"],["意識不清","R41.82"],  // = AMS
  ["無力","R53.1"],
  ["t1dm","E10"],["t2dm","E11"],["ptb","A15.0"],
  // 臨床回饋修正(2026-06-22)
  ["nasal bleeding","R04.0"],
  ["gum bleeding","K06.8"],
  ["sinusitis","J01"],
  // 精確度(IDF)與同義詞修正
  ["age","A09"],                          // 不再噴 acute MI；腸胃炎
  ["acute gastroenteritis","A09"],
  ["subconjunctival hemorrhage","H11.3"], // sub-/typo→conjunctival
  ["subconjuntiva hemorrhage","H11.3"],
  ["acute appendicitis","K35.80"],        // 精準，不被一堆 acute 淹沒
  // 臨床回饋修正(2026-07-07)
  ["hss","E11.00"],                       // HSS/HHS 高血糖高滲透壓狀態
  ["hhs","E11.00"],
  ["contusion of limbs","S40"],           // 四肢挫傷：無單一 limb 碼，落在肢體表淺挫傷(非燒傷即達標)
  ["limbs contusion","S40"],
  ["contusion of legs","S80.10"],         // 複數 legs→leg
  ["conjunctivitis","H10.9"],             // unspecified 置頂
  ["sma aneurysm","I72.9"],               // SMA 動脈瘤
  ["du","K26.9"],                         // DU 十二指腸潰瘍 unspecified 置頂
  ["duodenal ulcer","K26.9"],
  ["duodenal ulc","K26"],                 // 截斷寫法 ulc→ulcer
  ["left radial fracture","S52.502"],     // 橈骨遠端(lower end)骨折置頂
  ["lt radial fx","S52.502"],             // norm 後片語比對：lt→left、fx→fracture
  ["rt radius fx","S52.501"],
  ["radial fracture","S52.509"],
  // 排序通用規則(2026-07-07)：同分時 unspecified/未明示優先 + cancer→malignant neoplasm 同義詞
  ["gastritis","K29.70"],                 // 胃炎 unspecified 置頂(原急性胃炎排前)
  ["stomach cancer","C16.9"],
  ["gastric cancer","C16.9"],
  ["colon cancer","C18.9"],
  ["bladder cancer","C67.9"],
  ["lung cancer","C34.90"],               // 原發置頂(非 C78.00 續發)
  ["breast cancer","C50.919"],
  ["anemia","D64.9"],                     // 貧血 unspecified 置頂
  ["dermatitis","L30.9"],
  ["otitis media","H66.90"],
  ["pharyngitis","J02.9"],
  ["tonsillitis","J03.90"],
  ["hemorrhoid","K64.9"],
  ["cholecystitis","K81.9"],              // 原被 K80.20「膽結石未伴有膽囊炎」蓋過
  ["pleural effusion","J90"],             // NEC 樣板字不計多餘資訊
  // 體檢批次(2026-07-08)：76 個常用查詢實跑找出的錯誤第一名/缺縮寫
  ["anaphylaxis","T78.2"],                // 原第一名是「過敏性反應個人史」
  ["empyema","J86.9"],                    // 原誤中肺氣腫
  ["septic arthritis","M00.9"],
  ["testicular torsion","N44.00"],
  ["perforated peptic ulcer","K27.5"],
  ["ppu","K27.5"],
  ["thyroid storm","E05.91"],
  ["aortic dissection","I71.00"],
  ["seizure","R56.9"],
  ["angioedema","T78.3"],
  ["paronychia","L03.019"],
  ["herpes simplex","B00.9"],
  ["carbon monoxide intoxication","T58.91"],
  ["peritonsillar abscess (PTA)","J36"],  // PTA 裸縮寫具歧義；補全名後才搜尋
  ["rosc","I46.9"],                       // 原誤中羅斯河病
  ["aecopd","J44.1"],
  ["adhf","I50.9"],
  ["mva","V89.2"],
  ["aub","N93.9"],
  ["luts","N40.1"],
  ["od","T50.901"],
  ["cbd stone","K80.5"],                  // 膽管結石(原誤中腎結石)
  ["hyponatremia","E87.1"],               // 新生兒碼降權：成人 E87.1 勝 P74.22
  ["hypernatremia","E87.0"],
  ["hypothermia","T68"],
  ["influenza","J11.1"],
  ["flu","J11.1"],
  ["gouty arthritis","M10.9"],
  ["frozen shoulder","M75.00"],
  ["edema","R60.9"],
  ["mesenteric ischemia","K55.059"],
  ["empyema gallbladder","K81.0"],
  // 外傷語意層 + 大審計批次(2026-07-08 治本)：中文外傷措辭杜絕滑進燒傷/生產傷害/大腦/皮膚癌
  ["顏面挫傷","S00.83"],                   // 原→P15.4 生產傷害
  ["facial contusion","S00.83"],
  ["Left chest contusion","S20.21"],       // 原→S06.3 大腦挫傷
  ["胸壁鈍傷","S20.2"],                    // 原→T21 燒傷
  ["頭皮血腫","S00.0"],                    // 原→C44 皮膚癌
  ["肢體多處挫擦傷","S40"],                // 原→T24 腐蝕傷,現落在肢體表淺挫傷(非燒傷即達標)
  ["multiple abrasion over limbs","S40.2"], // 肢體擦傷,不再退回燒傷
  ["前額鈍傷","S00.8"],                    // 前額→其他頭部,非 T20 燒傷
  ["軀幹挫傷","S20.2"],                    // 軀幹→胸部挫傷,非 T21 燒傷
  ["distal radius fracture","S52.5"],      // 橈骨遠端(Colles),官方 lower end of radius
  ["distal radial fracure","S52.5"],       // 含拼字錯誤
  ["colles fracture","S52.5"],
  ["proximal tibia fracture","S82.1"],     // 脛骨近端(平台),官方 upper end of tibia
  ["tibia plateau fracture","S82.1"],
  ["distal ulna fracture","S52.6"],
  ["proximal humerus fracture","S42.2"],
  ["distal femur fracture","S72.4"],
  ["頸部鈍傷","S10.9"],
  ["腹部挫傷","S30.1"],
  ["臀部鈍傷","S30.0"],
  ["acute stroke","I63.9"],                // 原→G46.4 小腦症候群
  ["ischemic stroke","I63.9"],
  ["hyperthyroidism","E05.90"],            // 原→E03.9 甲狀腺低下(polarity)
  ["hypothyroidism","E03.9"],
  ["esophageal cancer","C15.9"],           // 原→C44.90 皮膚癌
  ["rectal cancer","C20"],
  ["oral cancer","C06.9"],
  ["cancer pain","G89.3"],
  ["peptic ulcer disease","K27.9"],        // 原→Z87.11 病史
  ["SAH","I60"],                           // SAH 原→P10.3 生產傷害
  ["radial head fracture","S52.12"],       // 具名長骨骨折不進外傷層,維持精準
  ["radial neck fracture","S52.13"],
  ["hip fracture","S72.0"],                // 外傷層區域骨折
  ["ankle fracture","S82"],
  // 手指序數 + 骨名形容詞/名詞 + cont 縮寫(2026-08-25 回饋批次)
  ["1st finger fracture","S62.5"],         // 1st finger=拇指(原落 unspecified finger)
  ["first finger fracture","S62.5"],       // 原誤中第一掌骨 S62.2
  ["2nd finger fracture","S62.600"],       // 食指
  ["3rd finger fracture","S62.602"],       // 中指(原被 middle phalanx 歧義蓋過)
  ["middle finger fracture","S62.602"],    // 中指本尊，非「中段指骨之未明示手指」
  ["4th finger fracture","S62.604"],       // 無名指
  ["5th finger fracture","S62.606"],       // 小指
  ["1st finger laceration","S61.0"],       // 拇指撕裂傷
  ["fibular fx","S82.4"],                  // 形容詞形=名詞形
  ["fibula fracture","S82.4"],
  ["humeral fracture","S42"],
  ["femoral fracture","S72.90"],           // 原誤中 M84.750S 非典型股骨骨折後遺症
  ["tibial fracture","S82.209"],           // 原誤中脛骨棘 S82.113
  ["femoral neck fracture","S72.0"],       // 官方 neck of femur
  ["radial styloid fracture","S52.51"],    // 守衛：官方就用 radial，不可被轉壞
  ["atypical femoral fracture","M84.75"],  // 守衛：官方用形容詞形，不轉
  ["chest cont","S20.2"],                  // cont=contusion(原誤中胸痛 R07)
  ["cont chest","S20.2"],
  ["abd cont","S30.1"],                    // 腹壁挫傷優先
  // codex 審查修正(2026-08-25)：成對守衛/語境限定後的回歸防護
  ["small finger fracture","S62.606"],     // small=小指(原誤中腕骨 trapezoid)
  ["ulnar styloid fracture","S52.61"],     // 官方名詞形 ulna styloid process,不可被 styloid 誤擋
  ["1st metacarpal fracture","S62.2"],     // 數字序數→拼字序數(first metacarpal)
  ["5th metacarpal fracture","S62.3"],
  ["femoral fractures","S72.90"],          // 複數 fractures→fracture
  ["clavicular fracture","S42.0"],         // 原完全查無
  ["patellar fracture","S82.0"],
  ["radial head dislocation","S53.0"],     // head/neck 改寫限骨折語境,勿蓋掉脫臼碼
];

// 骨折快捷 chips 守門：每顆 chip 的碼必須存在於官方表，且左右/未明槽位與碼名側別字樣相符
function chipsGuard(){
  let ok=true, n=0;
  const byC={}; for(const it of IDX) byC[it.e.c]=it.e;
  for(const part in FRACTURE_CHIPS){
    for(const [label,codes] of FRACTURE_CHIPS[part]){
      for(const k of ["R","L","U"]){
        const c=codes[k]; if(!c) continue; n++;
        const e=byC[c];
        if(!e){ console.log("❌ chips 守門："+part+"/"+label+"/"+k+" 碼不存在 "+c); ok=false; continue; }
        if(codes.R&&codes.L){   // 有左右槽位的 chip 才驗側別字樣
          const want=k==="R"?"right":k==="L"?"left":"unspecified";
          if(!(" "+e.en.toLowerCase()+" ").includes(want)){
            console.log("❌ chips 守門："+part+"/"+label+"/"+k+" 側別不符 "+c+" = "+e.en); ok=false;
          }
        }
      }
    }
  }
  console.log((ok?"✅":"❌")+" chips 守門：骨折快捷 "+n+" 碼存在性+側別字樣全驗");
  return ok;
}

// 中指守門：middle finger fracture 前3名必須全是「中指本尊」碼，S62.629(中段指骨之未明示手指)不可混入
function middleFingerGuard(){
  const r=C.searchCore(IDX,"middle finger fracture","all").slice(0,3).map(x=>x[1].e);
  // 沒講左右的中指，官方歸 S62.608「其他手指」（specified finger with unspecified laterality），其後才是左右中指
  const ok = r.length===3 && r[0].c==="S62.608" && r.slice(1).every(e=>/middle finger/i.test(e.en)) && !r.some(e=>e.c==="S62.629");
  console.log((ok?"✅":"❌")+" 中指守門：middle finger fracture 前3名 = "+r.map(e=>e.c).join(", "));
  return ok;
}

// ED 排序守門：手指撕裂傷，單純開放傷 S61 應排在肌腱傷 S56 之前
function fingerGuard(){
  const r=C.searchCore(IDX,"right middle finger laceration","all").slice(0,5).map(x=>x[1].e.c);
  const s61=r.findIndex(c=>c.startsWith("S61.21"));
  const s56=r.findIndex(c=>c.startsWith("S56"));
  const ok = s61>=0 && (s56<0 || s61<s56);
  console.log((ok?"✅":"❌")+" 手指傷守門：finger laceration 前5名 = "+r.join(", "));
  return ok;
}

// 極性相反守門：查 traumatic 時，S06 創傷性必須排在 I61 非創傷性之前
function polarityGuard(){
  const r=C.searchCore(IDX,"ICH, traumatic","all").slice(0,5).map(x=>x[1].e.c);
  const s06=r.findIndex(c=>c.startsWith("S06"));
  const i61=r.findIndex(c=>c.startsWith("I61"));
  const ok = s06>=0 && (i61<0 || s06<i61);
  console.log((ok?"✅":"❌")+" 極性守門：traumatic ICH 前5名 = "+r.join(", "));
  return ok;
}
// 側別守門：沒查左右時，未明示側性(S06.36x)應排在 left(S06.35x)/right(S06.34x)之前
function lateralityGuard(){
  const r=C.searchCore(IDX,"traumatic ICH","all").slice(0,5).map(x=>x[1].e.c);
  const uns=r.findIndex(c=>c.startsWith("S06.36"));
  const side=r.findIndex(c=>c.startsWith("S06.34")||c.startsWith("S06.35"));
  const ok = uns>=0 && (side<0 || uns<side);
  console.log((ok?"✅":"❌")+" 側別守門：traumatic ICH(未指定側) 前5名 = "+r.join(", "));
  return ok;
}

// 小人圖碼段白名單守門：prefixes 必須硬過濾，不可查無 fallback 到全域錯碼
function prefixGuard(){
  const guards=[
    ["上背骨折 S22，不可跑出顱骨 S02","fracture",["S22"],["S22"],["S02"]],
    ["下背骨折 S32，不可跑出顱骨 S02","fracture",["S32"],["S32"],["S02"]],
    ["前臂骨折 refine 只留 S52","radius fracture",["S52"],["S52"],["S42","S62"]],
    ["手部骨折 refine 只留 S62","metacarpal fracture",["S62"],["S62"],["S52"]],
    ["後胸壁挫傷只留 S20.22/S20.4","contusion back wall thorax",["S20.22","S20.4"],["S20.22","S20.4"],["S20.0","S20.1","S20.21","S20.3"]],
    ["前胸壁挫傷不可含後胸 S20.22","contusion front wall thorax",["S20.0","S20.1","S20.21","S20.3"],["S20.0","S20.1","S20.21","S20.3"],["S20.22","S20.4"]],
    ["肩胛骨折只留 S42.1","scapula fracture",["S42.1"],["S42.1"],["S42.0","S42.2","S42.3"]],
    ["跟腱傷只留 S86.0","achilles tendon",["S86.0"],["S86.0"],["S86.1","S86.2","S86.3","S86.8","S86.9"]],
    ["下背挫傷只留 S30.0 且不可含腹壁 S30.1","contusion lower back pelvis",["S30.0"],["S30.0"],["S30.1"]],
    ["前/後軀幹燒傷只留 T21","burn chest abdomen",["T21"],["T21"],["T20","T22","T23","T24","T25"]],
    ["鼻骨折只留 S02.2","nasal bone fracture",["S02.2"],["S02.2"],["S02.3","S02.4","S02.5","S02.6"]],
    ["眼眶骨折只留 S02.3","orbital floor fracture",["S02.3"],["S02.3"],["S02.2","S02.4","S02.5","S02.6"]],
    ["眼球傷只留 S05","eye injury corneal abrasion",["S05"],["S05"],["S00","S01","S02"]],
    ["下顎骨折只留 S02.6","mandible jaw fracture",["S02.6"],["S02.6"],["S02.2","S02.3","S02.4","S02.5"]],
    ["拇指骨折只留 S62.5","thumb phalanx fracture",["S62.5"],["S62.5"],["S62.3","S62.6"]],
    ["大腳趾骨折只留 S92.4","great toe fracture",["S92.4"],["S92.4"],["S92.3","S92.5"]],
    ["頭皮撕裂只留 S01.0","scalp laceration",["S01.0"],["S01.0"],["S01.1","S01.2","S01.5"]],
    ["腳跟骨折只留 S92.0","calcaneus heel fracture",["S92.0"],["S92.0"],["S92.3","S92.4","S92.5"]],
    // ask-all 小人圖對應表修正(2026-06-23)
    ["踝骨折=內外踝(非S92足骨)","fracture ankle malleolus",["S82.5","S82.6","S82.8"],["S82"],["S92"]],
    ["腕Colles=橈骨遠端","fracture lower end radius",["S52.5"],["S52.5"],["S62"]],
    ["膝脛骨近端","fracture upper end tibia",["S82.1"],["S82.1"],["S82.0","S72"]],
    ["膝股骨遠端","fracture lower end femur",["S72.4"],["S72.4"],["S82"]],
    ["骨盆環(排除S32.0腰椎,非髖S72)","fracture pelvis sacrum coccyx pubis",["S32.1","S32.2","S32.3","S32.4","S32.5","S32.6","S32.7","S32.8","S32.9"],["S32"],["S72","S32.0"]],
    ["臉撕裂有結果(非空)","laceration face",["S01"],["S01"],["S00","S02"]],
    ["耳撕裂只留 S01.3","laceration ear",["S01.3"],["S01.3"],["S01.0","S01.1","S01.2"]],
  ];
  let okAll=true;
  for(const [label,q,prefixes,want,deny] of guards){
    const codes=C.searchCore(IDX,q,"all",prefixes).slice(0,10).map(x=>x[1].e.c);
    const ok=codes.length>0 && codes.every(c=>want.some(p=>c.startsWith(p))) && !codes.some(c=>deny.some(p=>c.startsWith(p)));
    console.log((ok?"✅":"❌")+" prefixes 守門："+label+" 前10名 = "+(codes.join(", ")||"(空)"));
    if(!ok) okAll=false;
  }
  return okAll;
}

// 2026-12-24：外傷慣用語第 1 名守門(逐句對官方碼表核過；修正前這些第 1 名給錯碼)
// 2026-12-24 意識喪失的有無與長短：照網頁流程先 analyzeQuery 再搜尋，第 1 名必須是該碼（S06 第 6 碼）
function locGuard(){
  const want=[
    ["腦震盪 意識喪失 10 分鐘","S06.0X1"],["腦震盪 意識喪失 30 分鐘以內","S06.0X1"],["腦震盪 短暫意識喪失","S06.0X1"],["concussion LOC 5 min","S06.0X1"],["腦震盪 昏迷 30 秒","S06.0X1"],["腦震盪 昏迷約 5-10 分鐘","S06.0X1"],["腦震盪 昏迷數分鐘","S06.0X1"],
    ["腦震盪 昏迷指數15","S06.0XA"],["腦震盪 昏迷","S06.0X9"],["腦震盪 無明顯意識喪失","S06.0X0"],["腦震盪 無嘔吐或意識喪失","S06.0X0"],["concussion no vomiting, no LOC","S06.0X0"],["concussion LOC negative","S06.0X0"],
    ["外傷性硬膜下出血 意識喪失 30-59 分鐘","S06.5X2"],["外傷性硬膜下出血 意識喪失 20-40 分鐘","S06.5X9"],["外傷性硬膜下出血 昏迷 三天 未恢復","S06.5X6"],
    ["concussion with loss of consciousness of 30 minutes or less","S06.0X1"],["腦震盪 意識喪失 45 分鐘","S06.0X9"],["腦震盪 意識喪失","S06.0X9"],["腦震盪 LOC (+)","S06.0X9"],
    ["2 小時前跌倒 腦震盪 意識喪失","S06.0X9"],["腦震盪 有意識喪失，時間不明","S06.0X9"],["腦震盪 無骨折 有意識喪失","S06.0X9"],
    ["腦震盪","S06.0XA"],["concussion LOC unknown","S06.0XA"],["腦震盪 意識喪失狀態不明","S06.0XA"],["腦震盪 不確定有無意識喪失","S06.0XA"],["腦震盪 意識清楚","S06.0XA"],
    ["腦震盪，否認意識喪失","S06.0X0"],["concussion, denies LOC","S06.0X0"],["沒有意識喪失的腦震盪","S06.0X0"],["腦震盪，沒有昏迷","S06.0X0"],["腦震盪 LOC(-)","S06.0X0"],
    ["腦震盪，無意識喪失，無嘔吐","S06.0X0"],["腦挫傷 無意識喪失","S06.330"],["顱內損傷，無意識喪失","S06.9X0"],
    ["traumatic SDH LOC < 30 min","S06.5X1"],["外傷性硬膜下出血 意識喪失 5 分鐘，2 小時後嘔吐","S06.5X1"],["外傷性蜘蛛膜下腔出血 意識喪失 45 分鐘","S06.6X2"],
    ["外傷性硬膜下出血 意識喪失 2 小時","S06.5X3"],["traumatic SAH LOC 2 hours","S06.6X3"],["顱內損傷，伴有1小時-5小時59分鐘意識喪失","S06.9X3"],
    ["外傷性硬膜下出血 意識喪失 6 小時至 24 小時","S06.5X4"],["外傷性硬膜下出血 昏迷 2 天後恢復","S06.5X5"],["創傷性硬腦膜下出血，伴有超過24小時意識喪失，不能回復到先前之意識狀態","S06.5X6"],
    ["外傷性顱內出血 意識喪失 1 小時內","S06.9X9"],["外傷性腦出血 無意識喪失","S06.360"],["小腦挫傷，裂傷及出血，伴有期間長短未明之意識喪失","S06.379"],
    ["Contusion and laceration of right cerebrum without loss of consciousness","S06.310"],
    // 沒講外傷的出血不可被意識狀態拉去外傷碼
    ["SAH, no LOC","I60.9"],["ICH no LOC","I61.9"],["硬膜下出血 無意識喪失","I62.00"],["non traumatic SAH no LOC","I60.9"],["高血壓性腦出血 意識喪失","I61.9"],["腦出血 意識不清","I61.9"],
    ["頭部外傷 無意識喪失","S09.90"],
  ];
  const bad=[];
  for(const [q,c] of want){
    const a=C.analyzeQuery(q), top=a.queries.length?(C.searchCore(IDX,a.queries[0],"all")[0]||[])[1]:null;
    if(!top||!top.e.c.startsWith(c)) bad.push(q+" → "+(top?top.e.c:"無結果")+"（應為 "+c+"）");
  }
  const two=C.analyzeQuery("腦震盪 無意識喪失，右前臂擦傷").queries.map(q=>(C.searchCore(IDX,q,"all")[0]||[])[1]?.e.c).join();
  if(two!=="S06.0X0,S50.819"&&two!=="S06.0X0,S50.811") bad.push("腦震盪 無意識喪失，右前臂擦傷 → "+two);
  if(!C.analyzeQuery("疑似腦震盪 無意識喪失").blocked) bad.push("疑似腦震盪 無意識喪失 應擋下");
  console.log(`意識喪失第 6 碼：${want.length+2-bad.length}/${want.length+2}`); bad.forEach(b=>console.log("  ❌ "+b));
  return !bad.length;
}
// 急診口語與一句多件事(2026-12-25)：走網頁真正流程，各組第 1 名依序比對；"" = 應擋下
function commonGuard(){
  const want={
    "藥物過量":"T50.901","安眠藥過量":"T42.71","普拿疼過量":"T39.1X1","吃藥自殺":"T50.902","燒炭自殺":"T58.2X2","一氧化碳中毒":"T58.91","到院前死亡":"R99","到院前心肺功能停止":"I46.9",
    "癲癇":"G40.909","癲癇重積狀態":"G40.901","新冠":"U07.1","新冠肺炎":"U07.1","酒醉":"F10.129","急性酒精中毒":"F10.129","盲腸炎":"K35.80","牙痛":"K08.89","牙齒痛":"K08.89","耳石脫落":"H81.10","血便":"K92.1",
    "拉肚子":"R19.7","喘":"R06.02","喘兩天":"R06.02","氣喘":"J45.909","胸悶":"R07.89","昏倒":"R55","腰痛":"M54.50","腰痛伴有坐骨神經痛":"M54.40","中風":"I63.9","出血性中風":"I61.9","小中風":"G45.9",
    "感冒":"J00","流感":"J11.1","氣喘發作":"J45.901","COPD AE":"J44.1","ACS":"I24.9","膽囊炎":"K81.9","急性膽囊炎":"K81.0","肺炎":"J18.9","帶狀疱疹":"B02.9",
    "下巴撕裂傷":"S01.81","下巴擦傷":"S00.81","蛇咬":"T63.001","右小腿蛇咬傷":"T63.001","眼鏡蛇咬傷":"T63.041","雨傘節咬傷":"T63.081","無毒蛇咬傷":"W59.11",
    "頭部外傷，無頭痛、嘔吐、意識喪失":"S09.90","腦震盪，無頭痛、嘔吐、意識喪失":"S06.0X0","腦震盪 無頭痛、嘔吐":"S06.0XA","發燒，無咳嗽、嘔吐":"R50.9","否認胸痛、呼吸困難、發燒":"","沒有發燒、咳嗽":"",
    "無力、嘔吐":"R53.1 R11.10","腹痛、嘔吐、腹瀉":"R10.9 R11.10 R19.7","頭部外傷，無骨折、右前臂擦傷":"S09.90 S50.811",
    "腦震盪，右前臂擦傷":"S06.0XA S50.811","腦震盪 右前臂擦傷":"S06.0XA S50.811","腦震盪，右前臂擦傷，左膝挫傷":"S06.0XA S50.811 S80.02","右前臂擦傷，左膝挫傷":"S50.811 S80.02",
    "雙膝擦傷":"S80.212 S80.211","雙手擦傷":"S60.512 S60.511","雙腳燙傷":"T25.022 T25.021","雙踝骨折":"S82.843","右手及右膝擦傷":"S60.511 S80.211","右手肘、右膝、右踝擦傷":"S50.311 S80.211 S90.511",
    "頭部外傷及右手擦傷":"S09.90 S60.511","左側肋骨骨折合併血胸":"S22.32 S27.1","肋骨骨折併氣胸":"S22.39 S27.0",
    "腦震盪 GCS 15":"S06.0XA","腦震盪，GCS E4V5M6，無意識喪失":"S06.0X0","頭部外傷 GCS 15":"S09.90","GCS 15":"R40.2410",
    "腦震盪 無骨折 意識喪失":"S06.0X9","腦震盪，疑似右前臂骨折":"S06.0XA","疑似腦震盪，右前臂擦傷":"",
  };
  const bad=[];
  for(const [q,c] of Object.entries(want)){
    const got=C.analyzeQuery(q).queries.map(x=>(C.searchCore(IDX,x,"all")[0]||[])[1]?.e.c||"無結果").join(" ");
    if(got!==c) bad.push(q+" → "+(got||"擋下")+"（應為 "+(c||"擋下")+"）");
  }
  for(const q of ["藥物過量","安眠藥過量","普拿疼過量","藥物中毒"])
    if(C.searchCore(IDX,q,"all").some(([s,i])=>/^(underdosing|adverse)/i.test(i.e.en))) bad.push(q+" 清單混入劑量不足／不良反應");
  if(!C.analyzeQuery("腦震盪 無骨折 意識喪失").warnings.some(w=>/已當成有/.test(w))) bad.push("空格隔開的意識喪失應提示已當成有");
  const n=Object.keys(want).length+5;
  console.log(`急診口語與一句多件事：${n-bad.length}/${n}`); bad.forEach(b=>console.log("  ❌ "+b));
  return !bad.length;
}
const commonOk = commonGuard();
// 急診常用診斷表：每個名稱、別名、左右側都要把指定碼放第一筆，且碼存在；建議清單也要對
function commonDxGuard(){
  const bad=[],seen=new Map(),codes=new Set(DB.entries.map(e=>e.c)),t0=performance.now(); let n=0;
  const first=q=>C.analyzeQuery(q).queries.map(x=>(C.searchCore(IDX,x,"all")[0]||[])[1]?.e.c||"無結果").join(" ")||"擋下";
  const check=(q,want)=>{if(n++%SHARDS!==SHARD)return;const got=first(q);if(got!==want)bad.push(q+" → "+got+"（應為 "+want+"）");};
  for(const d of C.COMMON_DX){   // 分段跑時只分攤耗時的搜尋；碼存在與別名重複每段都全查
    for(const c of d.codes.flatMap(c=>typeof c==="string"?[c]:Object.values(c).filter(Boolean))){n++;if(!codes.has(c))bad.push(d.en+" 的碼不存在："+c);}
    for(const k of d.exact){
      if(seen.has(k))bad.push("別名重複："+k+"（"+seen.get(k)+"、"+d.en+"）"); seen.set(k,d.en);
      const c=d.codes[0]; check(k,typeof c==="string"?c:c.U);
    }
    if(typeof d.codes[0]!=="string"){const c=d.codes[0];
      check("左側"+d.zh,c.L);check("右"+d.zh,c.R);check("left "+d.en,c.L);if(c.B)check("雙側"+d.zh,c.B);}
    else if(d.anySide)check("左側"+d.zh,d.codes[0]);
  }
  const sug=(q,en)=>{n++;const got=C.suggestDx(q).map(x=>x.en);if(!got.includes(en))bad.push("建議 "+q+" 沒有 "+en+"："+got.join("、"));};
  [["app","appendicitis"],["App","appendicitis"],["pneu","pneumonia"],["盲腸","appendicitis"],["闌","appendicitis"],["uti","urinary tract infection"],["af","atrial fibrillation"],
   ["pe","pulmonary embolism"],["pe","pleural effusion"],["左肩","left shoulder pain"],["left kn","left knee pain"],["zoster","herpes zoster"]].forEach(x=>sug(...x));
  for(const q of ["","a"," ","xyzq"]){n++;if(C.suggestDx(q).length)bad.push("不該有建議："+JSON.stringify(q));}
  console.log(`急診常用診斷表：${n-bad.length}/${n}（${((performance.now()-t0)/1000).toFixed(1)} 秒）`); bad.forEach(b=>console.log("  ❌ "+b));
  return !bad.length;
}
// 平行跑用：--part=common（可加 :1/4 只跑四份中的第一份）只跑常用診斷表，--part=rest 跑其餘；不帶參數（CI）全部跑
const [PART,SHARD_ARG]=(process.argv.find(a=>a.startsWith("--part="))||"").slice(7).split(":");
const [SHARD,SHARDS]=SHARD_ARG?[SHARD_ARG.split("/")[0]-1,+SHARD_ARG.split("/")[1]]:[0,1];
const commonDxOk = PART==="rest" || commonDxGuard();
if(PART==="common") process.exit(commonDxOk?0:1);
function traumaTop1Guard(){
  const want=[
    ["脖子撕裂傷","S11.91"],["脖子挫傷","S10.93"],["脖子燙傷","T20.07"],["後頸擦傷","S10.81"],["頸後撕裂傷","S11.81"],["後頸蟲咬","S10.86"],["後頸扭傷","S13.4"],
    ["下背扭傷","S33.9"],["腰扭傷","S33.9"],["腰椎韌帶扭傷","S33.5"],["臀部骨折","S32.89"],["閃到腰","S39.012"],["上背扭傷","S23.3"],["肩膀扭傷","S43.40"],["右腕挫傷","S60.211"],["肋骨挫傷","S20.21"],
    ["屁股挫傷","S30.0"],["屁股撕裂傷","S31.80"],["肚子挫傷","S30.1"],["肚子痛","R10.9"],["嘴巴撕裂傷","S01.51"],["臉頰擦傷","S00.81"],["臉頰撕裂傷","S01.41"],["鼠蹊部撕裂傷","S31.11"],["右腋下撕裂傷","S41.111"],
    ["右手背撕裂傷","S61.411"],["虎口撕裂傷","S61.41"],["手背擦傷","S60.51"],["右手背燙傷","T23.061"],["腳背挫傷","S90.3"],["腳底撕裂傷","S91.31"],["右腳跟撕裂傷","S91.311"],
    ["右前臂擦傷","S50.811"],["右膝擦挫傷","S80.01"],["頭皮血腫","S00.03"],["右眼挫傷","S00.11"],["腹部擦傷","S30.811"],["臀部擦傷","S30.810"],
    ["右眼角膜擦傷","S05.01"],["眼球破裂","S05.30"],["眼內異物","S05.50"],["右眼異物","T15.91"],["耳朵異物","T16"],["鼻子異物","T17.1"],["口腔異物","T18.0"],
    ["外傷性硬膜下出血","S06.5X"],["外傷性蜘蛛膜下出血","S06.6X"],["外傷性腦出血","S06.36"],["硬膜外出血 外傷","S06.4X"],
    ["硬膜下出血","I62.0"],["非外傷性硬膜下出血","I62.0"],["慢性硬膜下出血","I62.0"],
    ["左髖臼骨折","S32.402"],["開放性骨折 左小腿","S82.92"],["左股骨開放性骨折","S72.92"],["右脛骨開放性骨折","S82.201"],
    ["右手指伸肌腱斷裂","S66.309"],["右食指伸肌腱撕裂傷","S66.320"],["右手拇指屈肌腱斷裂","S66.001"],["flexor tendon laceration left ring finger","S66.125"],
    ["膝蓋韌帶斷裂","S83.90"],["右膝韌帶撕裂","S83.91"],["knee ligament rupture","S83.90"],["腳踝韌帶斷裂","S93.409"],["左腳踝韌帶斷裂","S93.402"],["ankle ligament rupture","S93.409"],
    ["膝外側韌帶斷裂","S83.42"],["右膝十字韌帶撕裂","S83.501"],["右膝前十字韌帶斷裂","S83.511"],["前距腓韌帶斷裂","S93.49"],["跟腓韌帶斷裂","S93.41"],["右腳踝三角韌帶斷裂","S93.421"],["syndesmosis injury","S93.43"],
    ["足部韌帶斷裂","S93.609"],["腳趾韌帶撕裂","S93.509"],["右手腕韌帶斷裂","S63.301"],["手腕韌帶拉傷","S63.509"],["左食指韌帶斷裂","S63.401"],["手指韌帶撕裂","S63.619"],["左手拇指韌帶斷裂","S63.602"],
    ["手肘韌帶斷裂","S53.409"],["右肘內側副韌帶斷裂","S53.31"],["左肘外側韌帶拉傷","S53.432"],["肩膀韌帶斷裂","S43.409"],["右肩鎖韌帶斷裂","S43.51"],["髖部韌帶損傷","S73.109"],["頸椎韌帶撕裂","S13.4"],["腰椎韌帶拉傷","S33.5"],["骨盆韌帶斷裂","S33.8"],
    ["韌帶斷裂","T14.8"],["ligament rupture","T14.8"],["右膝陳舊性韌帶斷裂","M23.601"],["右膝陳舊性前十字韌帶斷裂","M23.611"],["舊的腳踝韌帶斷裂","M24.273"],
    // 2026-12-26 Kiwi 定案：TFCC、gamekeeper thumb、high ankle sprain
    ["TFCC tear","S63.599"],["right TFCC tear","S63.591"],["left wrist TFCC tear","S63.592"],["左手腕TFCC撕裂","S63.592"],["右手三角纖維軟骨撕裂","S63.591"],["三角纖維軟骨斷裂","S63.599"],["triangular fibrocartilage complex injury left","S63.592"],
    ["gamekeeper thumb","S63.649"],["gamekeepers thumb left","S63.642"],["skier’s thumb","S63.649"],["skier's thumb right","S63.641"],["右拇指尺側副韌帶斷裂","S63.641"],["thumb UCL tear","S63.649"],["拇指韌帶斷裂","S63.60"],["UCL tear elbow","S53.44"],
    ["high ankle sprain","S93.439"],["high ankle sprain left","S93.432"],["right high-ankle sprain","S93.431"],["右側高位踝關節扭傷","S93.431"],["右腳踝三角韌帶扭傷","S93.421"],["右腳踝韌帶扭傷","S93.401"],
    ["ankle sprain","S93.40"],["thumb sprain","S63.60"],["thumb dislocation","S63.10"],["wrist sprain","S63.50"],["meniscus tear","S83.20"],["high ankle fracture","S82"],["distal radius fracture with TFCC tear","S52.5"],
    // 韌帶規則不可搶走：髕韌帶、骨折、脫臼、神經、產傷、婦科韌帶
    ["髕韌帶斷裂","S76.119"],["腳踝骨折合併韌帶斷裂","S82"],["膝脫臼韌帶斷裂","S83.106"],["腳踝脫臼韌帶斷裂","S93.06"],["產後骨盆韌帶損傷","O71.6"],["broad ligament laceration","N83.8"],
    ["前十字韌帶斷裂","S83.51"],["ACL tear right","S83.511"],["後十字韌帶斷裂","S83.52"],["右橈神經損傷","S54.21"],["橈骨頭半脫位","S53.03"],
    ["下背拉傷","S39.012"],["頸部拉傷","S16.1"],["小腿拉傷","S86.919"],["肩膀拉傷","S46"],["hamstring strain left","S76.312"],["右手扭傷","S63.91"],
    ["燒燙傷","T30.0"],["背部燙傷","T21.03"],["左前臂燙傷","T22.012"],["臉部燙傷","T20.00"],["嘴唇燙傷","T20.02"],["右手二度燙傷","T23.201"],["左小腿三度燒傷","T24.332"],
    ["左拇指二度燙傷","T23.212"],["右眼化學性灼傷","T26.91"],["chemical burn right hand","T23.401"],["體表面積 20% 燒傷","T31.20"],
    ["狗咬傷 右手","S61.451"],["dog bite","W54.0"],["右小腿蚊蟲咬傷","S80.861"],["右手刺傷","S61.431"],["stab wound chest","S21.139"],["右食指指甲撕裂傷","S61.310"],
    ["多處外傷","T07"],["polytrauma","T07"],
    ["腳踝扭傷 右","S93.401"],["右腳踝脫臼","S93.04"],["左手肘脫臼","S53.105"],["髖關節脫臼 右","S73.004"],["右肩脫臼","S43.004"],["下巴脫臼","S03.0"],
    ["左食指割傷","S61.211"],["右手割傷","S61.411"],["額頭割傷","S01.81"],["舌頭撕裂傷","S01.512"],["右眉撕裂傷","S01.111"],
    ["尾椎骨折","S32.2"],["薦椎骨折","S32.10"],["尾椎挫傷","S30.0"],["頸椎骨折","S12.9"],["第五頸椎骨折","S12.4"],["右上臂骨折","S42.301"],
    ["右手指骨折","S62.609"],["右手指撕裂傷","S61.219"],["右手中指挫傷","S60.031"],["左手指刺傷","S61.239"],["左手指截斷","S68.119"],
    // 2026-12-24 第二批：非外傷也常打的中文句，逐句以 CMS 2023 Index／Tabular 核對
    ["右手蜂窩性組織炎","L03.113"],["左前臂蜂窩性組織炎","L03.114"],["右手指蜂窩性組織炎","L03.011"],["左腳蜂窩性組織炎","L03.116"],["左腳趾蜂窩性組織炎","L03.032"],["手蜂窩性組織炎","L03.119"],
    ["臉部蜂窩性組織炎","L03.211"],["臀部蜂窩性組織炎","L03.317"],["右腋下蜂窩性組織炎","L03.111"],["右眼窩蜂窩性組織炎","H05.011"],["右外耳蜂窩性組織炎","H60.11"],["左眼眶周圍蜂窩性組織炎","L03.213"],["cellulitis right hand","L03.113"],["蜂窩性組織炎","L03.90"],
    ["被蜜蜂叮","T63.441"],["右手被蜜蜂叮","T63.441"],["虎頭蜂螫傷","T63.451"],["蜂螫","T63.441"],["bee sting","T63.441"],["蜜蜂過敏","Z91.030"],
    ["踩到釘子","S91.339"],["左腳底踩到釘子","S91.332"],["魚刺","T17.228"],["魚刺卡喉嚨","T17.228"],["食道魚刺","T18.128"],["手指被魚刺刺傷","S61.239"],
    ["牙齒斷裂","S02.5"],["門牙斷裂","S02.5"],["broken tooth","S02.5"],["牙齒撞掉","S03.2"],["牙齒脫落","S03.2"],["牙齦撕裂傷","S01.512"],["牙齦出血","K06.8"],
    ["右手麻","R20.2"],["發麻","R20.2"],["麻疹","B05.9"],["右尺神經病變","G56.21"],["橈神經麻痺","G56.30"],["左橈神經損傷","S54.22"],["右眼紅","H11.431"],["紅眼症","H10.9"],
    ["高血壓性腦出血","I61.9"],["外傷性顱內出血","S06.9XA"],["顱內出血","I62.9"],["non traumatic SAH","I60.9"],["吸入性灼傷","T27.3"],["食道灼傷","T28.1"],["強酸灼傷 食道","T28.6"],["喉嚨燙傷","T28.0"],["曬傷 背部","L55.9"],["二度曬傷","L55.1"],
    ["左腿膿瘍","L02.416"],["肛門周圍膿瘍","K61.0"],["右腳趾挫傷","S90.121"],["右第二腳趾挫傷","S90.121"],["右大腳趾挫傷","S90.111"],["右腳趾撕裂傷","S91.119"],["右腳趾骨折","S92.911"],
    // 沒講意識狀態＝官方 NOS＝第 6 碼 A；講了才給 0 或 9
    ["腦震盪","S06.0XA"],["外傷性硬膜下出血","S06.5XA"],["traumatic SDH","S06.5XA"],["腦震盪 無意識喪失","S06.0X0"],["腦震盪 意識喪失","S06.0X9"],["外傷性硬膜下出血 無意識喪失","S06.5X0"],["concussion, no LOC","S06.0X0"],["頭部外傷 無意識喪失","S09.90"],
    ["右食指截斷","S68.110"],
    // 2026-12-25 外傷常用詞：腳＝足部不是腳趾、沒講左右不可給左手、指甲受損、口語斷裂
    ["右腳挫傷","S90.31"],["右腳扭傷","S93.601"],["左腳撕裂傷","S91.312"],["右腳骨折","S92.901"],["左腳第五蹠骨骨折","S92.352"],["左腳拇趾骨折","S92.402"],["右腳大拇趾挫傷","S90.111"],
    ["食指骨折","S62.608"],["中指骨折","S62.608"],["食指割傷","S61.218"],["小指脫臼","S63.258"],["第四掌骨骨折","S62.308"],["左第四指骨折","S62.605"],["index finger fracture","S62.608"],
    ["右中指指甲下血腫","S60.131"],["右大腳趾指甲脫落","S91.201"],["右食指指甲脫落","S61.300"],["鼻骨斷裂","S02.2"],["左側肋骨裂","S22.32"],["鎖骨骨裂","S42.009"],["頭骨骨折","S02.91"],["右股骨頭骨折","S72.051"],["枕骨裂露腦畸形","Q00.2"],
    ["外傷性SDH 無意識喪失","S06.5X0"],["外傷性SAH","S06.6XA"],["tSAH","S06.6XA"],["車禍 腦出血","S06.36"],["車禍 硬腦膜下出血","S06.5XA"],["車禍 頭部外傷","S09.90"],["車禍 左膝挫傷","S80.02"],["尾椎痛 跌倒","M53.3"],
    ["左小腿開放性骨折","S82.92"],
    ["肩膀肌腱斷裂","S46.919"],["右肩肌腱斷裂","S46.911"],["左肩膀肌腱撕裂","S46.912"],["右肩肌腱割傷","S46.921"],["肩部肌腱損傷","S46.909"],["右肩自發性肌腱斷裂","M66.811"],["肩膀肌腱炎","M75.20"],
    // 2026-12-26 各部位肌腱：股二頭肌在大腿；斷裂＝Strain，寫明自發性才走 M66
    ["股二頭肌肌腱斷裂","S76.319"],["左股二頭肌肌腱斷裂","S76.312"],["股二頭肌割傷","S76.329"],["股二頭肌肌腱炎","M76.899"],["股二頭肌挫傷","S70.10"],["biceps femoris tendon rupture","S76.319"],["膕旁肌腱斷裂","S76.319"],
    ["大腿肌腱斷裂","S76.919"],["右髕骨肌腱斷裂","S76.111"],["股四頭肌肌腱斷裂","S76.119"],["臀中肌肌腱斷裂","S76.019"],["內收肌拉傷","S76.219"],["膝蓋肌腱斷裂","S86.919"],["小腿肌腱斷裂","S86.919"],["阿基里斯肌腱斷裂","S86.019"],["右阿基里斯腱割傷","S86.021"],["阿基里斯肌腱炎","M76.60"],
    ["腓骨肌肌腱斷裂","S86.319"],["脛後肌肌腱斷裂","S86.119"],["右腳踝肌腱割傷","S96.921"],["左腳伸肌腱斷裂","S96.112"],["前臂肌腱斷裂","S56.919"],["手肘肌腱斷裂","S56.919"],["三頭肌肌腱斷裂","S46.319"],["二頭肌拉傷","S46.219"],["髕骨肌腱炎","M76.50"],["二頭肌肌腱炎","M75.20"],
    ["posterior tibial artery laceration","S85.179"],["posterior tibial nerve injury","S84.00"],["posterior tibial tendon rupture","S86.119"],["前臂肌腱合併尺神經損傷","S54.00"],["小腿肌腱及血管損傷","S85.809"],["gluteal laceration","S31.801"],["gluteal muscle strain","S76.019"],["birth injury gluteal","P15.9"],
    ["二頭肌腱斷裂","S46.219"],["右肩二頭肌長頭肌腱斷裂","S46.111"],["右肩棘上肌腱斷裂","M75.101"],
    ["肩旋轉肌腱斷裂","M75.100"],["右肩旋轉肌腱斷裂","M75.101"],["左肩旋轉肌撕裂","M75.102"],["右肩旋轉肌完全斷裂","M75.121"],["外傷性右肩旋轉肌腱斷裂","S46.011"],["跌倒 左肩旋轉肌腱斷裂","S46.012"],["右肩旋轉肌斷裂 無外傷","M75.101"],["肩旋轉肌腱拉傷","S46.019"],
    ["手指卡戒指","S60.449"],["右手食指卡戒指","S60.440"],["左手無名指戒指拔不下來","S60.445"],["無名指戒指卡住","S60.448"],["戒指卡在左中指","S60.443"],["右拇指卡戒指","S60.341"],["右手食指壓砸傷","S67.190"],
    ["右眼周瘀青","S00.11"],["跌倒 髖部疼痛","M25.559"],["左手小指肌腱斷裂","S66.902"],["左鎖骨挫傷","S40.012"],["左臉挫傷","S00.83"],["膝蓋骨脫臼","S83.006"],["右腳跟骨折","S92.001"],["雙踝骨折","S82.843"],
  ];
  let ok=true;
  for(const [q,code] of want){
    const r=top(q,1)[0], hit=r&&r.code.startsWith(code);
    if(!hit){ ok=false; console.log("❌ 外傷第 1 名 \""+q+"\" 期望 "+code+" 得 "+(r?r.code+" "+r.zh:"(空)")); }
  }
  if(ok) console.log("✅ 外傷慣用語第 1 名 "+want.length+" 句全對");
  return ok;
}

let pass=0;
for(const [q,exp] of cases){
  const r = top(q,3);
  const hit = r.some(x=>x.code.startsWith(exp));
  console.log((hit?"✅":"❌")+" \""+q+"\"  期望含 "+exp);
  r.forEach(x=>console.log("    "+x.code.padEnd(11)+" | "+x.zh+"  ["+x.en.slice(0,40)+"] sc="+x.score));
  if(hit)pass++; else console.log("    ⚠ 未命中");
  console.log();
}

// 效能
const qs=["contusion left forearm","cellulitis","severe sepsis with septic shock","糖尿病","cat bite"];
const t0=Date.now(); const N=20;
for(let i=0;i<N;i++) for(const q of qs) C.searchCore(IDX,q,"all");
const ms=(Date.now()-t0)/(N*qs.length);
const guardOk = polarityGuard();
const locOk = locGuard();
const fingerOk = fingerGuard();
const midOk = middleFingerGuard();
const latOk = lateralityGuard();
const prefixOk = prefixGuard();
const chipsOk = chipsGuard();
const traumaOk = traumaTop1Guard();
console.log(`=== ${pass}/${cases.length} 通過 ｜ 平均單次查詢 ${ms.toFixed(1)} ms（${IDX.length} 條目）===`);
process.exit(pass===cases.length && guardOk && fingerOk && midOk && latOk && prefixOk && chipsOk && traumaOk && locOk && commonOk && commonDxOk?0:1);
