// 急診常用診斷表：同一份資料做兩件事
//   1. 打幾個字就跳建議（app → appendicitis 急性闌尾炎）
//   2. 整句剛好是這裡的名稱或別名時，把指定碼放第一筆
// 欄位：碼|英文|中文|別名（分號隔開）
//   碼：逗號隔開，第一個放最前面；分側的寫「右/左/未明示/雙側」（雙側可省）
//   碼前加 *：這個診斷沒有分側的碼，寫了左右仍給同一個碼
//   別名前加 ~：只用在建議清單，不改搜尋結果（縮寫有兩種以上意思時用）
// 預設碼以 CMS 2023 Index／Tabular 核對；test_search.js 的 commonDxGuard 逐一驗證。
const COMMON_DX_TEXT = `
R50.9|fever|發燒|發燒待查;fuo;fever of unknown origin
R51.9|headache|頭痛|
R42|dizziness|頭暈|
R07.9|chest pain|胸痛|
R10.9|abdominal pain|腹痛|肚子痛;abd pain
R10.13,R10.9|epigastric pain|上腹部悶痛|胃痛;心窩痛;心窩部痛;epigastralgia
R10.31|right lower quadrant pain|右下腹痛|rlq pain
R10.11|right upper quadrant pain|右上腹痛|ruq pain
R10.32|left lower quadrant pain|左下腹痛|llq pain
R10.12|left upper quadrant pain|左上腹痛|luq pain
R14.0|abdominal distension|腹脹|肚子脹;腹部脹痛;abdominal distention;abdominal fullness
R11.0,R11.2|nausea|噁心|想吐
R11.10|vomiting|嘔吐|
R11.2|nausea with vomiting|噁心嘔吐|nausea vomiting;~nausea and vomiting;~n/v
R19.7|diarrhea|腹瀉|拉肚子
K59.00|constipation|便秘|
R05.9|cough|咳嗽|
R06.00|dyspnea|呼吸困難|
R06.02|shortness of breath|喘|sob
R00.2|palpitation|心悸|palpitations
R55|syncope|昏倒|暈厥
R53.1|general weakness|全身無力|generalized weakness;全身虛弱
R53.83|fatigue|疲倦|疲勞;倦怠
R63.0|poor appetite|食慾不振|食慾差;胃口差;吃不下;loss of appetite;anorexia
R63.4|weight loss|體重減輕|body weight loss
R41.82|altered mental status|意識改變|ams
R40.20|coma|昏迷|
R41.0|delirium|譫妄|
R56.9|seizure|痙攣發作|抽搐
R25.2,R56.9|muscle cramp|抽筋|cramp
G40.909|epilepsy|癲癇|
G40.901|status epilepticus|癲癇重積狀態|
R56.00|febrile convulsion|熱性痙攣|熱痙攣;febrile seizure
K35.80|appendicitis|急性闌尾炎|闌尾炎;盲腸炎;acute appendicitis;~appy
K35.32,K35.33,K35.20|perforated appendicitis|闌尾炎穿孔|盲腸炎破裂;盲腸炎穿孔;闌尾炎破裂;破裂性闌尾炎;ruptured appendicitis;appendicitis with perforation
A09,K52.9|acute gastroenteritis|急性腸胃炎|腸胃炎;age;gastroenteritis
K29.70|gastritis|胃炎|
K25.9|gastric ulcer|胃潰瘍|gu
K25.4,K25.0|gastric ulcer with bleeding|胃潰瘍出血|bleeding gastric ulcer;gu bleeding
K26.4,K26.0|duodenal ulcer with bleeding|十二指腸潰瘍出血|bleeding duodenal ulcer;du bleeding
K26.9|duodenal ulcer|十二指腸潰瘍|du
K27.9|peptic ulcer disease|消化性潰瘍|pud;peptic ulcer
K27.5,K27.1|perforated peptic ulcer|消化性潰瘍穿孔|ppu;潰瘍穿孔
K63.1|bowel perforation|腸穿孔|hollow organ perforation;中空器官穿孔;intestinal perforation
K92.2|upper gastrointestinal bleeding|上消化道出血|ugib;ugi bleeding;upper gi bleeding
K92.2|lower gastrointestinal bleeding|下消化道出血|lgib;lgi bleeding;lower gi bleeding
K92.2|gastrointestinal bleeding|腸胃道出血|gib;gi bleeding;胃出血;胃腸道出血
K92.1|tarry stool|黑便|melena;解黑便
K92.0|hematemesis|吐血|
I85.01,I85.11|esophageal varices bleeding|食道靜脈瘤出血|食道靜脈曲張出血;ev bleeding;bleeding esophageal varices;esophageal variceal bleeding
K56.609,K56.7|small bowel obstruction|小腸阻塞|sbo;intestinal obstruction;bowel obstruction
K56.7|ileus|腸阻塞|
K56.41|fecal impaction|糞便嵌塞|
K55.059,K55.9|mesenteric ischemia|腸缺血|缺血性腸病變;ischemic bowel;腸繫膜缺血
K57.92|diverticulitis|憩室炎|
K85.90|acute pancreatitis|急性胰臟炎|胰臟炎;胰腺炎;pancreatitis
K80.20|gallstone|膽結石|gb stone;gallbladder stone
K81.0|acute cholecystitis|急性膽囊炎|
K81.9,K81.0|cholecystitis|膽囊炎|
K80.50|common bile duct stone|總膽管結石|cbd stone;膽管結石;choledocholithiasis
K83.09|cholangitis|膽管炎|acute cholangitis;急性膽管炎
K83.1|biliary obstruction|膽道阻塞|膽管阻塞;biliary tract obstruction
K74.60|liver cirrhosis|肝硬化|
K76.82|hepatic encephalopathy|肝腦病變|肝性腦病變
K72.91,K76.82|hepatic coma|肝昏迷|
K72.90|hepatic failure|肝衰竭|liver failure
K65.2|spontaneous bacterial peritonitis|自發性腹膜炎|sbp;自發性細菌性腹膜炎
K65.9|peritonitis|腹膜炎|
R18.8|ascites|腹水|
K75.0|liver abscess|肝膿瘍|
R17|jaundice|黃疸|
K75.9|hepatitis|肝炎|
B17.9|acute hepatitis|急性肝炎|
B15.9|hepatitis A|A 型肝炎|a型肝炎;a肝
B19.10,B18.1,B16.9|hepatitis B|B 型肝炎|b型肝炎;b肝;hbv
B19.20,B18.2,B17.10|hepatitis C|C 型肝炎|c型肝炎;c肝;hcv
K70.10|alcoholic hepatitis|酒精性肝炎|
K21.9|gastroesophageal reflux disease|胃食道逆流|gerd
K46.9|hernia|疝氣|
K40.90|inguinal hernia|腹股溝疝氣|
K46.0,K40.30|incarcerated hernia|嵌頓性疝氣|箝閉性疝氣;疝氣嵌頓
K64.9|hemorrhoid|痔瘡|hemorrhoids
K64.5|thrombosed hemorrhoid|血栓性外痔|血栓性痔瘡;thrombosed external hemorrhoid
K60.2|anal fissure|肛裂|
K61.0|perianal abscess|肛門膿瘍|肛門周圍膿瘍
T18.5|rectal foreign body|肛門異物|直腸異物
T18.108|esophageal foreign body|食道異物|
T18.9|foreign body ingestion|吞異物|吞入異物;吞食異物;誤吞異物
T17.228|fish bone in throat|魚刺|魚刺鯁喉;喉嚨魚刺;fish bone
I21.9|acute myocardial infarction|急性心肌梗塞|心肌梗塞;ami
I21.3|STEMI|ST 段上升型心肌梗塞|
I21.4|NSTEMI|非 ST 段上升型心肌梗塞|
I20.0|unstable angina|不穩定型心絞痛|不穩定心絞痛
I24.9|acute coronary syndrome|急性冠心症|acs
I50.9|congestive heart failure|心衰竭|心臟衰竭;chf;heart failure;急性心衰竭;急性心臟衰竭;acute heart failure;adhf;心臟衰竭急性發作;心衰竭急性發作
J81.0|acute pulmonary edema|急性肺水腫|肺水腫;~ape
J81.0,J90|lung edema or pleural effusion|肺積水|
I48.91|atrial fibrillation|心房顫動|af with rvr;心房纖維顫動;~af
I48.92|atrial flutter|心房撲動|~afl
I47.1|supraventricular tachycardia|心室上部心搏過速|svt;psvt;陣發性心室上心搏過速
I47.20|ventricular tachycardia|心室頻脈|vt;心室心搏過速
I49.01|ventricular fibrillation|心室顫動|vf
R00.1|bradycardia|心搏過緩|心跳過慢;心跳慢
R00.0|tachycardia|心搏過速|心跳過快;心跳快
I49.9|arrhythmia|心律不整|
I44.2|complete AV block|完全房室傳導阻滯|cavb;complete atrioventricular block
I49.5|sick sinus syndrome|病竇症候群|sss
I46.9|cardiac arrest|心跳停止|心臟停止;ohca;ihca
R99|dead on arrival|到院前死亡|doa
I71.00|aortic dissection|主動脈剝離|aad;acute aortic dissection
I71.40|abdominal aortic aneurysm|腹主動脈瘤|aaa
I71.8|ruptured aortic aneurysm|主動脈瘤破裂|
I71.30|ruptured abdominal aortic aneurysm|腹主動脈瘤破裂|ruptured aaa
I35.0|aortic stenosis|主動脈瓣狹窄|主動脈狹窄
I10|hypertension|高血壓|htn
I16.9|hypertensive crisis|高血壓危象|
I95.9|hypotension|低血壓|
I30.9|acute pericarditis|急性心包膜炎|心包膜炎;pericarditis
I51.4,I40.9|myocarditis|心肌炎|
I33.0|infective endocarditis|感染性心內膜炎|心內膜炎
I31.4|cardiac tamponade|心包膜填塞|
I51.9|heart disease|心臟病|
I26.99|pulmonary embolism|肺栓塞|~pe;~ape
I82.401/I82.402/I82.409/I82.403|deep vein thrombosis|深部靜脈栓塞|深層靜脈栓塞;深部靜脈血栓;dvt
I83.91/I83.92/I83.90/I83.93|varicose veins|靜脈曲張|下肢靜脈曲張
*I73.9|peripheral arterial disease|周邊動脈阻塞|周邊動脈疾病;paod;pad
*R60.0|leg edema|下肢水腫|腳腫;下肢腫;腿腫;小腿腫;小腿水腫;leg swelling;lower leg edema
R57.9|shock|休克|
R65.21,A41.9|septic shock|敗血性休克|
A41.9|sepsis|敗血症|
R78.81|bacteremia|菌血症|
R57.0|cardiogenic shock|心因性休克|
R57.1|hypovolemic shock|低血容性休克|
T78.2|anaphylactic shock|過敏性休克|anaphylaxis
T78.40|allergy|過敏|
T78.40,L27.0,Z88.9|drug allergy|藥物過敏|
T88.7|adverse drug reaction|藥物副作用|藥物不良反應;drug side effect
L50.9|urticaria|蕁麻疹|
T78.3|angioedema|血管性水腫|
J18.9|pneumonia|肺炎|
J69.0|aspiration pneumonia|吸入性肺炎|
J85.2|lung abscess|肺膿瘍|
*J86.9|empyema|膿胸|
*J90|pleural effusion|肋膜積水|~pe
*J93.9|pneumothorax|氣胸|
*J93.83|spontaneous pneumothorax|自發性氣胸|
A15.0|pulmonary tuberculosis|肺結核|ptb
A15.9,A15.0|tuberculosis|結核病|tb
J20.9|acute bronchitis|急性支氣管炎|支氣管炎
J21.9|acute bronchiolitis|細支氣管炎|急性細支氣管炎;bronchiolitis
J05.0|croup|哮吼|
J05.10|epiglottitis|會厭炎|
J45.909|asthma|氣喘|
J45.901|asthma attack|氣喘發作|氣喘急性發作;acute exacerbation of asthma;asthma exacerbation
J44.9|chronic obstructive pulmonary disease|慢性阻塞性肺病|copd
J44.1|COPD with acute exacerbation|慢性阻塞性肺病急性發作|aecopd;copd ae
J96.00,J96.01,J96.02|acute respiratory failure|急性呼吸衰竭|
J96.10|chronic respiratory failure|慢性呼吸衰竭|
J96.90|respiratory failure|呼吸衰竭|
R09.02|hypoxemia|低血氧|
R04.2|hemoptysis|咳血|
R06.4|hyperventilation|過度換氣|過度換氣症候群
R06.6|hiccup|打嗝|
J06.9|upper respiratory infection|上呼吸道感染|uri
J00|common cold|感冒|
J11.1|influenza|流感|
J10.1|influenza A|A 型流感|a型流感;a流;flu a;influenza type a
J10.1|influenza B|B 型流感|b型流感;b流;flu b;influenza type b
U07.1|COVID-19|新冠肺炎|新冠
J02.9|acute pharyngitis|急性咽炎|咽炎;pharyngitis
R07.0|sore throat|喉嚨痛|
J03.90|tonsillitis|扁桃腺炎|acute tonsillitis;急性扁桃腺炎
*J36|peritonsillar abscess|扁桃腺周圍膿瘍|
J01.90,J32.9|acute sinusitis|急性鼻竇炎|鼻竇炎;sinusitis
R49.0|hoarseness|聲音沙啞|沙啞;失聲
R09.81|nasal congestion|鼻塞|
J34.89|rhinorrhea|流鼻水|鼻水;runny nose
*R04.0|epistaxis|流鼻血|
H66.91/H66.92/H66.90/H66.93|acute otitis media|急性中耳炎|中耳炎;aom;otitis media
H60.91/H60.92/H60.90/H60.93|otitis externa|外耳炎|
H92.01/H92.02/H92.09/H92.03|otalgia|耳朵痛|耳痛;earache;ear pain
H61.21/H61.22/H61.20/H61.23|impacted cerumen|耳垢栓塞|耳屎;耳垢;cerumen impaction
H93.11/H93.12/H93.19/H93.13|tinnitus|耳鳴|
H91.21/H91.22/H91.20/H91.23|sudden hearing loss|突發性耳聾|突發性聽力喪失;突聾;ssnhl
H90.5|sensorineural hearing loss|感音神經性聽損|snhl
R42|vertigo|眩暈|
H81.10|benign paroxysmal positional vertigo|耳石脫落|bppv
H81.01/H81.02/H81.09/H81.03|Meniere disease|梅尼爾氏症|meniere;meniere's disease;梅尼爾
K08.89|toothache|牙痛|
K04.7|dental abscess|牙齒膿瘍|牙膿瘍;tooth abscess
K12.1,K12.0|oral ulcer|口腔潰瘍|嘴破;嘴巴破;mouth ulcer
R22.0|facial swelling|臉腫|臉部腫脹
R59.0|neck lymphadenopathy|頸部淋巴結腫大|頸部淋巴腺腫大
R13.10|dysphagia|吞嚥困難|
H10.9|conjunctivitis|結膜炎|
H57.89|itchy eye|眼睛癢|
H53.8|blurred vision|視力模糊|視線模糊
H53.2|diplopia|複視|
H40.211/H40.212/H40.219/H40.213|acute angle-closure glaucoma|急性青光眼|急性隅角閉鎖性青光眼;aacg
H33.21/H33.22/H33.20/H33.23|retinal detachment|視網膜剝離|
H11.31/H11.32/H11.30/H11.33|subconjunctival hemorrhage|結膜下出血|
I63.9|stroke|中風|cva;ischemic stroke
I61.9|intracerebral hemorrhage|腦出血|ich;出血性中風
G45.9|transient ischemic attack|小中風|tia
I60.9|subarachnoid hemorrhage|蛛網膜下腔出血|sah;蜘蛛膜下出血
I62.00|subdural hemorrhage|硬腦膜下出血|sdh
S06.4XA,I62.1|epidural hemorrhage|外傷性硬腦膜外出血|edh
G03.9|meningitis|腦膜炎|
G04.90|encephalitis|腦炎|
G43.909|migraine|偏頭痛|
G44.209|tension headache|緊縮型頭痛|緊張型頭痛
*G51.0|Bell's palsy|貝爾氏麻痺|顏面神經麻痺;顏面神經炎;bell palsy;bells palsy;facial palsy
G62.9|peripheral neuropathy|周邊神經病變|多發性神經病變
G61.0|Guillain-Barre syndrome|格林巴利症候群|gbs;guillain barre syndrome
R47.81|slurred speech|口齒不清|講話不清楚;說話不清楚;大舌頭
R26.81|unsteady gait|走路不穩|步態不穩
R25.1|tremor|手抖|顫抖
*R53.1,G81.90|limb weakness|肢體無力|四肢無力
G20|Parkinson disease|巴金森氏症|巴金森;帕金森;帕金森氏症;parkinson's disease;parkinsonism
F03.90|dementia|失智症|失智
D49.6|brain tumor|腦腫瘤|腦瘤
G91.9|hydrocephalus|水腦症|水腦
F41.9|anxiety|焦慮|
F41.0|panic attack|恐慌發作|恐慌症;panic disorder
F32.A|depression|憂鬱症|憂鬱
F31.9|bipolar disorder|躁鬱症|
F20.9|schizophrenia|思覺失調|思覺失調症
G47.00|insomnia|失眠|
R45.851|suicidal ideation|自殺意念|想自殺
T14.91|suicide attempt|自殺企圖|自殺未遂
F10.129,F10.929|alcohol intoxication|酒精中毒|酒醉;喝醉
F10.939,F10.239|alcohol withdrawal|酒精戒斷|
N39.0|urinary tract infection|泌尿道感染|uti
N30.90|cystitis|膀胱炎|
*N10|acute pyelonephritis|急性腎盂腎炎|腎盂腎炎;apn;pyelonephritis
*N20.1|ureteral stone|輸尿管結石|ureter stone
*N20.0|renal stone|腎結石|kidney stone
*N23|renal colic|腎絞痛|
N20.9|urinary stone|尿路結石|泌尿道結石;urolithiasis
R31.9|hematuria|血尿|
R33.9|acute urinary retention|尿滯留|急性尿滯留;aur;尿不出來;urinary retention
R30.0|dysuria|解尿困難|
R30.9|painful urination|解尿疼痛|小便痛;尿痛;排尿疼痛
R35.0|urinary frequency|頻尿|
N34.2|urethritis|尿道炎|
A54.9|gonorrhea|淋病|
A53.9|syphilis|梅毒|
N17.9|acute kidney injury|急性腎衰竭|aki;arf;急性腎損傷;acute renal failure
N18.9|chronic kidney disease|慢性腎臟病|ckd;慢性腎衰竭
N18.6,Z99.2|end stage renal disease|末期腎病|esrd
Z99.2,N18.6|hemodialysis status|洗腎|血液透析;hemodialysis;洗腎病人
N19,N18.6|uremia|尿毒症|
*N44.00|testicular torsion|睪丸扭轉|
*N45.1|epididymitis|副睪炎|
N41.9,N41.0|prostatitis|攝護腺炎|
N40.0|benign prostatic hyperplasia|攝護腺肥大|bph
*N50.82,N50.89|scrotal pain|陰囊腫痛|陰囊痛
N48.89|penile swelling|陰莖腫|陰莖腫脹
N47.2|paraphimosis|包皮嵌頓|嵌頓性包莖
N47.1|phimosis|包莖|
N47.8|redundant prepuce|包皮過長|
R36.1|hematospermia|血精|
N73.9|pelvic inflammatory disease|骨盆腔發炎|pid;骨盆腔炎
*N70.93|tubo-ovarian abscess|輸卵管卵巢膿瘍|toa
N83.201/N83.202/N83.209|ovarian cyst|卵巢囊腫|卵巢囊腫破裂;ovarian cyst rupture;ruptured ovarian cyst
N83.511/N83.512/N83.519|ovarian torsion|卵巢扭轉|
N93.9|vaginal bleeding|陰道出血|
N94.6|dysmenorrhea|經痛|月經痛
N92.0|menorrhagia|月經過多|
N76.0|vaginitis|陰道炎|
N89.8|vaginal discharge|白帶|陰道分泌物
Z33.1|pregnancy|懷孕|
O00.90|ectopic pregnancy|子宮外孕|
O20.9,O46.90|early pregnancy bleeding|懷孕出血|懷孕早期出血;早期懷孕出血
O20.0|threatened abortion|先兆流產|先兆性流產;迫切流產
O03.9|spontaneous abortion|流產|自然流產;完全流產;complete abortion
O03.4|incomplete abortion|不完全流產|不完全性流產
O21.0|hyperemesis gravidarum|妊娠劇吐|孕吐
O14.90|preeclampsia|子癲前症|pre-eclampsia;妊娠毒血症;~pe
O15.9|eclampsia|子癲症|
O47.9,O80|threatened labor|待產|
O60.00|preterm labor|早產|早產陣痛
O72.1|postpartum hemorrhage|產後出血|pph
N61.0|mastitis|乳腺炎|乳房發炎
E11.9|diabetes mellitus|糖尿病|dm
E16.2|hypoglycemia|低血糖|
R73.9,E11.65|hyperglycemia|高血糖|血糖高
E11.10|diabetic ketoacidosis|糖尿病酮酸中毒|dka
E11.00,E11.01|hyperosmolar hyperglycemic state|高血糖高滲透壓狀態|hhs;高血糖高滲透壓
*E11.621|diabetic foot ulcer|糖尿病足|糖尿病足潰瘍;dm foot;diabetic foot
E87.1|hyponatremia|低血鈉|
E87.0|hypernatremia|高血鈉|
E87.5|hyperkalemia|高血鉀|
E87.6|hypokalemia|低血鉀|
E83.51|hypocalcemia|低血鈣|
E83.52|hypercalcemia|高血鈣|
E83.42|hypomagnesemia|低血鎂|
E83.39|hypophosphatemia|低血磷|
E87.8|electrolyte imbalance|電解質不平衡|
E87.20,E87.21|metabolic acidosis|代謝性酸中毒|乳酸中毒;lactic acidosis
E86.0|dehydration|脫水|
M62.82|rhabdomyolysis|橫紋肌溶解|
E78.5|hyperlipidemia|高血脂|
E79.0|hyperuricemia|高尿酸|高尿酸血症
E05.90|hyperthyroidism|甲狀腺亢進|甲亢
E05.91|thyroid storm|甲狀腺風暴|
E03.9|hypothyroidism|甲狀腺低下|甲狀腺功能低下
E27.40|adrenal insufficiency|腎上腺功能不全|
E46|malnutrition|營養不良|
D64.9|anemia|貧血|貧血需輸血
D69.6|thrombocytopenia|血小板低下|
D72.819|leukopenia|白血球低下|
D70.9,R50.81|neutropenic fever|嗜中性球低下發燒|白血球低下合併發燒;febrile neutropenia;白血球低下發燒
D75.A,D55.0|G6PD deficiency|蠶豆症|
C95.90|leukemia|白血病|血癌
C85.90|lymphoma|淋巴癌|淋巴瘤
C34.91/C34.92/C34.90|lung cancer|肺癌|
C22.9,C22.0|liver cancer|肝癌|
C16.9|gastric cancer|胃癌|stomach cancer
C18.9|colon cancer|大腸癌|結腸癌
C50.911/C50.912/C50.919|breast cancer|乳癌|
C61|prostate cancer|攝護腺癌|前列腺癌
C67.9|bladder cancer|膀胱癌|
C80.1,C80.0|terminal cancer|癌症末期|末期癌症;癌末
L03.90|cellulitis|蜂窩性組織炎|
M72.6|necrotizing fasciitis|壞死性筋膜炎|
L02.91|abscess|膿瘍|皮膚膿瘍;skin abscess
A46|erysipelas|丹毒|
L03.011/L03.012/L03.019,L03.039|paronychia|甲溝炎|
L60.0|ingrown toenail|凍甲|嵌甲;甲溝炎合併凍甲;ingrown nail
L72.3|sebaceous cyst|粉瘤|粉瘤感染;infected sebaceous cyst
L73.9|folliculitis|毛囊炎|
L02.92|furuncle|癤子|癤
B02.9,B02.8|herpes zoster|帶狀疱疹|皮蛇;shingles
B00.9|herpes simplex|單純疱疹|
B00.1|herpes labialis|唇疱疹|cold sore
B01.9|varicella|水痘|chickenpox
B05.9|measles|麻疹|
A90|dengue fever|登革熱|
B34.1|enterovirus infection|腸病毒|腸病毒感染
B08.4|hand foot mouth disease|手足口病|hfmd
B08.20|roseola infantum|玫瑰疹|嬰兒玫瑰疹
A38.9|scarlet fever|猩紅熱|
M30.3|Kawasaki disease|川崎氏症|川崎症
B86|scabies|疥瘡|
B35.3|tinea pedis|香港腳|足癬
B35.1|onychomycosis|灰指甲|甲癬
L30.9|eczema|濕疹|
L29.8|itchy ear|耳朵癢|
L29.9|pruritus|皮膚癢|全身癢;皮膚搔癢
R21|skin rash|皮膚紅疹|疹子;起疹子;紅疹;rash
L27.0|drug eruption|藥物疹|drug rash
L89.90|pressure ulcer|褥瘡|壓瘡;壓傷;bedsore;pressure sore
L89.93|stage 3 pressure ulcer|第三期褥瘡|第三期壓瘡;三期褥瘡;褥瘡第三期
M10.9|gout|痛風|gouty arthritis;痛風發作;痛風性關節炎;gout attack
M00.9|septic arthritis|化膿性關節炎|細菌性關節炎;敗血性關節炎
M86.9|osteomyelitis|骨髓炎|
M54.50|low back pain|下背痛|lbp;腰痛
M54.9|back pain|背痛|backache
M54.2|neck pain|頸部痛|脖子痛;頸部疼痛
M43.6|torticollis|落枕|stiff neck
M51.26,M50.20|herniated intervertebral disc|椎間盤突出|腰椎椎間盤突出;hivd
M50.20|cervical disc herniation|頸椎椎間盤突出|
M54.31/M54.32/M54.30|sciatica|坐骨神經痛|
M25.511/M25.512/M25.519|shoulder pain|肩膀痛|肩痛;肩部痛
M75.01/M75.02/M75.00|frozen shoulder|五十肩|沾黏性肩關節囊炎
M25.561/M25.562/M25.569|knee pain|膝蓋痛|膝痛;膝部痛
M19.90|osteoarthritis|退化性關節炎|
M17.11/M17.12/M17.9/M17.0|knee osteoarthritis|膝關節退化|oa knee;膝部退化性關節炎;退化性膝關節炎
M77.11/M77.12/M77.10|tennis elbow|網球肘|lateral epicondylitis
M65.30|trigger finger|板機指|扳機指
G56.01/G56.02/G56.00/G56.03|carpal tunnel syndrome|腕隧道症候群|cts
M72.2|plantar fasciitis|足底筋膜炎|
M77.9|tendinitis|肌腱炎|
M79.10|myalgia|肌肉痛|肌肉痠痛;肌肉酸痛;muscle pain
S06.0XA|concussion|腦震盪|
S09.90|head injury|頭部外傷|
S01.01|scalp laceration|頭皮撕裂傷|
S22.31/S22.32/S22.39|rib fracture|肋骨骨折|
S42.001/S42.002/S42.009|clavicle fracture|鎖骨骨折|
S52.501/S52.502/S52.509|distal radius fracture|橈骨遠端骨折|
S52.531/S52.532/S52.539|Colles fracture|Colles 骨折|colles' fracture
S32.009,S22.009,S12.9|spine fracture|脊椎骨折|vertebral fracture
S72.001/S72.002/S72.009|hip fracture|髖部骨折|髖關節骨折
S72.001/S72.002/S72.009|femoral neck fracture|股骨頸骨折|
S93.401/S93.402/S93.409|ankle sprain|踝關節扭傷|腳踝扭傷;腳踝扭到;踝扭傷
S43.004/S43.005/S43.006|shoulder dislocation|肩關節脫臼|肩膀脫臼;肩脫臼
S53.031/S53.032/S53.033|nursemaid elbow|牽拉肘|nursemaid's elbow;保母肘;pulled elbow
S68.619|finger amputation|手指斷裂|斷指;手指截斷
S86.011/S86.012/S86.019|Achilles tendon rupture|阿基里斯腱斷裂|跟腱斷裂
S13.4|whiplash injury|揮鞭傷|whiplash
S01.512|tongue laceration|舌頭裂傷|舌頭撕裂傷
S36.09|splenic rupture|脾臟破裂|脾破裂;spleen rupture
T14.8|laceration|撕裂傷|
T14.8|abrasion|擦傷|
T14.8|contusion|挫傷|
T07|multiple injuries|多處外傷|多處擦傷;多處挫傷
W57|insect bite|蟲咬|蚊蟲咬傷
T63.441|bee sting|蜂螫|被蜜蜂叮;蜜蜂螫傷
T63.621|jellyfish sting|水母螫傷|
W54.0|dog bite|狗咬傷|
W55.01|cat bite|貓咬傷|
T63.001|snake bite|蛇咬傷|
W46.0,Z77.21|needle stick injury|針扎|針扎傷;needlestick injury;needle stick
Y04.0|assault|打架受傷|打架;被打
T30.0|burn|燒燙傷|
T30.4|chemical burn|化學燒傷|化學性灼傷
T33.90|frostbite|凍傷|
T67.01|heat stroke|中暑|熱中暑
T67.5|heat exhaustion|熱衰竭|
T68|hypothermia|失溫|體溫過低
T75.1|drowning|溺水|near drowning
T75.4|electric injury|觸電|電擊傷;electrical injury;electric shock
T50.901,T50.902,T50.904|drug overdose|藥物過量|od
T40.601,T40.602,T40.604,T50.901|illicit drug overdose|毒品過量|吸毒過量
T45.511,T45.512,T45.514|anticoagulant overdose|抗凝血劑過量|warfarin overdose
T43.621,T43.622,T43.624|amphetamine intoxication|安非他命中毒|安非他命過量
T40.1X1,T40.1X2,T40.1X4|heroin overdose|海洛因過量|海洛因中毒
T58.91,T58.92,T58.94|carbon monoxide poisoning|一氧化碳中毒|co intoxication;co poisoning
T60.0X1,T60.0X2,T60.0X4|organophosphate poisoning|有機磷中毒|organophosphate intoxication
T60.91,T60.92,T60.94|pesticide poisoning|農藥中毒|
T60.3X1,T60.3X2,T60.3X4|paraquat poisoning|巴拉刈中毒|paraquat intoxication
T54.91,T54.92,T54.94|corrosive ingestion|喝漂白水|誤食漂白水;誤食鹽酸;喝鹽酸;誤食清潔劑
A05.9|food poisoning|食物中毒|
T61.771|pufferfish poisoning|河豚中毒|
S61.511/S61.512/S61.519,X78.9|wrist cutting|割腕|wrist laceration
S61.519,X78.9,T14.91|self-inflicted wrist laceration|割腕自殺|
T71.162,T71.164,T71.161|hanging|上吊|上吊自殺
X80|jumping from height|跳樓|跳樓自殺
T74.11,T76.11,T74.12|domestic violence|家暴|家庭暴力
T74.21,T76.21|sexual assault|性侵|性侵害
T83.021,Z46.6|Foley dislodgement|尿管滑脫|導尿管滑脫;foley 滑脫
T83.091|Foley obstruction|導尿管阻塞|尿管阻塞;foley 阻塞;foley obstruction
Z46.6|Foley replacement|更換尿管|換尿管;換導尿管;更換導尿管;on foley
T85.528,Z46.59|nasogastric tube dislodgement|鼻胃管滑脫|鼻胃管脫落
T85.598,Z46.59|nasogastric tube obstruction|鼻胃管阻塞|
Z46.59|nasogastric tube replacement|更換鼻胃管|換鼻胃管
K94.23|gastrostomy dislodgement|胃造口滑脫|胃造口阻塞;胃造廔滑脫
J95.03|tracheostomy obstruction|氣切阻塞|氣切管阻塞
T82.590,T82.868|AV fistula obstruction|瘻管阻塞|洗腎廔管阻塞;洗腎瘻管阻塞;廔管阻塞
T82.838|AV fistula bleeding|瘻管出血|洗腎廔管出血;洗腎瘻管出血;廔管出血
T80.219|catheter-related bloodstream infection|導管相關感染|crbsi
K94.00|colostomy complication|人工肛門併發症|
T81.49,L08.9|wound infection|傷口感染|
Z48.00|wound dressing change|傷口換藥|換藥
Z48.02|suture removal|拆線|remove stitches
Z23|tetanus vaccination|破傷風預防|破傷風疫苗;打破傷風
Z20.3,Z23|rabies exposure|狂犬病暴露|狂犬病預防;狂犬病疫苗;接觸狂犬病動物
Z76.0|medication refill|拿藥|領藥
Z02.79|medical certificate|開立診斷書|開診斷書
`;
const COMMON_DX_KEY = s => canonicalText(s).toLowerCase().replace(/\s+/g," ").trim();
const COMMON_DX = COMMON_DX_TEXT.trim().split("\n").map(line=>{
  const [codes,en,zh,alias=""]=line.split("|"), anySide=codes[0]==="*";
  const al=alias.split(";").map(x=>x.trim()).filter(Boolean);
  return {en,zh,anySide,codes:codes.replace("*","").split(",").map(c=>{const p=c.split("/");return p.length>1?{R:p[0],L:p[1],U:p[2],B:p[3]}:c;}),
    exact:[...new Set([en,zh,...al.filter(x=>x[0]!=="~")].map(COMMON_DX_KEY))],
    hint:al.filter(x=>x[0]==="~").map(x=>COMMON_DX_KEY(x.slice(1)))};
});
const COMMON_DX_MAP = new Map();
for(const d of COMMON_DX) for(const k of d.exact) if(!COMMON_DX_MAP.has(k)) COMMON_DX_MAP.set(k,d);

const COMMON_SIDE = [["B",/^(?:雙側|兩側|雙|兩|bilateral )\s*|\s+(?:雙側|兩側|bilateral)$/],["L",/^(?:左側|左邊|左|left |lt )\s*|\s+(?:左側|左邊|左|left|lt)$/],["R",/^(?:右側|右邊|右|right |rt )\s*|\s+(?:右側|右邊|右|right|rt)$/]];
function commonSide(k){
  for(const [side,re] of COMMON_SIDE) if(re.test(k)) return {side,rest:k.replace(re,"").trim()};
  return {side:"",rest:k};
}
const commonCode = (c,side) => typeof c==="string" ? c : c[side||"U"]||c.U;

/** 整句剛好是常用診斷（可帶左右、可帶「3 天」這類時間）→ 指定碼；不是就回 null。 */
function commonDxCodes(q){
  const raw=COMMON_DX_KEY(q), k=raw.replace(/^(?:突然|反覆|一直|有)+/,"")
    .replace(/[\s,，]*(?:約|已|了|\s)*(?:for )?[\d一二三兩四五六七八九十半數幾]+\s*個?(?:天|日|小時|分鐘|週|周|月|年|次|days?|hours?|weeks?)(?:了)?$/,"").trim();
  let d=COMMON_DX_MAP.get(raw)||COMMON_DX_MAP.get(k), side="";   // 先比原句：「有機磷中毒」的「有」不是贅字
  if(!d){
    const s=commonSide(k); if(!s.side) return null;
    d=COMMON_DX_MAP.get(s.rest); side=s.side;
    // 有寫左右，但這個診斷沒有分側的碼：只有標 * 的才照給，其餘交回一般搜尋
    if(!d||!(d.anySide||typeof d.codes[0]!=="string")) return null;
    if(side==="B"&&typeof d.codes[0]!=="string"&&!d.codes[0].B) return null;
  }
  return d.codes.map(c=>commonCode(c,side));
}

/** 打幾個字就給建議；最多 max 筆。英文要兩個字母以上，中文一個字就開始。 */
function suggestDx(q,max=8){
  const {side,rest}=commonSide(COMMON_DX_KEY(q)), cjk=hasCJK(rest);
  if(!rest||(!cjk&&rest.length<2)) return [];
  const hits=[];
  COMMON_DX.forEach((d,i)=>{
    const names=[...d.exact,...d.hint];
    let r=9;
    for(const n of names){
      if(n===rest) r=Math.min(r,0);
      else if(n.startsWith(rest)) r=Math.min(r,1);
      else if(cjk&&n.includes(rest)) r=Math.min(r,2);
      else if(!cjk&&rest.length>2&&n.split(/[\s-]+/).some(w=>w.startsWith(rest))) r=Math.min(r,2);
    }
    if(r<9&&(!side||d.anySide||typeof d.codes[0]!=="string")&&!(side==="B"&&typeof d.codes[0]!=="string"&&!d.codes[0].B)) hits.push([r,i,d]);
  });
  hits.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  const zhSide={L:"左側",R:"右側",B:"雙側"}[side]||"", enSide={L:"left ",R:"right ",B:"bilateral "}[side]||"";
  return hits.slice(0,max).map(([r,i,d])=>({en:enSide+d.en,zh:zhSide+d.zh,code:commonCode(d.codes[0],side),text:cjk||hasCJK(q)?zhSide+d.zh:enSide+d.en}));
}

// Node 端：掛到 globalThis 給 search_core.js 用；瀏覽器端已在同一作用域。
if (typeof module !== "undefined" && module.exports) {
  module.exports = { COMMON_DX, COMMON_DX_MAP, commonDxCodes, suggestDx };
  Object.assign(globalThis, module.exports);
}
