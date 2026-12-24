// Exercise the actual template functions without a browser, network or patient data.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const test=require('node:test');
const core=require('./search_core.js');
const lexicon=require('./lexicon.js');
const data=require('../build/icd_data.json');
const INDEX=data.entries.map(e=>core.indexEntry(e,e.k==='inj'?'inj':e.k==='ext'?'ext':'dx'));
const template=fs.readFileSync(path.join(__dirname,'template.html'),'utf8');
const ui=template.slice(template.indexOf('function seventhLabel'),template.indexOf('let theme ='));
function loadTraumaMap(){
  const context=vm.createContext({...core,INJURY_NAME:lexicon.INJURY_NAME,IDX:INDEX});
  const start=template.indexOf('function injuryEntry');
  const end=template.indexOf('let traumaInjury=');
  assert.notEqual(start,-1,'找不到 injuryEntry');
  assert.notEqual(end,-1,'找不到 trauma state');
  vm.runInContext(`${template.slice(start,end)}\nglobalThis.__map=ANATOMICAL_MAP;globalThis.__noMatch=NO_MATCH_PREFIX;globalThis.__figurePrefixes=figurePrefixes;`,context);
  return {map:context.__map,noMatch:context.__noMatch,figurePrefixes:context.__figurePrefixes};
}
function setup(){
  const nodes={out:{innerHTML:''},status:{textContent:''},code0:{dataset:{code:''}}};
  const context=vm.createContext({...core,DB:{entries:[]},SEVENTH:{A:'初期照護',D:'後續照護',S:'後遺症'},
    noDot:true,navigator:{},document:{getElementById:id=>nodes[id]},setTimeout,clearTimeout});
  vm.runInContext(ui,context);
  return {context,nodes};
}
const entry={c:'S50.12',en:'Contusion of left forearm',zh:'左前臂挫傷',s7:'ADS',k:'inj'};
test('bone-specific trauma sort terms are fracture-only',()=>{
  const {map}=loadTraumaMap();
  assert.equal(map.wrist.sprain.q,'wrist');
  assert.equal(map.wrist.abrasion.q,'wrist');
  assert.equal(map.wrist.contusion.q,'wrist');
  assert.equal(map.wrist.laceration.q,'wrist');
  assert.equal(map.wrist.fracture.q,'wrist distal radius');
  assert.equal(map.elbow.sprain.q,'elbow');
  assert.equal(map.elbow.fracture.q,'elbow forearm humerus');
  assert.equal(map.knee.sprain.q,'knee');
  assert.equal(map.knee.fracture.q,'knee patella');
});
test('all valid trauma body-map part, injury and side combinations have results',()=>{
  const {map,noMatch,figurePrefixes}=loadTraumaMap();
  const sides=['','left','right','bilateral'];
  for(const [part,injuries] of Object.entries(map)){
    for(const [injury,config] of Object.entries(injuries)){
      if(!config.prefixes.length||config.prefixes.includes(noMatch)) continue;
      for(const side of sides){
        const query=[injury,side,config.q].filter(Boolean).join(' ');
        const results=core.searchCore(INDEX,query,'all',figurePrefixes(config,injury));
        assert.ok(results.length>0,`外傷小人查無結果：${part} / ${injury} / ${side||'unspecified'} / ${query}`);
      }
    }
  }
});
// 2026-12-24 對照官方碼表逐格核對：小人圖右側第 1 名必須是「該部位＋該傷型」的碼。
test('trauma body-map first result is the right body part and injury type',()=>{
  const {map,figurePrefixes}=loadTraumaMap();
  const want={   // [挫傷, 擦傷, 撕裂傷, 骨折, 燒燙傷]；null＝不檢查
    head:['S00.03','S00.01','S01.01','S02.0','T20.05'], face:['S00.83','S00.81','S01.81',null,'T20.00'],
    forehead:['S00.83','S00.81','S01.81','S02.0','T20.06'], nose:['S00.33','S00.31','S01.21','S02.2','T20.04'],
    eye:['S00.11','S00.211','S01.111','S02.31','T26.01'], eyeball:['S05.11','S05.01','S05.31',null,'T26.41'],
    ear:['S00.431','S00.411','S01.311',null,'T20.011'], mouth_lip:['S00.531','S00.511','S01.511',null,'T20.02'],
    oral:['S00.532','S00.512','S01.512','S02.5','T28.0'], jaw:['S00.83','S00.81','S01.411','S02.6','T20.03'],
    neck:['S10.93','S10.91','S11.91','S12.9','T20.07'], occiput:['S00.03','S00.01','S01.01','S02.11','T20.05'],
    chest:['S20.211','S20.311','S21.111','S22.31','T21.01'], upper_back:['S20.221','S20.411','S21.211','S22.009','T21.03'],
    abdomen:['S30.1','S30.811','S31.11','S32.9','T21.02'], pelvis:['S30.0','S30.810','S31.010','S32.9','T21.02'],
    lower_back:['S30.0','S30.810','S31.010','S32','T21.04'], buttock:['S30.0','S30.810','S31.811','S32.9','T21.05'],
    scapula:['S40.011','S40.211','S41.011','S42.101','T22.061'], shoulder:['S40.011','S40.211','S41.011','S42.91','T22.051'],
    upper_arm:['S40.021','S40.811','S41.111','S42.301','T22.031'], elbow:['S50.01','S50.311','S51.011','S42.401','T22.021'],
    forearm:['S50.11','S50.811','S51.811','S52.91','T22.011'], wrist:['S60.211','S60.811','S61.511','S52.501','T23.071'],
    hand:['S60.221','S60.511','S61.411','S62.91','T23.001'], palm:['S60.221','S60.511','S61.411','S62.30','T23.051'],
    thumb:['S60.011','S60.311','S61.011','S62.501','T23.011'], index_finger:['S60.021','S60.410','S61.210','S62.600','T23.021'],
    middle_finger:['S60.031','S60.412','S61.212','S62.602','T23.021'], ring_finger:['S60.041','S60.414','S61.214','S62.604','T23.021'],
    little_finger:['S60.051','S60.416','S61.216','S62.606','T23.021'], fingers:['S60.00','S60.419','S61.219','S62.609','T23.021'],
    hip:['S70.01','S70.211','S71.011','S72.001','T24.001'], thigh:['S70.11','S70.311','S71.111','S72.91','T24.011'],
    knee:['S80.01','S80.211','S81.011','S82.001','T24.021'], lower_leg:['S80.11','S80.811','S81.811','S82.91','T24.031'],
    ankle:['S90.01','S90.511','S91.011','S82.','T25.011'], foot:['S90.31','S90.811','S91.311','S92.901','T25.021'],
    heel:['S90.31','S90.811','S91.311','S92.001','T25.021'], great_toe:['S90.111','S90.411','S91.111','S92.40','T25.031'],
    lesser_toes:['S90.121','S90.414','S91.114','S92.50','T25.031'],
  };
  const kinds=['contusion','abrasion','laceration','fracture','burn'],wrong=[];
  for(const [part,codes] of Object.entries(want)) codes.forEach((code,i)=>{
    if(!code) return;
    const cfg=map[part]&&map[part][kinds[i]];
    const got=cfg&&(core.searchCore(INDEX,[kinds[i],'right',cfg.q].filter(Boolean).join(' '),'all',figurePrefixes(cfg,kinds[i]))[0]||[])[1];
    if(!got||!got.e.c.startsWith(code)) wrong.push(`${part}/${kinds[i]} 要 ${code} 得 ${got?got.e.c:'空'}`);
  });
  assert.deepEqual(wrong,[]);
});
test('injury cards default to A and copy by clicking the code itself',()=>{
  const {context}=setup();
  const html=context.card(core.indexEntry(entry,'inj'),core.norm('left forearm contusion'),0,'left forearm contusion');
  assert.match(html,/data-code="S50\.12XA"/);
  assert.match(html,/class="code"[^>]+onclick="cardCopy\(0\)"/);
  assert.doesNotMatch(html,/class="copybtn"/);
  assert.doesNotMatch(html,/>複製代碼<\/button>/);
  assert.doesNotMatch(html,/id="add0" disabled/);
});
test('an explicit complete code retains its seventh character',()=>{
  const {context}=setup();
  const html=context.card(core.indexEntry(entry,'inj'),[],0,'S50.12XS');
  assert.match(html,/data-code="S50\.12XS"/);
  assert.doesNotMatch(html,/class="code"[^>]+disabled/);
});
test('simple open fracture seventh character B does not invent a Gustilo subtype',()=>{
  const {context}=setup();
  const e={...entry,en:'Fracture of humerus',s7:'ABDGKPS'};
  assert.equal(context.seventhLabel(e,'B'),'初期照護（開放性骨折）');
});
test('rendered metadata and query warnings cannot become HTML',()=>{
  const {context,nodes}=setup();
  const e={...entry,zh:'<img src=x onerror=alert(1)>'};
  assert.match(context.card(core.indexEntry(e,'inj'),[],0,''),/&lt;img/);
  assert.doesNotMatch(context.card(core.indexEntry(e,'inj'),[],0,''),/<img/);
  const invalid={...entry,c:'X00.0" autofocus onfocus="alert(1)'};
  assert.equal(context.card(core.indexEntry(invalid,'inj'),[],0,''),'');
  context.analyzeQuery=()=>({queries:[],blocked:true,warnings:['<script>bad()</script>']});
  context.search('synthetic');
  assert.match(nodes.out.innerHTML,/&lt;script&gt;/);
});
test('incomplete code never reaches the clipboard',async()=>{
  const {context,nodes}=setup();let writes=0;
  context.navigator.clipboard={writeText:async()=>{writes++;}};
  await context.cardCopy(0);
  assert.equal(writes,0);
  assert.match(nodes.status.textContent,/先選擇照護階段/);
});
test('clipboard denial is reported as failure rather than success',async()=>{
  const {context,nodes}=setup();
  context.navigator.clipboard={writeText:async()=>{throw new Error('denied');}};
  assert.equal(await context.copyText('S5012XA'),false);
  assert.match(nodes.status.textContent,/無法/);
  assert.doesNotMatch(nodes.status.textContent,/已複製/);
});
test('multi-site trauma copies from the rendered ICD-10 code instead of opening candidates',()=>{
  assert.match(template,/class="mcode" onclick="multiCopy\(\$\{i\},this\)"/);
  assert.match(template,/async function multiCopy\(i,button\)/);
  assert.doesNotMatch(template,/function multiCopy\(i\)\{[\s\S]{0,240}applyQuery/);
});
test('feedback does not auto-submit or persist query and note',()=>{
  assert.doesNotMatch(template,/formResponse|no-cors|localStorage\.setItem\(["']fb["']/);
  assert.match(template,/viewform/);
  assert.match(template,/maxlength="1000"/);
  assert.match(template,/placeholder="例：PN 應能找到 pneumonia"/);
  assert.doesNotMatch(template,/maximum-scale=1/);
});

test('bilateral fracture chips do not duplicate or mislabel unsided codes',()=>{
  const nodes={chipsTitle:{},chipsWrap:{querySelectorAll:()=>[]},chipsPanel:{classList:{remove:()=>{}}}};
  const context=vm.createContext({document:{getElementById:id=>nodes[id]},
    FRACTURE_CHIPS:{chest:[['胸骨',{U:'S22.20'}],['肋骨',{R:'S22.31',L:'S22.32'}]]},
    SIDE_LABEL:{bilateral:'雙側'},chipEntry:c=>({c,zh:'test'}),esc:s=>s});
  vm.runInContext(template.slice(template.indexOf('function showFractureChips'),template.indexOf('function applyQuery')),context);
  context.showFractureChips('chest','bilateral');
  const html=nodes.chipsWrap.innerHTML;
  assert.equal((html.match(/data-stem="S22.20"/g)||[]).length,1);
  assert.doesNotMatch(html,/(右側|左側) 胸骨/);
  assert.match(html,/右側 肋骨/);
  assert.match(html,/左側 肋骨/);
});
