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
  vm.runInContext(`${template.slice(start,end)}\nglobalThis.__map=ANATOMICAL_MAP;globalThis.__noMatch=NO_MATCH_PREFIX;globalThis.__figurePrefixes=figurePrefixes;globalThis.__figureQuery=figureQuery;`,context);
  return {map:context.__map,noMatch:context.__noMatch,figurePrefixes:context.__figurePrefixes,figureQuery:context.__figureQuery};
}
function setup(){
  const nodes={out:{innerHTML:''},status:{textContent:''},code0:{dataset:{code:''}}};
  const context=vm.createContext({...core,DB:{entries:[]},SEVENTH:{A:'初期照護',D:'後續照護',S:'後遺症'},
    noDot:true,navigator:{},document:{getElementById:id=>nodes[id]},setTimeout,clearTimeout});
  vm.runInContext(ui+'\nindexReady=true;',context);   // 模擬已載入完成的頁面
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
  const {map,noMatch,figurePrefixes,figureQuery}=loadTraumaMap();
  const sides=['','left','right','bilateral'];
  for(const [part,injuries] of Object.entries(map)){
    for(const [injury,config] of Object.entries(injuries)){
      if(!config.prefixes.length||config.prefixes.includes(noMatch)) continue;
      for(const side of sides){
        const query=figureQuery(injury,side,config.q),analysis=core.analyzeQuery(query);
        if(side!=='bilateral') assert.deepEqual([analysis.queries,analysis.warnings,analysis.blocked],[[query],[],false],`查詢字會被當否定/多診斷改寫：${query}`);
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
    neck:['S10.93','S10.91','S11.91','S12.9','T20.07'], neck_back:['S10.83','S10.81','S11.81','S12.9','T20.07'], occiput:['S00.03','S00.01','S01.01','S02.11','T20.05'],
    chest:['S20.211','S20.311','S21.111','S22.31','T21.01'], upper_back:['S20.221','S20.411','S21.211','S22.009','T21.03'],
    abdomen:['S30.1','S30.811','S31.11',null,'T21.02'], pelvis:['S30.0','S30.810','S31.010','S32.9','T21.02'],
    lower_back:['S30.0','S30.810','S31.010','S32.009','T21.04'], buttock:['S30.0','S30.810','S31.811','S32.9','T21.05'],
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
// 2026-12-24 其他傷型＋新增部位：右側(或無側別)第 1 名
test('extra injury types and added body parts return their own codes first',()=>{
  const {map,figurePrefixes,figureQuery}=loadTraumaMap();
  const want={
    puncture:{head:'S01.03',face:'S01.83',eyeball:'S05.61',neck:'S11.93',chest:'S21.131',upper_back:'S21.231',lower_back:'S31.030',shoulder:'S41.031',forearm:'S51.831',hand:'S61.431',thumb:'S61.031',index_finger:'S61.230',fingers:'S61.239',hip:'S71.031',thigh:'S71.131',knee:'S81.031',lower_leg:'S81.831',ankle:'S91.031',foot:'S91.331',great_toe:'S91.131',breast:'S21.031',penis:'S31.23',anus:'S31.833',abd_ruq:'S31.130',abd_peri:'S31.135'},
    bite:{face:'S01.85',ear:'S01.351',mouth_lip:'S01.551',oral:'S01.552',buttock:'S31.815',forearm:'S51.851',hand:'S61.451',index_finger:'S61.250',fingers:'S61.259',lower_leg:'S81.851',foot:'S91.351',scrotum:'S31.35',abd_llq:'S31.154'},
    insect:{head:'S00.06',eye:'S00.261',ear:'S00.461',mouth_lip:'S00.561',neck:'S10.96',chest:'S20.361',abdomen:'S30.861',lower_back:'S30.860',forearm:'S50.861',hand:'S60.561',middle_finger:'S60.462',lower_leg:'S80.861',foot:'S90.861',great_toe:'S90.461',vulva:'S30.864'},
    foreign:{eye:'T15.91',eyeball:'T15.01',ear:'T16.1',nose:'T17.1',oral:'T18.0',neck:'T17.208',mouth_lip:'S00.551',hand:'S60.551',ring_finger:'S60.454',foot:'S90.851',anus:'T18.5',vulva:'T19.2'},
    dislocation:{face:'S03.01',neck:'S13.101',shoulder:'S43.004',scapula:'S43.314',elbow:'S53.104',wrist:'S63.004',thumb:'S63.104',index_finger:'S63.250',fingers:'S63.259',hip:'S73.004',knee:'S83.104',ankle:'S93.04',foot:'S93.304',great_toe:'S93.111',lower_back:'S33.101'},
    crush:{head:'S07.9',face:'S07.0',chest:'S28.0',abdomen:'S38.1',upper_arm:'S47.1',elbow:'S57.01',forearm:'S57.81',wrist:'S67.31',hand:'S67.21',thumb:'S67.01',little_finger:'S67.196',fingers:'S67.10',hip:'S77.01',thigh:'S77.11',knee:'S87.01',lower_leg:'S87.81',ankle:'S97.01',foot:'S97.81',great_toe:'S97.111',scrotum:'S38.02'},
    amputation:{head:'S08.0',ear:'S08.111',nose:'S08.811',upper_arm:'S48.111',forearm:'S58.111',hand:'S68.411',thumb:'S68.511',index_finger:'S68.610',fingers:'S68.619',thigh:'S78.111',lower_leg:'S88.111',foot:'S98.911',great_toe:'S98.111',lesser_toes:'S98.131',breast:'S28.211',penis:'S38.221'},
    contusion:{breast:'S20.01',penis:'S30.21',scrotum:'S30.22',vulva:'S30.23'}, abrasion:{breast:'S20.111',penis:'S30.812',anus:'S30.817'},
    laceration:{breast:'S21.011',penis:'S31.21',scrotum:'S31.31',vulva:'S31.41',anus:'S31.831',abd_rlq:'S31.113',abd_epi:'S31.112'}, burn:{penis:'T21.06',vulva:'T21.07'},
  };
  const wrong=[];
  for(const [injury,parts] of Object.entries(want)) for(const [part,code] of Object.entries(parts)){
    const cfg=map[part]&&map[part][injury];
    const got=cfg&&(core.searchCore(INDEX,figureQuery(injury,part.startsWith('abd')?'':'right',cfg.q),'all',figurePrefixes(cfg,injury))[0]||[])[1];
    if(!got||!got.e.c.startsWith(code)) wrong.push(`${part}/${injury} 要 ${code} 得 ${got?got.e.c:'空'}`);
  }
  assert.deepEqual(wrong,[]);
});
// 2026-12-24 軀幹細分：圖上小區塊
test('torso detail zones give their own code, or the whole part when there is none',()=>{
  const {map,figurePrefixes,figureQuery}=loadTraumaMap();
  const start=template.indexOf('const FINE_PARENT='),end=template.indexOf('function setTraumaVisible');
  const {parent,zonePart}=vm.runInNewContext(template.slice(start,end)+';({parent:FINE_PARENT,zonePart})',{ANATOMICAL_MAP:map,figurePrefixes,NO_MATCH_PREFIX:'__NO_MATCH__'});
  const zones=[...template.matchAll(/class="zone fine" data-part="(\w+)" data-side="(\w*)"/g)].map(m=>m[1]+'/'+m[2]);
  assert.deepEqual(zones,['breast/right','breast/left','abd_ruq/','abd_luq/','abd_rlq/','abd_llq/','abd_epi/','abd_peri/','genital_m/','genital_f/','anus/']);
  const labels=template.slice(template.indexOf('const PART_LABEL={'),template.indexOf('function injuryEntry'));
  for(const [,part] of template.matchAll(/data-part="(\w+)" data-side/g)) assert.match(labels,new RegExp('\\b'+part+':"'),part+' 沒有中文名');
  const first=(injury,part,side='')=>{const p=zonePart(part,injury),cfg=map[p][injury];return core.searchCore(INDEX,figureQuery(injury,side,cfg.q),'all',figurePrefixes(cfg,injury))[0][1].e.c;};
  const want={laceration:{abd_ruq:'S31.110',abd_luq:'S31.111',abd_epi:'S31.112',abd_rlq:'S31.113',abd_llq:'S31.114',abd_peri:'S31.115',genital_m:'S31.511',genital_f:'S31.512'},
    contusion:{abd_ruq:'S30.1',genital_m:'S30.201',genital_f:'S30.202',anus:'S30.0'},abrasion:{genital_m:'S30.815',genital_f:'S30.816'},insect:{genital_m:'S30.865',genital_f:'S30.866',abd_peri:'S30.861'},
    bite:{genital_m:'S31.551',genital_f:'S31.552'},crush:{genital_m:'S38.001',genital_f:'S38.002'},burn:{genital_m:'T21.06',genital_f:'T21.07'},foreign:{genital_m:'S30.855',genital_f:'S30.856'},puncture:{genital_m:'S31.531',genital_f:'S31.532'}};
  const wrong=[];
  for(const [injury,parts] of Object.entries(want)) for(const [part,code] of Object.entries(parts)){const got=first(injury,part);if(got!==code) wrong.push(`${part}/${injury} 要 ${code} 得 ${got}`);}
  assert.deepEqual(wrong,[]);
  assert.equal(first('fracture','heel','left'),'S92.002');
  assert.equal(zonePart('breast','fracture'),'chest');
  assert.equal(zonePart('heel','sprain'),'foot');
  assert.equal(zonePart('ear','sprain'),'ear');   // 不是小區塊的部位照舊明講查無
});
// 2026-12-24 只亮有碼的部位：每種傷型「不亮」的圖上部位(扭傷依 CMS Index「Sprain」條目)
test('figure lights only the body parts that have codes for the injury type',()=>{
  const {map,noMatch,figurePrefixes,figureQuery}=loadTraumaMap();
  const parts=[...new Set([...template.matchAll(/class="zone" data-part="(\w+)"/g)].map(m=>m[1]))];
  const want={contusion:'',abrasion:'',laceration:'',burn:'',puncture:'',bite:'',insect:'',foreign:'',fracture:'abdomen ear',
    sprain:'abdomen buttock ear forearm head heel lower_leg occiput thigh upper_arm',
    dislocation:'abdomen buttock ear forearm head heel lower_leg occiput thigh upper_arm',
    crush:'buttock ear occiput scapula upper_back',amputation:'abdomen buttock heel lower_back neck neck_back occiput pelvis scapula upper_back'};
  for(const [injury,none] of Object.entries(want)){
    assert.equal(parts.filter(p=>figurePrefixes(map[p][injury],injury)[0]===noMatch).sort().join(' '),none,injury);
    for(const p of parts){   // 亮的部位一定查得到，而且碼名就是這種傷型
      const cfg=map[p][injury],prefixes=figurePrefixes(cfg,injury); if(prefixes[0]===noMatch) continue;
      const hit=(core.searchCore(INDEX,figureQuery(injury,'',cfg.q),'all',prefixes)[0]||[])[1];
      assert.ok(hit,`${p}/${injury} 查無結果`);
      const word={sprain:/sprain/i,fracture:/fracture/i,laceration:/laceration|open wound/i,burn:/burn/i}[injury]||lexicon.INJURY_NAME[injury];
      assert.match(hit.e.en,word,`${p}/${injury}`);
    }
  }
});
// 2026-12-24 前後頸分開；整份清單(不只第 1 名)都要是點到的部位與傷型
test('figure lists stay on the clicked body part and injury type',()=>{
  const {map,noMatch,figurePrefixes,figureQuery}=loadTraumaMap();
  const list=(part,injury)=>{const cfg=map[part][injury],pf=figurePrefixes(cfg,injury);
    return pf[0]===noMatch?[]:core.searchCore(INDEX,figureQuery(injury,'right',cfg.q),'all',pf).map(x=>x[1].e.en);};
  const back=template.indexOf('>Back<');
  assert.ok(template.indexOf('data-part="neck"')<back&&template.indexOf('data-part="neck_back"')>back);
  for(const injury of Object.keys(map.neck_back)){
    for(const en of list('neck_back',injury)) assert.doesNotMatch(en,/throat|larynx|trachea|thyroid|pharynx|vocal|esophag/i,injury);
    if(!['burn','dislocation'].includes(injury)) assert.notDeepEqual(list('neck_back',injury),list('neck',injury),injury);
  }
  assert.match(list('neck','contusion').join(),/throat/);
  const only={wrist:/wrist/i,ankle:/ankle/i,elbow:/elbow/i,forearm:/forearm/i,knee:/knee/i,lower_leg:/lower leg/i,shoulder:/shoulder/i,scapula:/shoulder|scapular/i,upper_arm:/upper arm/i,hand:/hand/i,foot:/foot/i};
  for(const [part,re] of Object.entries(only)) for(const injury of ['contusion','abrasion','laceration','burn','puncture','bite','insect','foreign'])
    for(const en of list(part,injury)) assert.match(en,re,part+'/'+injury);
  for(const part of Object.keys(map)){
    if(map[part].sprain) for(const en of list(part,'sprain')) assert.doesNotMatch(en,/dislocation|subluxation/i,part+'/sprain');
    for(const en of list(part,'laceration')) assert.doesNotMatch(en,/bite|puncture/i,part+'/laceration');
  }
  const first=(part,injury)=>core.searchCore(INDEX,figureQuery(injury,'',map[part][injury].q),'all',figurePrefixes(map[part][injury],injury))[0][1].e.c;
  assert.deepEqual([first('neck_back','sprain'),first('lower_back','sprain'),first('upper_back','sprain'),first('chest','dislocation')],['S13.4','S33.9','S23.3','S23.20']);
});
test('a body part without codes for that injury type says so instead of showing other injuries',()=>{
  const {map,noMatch,figurePrefixes}=loadTraumaMap();
  for(const [part,injury] of [['abdomen','dislocation'],['breast','fracture'],['heel','sprain'],['buttock','crush']])
    assert.deepEqual([...figurePrefixes(map[part][injury],injury)],[noMatch],`${part}/${injury}`);
});
test('optional fracture and burn filters narrow the list, and none selected keeps it coarse',()=>{
  const start=template.indexOf('const filterPanel='),end=template.indexOf('function applyPartSelection');
  const node={classList:{toggle(){}},querySelectorAll:()=>[],innerHTML:''};
  const calls=[];
  const context=vm.createContext({...core,IDX:INDEX,document:{getElementById:()=>node},applyQuery:(q,p)=>calls.push([q,p]),traumaInjury:'fracture'});
  vm.runInContext(template.slice(start,end)+';globalThis.run=(injury,q,p,f)=>{traumaInjury=injury;FILTER=f;runFigure(q,p);return Object.keys(FILTER);};',context);
  const go=(...a)=>{const kept=context.run(...a),[q,p]=calls.at(-1);return {kept,q,codes:core.searchCore(INDEX,q,'all',p).map(x=>x[1].e)};};
  const foot=(f)=>go('fracture','fracture right foot',['S92'],f);
  assert.ok(foot({}).codes.some(e=>!/displaced/i.test(e.en)));
  assert.ok(foot({disp:'y'}).codes.every(e=>/\bdisplaced/i.test(e.en)));
  assert.ok(foot({disp:'n'}).codes.every(e=>/nondisplaced/i.test(e.en)));
  const open=foot({open:'y'});
  assert.equal(core.encounterChoice(open.codes[0],open.q).value,'B');
  assert.equal(core.encounterChoice(foot({}).codes[0],'fracture right foot').value,'A');
  assert.equal(core.encounterChoice({c:'S82.201',en:'Unspecified fracture of shaft of right tibia',s7:'ABCDEFGHJKMNPQRS'},'fracture right tibia initial open').needsChoice,true);
  const burn=(f)=>go('burn','burn right hand unspecified site unspecified degree',['T23'],f);
  assert.equal(burn({}).codes[0].c,'T23.001');
  assert.ok(burn({}).codes.every(e=>/^Burn/.test(e.en)));
  assert.equal(burn({deg:'second'}).codes[0].c,'T23.201');
  assert.equal(burn({deg:'third',chem:'y'}).codes[0].c,'T23.701');
  assert.equal(go('burn','burn right eyelid',['T26.0','T26.5'],{deg:'first'}).kept.length,0);   // 眼睛燒傷碼沒有分度→不留無效篩選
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
// 2026-12-26 開啟速度：索引分段建、載入期間先打的字要補搜尋
test('chunked start-up index equals a full build and searches text typed while loading',()=>{
  const calls=[]; let now=0;
  const context=vm.createContext({...core,DB:{entries:data.entries},SEVENTH:{},document:{getElementById:()=>({})},
    performance:{now:()=>now+=5},setTimeout:fn=>calls.push(fn),clearTimeout});
  vm.runInContext(ui+'\nvar qel={value:"app"},seen=[],marked=0;function markZones(){marked++;}search=q=>seen.push(q);globalThis.__idx=()=>IDX;',context);
  vm.runInContext('indexStep()',context);
  assert.equal(vm.runInContext('indexReady',context),false,'應該分段，不是一次建完');
  let steps=0; while(calls.length){calls.shift()();steps++;}
  assert.ok(steps>5);
  assert.equal(vm.runInContext('JSON.stringify([indexReady,seen,marked])',context),'[true,["app"],1]');
  assert.equal(JSON.stringify(context.__idx()),JSON.stringify(INDEX));
});
test('a click before the index is ready finishes it at once, only once',()=>{
  const calls=[];
  const context=vm.createContext({...core,DB:{entries:data.entries.slice(0,900)},SEVENTH:{},document:{getElementById:()=>({})},
    performance:{now:()=>0},setTimeout:fn=>calls.push(fn),clearTimeout});
  vm.runInContext(ui+'\nvar qel={value:""},seen=0;function markZones(){}search=()=>seen++;finishIndex();finishIndex();indexStep();',context);
  assert.equal(vm.runInContext('JSON.stringify([indexReady,IDX.length,seen])',context),'[true,900,1]');
});
test('a search fired mid-build (keyboard suggestion) uses the full index and full word counts',()=>{
  const fresh=()=>{   // 詞頻是模組內的狀態，各用一份新的
    const m={exports:{}}, box=vm.createContext({module:m,require:p=>require(p),console,performance:{now:()=>0},...lexicon,...core});
    vm.runInContext(fs.readFileSync(path.join(__dirname,'search_core.js'),'utf8')+'\nmodule.exports.__df=()=>[_DFN,_DFAt,_DF.size];',box);
    return m.exports;
  };
  const whole=fresh(); whole.ensureDF(INDEX);
  const part=fresh(), growing=INDEX.slice(0,20000);
  part.ensureDF(growing); for(const it of INDEX.slice(20000)) growing.push(it);
  part.ensureDF(growing);
  assert.deepEqual([...part.__df()],[...whole.__df()]);
  const seen=[], context=vm.createContext({...core,searchCore:IDX=>(seen.push(IDX.length),[]),DB:{entries:data.entries.slice(0,1500)},SEVENTH:{},
    document:{getElementById:()=>({})},performance:{now:()=>1},setTimeout:()=>{},clearTimeout});
  vm.runInContext(ui+'\nvar qel={value:"app"};function markZones(){}buildIndex(0);globalThis.__at=IDX.length;search("app");',context);
  assert.ok(context.__at<1500,'前提：索引只建了一部分');
  assert.ok(seen.length&&seen.every(n=>n===1500),`搜尋時索引只有 ${seen} 筆`);
});
