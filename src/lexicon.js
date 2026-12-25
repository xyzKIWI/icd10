// lexicon.js — 詞表資料層。加詞、加片語、調外傷部位對照都只動這裡，不碰 search_core.js 邏輯。
// 載入方式：Node 端 search_core.js 會 require 本檔並掛到 globalThis；瀏覽器由 build_html.py 併入同一 <script>，
// 這裡的 const 直接在作用域內給 search_core.js 的函式當自由變數用。兩邊都不需重複宣告。
const SEV_ORDER = "ABCDEFGHJKMNPQRS";
const SYN = {
  "fx":"fracture","fract":"fracture","fxs":"fracture","frac":"fracture","fractured":"fracture",
  "lac":"laceration","lacs":"laceration","cut":"laceration",
  "bruise":"contusion","bruised":"contusion","contused":"contusion",
  "graze":"abrasion","scrape":"abrasion",
  "dislocated":"dislocation","disloc":"dislocation","subluxation":"dislocation",
  "sprained":"sprain","strain":"sprain",
  "amp":"amputation","amputated":"amputation",
  "bite":"bitten","bites":"bitten","biting":"bitten","bit":"bitten",
  "fb":"foreign body",
  "lt":"left","l":"left","rt":"right","r":"right",
  "bilat":"bilateral","bil":"bilateral",
  "shin":"lower leg","calf":"lower leg",
  "collarbone":"clavicle",
  "stone":"calculus","stones":"calculus","calculi":"calculus",   // 結石：官方用 calculus
  "renal":"kidney","ureteral":"ureter","urethral":"urethra",
  "dizzy":"dizziness","epigastralgia":"epigastric pain","fb":"foreign body",   // 急診常見措辭
  "sting":"venom","stung":"venom",   // 叮咬：官方碼名用 venom（蜂螫 bee sting→venom of bees）
  // 結膜出血：官方碼名用 conjunctival，sub- 前綴與少 c 的 typo 都導過去
  "subconjunctival":"conjunctival","subconjunctiva":"conjunctival","conjunctiva":"conjunctival",
  "conjuntiva":"conjunctival","subconjuntiva":"conjunctival","subconjunctival":"conjunctival",
  "legs":"leg","limbs":"limb",   // 複數→單數(2026-07-07 回饋：contusion of legs/limbs 查無)
  "ulc":"ulcer",                 // 病歷常見截斷寫法(duodenal ulc)
  "cancer":"malignant neoplasm","cancers":"malignant neoplasm",   // 官方碼名用 malignant neoplasm，不用 cancer
  "gouty":"gout","flu":"influenza",   // 2026-07-08 體檢批次
  "fractures":"fracture",             // 2026-08-25 複數(femoral fractures 原誤中 M84.75 後遺症)
};
// 注意：cont=挫傷縮寫不進 SYN 全域表(cont dermatitis=contact、cont seizure 會被誤吃)，
// 改在 search_core.norm() 內「句中同時有部位詞」才展開。
const STOP = new Set(["of","the","a","an","and","to","with","at","on","in","x",
  "cause","focus","determined","determinated","be","suspect","suspected","favor","favour",
  "impression","probable","possible","need","should","over"]);  // 急診病程慣用修飾詞
// 英文縮寫 → 完整詞（會再切成多 token）
const ABBR = {
  // 感染/呼吸
  "uti":"urinary tract infection","urti":"upper respiratory infection","uri":"upper respiratory infection",
  "copd":"chronic obstructive pulmonary","cap":"pneumonia","hap":"pneumonia","ards":"respiratory distress",
  "tb":"tuberculosis","sob":"dyspnea","uri":"upper respiratory infection","pna":"pneumonia",
  // 心血管
  "chf":"heart failure","cad":"coronary artery","acs":"acute coronary",
  "mi":"myocardial infarction","ami":"myocardial infarction","stemi":"st elevation myocardial infarction",
  "nstemi":"non-st elevation myocardial infarction","af":"atrial fibrillation","afib":"atrial fibrillation",
  "dvt":"deep vein thrombosis","pe":"pulmonary embolism","aaa":"abdominal aortic aneurysm","htn":"hypertension",
  // 神經/腦出血
  "ich":"intracerebral hemorrhage","sah":"subarachnoid hemorrhage","sdh":"subdural hemorrhage",
  "edh":"epidural hemorrhage","tbi":"traumatic brain injury","cva":"cerebral infarction",
  "tia":"transient cerebral ischemic","ams":"altered mental","loc":"loss of consciousness","sz":"seizure",
  // 腸胃/肝膽
  "gi":"gastrointestinal","gib":"gastrointestinal hemorrhage","ugib":"gastrointestinal hemorrhage",
  "lgib":"gastrointestinal hemorrhage","gerd":"gastroesophageal reflux","pud":"peptic ulcer",
  "gb":"gallbladder","ibd":"inflammatory bowel","sbo":"intestinal obstruction","lbo":"intestinal obstruction",
  // 內分泌/腎/其他
  "dm":"diabetes","niddm":"type 2 diabetes","dka":"diabetes ketoacidosis","hhs":"hyperosmolar hyperglycemia",
  "ckd":"chronic kidney","ckd3":"chronic kidney disease stage 3","ckd3a":"chronic kidney disease stage 3a",
  "ckd3b":"chronic kidney disease stage 3b","aki":"acute kidney failure","esrd":"end stage renal","arf":"acute kidney failure",
  "bph":"benign prostatic hyperplasia","pid":"pelvic inflammatory","cp":"chest pain","abd":"abdominal",
  "oa":"osteoarthritis","ra":"rheumatoid arthritis","hfref":"systolic heart failure","hfpef":"diastolic heart failure",
  // 急診高頻縮寫補入
  "age":"gastroenteritis","pn":"pneumonia","ugi":"upper gastrointestinal",
  "aur":"retention urine","apn":"acute pyelonephritis","lbp":"low back pain",
  "ohca":"cardiac arrest","psvt":"supraventricular tachycardia","vt":"ventricular tachycardia",
  "hcc":"liver cell carcinoma","mdd":"major depressive","urosepsis":"urosepsis",
  // ask-all 縮寫稽核(2026-06-23 Codex+Hermes+本機逐一實跑驗證)：展開字串貼官方碼名用詞
  "aod":"dissection of aorta",            // 主動脈剝離 I71.0x（不可用 aortic dissection→會混進主動脈體腫瘤）
  "aom":"acute suppurative otitis media", // 急性中耳炎 H66.0x（不可用 acute otitis media→會落到 H65 漿液性/OME）
  "ptx":"pneumothorax","htx":"hemothorax","vf":"ventricular fibrillation",
  "ha":"headache","appy":"acute appendicitis","bppv":"benign paroxysmal vertigo",
  "brbpr":"hemorrhage of anus and rectum","nv":"nausea vomiting",
  "t1dm":"type 1 diabetes","t2dm":"type 2 diabetes","ptb":"pulmonary tuberculosis",  // 2026-06-23 補
  "ihca":"cardiac arrest","bzd":"benzodiazepine",   // 2026-06-27 回饋補
  "hss":"hyperosmolar hyperglycemia",               // 2026-07-07 回饋補：HSS(=HHS 高血糖高滲透壓狀態)
  "du":"duodenal ulcer",                            // 2026-07-07 回饋補：DU 十二指腸潰瘍
  // 2026-07-08 體檢批次(76 個常用查詢實跑找出的缺口)
  "aecopd":"chronic obstructive pulmonary exacerbation",
  "adhf":"heart failure",                           // 急性失代償心衰
  "rosc":"cardiac arrest",                          // 原誤中羅斯河病 B33.1
  "pta":"peritonsillar abscess",                    // 原誤中凝血因子XI缺乏(PTA 舊稱)
  "cbd":"bile duct",                                // CBD stone→膽管結石(原誤中腎結石)
  "mva":"motor vehicle accident",
  "aub":"abnormal uterine bleeding",
  "luts":"lower urinary tract symptoms",
  "ppu":"peptic ulcer perforation",                 // 官方碼名用 perforation 非 perforated
};

// 查詢正規化：先做 NFKC，再由長詞到短詞替換。只收錄會影響安全排序的高頻詞，
// 不嘗試把整套中文斷詞塞進搜尋核心。
const QUERY_REWRITES = [
  ["慢性腎臟病第三a期"," chronic kidney disease stage 3a "],
  ["慢性腎臟病第三b期"," chronic kidney disease stage 3b "],
  ["慢性腎臟病第3a期"," chronic kidney disease stage 3a "],
  ["慢性腎臟病第3b期"," chronic kidney disease stage 3b "],
  ["慢性腎臟病第三期"," chronic kidney disease stage 3 "],
  ["慢性腎臟病第3期"," chronic kidney disease stage 3 "],
  ["慢性腎病第三期"," chronic kidney disease stage 3 "],
  ["慢性腎臟病"," chronic kidney disease "],
  ["慢性腎病"," chronic kidney disease "],
  ["第二型糖尿病"," type 2 diabetes "],
  ["第2型糖尿病"," type 2 diabetes "],
  ["二型糖尿病"," type 2 diabetes "],
  ["慢性阻塞性肺病"," chronic obstructive pulmonary disease "],
  ["慢性阻塞性肺疾病"," chronic obstructive pulmonary disease "],
  ["冠狀動脈疾病"," coronary artery disease "],
  ["冠心病"," coronary artery disease "],
  ["泌尿道感染症"," urinary tract infection "],
  ["泌尿道感染"," urinary tract infection "],
  ["尿路感染"," urinary tract infection "],
  ["良性攝護腺增生"," benign prostatic hyperplasia "],
  ["良性前列腺增生"," benign prostatic hyperplasia "],
  ["攝護腺肥大"," benign prostatic hyperplasia "],
  ["前列腺肥大"," benign prostatic hyperplasia "],
  ["退化性關節炎"," osteoarthritis "],
  ["胃食道逆流"," gastroesophageal reflux "],
  ["胃酸逆流"," gastroesophageal reflux "],
  ["脂肪肝"," fatty liver "],
  ["股骨頸骨折"," femur neck fracture "],
  ["橈骨"," radius "],["尺骨"," ulna "],["肱骨"," humerus "],["股骨"," femur "],
  ["脛骨"," tibia "],["腓骨"," fibula "],["鎖骨"," clavicle "],["髕骨"," patella "],
  ["遠端"," distal "],["近端"," proximal "],["骨折"," fracture "],
  ["高血壓"," hypertension "],
  ["糖尿病"," diabetes "],
  ["左側"," left "],["右側"," right "],["雙側"," bilateral "],
  ["合併"," with "],
];

// 這些縮寫不應默默當成單一確診；UI 仍可顯示候選，但必須提示使用者確認語意。
const AMBIGUOUS_ABBR = {
  "cp":"CP 可能代表胸痛或腦性麻痺，請確認本次語意。",
  "pe":"PE 可能代表肺栓塞或理學檢查，請確認本次語意。",
  "ra":"RA 可能代表類風濕性關節炎或右心房，請確認本次語意。",
  "oa":"OA 常指骨關節炎，但仍可能有其他院內縮寫，請確認。",
  "af":"AF 可能代表心房顫動或羊水等其他語意，請確認。",
  "ms":"MS 可能代表多發性硬化、二尖瓣狹窄等，請改用完整診斷。",
  "ca":"CA 可能代表癌症、鈣或心跳停止，請改用完整診斷。",
  "loc":"LOC 可能代表意識喪失或意識程度，請確認。",
  "pta":"PTA 可能代表扁桃腺周圍膿瘍、經皮血管成形術或其他院內縮寫，請改用全名。",
  "dm":"DM 未標示糖尿病型別；若已知第 1/第 2 型，請補充。",
};

// 碼名有這些限定詞、查詢卻沒提到時降權，避免把一般疾病自動升級成併發症或特殊病因。
const SAFETY_QUALIFIERS = [
  ["hyperglycemia",0.34],["ketoacidosis",0.34],["hyperosmolarity",0.34],
  ["neuropathy",0.28],["retinopathy",0.28],["nephropathy",0.28],["complication",0.24],
  ["exacerbation",0.34],["infection",0.16],["angina",0.30],["bypass",0.30],["transplanted",0.30],
  ["alcoholic",0.38],["esophagitis",0.30],["bleeding",0.22],["perforation",0.22],["gangrene",0.22],
  ["pregnancy",0.42],["pregnant",0.42],["childbirth",0.42],["puerperium",0.42],["postpartum",0.42],
];

// ===== 外傷語意層(2026-07-08 真實病歷大審計治本) =====
// 打字查外傷時，比照小人圖用「部位×傷型→碼段白名單」硬過濾，杜絕中文措辭滑進燒傷 T2x/生產傷害 P/
// 大腦 S06/皮膚癌 C44/手部 S60。只在「明確傷型詞 + 部位詞」都命中才觸發；純「頭部外傷」(無明確傷型)
// 不觸發，維持原一般搜尋(S09.90)。白名單粒度比小人圖粗(打字比點圖模糊)，權威版仍是 template.html
// 的 ANATOMICAL_MAP；此表為文字版子集，區域選擇對齊之。查無會退回全域(不像小人圖給查無)。
const TRAUMA_TYPE = [
  [/挫傷|瘀傷|鈍挫|挫瘀|鈍瘀|鈍傷|血腫|contus|\bcont\b|bruise|h(a)?ematoma|blunt/i, "contusion"],   // 鈍傷/blunt/cont 歸挫傷
  [/擦傷|抓傷|擦挫|挫擦|abrasion|graze|scrape/i, "abrasion"],   // 挫擦傷同時含挫+擦，歸表淺(與 contusion 同碼段)
  [/裂傷|撕裂|laceration/i, "laceration"],
  [/骨折|fracture/i, "fracture"],
];
// 部位詞 → 區域鍵。順序要緊：長/具體詞在前(下肢 before 肢、前臂 before 臂、手腕 before 手、顏面 before 頭)。
const TRAUMA_PART = [
  [/四肢|肢體|多肢|多處肢|both limbs|multiple limb|limbs|extremit/i, "multilimb"],
  [/眶周|眼周|眼眶|眼皮|眼瞼|periorbit|periocular|orbital|eyelid|黑眼/i, "eye"],   // 眶周挫傷=黑眼圈,非大腦
  [/眼球|眼睛|[左右雙]眼|\beyes?\b/i, "eyeball"],
  [/前額|額頭|forehead/i, "face"],   // 前額=其他頭部 S00.8,非燒傷
  [/顏面|臉部|面部|facial|\bface\b|\bfacial\b/i, "face"],
  [/頦|下巴|下顎|jaw|chin/i, "face"],
  [/軀幹|trunk/i, "trunk"],
  [/頭皮|後腦|枕部|枕|scalp/i, "scalp"],
  [/頸部|頸|neck/i, "neck"],
  [/前胸|胸壁|胸廓|胸部|\bchest\b|thorax|thoracic wall/i, "chest"],
  [/下背|腰部|腰椎|腰|lower back|low back|lumbar/i, "lowback"],
  [/上背|後背|背部|背|\bback\b/i, "back"],
  [/腹部|腹壁|腹|臍|abdom|\babd\b/i, "abdomen"],
  [/臀部|臀|buttock|gluteal/i, "buttock"],
  [/肩胛/i, "scapula"],
  [/肩部|肩膀|肩|shoulder/i, "shoulder"],
  [/上臂|upper arm/i, "upperarm"],
  [/手肘|肘部|肘|elbow/i, "elbow"],
  [/前臂|forearm/i, "forearm"],
  [/手腕|腕部|腕|wrist/i, "wrist"],
  [/手指|指頭/, "finger"],
  [/手掌|手背|手部|[左右雙]手(?!臂|術)|\bhand\b|finger|palm/i, "hand"],
  [/上肢|手臂|upper limb/i, "upperlimb"],
  [/髖部|髖|hip/i, "hip"],
  [/大腿|thigh/i, "thigh"],
  [/膝部|膝蓋|膝|knee|patella/i, "knee"],
  [/小腿|shin|calf|lower leg/i, "lowerleg"],
  [/腳踝|踝部|踝|ankle/i, "ankle"],
  [/腳趾|足趾|趾/i, "toe"],
  [/足背|腳掌|足部|腳|\bfoot\b/i, "foot"],
  [/下肢|lower limb|\bleg\b/i, "lowerlimb"],
  [/鼻/, "nose"],[/唇/, "lip"],[/口腔|嘴巴/, "oral"],[/耳/, "ear"],[/臉頰|面頰/, "cheek"],[/乳房/, "breast"],   // 無 TRAUMA_MAP 列：只給燒燙傷/細類傷口規則用
  [/頭部|\bhead\b/i, "scalp"],   // 頭部放最後：顏面/頭皮/後腦優先；頭部+明確傷型才到這
];
// 區域鍵 → {傷型:碼段白名單}。S(表淺,開放傷,骨折)：contusion/abrasion 共用表淺碼段。
const S=(sup,open,frac)=>({contusion:sup,abrasion:sup,laceration:open,fracture:frac});
const TRAUMA_MAP = {
  eyeball:S(["S05.1","S05.0","S00.1","S00.2"],["S05.2","S05.3","S01.1"],["S02.3"]),
  eye:    S(["S00.1","S00.2"],["S01.1"],["S02.3"]),   // 眶周/眼瞼挫傷 S00.1;眼眶骨折 S02.3
  face:   S(["S00.8"],["S01.8","S01.4","S01.5"],["S02.2","S02.4","S02.5","S02.6","S02.8"]),   // 顏面表淺=其他頭部 S00.83;不含耳/鼻(自成部位)
  scalp:  S(["S00.0"],["S01.0"],["S02.0","S02.1"]),
  neck:   S(["S10"],["S11"],["S12"]),
  chest:  S(["S20.21","S20.3"],["S21.1","S21.3"],["S22.3","S22.4","S22.2"]),   // 前胸壁,不含乳房 S20.0
  back:   S(["S20.22","S20.4","S30.0","S30.810"],["S21.2","S21.4","S31.0"],["S22.0","S32.0"]),
  lowback:S(["S30.0","S30.810"],["S31.0"],["S32.0"]),
  abdomen:S(["S30.1","S30.811"],["S31.1"],["S32.8"]),
  buttock:S(["S30.0","S30.810"],["S31.8"],["S32.8"]),
  trunk:  S(["S20.2","S20.3","S20.4","S30.1","S30.0","S30.810","S30.811"],["S21.9","S31.9"],["S22","S32"]),   // 軀幹統包胸/腹/背表淺
  // 四肢：表淺碼段用整段 S40/S50/S60/S70/S80/S90(含挫傷+擦傷子碼),讓 contusion/abrasion 都命中,不退回燒傷
  scapula:S(["S40"],["S41"],["S42.1"]),
  shoulder:S(["S40"],["S41"],["S42"]),
  upperarm:S(["S40"],["S41"],["S42.2","S42.3"]),
  elbow:  S(["S50"],["S51"],["S42.4","S52.0"]),
  forearm:S(["S50"],["S51"],["S52"]),
  wrist:  S(["S60"],["S61"],["S52.5","S52.6","S62.0","S62.1"]),
  hand:   S(["S60"],["S61"],["S62"]),
  finger: S(["S60.4","S60.0","S60.1","S60.3"],["S61.2","S61.3","S61.0","S61.1"],["S62.6","S62.5"]),
  upperlimb:S(["S40","S50"],["S41","S51"],["S42","S52"]),
  hip:    S(["S70"],["S71"],["S72.0"]),
  thigh:  S(["S70"],["S71"],["S72"]),
  knee:   S(["S80"],["S81"],["S82.0","S82.1","S72.4"]),
  lowerleg:S(["S80"],["S81"],["S82"]),
  ankle:  S(["S90"],["S91"],["S82.5","S82.6"]),
  foot:   S(["S90"],["S91"],["S92"]),
  toe:    S(["S90.1","S90.2","S90.4"],["S91.1"],["S92.4","S92.5"]),
  lowerlimb:S(["S80","S70"],["S81","S71"],["S82","S72"]),   // 下肢統包偏小腿/大腿(足自成部位)
  multilimb:S(["S50","S80","S70","S40"],["S51","S81","S71","S41"],["S52","S82","S72","S42"]),   // 前臂/小腿優先(多處擦挫傷常見肢端)
};
// ===== 外傷慣用語規則(2026-12-24：對照同業外傷圖譜實測查偏的句型) =====
// 中文外傷句靠「字數比例」排序會滑到腐蝕傷/自發性斷裂/病理性骨折/非創傷性出血。
// 這裡把慣用語直接轉成「碼段白名單 + 官方英文碼名用字」，再交回同一套排序。
// 傷型(挫/擦)要求碼名真的有該傷型：S00/S30/S90 的表淺碼段同時裝挫傷、擦傷、蟲咬、異物。
const INJURY_NAME = {contusion:/contusion/i, abrasion:/abrasion|unspecified superficial/i,
  puncture:/puncture|penetrating wound/i, bite:/open bite|other superficial bite/i, insect:/insect bite/i, foreign:/(superficial|with|unspecified|other) foreign body|^foreign body/i,
  dislocation:/dislocation|subluxation|nursemaid/i, crush:/crush/i, amputation:/amputation|avulsion of scalp/i};
const CHRONIC_RE = /舊傷|疤|後遺|異物感|放射|習慣性|復發|先天|人工|radiation|recurrent|陳舊|慢性|自發|病理|存留|滯留|\bold\b|chronic|spontaneous|pathologic|retained/i;
const TRAUMATIC_RE = /(?<![非無])(外傷|創傷)|(?<!non[-\s]?)\btraumatic\b/i;
const TENDON_CUT_RE = /斷裂|斷掉|撕裂|裂傷|割傷|切割|損傷|受傷|lacerat|ruptur|\btear\b|injur|\bcut\b/i;
const NERVE_INJ_RE = /損傷|斷裂|受傷|割傷|切斷|injur|lacerat/i;
const KNEE_LIG_RE = /斷裂|撕裂|扭傷|拉傷|損傷|受傷|tear|ruptur|sprain|injur/i;
const BURN_RE = /燒燙傷|燙傷|燒傷|灼傷|腐蝕傷|\bburns?\b|\bscald/i;
const CORROSION_RE = /化學性?|腐蝕|強酸|強鹼|酸|鹼|chemical|corrosi|\bacid\b|alkali/i;
const NERVE_LESION_RE = /病變|病灶|麻痺|麻痹|壓迫|神經炎/;
const STING_RE = /叮|螫|蟄|咬|刺|\bstings?\b|\bstung\b/i;
const TOOTH_RE = /^(?!.*(假牙|植牙|牙冠|牙套|牙橋|乳牙|補牙)).*(牙(?!齦|齒齦|周|槽|關|醫)|\b(tooth|teeth)\b)/i;
// 口語 → 碼名用字；只在外傷句改寫(官方中文碼名沒有「割傷/舌頭/眉毛」)
const TRAUMA_LAY = [
  [/\bnon[-\s]+traumatic\b/gi, "nontraumatic"],
  [/切割傷|割傷|切傷|割到|切到/g, "撕裂傷"],
  [/第?\s*[二三四五2-5]\s*(腳|足)?趾/g, "小腳趾"],
  [/(舌頭?|牙齦|牙肉)(?=.*(撕裂|裂傷|咬|挫|擦|燙|灼))/g, "口腔"],
  [/眉毛?(?=.*(撕裂|裂傷|挫|擦|血腫))/g, "眼瞼"],
  // 口語部位 → 官方用字
  [/脖子/g, "頸部"],
  [/屁股/g, "臀部"],
  [/拉肚子|落屎/g, "腹瀉"],
  [/牙齒(很|好)?痛/g, "牙痛"],
  [/肚子(很|好|超|有點|一直|在)?痛/g, "腹痛"],
  [/(頸後|後頸)部?/g, "後頸"],
  [/肚子(?=.*(挫|擦|裂傷|刺傷|穿刺|咬|叮|燙|灼|燒|瘀))/g, "腹部"],
  [/嘴巴(?=.*(挫|擦|裂傷|瘀))/g, "嘴唇"],
  [/(手背|手掌心?|虎口)(?=.*(挫|擦|裂傷|刺|咬|叮|瘀))/g, "手部"],
  [/([腳足][背掌底跟])(?=.*(挫|擦|裂傷|刺|咬|叮|瘀))/g, "足部"],
  // 只講「腳」：指足部，不是腳趾（原本右腳挫傷給右大腳趾）；有講趾/踝/蹠骨等就不動
  [/腳(?:部|板)?(?!踏|[踝趾指背掌底跟])(?!.*(趾|踝|蹠|跖|跟骨|距骨|舟狀骨))(?=.*(挫|擦|裂傷|刺傷|穿刺|咬|瘀|扭|骨折|壓砸))/g, "足部"],
  [/^(?:(?:機車|汽車|腳踏車|自行車|騎車)?(?:車禍|跌倒|摔倒|自摔)|高處墜落|墜落)後?[\s,，]*(?=(?:sdh|sah|edh|ich)\b|硬腦?膜|蜘?蛛|(?:大|小)?腦(?:內|實質)?出血)/i, "外傷性"],
  [/外傷性\s*(sdh|sah|edh|ich)\b/gi, (m,x)=>({sdh:"外傷性硬膜下出血",sah:"外傷性蜘蛛膜下出血",edh:"外傷性硬膜外出血",ich:"外傷性腦出血"})[x.toLowerCase()]],
  [/\bt(sdh|sah|ich)\b/gi, "traumatic $1"],
  [/(?<!三角(?:纖維)?軟)骨(?:骨裂|斷裂|斷掉|斷了|裂開|裂掉|裂)(?!露|傷|畸)/g, "骨骨折"],
  [/(?:腳跟|腳後跟|後腳跟)骨?(?=骨折)/g, "跟骨"],
  [/膝蓋骨/g, "髕骨"],
  [/後腦杓/g, "後腦勺"],
  [/([左右])側?臉(?:部|頰)?(?=.*(擦|挫|瘀))/g, "臉部"],
  [/第\s*[二2]\s*(?:手)?指(?!骨(?!折)|間)/g, "食指"],[/第\s*[三3]\s*(?:手)?指(?!骨(?!折)|間)/g, "中指"],
  [/第\s*[四4]\s*(?:手)?指(?!骨(?!折)|間)/g, "無名指"],[/第\s*[五5]\s*(?:手)?指(?!骨(?!折)|間)/g, "小指"],
  [/[指趾]甲下(?:血腫|瘀血|出血)/g, m=>"挫傷伴有"+m[0]+"甲受損"],
  [/([指趾])甲(?:脫落|掀起|掉了)/g, "開放性傷口伴有$1甲受損"],
  [/(?<!骨)頭(?:蓋)?骨(?=.*(骨折|裂))/g, "顱骨"],
  [/(鼠蹊|腹股溝)部?(?=.*(挫|擦|裂傷|刺傷|穿刺|瘀))/g, "腹壁"],   // 官方索引 groin → see abdomen, wall
  [/腋下(?=.*(挫|擦|裂傷|刺|咬|叮|瘀))/g, "上臂"],          // 官方索引 axilla → see upper arm
  [/肋骨(?=.*(挫|瘀))/g, "胸部"],
  [/股[二四]頭肌(?=.*(挫|瘀))/g, "大腿"],                     // 官方索引 Contusion, quadriceps femoris → thigh
  [/臉頰(?=.*(擦|挫|瘀))/g, "臉部"],
];
// [條件(全部命中), 碼段, 英文碼名用字, 碼名必含(可省)]
const ROTATOR_RE = /旋轉(肌|環帶|袖)|rotator cuff|棘[上下]肌|肩胛下肌|supraspinatus|infraspinatus/i, ROTATOR_TEAR_RE = /斷裂|斷掉|撕裂|破裂|\btear\b|\btorn\b|ruptur/i;
// 受傷原因也算外傷；「無外傷」「非外傷性」不算
const ROTATOR_TRAUMA_RE = new RegExp(TRAUMATIC_RE.source+"|車禍|跌倒|摔|撞|墜落|跌落","i");
const BICEPS_TENDON_RE = /^(?!.*(自發|非外傷|spontaneous|股二頭|femoris)).*(二頭肌.*(腱|斷)|biceps)/i;
const SHOULDER_TENDON_RE = /^(?!.*(自發|非外傷|spontaneous)).*(肩(?!胛).*肌腱|肌腱.*肩(?!胛)|shoulder.*tendon|tendon.*shoulder)/i;
// 官方索引 Injury, muscle（tendon）各部位：斷裂／拉傷＝Strain（第 5 碼 1）、割傷＝2、只寫損傷＝0；寫明自發性才走 M66
const TENDON_SITE = [
  [/股二頭|大腿後(側)?(肌|肌群)|膕(旁|繩|腱)肌|半[腱膜]肌|hamstring|biceps femoris|semi(tendin|membran)osus/i, "S76.3", "posterior group thigh"],
  [/股四頭|髕(骨)?(肌)?腱|髕(骨)?韌帶|quadriceps|patellar? (tendon|ligament)/i, "S76.1", "quadriceps"],
  [/內收(大|長|短)?肌|adductor/i, "S76.2", "adductor thigh"],
  [/臀[大中小]?肌|((臀|髖)(?=.*(肌腱|tendon)))|gluteus|gluteal (muscle|tendon)|\bhip (?=.*tendon)/i, "S76.0", "hip"],
  [/阿基里斯|跟腱|achilles/i, "S86.0", "Achilles"],
  [/腓腸肌|比目魚肌|脛後肌|gastrocnemius|soleus|tibialis posterior|posterior tibial(is)? tendon/i, "S86.1", "other posterior group lower leg level"],
  [/脛前肌|tibialis anterior|anterior tibial tendon/i, "S86.2", "anterior group lower leg level"],
  [/腓骨[長短]?肌|peroneal tendon|peroneus/i, "S86.3", "peroneal group lower leg level"],
  [/(?<!小腿)三頭肌|triceps/i, "S46.3", "triceps"],
  [/(腳|足|趾|踝).*伸(趾)?肌腱/, "S96.1", "long extensor toe ankle foot level"],
  [/(腳|足|趾|踝).*屈(趾)?肌腱/, "S96.0", "long flexor toe ankle foot level"],
  [/前臂.*伸(指)?肌腱/, "S56.5", "other extensor forearm level"],
  [/前臂.*屈(指)?肌腱/, "S56.2", "other flexor forearm level"],
  [/大腿.*肌腱|thigh.*tendon/i, "S76.9", "unspecified thigh level"],
  [/(小腿|膝).*肌腱|(lower leg|knee).*tendon/i, "S86.9", "unspecified lower leg level"],
  [/(腳|足|趾|踝).*肌腱|(foot|ankle|toe).*tendon/i, "S96.9", "unspecified ankle foot level"],
  [/(前臂|肘).*肌腱|(forearm|elbow).*tendon/i, "S56.9", "unspecified forearm level"],
  [/上臂.*肌腱|upper arm.*tendon/i, "S46.9", "unspecified shoulder upper arm level"],
];
// 同時寫到血管、神經的照原句搜（posterior tibial artery、前臂肌腱合併尺神經損傷）
const TENDON_ACUTE_RE = /^(?!.*(自發|非外傷|spontaneous|骨折|fracture|韌帶炎|肌腱炎|挫|瘀|動脈|靜脈|血管|神經|產傷|缺血|注射|arter|vein|venous|vessel|nerve|birth|ischem|canal))/i;
const TENDON_SITE_RULES = TENDON_SITE.flatMap(([re,base,words])=>[
  [[TENDON_ACUTE_RE, re, /割傷|切割|裂傷|lacerat|\bcut\b/i], [base+"2"], "laceration muscle tendon "+words],
  [[TENDON_ACUTE_RE, re, /斷裂|斷掉|撕裂|破裂|拉傷|\btear\b|\btorn\b|ruptur|strain|\bpull/i], [base+"1"], "strain muscle tendon "+words],
  [[TENDON_ACUTE_RE, re, /損傷|受傷|injur/i], [base+"0"], "unspecified injury muscle tendon "+words],
]);
// 韌帶外傷：官方索引 Rupture/Tear/Laceration, ligament (traumatic) → Sprain, by site；
// 只有手腕、手指、手肘側韌帶另有「外傷性斷裂」碼。每列：部位、扭傷碼、扭傷字、斷裂碼、斷裂字、陳舊(Disorder, ligament)碼
const LIGAMENT_SITE = [
  [/(?<!後)前十字|\bacl\b|anterior cruciate/i, "S83.51", "anterior cruciate ligament knee", "", "", "M23.61"],
  [/後十字|\bpcl\b|posterior cruciate/i, "S83.52", "posterior cruciate ligament knee", "", "", "M23.62"],
  [/^(?!.*(髕|patell))(?=.*(膝|knee)).*(內側|\bmedial)/i, "S83.41", "medial collateral ligament knee", "", "", "M23.63"],
  [/^(?!.*(髕|patell))(?=.*(膝|knee)).*(外側|\blateral)/i, "S83.42", "lateral collateral ligament knee", "", "", "M23.64"],
  [/^(?=.*(膝|knee)).*(側韌帶|側副|collateral)/i, "S83.40", "unspecified collateral ligament knee", "", "", "M23.60"],
  [/十字韌帶|cruciate/i, "S83.50", "unspecified cruciate ligament knee", "", "", "M23.60"],
  [/膝|knee/i, "S83.9", "unspecified site knee", "", "", "M23.60"],
  [/距腓|talofibular|\batfl\b/i, "S93.49", "other ligament ankle", "", "", "M24.27"],
  [/跟腓|calcaneofibular|\bcfl\b/i, "S93.41", "calcaneofibular ligament ankle", "", "", "M24.27"],
  [/三角韌帶|deltoid ligament/i, "S93.42", "deltoid ligament ankle", "", "", "M24.27"],
  [/^(?!.*(上脛腓|近端|superior|proximal)).*(脛腓|tibiofibular|syndesmo|high[- ]ankle|高位?[腳足]?踝)/i, "S93.43", "tibiofibular ligament ankle", "", "", "M24.27"],
  [/踝|ankle/i, "S93.40", "unspecified ligament ankle", "", "", "M24.27"],
  [/趾|\btoes?\b/i, "S93.50", "unspecified toe", "", "", "M24.27"],
  [/lisfranc|蹠跗|跗蹠|tarsometatarsal/i, "S93.62", "tarsometatarsal ligament foot", "", "", "M24.27"],
  [/足|腳|\bfoot\b/i, "S93.60", "unspecified foot", "", "", "M24.27"],
  [/^(?=.*(肘|elbow)).*(外側|橈側|\blateral|\bradial)/i, "S53.43", "radial collateral ligament elbow", "S53.2", "radial collateral ligament", "M24.22"],
  [/^(?=.*(肘|elbow)).*(內側|尺側|\bmedial|\bulnar|\bucl\b)/i, "S53.44", "ulnar collateral ligament elbow", "S53.3", "ulnar collateral ligament", "M24.22"],
  [/肘|elbow/i, "S53.40", "unspecified elbow", "", "", "M24.22"],
  // TFCC 官方索引沒有列；Kiwi 2026-12-26 定案用「腕部其他特定扭傷」
  [/\btfcc\b|triangular fibro-?cartilage|三角(纖維)?軟骨/i, "S63.59", "other specified wrist", "", "", ""],
  [/腕|wrist/i, "S63.50", "unspecified wrist", "S63.30", "unspecified ligament wrist", "M24.23"],
  [/^(?=.*(拇指|thumb)).*(尺側|\bulnar|\bucl\b)/i, "S63.64", "metacarpophalangeal joint thumb", "", "", "M24.24"],
  [/拇指|thumb/i, "S63.60", "unspecified thumb", "", "", "M24.24"],
  [/指|finger/i, "S63.61", "FINGER", "S63.40", "unspecified ligament FINGER", "M24.24"],
  [/手(?!臂)|\bhand\b/i, "S63.9", "unspecified part wrist hand", "", "", "M24.24"],
  [/肩鎖|acromioclavicular/i, "S43.5", "acromioclavicular joint", "", "", "M24.21"],
  [/喙鎖|coracoclavicular/i, "S43.8", "other specified parts shoulder girdle", "", "", "M24.21"],
  [/胸鎖|sternoclavicular/i, "S43.6", "sternoclavicular joint", "", "", "M24.21"],
  [/肩|shoulder/i, "S43.40", "unspecified shoulder joint", "", "", "M24.21"],
  [/髂股|iliofemoral/i, "S73.11", "iliofemoral ligament hip", "", "", "M24.25"],
  [/髖|\bhip\b/i, "S73.10", "unspecified hip", "", "", "M24.25"],
  [/頸|cervical/i, "S13.4", "ligaments cervical spine", "", "", "M24.28"],
  [/胸椎|thoracic spine/i, "S23.3", "ligaments thoracic spine", "", "", "M24.28"],
  [/薦髂|sacroiliac/i, "S33.6", "sacroiliac joint", "", "", "M24.28"],
  [/腰|下背|lumbar/i, "S33.5", "ligaments lumbar spine", "", "", "M24.28"],
  [/骨盆|pelvi[cs]/i, "S33.8", "other parts lumbar spine pelvis", "", "", ""],
  [/下巴|下[頷顎]|顳顎|\bjaw\b|temporomandibular/i, "S03.4", "jaw", "", "", ""],
];
const LIGAMENT_RE = /^(?=.*(韌帶|ligament|syndesmo|\b(atfl|cfl|ucl|tfcc)\b|triangular fibro-?cartilage|三角(纖維)?軟骨|high[- ]ankle (sprain|strain|injur)|高位?[腳足]?踝(關節|部)?(扭|拉傷|損傷|受傷)))(?!.*(自發|退化|degenerat|非外傷|spontaneous|骨折|fracture|脫臼|disloc|動脈|靜脈|血管|神經|arter|vein|venous|vessel|nerve|產|子宮|闊韌帶|圓韌帶|\b(broad|round) ligament|uter|obstet|deliver|partum))/i;
const LIGAMENT_OLD_RE = /陳舊|舊|慢性|\bold\b|chronic/i;
const LIGAMENT_CUT_RE = /斷|破裂|完全撕裂|ruptur|complete tear/i;
const LIGAMENT_INJ_RE = /斷|裂|割|切(傷|斷|到)|拉傷|扭|損傷|受傷|\btear\b|\btorn\b|ruptur|sprain|strain|injur|lacerat|\bcut\b/i;
const LIGAMENT_OLD_RULES = LIGAMENT_SITE.filter(row=>row[5]).map(([re,,words,,,old])=>
  [[LIGAMENT_RE, re, LIGAMENT_INJ_RE, LIGAMENT_OLD_RE], [old], (old.startsWith("M23")?"other spontaneous disruption ":"disorder ")+words]);
const LIGAMENT_SITE_RULES = LIGAMENT_SITE.flatMap(([re,sprain,sprainWords,rupture,ruptureWords])=>[
  rupture&&[[LIGAMENT_RE, re, LIGAMENT_CUT_RE], [rupture,sprain], "traumatic rupture "+ruptureWords],
  [[LIGAMENT_RE, re, LIGAMENT_INJ_RE], [sprain,rupture].filter(Boolean), "sprain "+sprainWords],
].filter(Boolean));
// gamekeeper／skier thumb＝拇指掌指關節尺側副韌帶扭傷；官方索引沒有列，Kiwi 2026-12-26 定案用 S63.64-
const GAMEKEEPER_RE = /^(?=.*((gamekeeper|skier)['’]?s?['’]? thumb|(滑雪者?|獵場看守人)的?拇指))(?!.*(骨折|fracture|脫臼|disloc))/i;
const RING_STUCK_RE = /戒指.*(卡|拔不|太緊|取不|脫不|勒)|(卡|勒).*戒指|\bring (is )?stuck\b|\bstuck ring\b/i;
const TRAUMA_RULES = [
  // 官方索引 Constriction, external, finger S60.44-、thumb S60.34-
  [[RING_STUCK_RE, /拇指|thumb/i], ["S60.34"], "external constriction thumb"],
  [[RING_STUCK_RE], ["S60.44"], "external constriction FINGER"],
  // 官方索引 Tear, rotator cuff (nontraumatic) M75.1-；traumatic S46.01-
  [[ROTATOR_RE, /割傷|切割|lacerat/i], ["S46.02"], "laceration muscle tendon rotator cuff shoulder"],
  [[ROTATOR_RE, /拉傷|strain/i], ["S46.01"], "strain muscle tendon rotator cuff shoulder"],
  [[ROTATOR_RE, ROTATOR_TEAR_RE, ROTATOR_TRAUMA_RE], ["S46.01"], "strain muscle tendon rotator cuff shoulder"],
  [[ROTATOR_RE, ROTATOR_TEAR_RE, /不完全|部分|incomplete|partial/i], ["M75.11"], "incomplete rotator cuff tear rupture shoulder"],
  [[ROTATOR_RE, ROTATOR_TEAR_RE, /完全|complete|full[- ]thickness/i], ["M75.12"], "complete rotator cuff tear rupture shoulder"],
  [[ROTATOR_RE, ROTATOR_TEAR_RE], ["M75.10","M75.12","M75.11"], "unspecified rotator cuff tear rupture shoulder"],
  // 官方索引 Rupture, tendon (traumatic) → Strain；寫明自發性才走 M66
  [[BICEPS_TENDON_RE, /割傷|切割|裂傷|lacerat/i, /長頭|long head/i], ["S46.12"], "laceration muscle tendon long head biceps"],
  [[BICEPS_TENDON_RE, /割傷|切割|裂傷|lacerat/i], ["S46.22"], "laceration muscle tendon other parts biceps"],
  [[BICEPS_TENDON_RE, TENDON_CUT_RE, /長頭|long head/i], ["S46.11","S46.10"], "strain muscle tendon long head biceps"],
  [[BICEPS_TENDON_RE, TENDON_CUT_RE], ["S46.21","S46.20"], "strain muscle tendon other parts biceps"],
  [[/^(?!.*(股二頭|femoris)).*(二頭肌|biceps)/i, /拉傷|strain/i, /長頭|long head/i], ["S46.11"], "strain muscle tendon long head biceps"],
  [[/^(?!.*(股二頭|femoris)).*(二頭肌|biceps)/i, /拉傷|strain/i], ["S46.21"], "strain muscle tendon other parts biceps"],
  [[SHOULDER_TENDON_RE, /割傷|切割|裂傷|lacerat/i], ["S46.92"], "laceration unspecified muscle tendon shoulder upper arm level"],
  [[SHOULDER_TENDON_RE, ROTATOR_TEAR_RE], ["S46.91"], "strain unspecified muscle tendon shoulder upper arm level"],
  [[SHOULDER_TENDON_RE, TENDON_CUT_RE], ["S46.90"], "unspecified injury unspecified muscle tendon shoulder upper arm level"],
  ...TENDON_SITE_RULES,
  [[/阿基里斯|跟腱|achilles/i, /腱炎|tend[io]nitis/i], ["M76.6"], "achilles tendinitis"],
  // 股二頭肌在大腿，不是肩部二頭肌；官方索引 Enthesopathy, lower limb, specified type NEC
  [[/股二頭|膕(旁|繩|腱)肌|hamstring|biceps femoris/i, /肌?腱炎|tend[io]nitis/i], ["M76.89"], "other specified enthesopathies lower limb excluding foot"],
  // 官方索引 Bite, snake → Venom；講明無毒才走 W59.1
  [[/^(?!.*(無毒|沒毒|沒有毒)).*眼鏡蛇/, STING_RE], ["T63.04"], "toxic effect cobra venom accidental"],
  [[/^(?!.*(無毒|沒毒|沒有毒)).*(雨傘節|百步蛇|龜殼花|赤尾[鮐青]|青竹絲|鎖鏈蛇|鎖鍊蛇)/, STING_RE], ["T63.08"], "toxic effect venom other African Asian snake accidental"],
  [[/^(?!.*(無毒|沒毒|沒有毒|皮蛇)).*蛇/, STING_RE], ["T63.0","W59.11"], "toxic effect unspecified snake venom accidental"],
  [[/下巴/, /裂傷/], ["S01.8"], "laceration without foreign body other part head", /laceration/i],   // 官方索引 Laceration, chin → head, specified site NEC
  [[/多處外傷|多重外傷|多重創傷|多發性(外傷|創傷)|multiple (trauma|injur)|polytrauma/i], ["T07"], "multiple injuries"],
  [[/角膜/, /擦傷|刮傷|磨損|破皮|破損/], ["S05.0"], "corneal abrasion"],
  [[/^(?!.*(拇|食|中|無名|小)指).*(手指|指頭|斷指)/, /截斷|截肢|離斷|斷指/], ["S68.1","S68.6"], "complete metacarpophalangeal amputation FINGER"],
  [[/尾椎|尾骨/, /骨折/], ["S32.2"], "fracture coccyx"],
  [[/小腿/, /骨折/], ["S82.9","S82.2","S82.4"], "unspecified fracture lower leg"],
  [[/薦椎|薦骨|骶骨/, /骨折/], ["S32.1"], "unspecified fracture sacrum"],
  [[/尾椎|尾骨|薦椎|薦骨/, /挫傷|鈍傷|瘀/], ["S30.0"], "contusion lower back pelvis"],
  [[/^(?!.*(第.{1,2}(節|頸)|c\s*[1-7])).*頸椎/i, /骨折/], ["S12"], "fracture neck unspecified", /^fracture of neck, unsp/i],
  [[/上臂/, /骨折/], ["S42.30","S42.3"], "unspecified fracture shaft humerus"],
  [[/下巴|下顎|下頷|顳顎/, /脫臼/], ["S03.0"], "dislocation jaw unspecified side"],
  [[/肩(?!鎖)/, /脫臼/], ["S43.0"], "unspecified dislocation shoulder joint", /dislocation/i],
  [[/肘/, /脫臼/], ["S53.1"], "unspecified dislocation ulnohumeral joint", /dislocation/i],
  [[/髖/, /脫臼/], ["S73.0"], "unspecified dislocation hip", /dislocation/i],
  [[/踝/, /脫臼/], ["S93.0"], "dislocation ankle joint", /dislocation/i],
  [[/眼球?內異物|intraocular (foreign body|fb)/i], ["S05.5"], "penetrating wound foreign body eyeball"],
  [[/眼球破裂|眼球穿孔|(globe|eyeball) rupture|ruptured globe/i], ["S05.3","S05.2","S05.6"], "ocular laceration without prolapse"],
  [[TRAUMATIC_RE, /硬腦?膜下(腔)?(出血|血腫)/], ["S06.5"], "traumatic subdural hemorrhage"],
  [[TRAUMATIC_RE, /硬腦?膜(外|上)(腔)?(出血|血腫)/], ["S06.4"], "epidural hemorrhage"],
  [[TRAUMATIC_RE, /(蜘蛛|蛛)網?膜下(腔)?出血/], ["S06.6"], "traumatic subarachnoid hemorrhage"],
  [[TRAUMATIC_RE, /腦(內|實質)?(出血|血腫)/], ["S06.36","S06.35","S06.34"], "traumatic hemorrhage cerebrum unspecified"],
  [[/髖臼/, /骨折/], ["S32.4"], "fracture acetabulum"],
  [[/伸(指)?肌腱|extensor tendon/i, TENDON_CUT_RE, /拇指|thumb/i], ["S66.2"], "extensor muscle tendon thumb"],
  [[/屈(指)?肌腱|flexor tendon/i, TENDON_CUT_RE, /拇指|thumb/i], ["S66.0"], "flexor muscle tendon thumb"],
  [[/伸(指)?肌腱|extensor tendon/i, TENDON_CUT_RE, /手|指|hand|finger/i], ["S66.3"], "extensor muscle tendon FINGER"],
  [[/屈(指)?肌腱|flexor tendon/i, TENDON_CUT_RE, /手|指|hand|finger/i], ["S66.1"], "flexor muscle tendon FINGER"],
  [[/^(?!.*(自發|伸|屈|踝|足|腳|肩|膝)).*肌腱/, TENDON_CUT_RE, /手|指/], ["S66.9"], "unspecified injury unspecified muscle tendon wrist hand level"],
  [[/(?<!後)前十字韌帶|\bacl\b/i, KNEE_LIG_RE], ["S83.51"], "sprain anterior cruciate ligament knee"],
  [[/後十字韌帶|\bpcl\b/i, KNEE_LIG_RE], ["S83.52"], "sprain posterior cruciate ligament knee"],
  [[GAMEKEEPER_RE], ["S63.64"], "sprain metacarpophalangeal joint thumb"],
  ...LIGAMENT_SITE_RULES,
  [[/踝/, /扭傷/], ["S93.4"], "sprain unspecified ligament ankle"],
  [[/^(?!.*(髕|patell)).*(膝|knee)/i, /脫臼|disloc/i, /韌帶|ligament/i], ["S83.1"], "unspecified dislocation knee"],
  [[/橈神經|radial nerve/i, NERVE_INJ_RE], ["S44.2","S54.2","S64.2"], "injury radial nerve"],
  [[/大腿/, /拉傷/], ["S76"], "strain unspecified muscle thigh", /strain/i],
  [[/小腿/, /拉傷/], ["S86"], "strain unspecified muscle lower leg", /strain/i],
  [[/肩/, /拉傷/], ["S46"], "strain unspecified muscle shoulder upper arm", /strain/i],
  [[/頸/, /拉傷/], ["S16.1"], "strain muscle neck"],
  [[/下背|腰/, /拉傷/], ["S39.012"], "strain muscle lower back"],
  [[/閃到腰|腰.{0,2}閃到/], ["S39.012","S33.5"], "strain muscle lower back"],
  [[/下背|腰/, /韌帶/, /扭傷/], ["S33.5","S33.8","S33.9"], "sprain ligaments lumbar spine"],
  [[/下背|腰/, /扭傷/], ["S33.9","S33.5","S33.8"], "sprain unspecified parts lumbar spine pelvis"],   // Kiwi 2026-12-25 定：先給未明示 S33.9
  [[/背/, /扭傷/], ["S23.3","S33.5"], "sprain ligaments thoracic spine"],
  [[/頸椎|後頸/, /扭傷/], ["S13.4","S13.8","S13.9"], "sprain ligaments cervical spine"],
  [[/後頸/, /挫|瘀/], ["S10.8","S10.9"], "contusion other specified part neck", /contusion/i],
  [[/後頸/, /擦/], ["S10.8","S10.9"], "abrasion other specified part neck", /abrasion/i],
  [[/後頸/, /裂傷/], ["S11.8","S11.9"], "laceration without foreign body other specified part neck", /laceration/i],
  [[/後頸/, /叮|蟲咬/], ["S10.8","S10.9"], "insect bite other specified part neck", /insect/i],
  [[/肩(?!胛)/, /扭傷/], ["S43.4","S43.9"], "unspecified sprain shoulder joint", /sprain/i],
  [[/手?腕/, /挫|瘀/], ["S60.21"], "contusion wrist"],
  [[/橈骨頭/, /半脫/], ["S53.03","S53.00"], "subluxation radial head nursemaid elbow", /subluxation|nursemaid/i],
  [[/radial head/i, /sublux/i], ["S53.03","S53.00"], "subluxation radial head nursemaid elbow", /subluxation|nursemaid/i],
  [[/[左右雙]手(?!臂|肘|腕|指)|手部/, /扭傷/], ["S63.9"], "sprain unspecified part wrist hand"],
  [[/口腔|嘴巴|嘴裡/, /異物/], ["T18.0","S00.552"], "foreign body mouth"],
  [[/耳/, /異物/], ["T16","S00.45"], "foreign body ear"],
  [[/鼻/, /異物/], ["T17.1","S00.35"], "foreign body nostril nose"],
  [[/眼(?!皮|瞼)/, /異物/], ["T15"], "foreign body external eye unspecified part"],
  // 2026-12-24 以 CMS 2023 Index／Tabular 逐句核對（魚刺＝Bones in pharynx；牙斷＝Broken tooth；蜂螫＝by venom, accidental）
  [[TRAUMATIC_RE, /顱內(出血|血腫)/], ["S06.9","S06.36"], "unspecified intracranial injury"],
  [[/虎頭蜂|大黃蜂|胡蜂|\bhornet/i, STING_RE], ["T63.45"], "toxic effect venom hornets accidental"],
  [[/黃蜂|長腳蜂|馬蜂|\bwasp/i, STING_RE], ["T63.46"], "toxic effect venom wasps accidental"],
  [[/蜜蜂|\bbees?\b/i, STING_RE], ["T63.44"], "toxic effect venom bees accidental"],
  [[/蜂(?!窩)/, STING_RE], ["T63.44","T63.45","T63.46"], "toxic effect venom bees accidental", /accidental/i],
  [[/^(?!.*趾).*((踩|踏).{0,4}釘|step(ped|ping)? on.{0,6}\bnail)/i], ["S91.3","W45.0"], "puncture wound without foreign body foot", /puncture|^nail/i],
  [[/^(?!.*(手|指|腳|足|皮膚)).*(魚刺|魚骨|fish ?bone)/i, /食道|esophag/i], ["T18.12"], "food esophagus causing other injury"],
  [[/^(?!.*(手|指|腳|足|皮膚)).*(魚刺|魚骨|fish ?bone)/i], ["T17.22","T17.32","T18.12"], "food pharynx causing other injury"],
  [[TOOTH_RE, /斷|崩|碎|缺角|\bbroken\b/i], ["S02.5","K03.81"], "fracture tooth traumatic"],
  [[TOOTH_RE, /(撞|打|摔|跌).{0,3}(掉|落|鬆)|脫位|脫臼|avuls/i], ["S03.2"], "dislocation tooth"],
  [[TOOTH_RE, /脫落|掉了/], ["S03.2","K08.0"], "dislocation tooth teeth"],
  [[/^(?!.*麻(醉|痺|痹|疹|藥|黃|瘋|風)).*((手|腳|指|趾|臉|嘴|唇|舌|臂|腿|肢|身|邊|側|皮膚).{0,3}麻|^(發|刺|酸)?麻(木|感)?$)/], ["R20"], "paresthesia skin"],
  [[/尺神經/, NERVE_LESION_RE], ["G56.2"], "lesion ulnar nerve"],
  [[/橈神經/, NERVE_LESION_RE], ["G56.3"], "lesion radial nerve"],
  [[/腓神經/, NERVE_LESION_RE], ["G57.3"], "lesion lateral popliteal nerve"],
  [[/眼(睛|白)?(很|好|會|發|變|充)?紅(?!腫|症|斑)|\bred eyes?\b/i], ["H11.43"], "conjunctival hyperemia"],
  [[/紅眼症/], ["H10.9","H10.3","H10.0"], "unspecified conjunctivitis"],
  [[/高血壓/, /腦(內|部|實質)?出血/], ["I61"], "nontraumatic intracerebral hemorrhage unspecified"],
  // 沒講外傷的出血＋意識變化：「意識」二字不可把它拉到外傷碼 S06
  [[/^(?!.*(外傷|創傷|受傷|撞|跌|摔|車禍)).*腦(內|部|實質)?出血/, /意識|昏迷/], ["I61"], "nontraumatic intracerebral hemorrhage unspecified"],
  [[/^(?!.*(外傷|創傷|受傷|撞|跌|摔|車禍)).*顱內出血/, /意識|昏迷/], ["I62"], "nontraumatic intracranial hemorrhage unspecified"],
  [[/吸入|呼吸道|氣道/, BURN_RE, CORROSION_RE], ["T27"], "corrosion respiratory tract part unspecified", /^corrosion/i],
  [[/吸入|呼吸道|氣道/, BURN_RE], ["T27"], "burn respiratory tract part unspecified", /^burn/i],
  [[/食道/, BURN_RE, CORROSION_RE], ["T28.6"], "corrosion esophagus"],
  [[/食道/, BURN_RE], ["T28.1"], "burn esophagus"],
  [[/咽|喉嚨/, BURN_RE, CORROSION_RE], ["T28.5"], "corrosion mouth pharynx"],
  [[/咽|喉嚨/, BURN_RE], ["T28.0"], "burn mouth pharynx"],
  [[/^(?!.*[一二三123]\s*度).*曬傷/], ["L55"], "sunburn unspecified"],
  [[/肛(門|周)/, /膿瘍/], ["K61"], "anal abscess"],
  [[/^(?!.*(腱|滑囊|關節|骨|肌|深部)).*膿瘍/, /腿|膝|踝|下肢/], ["L02.41"], "cutaneous abscess lower limb", /lower limb|limb, unspecified/i],
  [[/^(?!.*(腱|滑囊|關節|骨|肌|深部|腋)).*膿瘍/, /臂|肘|腕|上肢/], ["L02.41"], "cutaneous abscess upper limb", /upper limb|limb, unspecified/i],
];
// 蜂窩性組織炎：官方依部位分碼，手/前臂都算上肢、腳/小腿都算下肢（CMS Index: Cellulitis, hand — see upper limb）
const CELLULITIS_RE = /蜂窩性?組織炎|\bcellulitis\b/i;
const CELLULITIS_OTHER_RE = /淚|口腔|口底|嘴|咽|喉|扁桃|骨盆|pelvi|肛|直腸|陰莖|陰囊|外陰|乳房|breast/i;
const CELLULITIS_SITE = [
  [/眼窩|眼眶(?!周)|(?<!peri)orbital|\borbit\b/i, "H05.01", "orbit"],
  [/耳|\bear\b/i, "H60.1", "external ear"],
  [/趾|\btoes?\b/i, "L03.03", "toe"],
  [/指|\bfingers?\b|\bthumb\b/i, "L03.01", "finger"],
  [/腋|axilla/i, "L03.11", "axilla"],
  [/手(?!術)|臂|肘|腕|肩|上肢|\bhand|\barm\b|forearm|wrist|elbow|shoulder|upper (limb|extremity)/i, "L03.11", "upper limb"],
  [/腳|足|腿|踝|膝|髖|下肢|\bfoot\b|\bfeet\b|\blegs?\b|ankle|knee|thigh|\bcalf\b|lower (limb|extremity)/i, "L03.11", "lower limb"],
  [/眼|periorbital|preseptal|eyelid/i, "L03.213", "periorbital"],
  [/臉|面部|顏面|頰|下巴|\bface\b|facial|cheek/i, "L03.211", "face"],
  [/頭|\bscalp\b|\bhead\b/i, "L03.811", "head"],
  [/頸|脖|\bneck\b/i, "L03.221", "neck"],
  [/腹股溝|鼠蹊|\bgroin\b/i, "L03.314", "groin"],
  [/臍|umbilic/i, "L03.316", "umbilicus"],
  [/腹|肚|abdom/i, "L03.311", "abdominal wall"],
  [/會陰|perine/i, "L03.315", "perineum"],
  [/臀|屁股|buttock/i, "L03.317", "buttock"],
  [/胸|\bchest\b/i, "L03.313", "chest wall"],
  [/背|\bback\b/i, "L03.312", "back"],
];
// 腳趾沒講哪一趾：官方 Index 挫傷/擦傷/蟲咬/異物歸「較小腳趾」，撕裂/穿刺/骨折另有「未明示腳趾」碼
const TOE_UNNAMED_RE = /^(?!.*(大|拇|姆|母|小|第).{0,2}趾).*趾/;
// 意識喪失(LOC)：S06 第 6 碼由「有無、多久」決定，所以要真的讀出內容，不能只看有沒有提到
const LOC_TERM = "(?:意識喪失|喪失意識|失去意識|昏迷(?!\\s*(?:指數|量表))|\\bi?loc\\b|\\bloss\\s+(?:of\\s+)?consciousness|\\bunconscious\\b)";
const LOC_RE = new RegExp(LOC_TERM,"i");
const LOC_NEG_RE = new RegExp("(?:(?<!有)無|沒有?|未(?:曾|伴有|有)?|否認|\\b(?:no|not|without|denie[sd])\\b)\\s*"
  +"(?:[^\\s,，、。;；]{1,8}(?:或|及|和|與)|[a-z]+(?:\\s[a-z]+)?\\s+(?:or|nor|and)\\s+)?"   // 無嘔吐或意識喪失
  +"(?:有|任何|明顯|明確|短暫|暫時性?|any|obvious|definite|clear|significant|brief|transient|\\s)*"+LOC_TERM
  +"|"+LOC_TERM+"\\s*[:：]?\\s*(?:[(（]\\s*[-－−]\\s*[)）]|[-－−](?!\\s*\\d)|無|否|陰性|none\\b|nil\\b|negative\\b)","i");
const LOC_UNKNOWN_RE = new RegExp(LOC_TERM+"\\s*(?:的?狀態|status)?\\s*(?:不明|不詳|不確定|未知|unknown|unclear|uncertain)|(?:不確定|不知|有無|是否|unknown|unclear)\\s*(?:有無|是否|有)?\\s*"+LOC_TERM,"i");
const LOC_NUM = {半:.5,一:1,二:2,兩:2,三:3,四:4,五:5,六:6,十:10,十五:15,二十:20,三十:30};
// 時間：①「5 小時 59 分」的小時 ②「5–10 分鐘」的下限 ③數字 ④單位
const LOC_TIME = "(?:(\\d+(?:\\.\\d+)?)\\s*(?:小時|hours?|hrs?)\\s*)?(?:(\\d+(?:\\.\\d+)?)\\s*(?:[-–—~～－至到]|to)\\s*)?(\\d+(?:\\.\\d+)?|半|二十|三十|十五|十|[一二兩三四五六])\\s*個?\\s*(秒鐘?|secs?\\b|seconds?\\b|分鐘?|mins?\\b|minutes?\\b|小時|鐘頭|hours?\\b|hrs?\\b|天|日|days?\\b)";
const LOC_STATED_RE = new RegExp("(?:[\\s,，、]|但|但是)(?:伴有|有|with\\s)\\s*"+LOC_TERM+".*$","i");   // 否定句後面另外寫明的「有意識喪失」
const LOC_TIME_RE = new RegExp(LOC_TIME,"gi");
const LOC_DURATION_RE = [new RegExp(LOC_TERM+"([^\\d。;；]{0,18}?)"+LOC_TIME+"(?!\\s*(?:前|後(?!\\s*(?:有|才|就|再)?(?:恢復|回復|清醒|甦醒|醒))|ago|later|prior|before))([^。;；]{0,8})","i"),
  new RegExp("(.{0,12}?)"+LOC_TIME+"((?:以內|內|以上)?\\s*(?:的|之|of)?\\s*)"+LOC_TERM,"i")];
const LOC_FEW_MIN_RE = /(?:數|幾|\bfew\s|\bseveral\s)\s*(?:秒|分|sec|min)/i;
// 一定是外傷性顱內損傷的說法：這時「無意識喪失」是編碼條件，不可當成一般否定句略過(單純頭部外傷、沒講外傷的腦出血不算)
const TBI_RE = /腦震盪|顱內損傷|intracranial injury|腦挫傷|硬腦?膜外腔?(出血|血腫)|concussion|(cerebral|brain) contusion|(epidural|extradural) ha?ema?|\bedh\b|\btbi\b|traumatic brain injury/i;
const BLEED_RE = /顱內|腦(內|部|實質|幹)?(出血|血腫|損傷)|膜(下|上)腔?(出血|血腫)|ha?emorrhage|ha?ematoma|\b(sdh|sah|ich)\b/i;
// 燒燙傷：一般燒燙傷只給 burn 碼；講明化學性/腐蝕才給 corrosion 碼（ICD 是兩套碼）。
const BURN_NOT_SKIN_RE = /曬傷|sunburn|食道|咽|喉|呼吸道|吸入|胃|airway|inhal|esophag|pharyn|throat|heartburn/i;
const BURN_DEGREE = [
  [/三度|3\s*度|第三級|third|3rd/i, "third degree"],
  [/二度|2\s*度|second|2nd/i, "second degree"],
  [/一度|1\s*度|first|1st/i, "first degree"],
];
// 文字版部位鍵 → [燒燙傷碼段, 官方英文部位字]
const BURN_SITE = {
  nose:["T20","nose"], lip:["T20","lip"], ear:["T20","ear"], cheek:["T20","forehead cheek"], oral:["T28","mouth pharynx"], breast:["T21","chest wall"],
  eyeball:["T26","eye"], eye:["T26","eyelid periocular area"], face:["T20","head face neck unspecified site"], scalp:["T20","scalp"], neck:["T20","neck"],
  chest:["T21","chest wall"], back:["T21","upper back"], lowback:["T21","lower back"], abdomen:["T21","abdominal wall"], buttock:["T21","buttock"], trunk:["T21","trunk unspecified site"],
  scapula:["T22","scapular region"], shoulder:["T22","shoulder"], upperarm:["T22","upper arm"], elbow:["T22","elbow"], forearm:["T22","forearm"], upperlimb:["T22","shoulder upper limb unspecified site"],
  wrist:["T23","wrist"], hand:["T23","hand unspecified site"],
  hip:["T24","unspecified site lower limb"], thigh:["T24","thigh"], knee:["T24","knee"], lowerleg:["T24","lower leg"], lowerlimb:["T24","unspecified site lower limb"],
  ankle:["T25","ankle"], foot:["T25","foot"], toe:["T25","toe s nail"],
};
// 開放傷口/表淺傷的細類（中文句）：[條件, 碼名必含, 用哪一套碼段(open/sup), 英文用字]
const WOUND_KIND = [
  [/(蚊|昆?蟲|跳蚤|臭蟲|螞蟻).{0,3}(咬|叮)|(蚊|昆?蟲)咬/, /insect bite/i, ["sup"], "insect bite nonvenomous"],
  [/咬傷|咬到|被咬/, /open bite|other superficial bite/i, ["open","sup"], "open bite"],
  [/異物/, /superficial foreign body/i, ["sup"], "superficial foreign body"],
  [/穿刺傷|刺傷|刺到|\bstab(bed)?\b/i, /puncture/i, ["open"], "puncture wound without foreign body"],
  [/開放性?(傷口|外傷)/, /./, ["open"], "unspecified open wound"],
];
// 文字版部位鍵 → [表淺碼段, 開放傷碼段, 官方英文部位字]
const WOUND_SITE = {
  nose:[["S00.3"],["S01.2"],"nose"], lip:[["S00.5"],["S01.5"],"lip"], oral:[["S00.5"],["S01.5"],"oral cavity"], ear:[["S00.4"],["S01.3"],"ear"], cheek:[["S00.8"],["S01.4"],"cheek temporomandibular area"],
  breast:[["S20.1"],["S21.0"],"breast"],
  eye:[["S00.2"],["S01.1"],"eyelid periocular area"], face:[["S00.8"],["S01.8","S01.4"],"other part head"], scalp:[["S00.0"],["S01.0"],"scalp"], neck:[["S10"],["S11"],"unspecified part neck"],
  chest:[["S20.3"],["S21.1","S21.3"],"front wall thorax without penetration"], back:[["S20.4"],["S21.2","S21.4"],"back wall thorax without penetration"],
  lowback:[["S30.8"],["S31.0"],"lower back pelvis without penetration"], abdomen:[["S30.8"],["S31.1","S31.6"],"abdominal wall unspecified quadrant without penetration"], buttock:[["S30.8"],["S31.8"],"buttock lower back pelvis"],
  shoulder:[["S40.2"],["S41.0"],"shoulder"], upperarm:[["S40.8"],["S41.1"],"upper arm"], elbow:[["S50.3"],["S51.0"],"elbow"], forearm:[["S50.8"],["S51.8"],"forearm"],
  wrist:[["S60.8"],["S61.5"],"wrist"], hand:[["S60.5"],["S61.4"],"hand"],
  hip:[["S70.2"],["S71.0"],"hip"], thigh:[["S70.3"],["S71.1"],"thigh"], knee:[["S80.2"],["S81.0"],"knee"], lowerleg:[["S80.8"],["S81.8"],"lower leg"],
  ankle:[["S90.5"],["S91.0"],"ankle"], foot:[["S90.8"],["S91.3"],"foot"], toe:[["S90.4"],["S91.1"],"toe"],
};
// 腹壁開放傷分象限；沒講就用 unspecified quadrant
const ABD_QUADRANT = [
  [/右上腹/, "right upper quadrant"],[/左上腹/, "left upper quadrant"],[/右下腹/, "right lower quadrant"],[/左下腹/, "left lower quadrant"],
  [/臍/, "periumbilic region"],[/上腹/, "epigastric region"],
];
// 手指名稱（中英）→ 官方英文用字
const FINGER_NAME = [
  [/拇指|大拇指|thumb/i, "thumb"], [/食指|index/i, "index finger"], [/中指|middle finger/i, "middle finger"],
  [/無名指|ring finger/i, "ring finger"], [/小指|小拇指|little finger/i, "little finger"],
];

// 具名長骨：命中則骨折交回一般搜尋(那條路徑更精準,且避免 radial head/femoral neck 的 head/neck 被誤判成部位)
const NAMED_BONE = /radi(us|al)|ulnar?|humer(us|al)|femur|femoral|tibial?|fibular?|clavicl|patella|metacarp|metatars|phalan|carpal|tarsal|scaphoid|malleol|styloid|olecranon|calcane|navicular|sternum|vertebra|sacr|coccyx|股骨|橈骨|尺骨|肱骨|脛骨|腓骨|鎖骨|髕骨|掌骨|蹠骨|指骨(?!折)|舟狀骨|跟骨|尾椎|尾骨|薦椎|薦骨|骶骨/i;

// 專一構造詞：碼名有、但 query 沒提 → 該碼較專一，往下壓（優先單純傷口/部位碼）
const SPECIFIER = ["tendon","muscle","fascia","ligament","artery","vein","nerve","vessel",
                   "flexor","extensor","abductor","adductor","intrinsic"];
// tie-break 多餘字計算要跳過的「零臨床資訊」樣板字：without X = 沒有那個條件，不是多一個條件
const EXTRA_SKIP = new Set(["unspecified","without","other","not","elsewhere","classifiable","classified"]);

// 片語直接對應碼：關鍵字比對救不了的臨床慣用語，直接指定正確碼置頂(臨床回饋持續補)
// 急診口語整句 → 指定碼置頂(2026-12-25，以 CMS 2023 Index 核對)。整句比對，只容許前面的程度詞與後面的時間，不會咬到「氣喘」「帶狀疱疹眼病」等更具體的說法。
const PHRASE_RE = [
  ["(?:藥物|吃藥|服藥|藥)(?:過量|中毒)",["T50.901","T50.902","T50.904"]],
  ["(?:吃藥|服藥|吞藥|藥物過量)自殺|(?:自殺|故意|蓄意).{0,2}(?:藥物|吃藥|服藥|吞藥)(?:過量|中毒)?",["T50.902"]],
  ["(?:安眠藥|鎮靜劑)(?:過量|中毒)",["T42.71","T42.72","T42.74"]],
  ["(?:普拿疼|乙醯胺酚|acetaminophen|paracetamol|panadol)\\s*(?:過量|中毒|overdose|poisoning|intoxication)",["T39.1X1","T39.1X2","T39.1X4"]],
  ["一氧化碳中毒|(?:co|carbon monoxide)\\s*中毒",["T58.91","T58.92","T58.94"]],
  ["燒炭自殺",["T58.2X2","T58.92"]],
  ["到院前?(?:已)?死亡|\\bdoa\\b|dead on arrival",["R99","I46.9"]],
  ["到院前(?:心肺功能|心跳|心肺)(?:停止|驟停)",["I46.9"]],
  ["癲癇(?:發作)?",["G40.909"]],
  ["新冠(?:肺炎|病毒)?(?:感染|確診)?|武漢肺炎|covid(?:-?19)?",["U07.1"]],
  ["酒醉|喝醉|喝醉酒|(?:急性)?酒精中毒",["F10.129","F10.929"]],
  ["(?:急性)?盲腸炎",["K35.80","K37"]],
  ["牙痛",["K08.89"]],
  ["耳石(?:脫落|症|掉落)|良性陣發性(?:姿勢性|位置性)?(?:眩暈|暈眩)",["H81.10","H81.11","H81.12","H81.13"]],
  ["(?:解|大)?血便|大便(?:帶|有)血",["K92.1"]],
  ["(?:急性)?腹瀉",["R19.7"]],
  ["(?:會|呼吸)?喘(?:不過氣)?|呼吸不過來",["R06.02","R06.00"]],
  ["胸口?悶",["R07.89"]],
  ["昏倒|昏厥|暈倒|暈厥",["R55"]],
  ["(?:腰|下背)(?:部)?(?:痛|酸|酸痛|痠痛)",["M54.50"]],
  ["(?:急性)?(?:缺血性|梗塞性)?中風",["I63.9"]],
  ["出血性中風",["I61.9"]],
  ["小中風|暫時性腦缺血(?:發作)?",["G45.9"]],
  ["感冒",["J00","J06.9"]],
  ["流感|流行性感冒",["J11.1","J10.1"]],
  ["氣喘(?:急性)?(?:發作|惡化)",["J45.901"]],
  ["(?:copd|慢性阻塞性肺(?:疾)?病|慢阻肺)\\s*(?:with\\s*)?(?:ae|acute exacerbation|(?:併|合併)?(?:急性)?(?:發作|惡化))",["J44.1"]],
  ["acs|acute coronary syndrome|急性冠心症|急性冠狀動脈(?:症候群|綜合症)",["I24.9"]],
  ["膽囊炎",["K81.9","K81.0"]],
  ["肺炎",["J18.9"]],
  ["帶狀[疱皰]疹|皮蛇",["B02.9","B02.8"]],
].map(([re,codes])=>[new RegExp("^(?:有|很|好|突然|突發|一直|反覆|確診|感染|\\s)*(?:"+re+")(?:[\\s,，]*(?:約|已|了|\\s)*[\\d一二三兩四五六七八九十半數幾]+\\s*個?(?:天|日|小時|分鐘|週|周|月|年|次))?$","i"),codes]);
const PHRASE_CODE = {
  // 保守預設：沒有併發症/病因/急性惡化等限定詞時，不替使用者擅加更特異條件。
  "dm":["E11.9"],"t2dm":["E11.9"],"niddm":["E11.9"],"diabetes":["E11.9"],
  "type 2 diabetes":["E11.9"],"type 2 diabetes mellitus":["E11.9"],
  "糖尿病":["E11.9"],"第二型糖尿病":["E11.9"],"第2型糖尿病":["E11.9"],
  "copd":["J44.9"],"chronic obstructive pulmonary":["J44.9"],"chronic obstructive pulmonary disease":["J44.9"],
  "慢性阻塞性肺病":["J44.9"],"慢性阻塞性肺疾病":["J44.9"],
  "cad":["I25.10"],"coronary artery disease":["I25.10"],"冠狀動脈疾病":["I25.10"],"冠心病":["I25.10"],
  "fatty liver":["K76.0"],"脂肪肝":["K76.0"],
  "gerd":["K21.9"],"gastroesophageal reflux":["K21.9"],"gastroesophageal reflux disease":["K21.9"],
  "胃食道逆流":["K21.9"],"胃酸逆流":["K21.9"],
  "uti":["N39.0"],"urinary tract infection":["N39.0"],"泌尿道感染":["N39.0"],"泌尿道感染症":["N39.0"],"尿路感染":["N39.0"],
  "bph":["N40.0"],"benign prostatic hyperplasia":["N40.0"],"攝護腺肥大":["N40.0"],"前列腺肥大":["N40.0"],
  "oa":["M19.90"],"osteoarthritis":["M19.90"],"退化性關節炎":["M19.90"],
  "ra":["M06.9"],"rheumatoid arthritis":["M06.9"],
  // 本站使用者慣用 PN = pneumonia；PNA 保留為相容別名。
  "pn":["J18.9"],"pna":["J18.9"],"community acquired pneumonia":["J18.9"],
  "ckd3":["N18.30"],"ckd 3":["N18.30"],"ckd stage 3":["N18.30"],"chronic kidney disease stage 3":["N18.30"],
  "ckd3a":["N18.31"],"ckd 3a":["N18.31"],"ckd stage 3a":["N18.31"],"chronic kidney disease stage 3a":["N18.31"],
  "ckd3b":["N18.32"],"ckd 3b":["N18.32"],"ckd stage 3b":["N18.32"],"chronic kidney disease stage 3b":["N18.32"],
  "慢性腎臟病第三期":["N18.30"],"慢性腎臟病第3期":["N18.30"],
  "hfref":["I50.20"],"hfrEF":["I50.20"],"systolic heart failure":["I50.20"],
  "hfpef":["I50.30"],"diastolic heart failure":["I50.30"],
  // 中文具名長骨片語；避免把「股骨頸」拆成頸椎/頸部。
  "femur neck fracture":["S72.009"],"left femur neck fracture":["S72.002"],"right femur neck fracture":["S72.001"],
  "股骨頸骨折":["S72.009"],"左股骨頸骨折":["S72.002"],"左側股骨頸骨折":["S72.002"],
  "右股骨頸骨折":["S72.001"],"右側股骨頸骨折":["S72.001"],
  "nasal bleeding":["R04.0"],"nose bleeding":["R04.0"],"nosebleed":["R04.0"],"nose bleed":["R04.0"],
  "gum bleeding":["K06.8"],"牙齦出血":["K06.8"],"牙齦流血":["K06.8"],"麻疹":["B05.9"],"gingival bleeding":["K06.8"],"bleeding gum":["K06.8"],"bleeding gums":["K06.8"],
  // ask-all P0 臨床安全(2026-06-23)：純關鍵字排序救不了，強制置頂正確碼
  "coma":["R40.20"],                               // 修：原本被 DKA(含 coma 字)蓋過
  "stroke":["I63.9"],                              // 修：原本命中中風症候群/家族史，非腦梗塞
  "overdose":["T50.901","T50.902"],               // 藥物中毒(意外+自傷，醫師自選意圖)
  "drug overdose":["T50.901","T50.902"],
  "unconscious":["R41.82"],"意識不清":["R41.82"],   // = AMS 精神狀態改變
  "conscious disturbance":["R41.82"],"conscious change":["R41.82"],"consciousness change":["R41.82"],
  "altered consciousness":["R41.82"],"意識改變":["R41.82"],"意識障礙":["R41.82"],   // 原→S06.4X8 硬膜上出血死亡碼
  "無力":["R53.1"],                                 // 修：原本命中重症肌無力/子宮無力
  "aur":["R33.9"],                                  // 尿滯留：unspecified 置頂(原 R33.0 藥物導致排前)
  // 臨床回饋(2026-06-27)：強制置頂正確碼
  "bzd overdose":["T42.4X2","T42.4X1","T42.4X4","T42.4X3"],  // BZD 中毒：X2 自傷置頂，並列出意外/未定/攻擊供選意圖
  "ihca":["I46.9"],                                 // 院內心跳停止：cause unspecified 置頂
  "contusion chest":["S20.20"],                     // 胸部挫傷：原跑出胸痛 R07
  "urticaria":["L50.9"],                            // 蕁麻疹：unspecified 置頂(原過敏性 L50.0 排前)
  // 臨床回饋(2026-06-29)：強制置頂正確碼
  "face laceration":["S01.81","S01.419","S01.511"], // 臉部撕裂傷：無單一「臉」碼，列其他部位NOS+臉頰+嘴唇供選(原跑出惡性腫瘤)
  "herpes zoster":["B02.9","B02.8"],                // 帶狀疱疹：無併發症/其他併發症置頂(原 B02.39 眼部排前)
  "zoster":["B02.9","B02.8"],
  "numbness":["R20.0","R20.2"],                     // 麻木：皮膚感覺缺失/感覺異常置頂(原跑出免疫缺乏症)
  // 臨床回饋(2026-07-07)：強制置頂正確碼
  "hss":["E11.00","E11.01"],"hhs":["E11.00","E11.01"],  // 高血糖高滲透壓狀態：E11.00 未昏迷/E11.01 伴昏迷
  "conjunctivitis":["H10.9"],                       // 結膜炎：unspecified 置頂(原按字母序披衣菌/病毒性排前)
  "sma aneurysm":["I72.9","I72.8"],                 // 上腸繫膜動脈瘤：回饋指定 I72.9 置頂，並列 I72.8(官方索引 mesenteric→I72.8)供選
  "du":["K26.9"],"duodenal ulcer":["K26.9"],        // 十二指腸潰瘍：unspecified 置頂(原急性併出血 K26.0 排前)
  // 四肢挫傷：ICD 無單一 limb 碼，列小腿/前臂/大腿/上臂 unspecified 供選
  "contusion limb":["S80.10","S50.10","S70.10","S40.029"],
  "limb contusion":["S80.10","S50.10","S70.10","S40.029"],
  // 橈骨骨折：遠端 lower end(Colles 類)最常見，置頂；norm 後備援讓 lt radial fx 等變體也命中
  "radial fracture":["S52.509","S52.501","S52.502"],"radius fracture":["S52.509","S52.501","S52.502"],
  "left radial fracture":["S52.502"],"left radius fracture":["S52.502"],
  "right radial fracture":["S52.501"],"right radius fracture":["S52.501"],
  "gastric cancer":["C16.9"],   // gastric→stomach 不能做全域同義詞(官方胃潰瘍就叫 gastric ulcer)，用片語釘選
  "lung cancer":["C34.90"],     // 原發置頂(同分時 C78.00 續發性碼名字少會排前)
  "breast cancer":["C50.919"],  // 乳癌置頂(原 C44.501 乳房皮膚癌排前)
  "cholecystitis":["K81.9","K81.0"],  // 膽囊炎 unspecified+急性置頂(原被 K80.20「膽結石未伴有膽囊炎」常見碼加權蓋過)
  // 體檢批次(2026-07-08)：76 個常用查詢實跑，修「第一名是錯的」
  "anaphylaxis":["T78.2"],"anaphylactic shock":["T78.2"],  // 原第一名是「過敏性反應個人史」Z87.892
  "empyema":["J86.9"],                              // 原誤中肺氣腫 emphysema(拼字模糊)，肺積膿
  "empyema gallbladder":["K81.0"],"gallbladder empyema":["K81.0"],  // 膽囊蓄膿=急性膽囊炎
  "septic arthritis":["M00.9"],                     // 原跑出敗血症
  "testicular torsion":["N44.00"],"torsion testis":["N44.00"],  // 原跑出睪丸疼痛
  "perforated peptic ulcer":["K27.5","K27.1"],"ppu":["K27.5","K27.1"],  // 原跑出穿孔性角膜潰瘍
  "thyroid storm":["E05.91"],                       // 原跑出異位甲狀腺組織
  "aortic dissection":["I71.00"],"dissection aorta":["I71.00"],  // 原 I71.011 弓部排前；未明示部位優先
  "seizure":["R56.9"],                              // 急診預設痙攣 NOS(原 G40.89 其他發作排前)
  "angioedema":["T78.3"],                           // 原跑出嗜酸性白血球增多
  "paronychia":["L03.019","L03.039"],               // 甲溝炎=指/趾蜂窩組織炎(原跑出念珠菌病)
  "herpes simplex":["B00.9"],                       // 原跑出疱疹性脊髓炎
  "co intoxication":["T58.91","T58.92","T58.94"],   // 意外優先，並列自傷/意圖未明(原「被加害」排前)
  "carbon monoxide intoxication":["T58.91","T58.92","T58.94"],
  "co poisoning":["T58.91","T58.92","T58.94"],
  "aecopd":["J44.1"],"adhf":["I50.9"],"rosc":["I46.9"],
  "mva":["V89.2"],"aub":["N93.9"],"luts":["N40.1","R39.198"],
  "od":["T50.901","T50.902"],                       // 同 overdose：意外+自傷並列
  "influenza":["J11.1"],                            // 未確認病毒株+呼吸道表徵=急診預設(原 J10 已確認排前)
  "edema":["R60.9"],                                // 水腫 NOS(原被 J81.0 急性肺水腫常見碼加權蓋過)
  "mesenteric ischemia":["K55.059"],                // 未明示程度優先
  "gouty arthritis":["M10.9"],                      // 原查無(gouty 對不到 gout)
  "frozen shoulder":["M75.00"],                     // 五十肩=粘連性囊炎，原查無
  // 單純膽管結石優先(K80.30「併膽管炎，unspecified」的 unspecified 指膽管炎急慢性，會沾 unspec 旗標的光)
  "bile duct calculus":["K80.50"],"choledocholithiasis":["K80.50"],   // cbd stone 經 norm 命中前者
  // 真實病歷大審計批次(2026-07-08)：中風/甲亢/器官癌/PUD 釘正確碼
  "acute stroke":["I63.9"],"ischemic stroke":["I63.9"],"acute ischemic stroke":["I63.9"],
  "cerebral infarction":["I63.9"],"infarct stroke":["I63.9"],
  "hyperthyroidism":["E05.90"],                     // 原模糊命中 E03.9 甲狀腺低下(hypo)
  "thyrotoxicosis":["E05.90"],
  "peptic ulcer disease":["K27.9"],"peptic ulcer":["K27.9"],"pud":["K27.9"],  // 原命中 Z87.11 病史
  "cancer pain":["G89.3"],                          // 腫瘤相關疼痛(原命中 C44 皮膚癌)
  "esophageal cancer":["C15.9"],"esophageal ca":["C15.9"],
  "rectal cancer":["C20"],"rectal ca":["C20"],
  "oral cancer":["C06.9"],"oral ca":["C06.9"],
  "liver cancer":["C22.9"],"hepatoma":["C22.0"],"hcc":["C22.0"],
  "pancreatic cancer":["C25.9"],"prostate cancer":["C61"],
  "cervical cancer":["C53.9"],"nasopharyngeal cancer":["C11.9"],"npc":["C11.9"],
};

// ===== 骨折快捷 chips(2026-08-25 MVP：腕/髖/踝/足/胸五區，Kiwi 拍板) =====
// 小人圖點「骨折+部位」後顯示的常用精確碼快選。每顆 chip=[中文短標,{R:右碼,L:左碼,U:未明側碼}]，
// 碼=官方 billable stem(不含第7碼，顯示時自動補 A 初期照護)。排序原則=unspecified 保底優先(Kiwi 定)，
// 該段無未明型碼時(如踝/粗隆間只有移位/非移位二分)才列型態對。碼全數經官方表逐一驗證(chipsGuard 守門)。
const FRACTURE_CHIPS = {
  wrist:[
    ["橈骨遠端(未明型)",{R:"S52.501",L:"S52.502",U:"S52.509"}],
    ["Colles' 骨折",{R:"S52.531",L:"S52.532",U:"S52.539"}],
    ["Smith's 骨折",{R:"S52.541",L:"S52.542",U:"S52.549"}],
    ["尺骨遠端(未明型)",{R:"S52.601",L:"S52.602",U:"S52.609"}],
    ["舟狀骨(未明部位)",{R:"S62.001",L:"S62.002",U:"S62.009"}],
    ["腕骨(未明)",{R:"S62.101",L:"S62.102",U:"S62.109"}],
  ],
  hip:[
    ["股骨頸(未明部位)",{R:"S72.001",L:"S72.002",U:"S72.009"}],
    ["粗隆部(未明)",{R:"S72.101",L:"S72.102",U:"S72.109"}],
    ["粗隆間·移位",{R:"S72.141",L:"S72.142",U:"S72.143"}],
    ["粗隆間·非移位",{R:"S72.144",L:"S72.145",U:"S72.146"}],
    ["粗隆下·移位",{R:"S72.21",L:"S72.22",U:"S72.23"}],
    ["粗隆下·非移位",{R:"S72.24",L:"S72.25",U:"S72.26"}],
  ],
  ankle:[
    ["外踝·移位",{R:"S82.61",L:"S82.62",U:"S82.63"}],
    ["外踝·非移位",{R:"S82.64",L:"S82.65",U:"S82.66"}],
    ["內踝·移位",{R:"S82.51",L:"S82.52",U:"S82.53"}],
    ["內踝·非移位",{R:"S82.54",L:"S82.55",U:"S82.56"}],
    ["雙踝·移位",{R:"S82.841",L:"S82.842",U:"S82.843"}],
    ["三踝·移位",{R:"S82.851",L:"S82.852",U:"S82.853"}],
  ],
  foot:[
    ["第5蹠骨·移位",{R:"S92.351",L:"S92.352",U:"S92.353"}],
    ["第5蹠骨·非移位",{R:"S92.354",L:"S92.355",U:"S92.356"}],
    ["蹠骨(未明)",{R:"S92.301",L:"S92.302",U:"S92.309"}],
    ["跟骨(未明型)",{R:"S92.001",L:"S92.002",U:"S92.009"}],
    ["腳趾(未明)",{R:"S92.911",L:"S92.912",U:"S92.919"}],
    ["大趾·移位",{R:"S92.401",L:"S92.402",U:"S92.403"}],
  ],
  chest:[
    ["單根肋骨",{R:"S22.31",L:"S22.32",U:"S22.39"}],
    ["多根肋骨",{R:"S22.41",L:"S22.42",U:"S22.49"}],
    ["連枷胸",{U:"S22.5"}],
    ["胸骨(未明部位)",{U:"S22.20"}],
    ["胸骨體",{U:"S22.22"}],
  ],
};

// Node 端：掛到 globalThis，讓 search_core.js 的自由變數解析得到；瀏覽器不進此塊(const 已在同作用域)。
if (typeof module !== "undefined" && module.exports) {
  module.exports = { SEV_ORDER, SYN, STOP, ABBR, QUERY_REWRITES, AMBIGUOUS_ABBR, SAFETY_QUALIFIERS,
    TRAUMA_TYPE, TRAUMA_PART, TRAUMA_MAP, NAMED_BONE,
    LIGAMENT_OLD_RULES, PHRASE_RE, INJURY_NAME, CELLULITIS_RE, CELLULITIS_OTHER_RE, CELLULITIS_SITE, TOE_UNNAMED_RE, LOC_RE, LOC_NEG_RE, LOC_UNKNOWN_RE, LOC_NUM, LOC_STATED_RE, LOC_FEW_MIN_RE, LOC_TIME_RE, LOC_DURATION_RE, TBI_RE, BLEED_RE, TRAUMATIC_RE, CHRONIC_RE, TRAUMA_LAY, TRAUMA_RULES, BURN_RE, CORROSION_RE, BURN_NOT_SKIN_RE, BURN_DEGREE, BURN_SITE, WOUND_KIND, WOUND_SITE, ABD_QUADRANT, FINGER_NAME, SPECIFIER, EXTRA_SKIP, PHRASE_CODE, FRACTURE_CHIPS };
  Object.assign(globalThis, module.exports);
}
