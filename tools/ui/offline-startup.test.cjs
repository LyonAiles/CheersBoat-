const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const base='app/src/main/assets/';
const {style,overviewStyle,installOverview}=require('../../app/src/main/assets/nautic-offline-map.js');
const {recorder,phaseRecorder,summarizeBlocks}=require('../../app/src/main/assets/nautic-startup-diagnostics.js');
const sandbox={window:{}};vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(base+'offline-world/data.js','utf8'),sandbox);
vm.runInContext(fs.readFileSync(base+'offline-world/glyphs.js','utf8'),sandbox);
const data=sandbox.window.CheersBoatWorldData;
assert.equal(data.countries.features.length,177);
assert.equal(data.cities.features.length,243);
assert.ok(data.countryLabels.features.some(f=>f.properties.name==='France'));
assert.ok(data.rivers.features.length>0&&data.lakes.features.length>0);
for(const pal of ['liberty','bright','positron','dark','fiord']){
 const s=style(data,pal);assert.equal(s.version,8);assert.ok(s.glyphs.startsWith('cheersboat-glyph://'));
 for(const l of s.layers)if(l.source)assert.ok(s.sources[l.source]);
 assert.ok(!JSON.stringify(s).includes('https://'));assert.ok(s.sources['local-countries'].attribution.includes('Natural Earth'));
}
// The local globe has no network tile or glyph dependency and overlays
// the detailed map without replacing the engine or losing the camera.
const world=overviewStyle(data);
assert.equal(Object.keys(world.sources).length,3);assert.equal(world.layers.length,4);
assert.ok(world.layers.every(l=>l.maxzoom===6&&l.id.startsWith('nautic-world-')));
assert.ok(world.layers.every(l=>l.type!=='symbol'&&!JSON.stringify(l).includes('http')));
assert.equal(world.layers[0].paint['background-color'],'#a8cbdc');
const existingLayers=new Map([['nautic-solar-night',{}]]),existingSources=new Map(),layersAdded=[];
const engine={getSource:i=>existingSources.get(i),addSource:(i,s)=>existingSources.set(i,s),getLayer:i=>existingLayers.get(i),addLayer:(l,b)=>{layersAdded.push([l.id,b]);existingLayers.set(l.id,l);}};
installOverview(engine,data,'liberty','nautic-solar-night');installOverview(engine,data,'liberty','nautic-solar-night');
assert.equal(layersAdded.length,4);assert.ok(layersAdded.every(([,b])=>b==='nautic-solar-night'));
for(const [range,glyph] of Object.entries(sandbox.window.CheersBoatWorldGlyphs)){assert.match(range,/^\d+-\d+$/);assert.ok(Buffer.from(glyph,'base64').length>100);}
let now=0;const r=recorder(()=>now,{local:true});r.begin('ui',0);now=500;r.begin('chart');now=800;r.begin('ais');now=1200;r.end('ui');now=5800;r.end('ais');r.work('AIS',0.3);r.work('AIS',0.3);now=23500;r.end('chart');now=24000;r.visible();
const snap=r.snapshot();assert.equal(snap.duration,24000);assert.deepEqual(snap.rows.map(({id,ms})=>[id,ms]),[['ui',1200],['chart',23000],['ais',5000]]);assert.equal(snap.work.AIS,1);assert.equal(snap.config.local,true);now=30000;r.end('ais','failed');assert.equal(r.snapshot().rows.find(x=>x.id==='ais').ms,5000);
assert.ok(snap.rows.reduce((a,x)=>a+x.ms,0)>snap.duration,'parallel spans need not sum to elapsed time');
let clock=10;const phases=phaseRecorder(()=>clock);assert.equal(phases.snapshot(),null);phases.start();clock=25;phases.mark('lecture');clock=90;phases.mark('calcul');assert.deepEqual(phases.snapshot(),{ms:80,phases:[{label:'lecture',ms:15},{label:'calcul',ms:65}]});
const entries=[{startTime:100,duration:50},{startTime:500,duration:23500},{startTime:25000,duration:80}];
const blocks=summarizeBlocks(entries,7500,[{at:0,state:'visible'},{at:1000,state:'hidden'}]);
assert.equal(blocks.count,3);assert.equal(blocks.before,1);assert.equal(blocks.crossing,1);assert.equal(blocks.after,1);assert.equal(blocks.max,23500);assert.deepEqual(blocks.longest,{startMs:500,endMs:24000,phase:'crossing',state:'changeant'});assert.equal(summarizeBlocks(entries,null).unknown,3);

const vector=fs.readFileSync(base+'nautic-vector.js','utf8');
const routing={native:{chartInternetRoute:()=>1},navigator:{onLine:false},window:{NauticOfflineMap:{}},diagnostic:{isolated:()=>false}};
vm.createContext(routing);vm.runInContext(vector.slice(vector.indexOf(' function chartNetworkOffline()'),vector.indexOf(' let chartPack=')),routing);
assert.equal(routing.chartUsesLocal(null),false,'Android Internet route wins over stale WebView offline flag');
routing.native.chartInternetRoute=()=>0;assert.equal(routing.chartUsesLocal(null),true,'known loss of route uses local map immediately');
assert.equal(routing.chartUsesLocal(null,false,true),false,'explicit retry tests actual Internet despite route hint');
assert.equal(routing.chartUsesLocal(null,true,true),true,'failed explicit attempt still falls back locally');
routing.native.chartInternetRoute=()=>-1;assert.equal(routing.chartUsesLocal(null),true,'WebView flag is fallback when Android route is unknown');
routing.navigator.onLine=true;routing.diagnostic.isolated=()=>true;
assert.equal(routing.chartUsesLocal(null),true,'deliberate startup isolation is preserved');
assert.equal(routing.chartUsesLocal(null,false,true),false,'explicit choice leaves isolation');
assert.equal(routing.chartUsesLocal({id:'archive'},true,false),false,'archive playback remains independent');
assert.match(vector,/switchTo\(where,true\)/);
assert.match(vector,/if\(local\|\|diagnostic\?\.isolated\('scene'\)\)return/);
assert.match(vector,/Fond local schématique · pas pour navigation/);assert.match(vector,/workRegions.length&&!diagnostic\?\.isolated\?\.\('legacyImport'\)/);
const html=fs.readFileSync(base+'index.html','utf8');assert.ok(html.indexOf('nautic-startup-diagnostics.js')<html.indexOf('nautic-welcome.js'));assert.ok(html.indexOf('nautic-offline-map.js')<html.indexOf('nautic-vector.js'));
console.log('PASS local real world geometry, glyphs, styles, no remote URL, parallel diagnostic timing, fallback and isolation hooks');
const {JSDOM}=require('jsdom');
const dom=new JSDOM('<body></body>',{url:'https://test.cheersboat.invalid',runScripts:'outside-only'});
const w=dom.window,frames=[];w.requestAnimationFrame=fn=>{frames.push(fn);return frames.length;};
let copied='';
w.NauticAndroid={copyStartupDiagnostic:text=>{copied=text;return true;},startupActivityElapsed:()=>1200,startupChartCacheStats:()=>'{"requests":4,"cache":3,"network":2,"errors":0,"headerMs":90}'};
w.localStorage.setItem('cheersboat-globe-archive-v1','1');
w.localStorage.setItem('cheersboat-startup-isolation-v1',JSON.stringify({local:true}));
w.eval(fs.readFileSync(base+'nautic-startup-diagnostics.js','utf8'));
assert.equal(w.NauticStartupDiagnostics.isolated('local'),false);

assert.equal(JSON.parse(w.localStorage.getItem('cheersboat-startup-isolation-v1')).local,false);

const d=w.NauticStartupDiagnostics;assert.equal(d.measure('Lecture locale test',()=>7),7);assert.throws(()=>d.measure('Lecture locale test',()=>{throw Error('test');}),/test/);assert.equal(d.snapshot().syncMeasures[0].calls,2);d.vectorStart();d.vectorMark('Décodage des voies EuRIS');d.scriptDone('nautic-vector.js');d.begin('chart');d.stage('ais','gps');d.stage('ais','connecting');d.stage('ais','active');d.end('chart');
assert.equal(w.document.getElementById('cheersboatStartupDiagnostic'),null);
w.dispatchEvent(new w.Event('nauticstartupmap'));
assert.equal(w.document.getElementById('cheersboatStartupDiagnostic'),null,'no automatic report at opening');
d.show();
const panel=w.document.getElementById('cheersboatStartupDiagnostic');
assert.equal(panel.hidden,false);assert.match(panel.textContent,/Ouverture signalée/);assert.equal(d.snapshot().rows.find(row=>row.id==='firstFrame').state,'en cours');frames.shift()();frames.shift()();assert.equal(d.snapshot().rows.find(row=>row.id==='firstFrame').state,'terminé');assert.match(panel.textContent,/AIS · connexion au flux/);assert.match(panel.textContent,/4 requêtes/);assert.match(panel.textContent,/Carte · détail du script/);assert.match(panel.textContent,/Décodage des voies EuRIS : \d+ ms/);assert.match(panel.textContent,/nautic-vector.js : \d+ ms/);
const checks=panel.querySelectorAll('input');assert.equal(checks.length,5);checks[0].checked=true;checks[0].dispatchEvent(new w.Event('change'));assert.equal(d.isolated('local'),false,'test isolation applies next launch only');assert.equal(JSON.parse(w.localStorage.getItem('cheersboat-startup-isolation-v1')).local,true);
assert.equal(panel.querySelector('[data-section="vector"]').open,false);
panel.querySelector('#cheersboatCopyDiagnostic').click();
assert.match(copied,/Décodage des voies EuRIS : \d+ ms/,'copy includes closed nested sections');assert.match(copied,/nautic-vector.js : \d+ ms/);assert.match(copied,/Lecture locale test : 2 appel/);assert.match(copied,/Première image estimée/);assert.match(copied,/Isoler au prochain démarrage : Fond mondial local/);assert.match(copied,/Configuration mesurée : normal/);assert.match(panel.textContent,/Rapport copié/);
panel.querySelector('#cheersboatCloseDiagnostic').click();assert.equal(panel.hidden,true);
w.dispatchEvent(new w.Event('nauticstartupmap'));assert.equal(panel.hidden,true,'automatic refresh must not reopen a closed report');
w.dispatchEvent(new w.Event('pagehide'));assert.equal(panel.hidden,true);d.show();assert.equal(panel.hidden,false);assert.equal(checks[0].checked,true,'reopening must preserve the next-launch setting');
panel.querySelector('[data-section="vector"]').open=true;panel.querySelector('#cheersboatCopyDiagnostic').click();assert.equal(panel.querySelector('[data-section="vector"]').open,true,'copy must preserve open sections');assert.match(copied,/Historique \(1\)/);

d.resumeNetwork();assert.equal(JSON.parse(w.localStorage.getItem('cheersboat-startup-isolation-v1')).local,false);
assert.equal(checks[0].checked,false);
const history=JSON.parse(w.localStorage.getItem('cheersboat-startup-reports-v1'));assert.equal(history.length,1);assert.equal(history[0].config.local,false);assert.equal(history[0].cache.requests,4);assert.equal(history[0].vector.phases[0].label,'Décodage des voies EuRIS');assert.ok(history[0].vector.remainingMs>=0);assert.ok(history[0].duration>=0);
dom.window.close();
console.log('PASS report is available only on demand; measurement and local history remain active');


// Read all fresh work lots once, rebuild their combined graph once, preserve all saved lots.
(async()=>{
 const D=require('../../app/src/main/assets/nautic-local-data.js');
 const plan=['fr-1-2','fr-1-3','fr-2-2'].map(id=>({id})),now=Date.now();
 const saved=new Map(plan.map((tile,i)=>[tile.id,{id:tile.id,complete:true,updated:now,elements:[{type:'node',id:i+1}]}]));
 let reads=0,rebuilds=0,signs=0,fetches=0,renders=0;
 const c={window:{NauticLocalData:{...D,tiles:()=>plan}},native:{readNavigationTile(id){reads++;return JSON.stringify(saved.get(id)||null);},writeSetting(){}},
  localStorage:{setItem(){}},localTileEntries:new Map(),signMemory:new Map(),W:{parse(elements){rebuilds++;return {items:elements.map(e=>({id:e.type+'/'+e.id}))};}},
  data:null,lastList:[],lastRender:'',cache:null,workNoticeUntil:0,workArea:()=>({p:{lat:1,lon:2},radius:5000}),visibleWorks:()=>c.data.items,renderWorks(){renders++;},updateSigns(){signs++;},
  fetchTile:()=>{fetches++;throw Error('fresh lots must not fetch');},worksCollectionEnabled:()=>true,selectedSignature:()=>'',notice(){},updateDataCounter(){},console};
 vm.createContext(c);const start=vector.indexOf('  async function updateLocalWorks('),end=vector.indexOf('\n async function updateWorks(',start);assert.ok(start>=0&&end>start);vm.runInContext(vector.slice(start,end),c);
 assert.equal(await c.updateLocalWorks(c.workArea(),false),true);assert.equal(reads,3);assert.equal(rebuilds,1);assert.equal(signs,1);assert.equal(renders,1);assert.equal(fetches,0);assert.equal(c.localTileEntries.size,3);assert.equal(c.data.items.length,3);assert.equal(c.cache.elements.length,3);
 // A stale lot is shown from memory first, then replaced only after a validated refresh.
 const tile=plan[0],old=saved.get(tile.id);saved.set(tile.id,{...old,updated:now-D.age-1000});c.window.NauticLocalData.tiles=()=>[tile];
 const newer={...old,updated:now+1,elements:[{type:'node',id:111}]};c.fetchTile=async()=>{fetches++;assert.equal(c.data.items.some(x=>x.id==='node/1'),true);return {entry:newer,source:'réseau'};};
 assert.equal(await c.updateLocalWorks(c.workArea(),false),true);assert.equal(fetches,1);assert.equal(c.localTileEntries.size,3);assert.equal(c.data.items.some(x=>x.id==='node/111'),true);assert.equal(c.data.items.some(x=>x.id==='node/2'),true);assert.equal(c.data.items.some(x=>x.id==='node/3'),true);
 console.log('PASS initial work lots read once and combined into one render; stale lot preserved until validated refresh');
})().catch(error=>{console.error(error);process.exitCode=1;});
