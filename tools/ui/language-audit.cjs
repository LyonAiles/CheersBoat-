/* Static candidate inventory for CheersBoat UI localisation. Run from repo root.
 * This is a conservative source audit, not a proof of every runtime string.
 * It excludes protocols, chart data, CSS, JS internals and embedded Mon bateau.
 * Acorn parses JavaScript (Node 24's bundled parser is a fallback); Java uses
 * explicit presentation-call matching. Dynamic compounds need scoped patterns
 * or separately translated labels. User content must never be translated. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),Module=require('node:module');
let acorn;try{acorn=require('acorn');}catch(_){const code=process.binding('natives')['internal/deps/acorn/acorn/dist/acorn'];if(!code)throw Error('Install acorn to run the audit');const m=new Module('acorn');m._compile(code,'acorn.js');acorn=m.exports;}
const assets='app/src/main/assets/',native='app/src/main/java/fr/nautic/test/';
const root={document:{readyState:'loading',addEventListener(){}}};root.window=root;
for(const f of ['nautic-object-numbers.js','nautic-ui-language.js'])vm.runInNewContext(fs.readFileSync(assets+f,'utf8'),root,{filename:f});
const c=root.NauticCatalog,seen=new Set(),fr=new Set();
for(const row of c.uiRecords){assert.ok(!seen.has(row.id),'Duplicate caption ID: '+row.id);seen.add(row.id);assert.ok(!fr.has(row.translations.fr),'Duplicate French caption: '+row.translations.fr);fr.add(row.translations.fr);for(const l of ['fr','en','nl','it','es','de'])assert.ok(row.translations[l],row.id+' missing '+l);}
const known=new Set([...fr,...c.records.map(r=>r.translations.fr.name)].map(s=>s.trim()));
const missing=new Map(),notes=new Map();
const add=(dst,value,file,line,kind)=>{const s=String(value).trim();if(s&&/[a-zÀ-ÿ]{2}/i.test(s)&&!known.has(s)&&!['safety','tow','movement','BASE','AIS','HD','km/h','CheersBoat','Tapo','● REC ×2  00:00'].includes(s)&&!s.startsWith('.')&&!s.startsWith('http')&&!s.includes('{')&&!s.includes('=>'))dst.set(s,{file,line,kind});};
const userCalls=new Set(['modal','openModal','field','confirm','alert','prompt','toast','notice','setReadout','setStatus','showNotice','showMessage']);
function conditionalCaptions(node,file,line){if(!node)return;if(node.type==='ConditionalExpression'){for(const branch of [node.consequent,node.alternate]){if(branch?.type==='Literal'&&typeof branch.value==='string')add(notes,branch.value,file,line,'conditional caption');else conditionalCaptions(branch,file,line);}}}
function walk(n,file){if(!n||typeof n!=='object')return;
 if(n.type==='CallExpression'){
  const name=n.callee.name||n.callee.property?.name;
  if(userCalls.has(name)&&!(name==='alert'&&n.callee.object?.name==='WatchBridge')){const a=n.arguments[name==='setReadout'?1:0];if(a?.type==='Literal'&&typeof a.value==='string')add(missing,a.value,file,n.loc.start.line,name);else conditionalCaptions(a,file,n.loc.start.line);}
  if(name==='tr'&&n.arguments[0]?.type==='Literal'&&typeof n.arguments[0].value==='string'&&typeof n.arguments[1]?.value==='string')add(missing,n.arguments[0].value,file,n.loc.start.line,name);
 }
 if(n.type==='VariableDeclarator'&&n.id?.name==='vectorPalettes'){const obj=n.init?.arguments?.[0];for(const prop of obj?.properties||[])if(typeof prop.value?.value==='string')add(missing,prop.value.value,file,n.loc.start.line,'palette caption');}
 if(n.type==='Property'&&['label','caption','ariaLabel','title'].includes(n.key?.name||n.key?.value)&&n.value?.type==='Literal'&&typeof n.value.value==='string')add(notes,n.value.value,file,n.loc.start.line,'configuration caption');
 if(n.type==='AssignmentExpression'&&['textContent','innerText','title','placeholder','ariaLabel'].includes(n.left.property?.name))conditionalCaptions(n.right,file,n.loc.start.line);
 if(n.type==='AssignmentExpression'&&['textContent','innerText','title','placeholder','ariaLabel'].includes(n.left.property?.name)&&n.right.type==='Literal'&&typeof n.right.value==='string')add(missing,n.right.value,file,n.loc.start.line,n.left.property.name);
 if(n.type==='CallExpression'&&n.callee.property?.name==='setAttribute'&&['title','aria-label','placeholder','alt'].includes(n.arguments[0]?.value)&&typeof n.arguments[1]?.value==='string')add(missing,n.arguments[1].value,file,n.loc.start.line,'attribute');
 if((n.type==='Literal'&&typeof n.value==='string')||n.type==='TemplateElement'){const s=n.type==='Literal'?n.value:n.value.cooked;if(typeof s==='string'&&s.includes('<')){
  for(const m of s.matchAll(/>([^<>]+)(?=<|$)/g))add(notes,m[1],file,n.loc.start.line,'HTML fragment or label');
  for(const m of s.matchAll(/(?:title|aria-label|placeholder|alt)="([^"]+)"/g))add(notes,m[1],file,n.loc.start.line,'HTML attribute');
 }}
 for(const v of Object.values(n)){if(Array.isArray(v))for(const x of v)walk(x,file);else if(v?.type)walk(v,file);}
}
for(const f of fs.readdirSync(assets)){if(!f.endsWith('.js')||/object-numbers|data|waterways-|sign-images|signs-idf|euris-seed|work-icons/.test(f))continue;walk(acorn.parse(fs.readFileSync(assets+f,'utf8'),{ecmaVersion:'latest',locations:true}),f);}
const javaCaption=/\b(?:setText|setTitle|setMessage|setHint|setContentDescription|setPositiveButton|setNegativeButton|setNeutralButton|setContentTitle|setContentText)\(\s*("(?:[^"\\]|\\.)*")(?=\s*[,\)])|\bToast\.makeText\(\s*[^,\n]+,\s*("(?:[^"\\]|\\.)*")(?=\s*,)/g;
for(const f of fs.readdirSync(native).filter(f=>f.endsWith('.java'))){const s=fs.readFileSync(native+f,'utf8');for(const m of s.matchAll(javaCaption))add(missing,JSON.parse(m[1]||m[2]),f,s.slice(0,m.index).split('\n').length,'native caption');}
for(const f of fs.readdirSync(assets).filter(f=>f.endsWith('.html'))){const s=fs.readFileSync(assets+f,'utf8');for(const m of s.matchAll(/>([^<>]+)(?=<|$)/g))add(notes,m[1],f,s.slice(0,m.index).split('\n').length,'HTML fragment or label');for(const m of s.matchAll(/(?:title|aria-label|placeholder|alt)="([^"]+)"/g))add(notes,m[1],f,s.slice(0,m.index).split('\n').length,'HTML attribute');}
const fuel='Chauffage estimé : 187.28 L depuis le début du suivi. Moteur estimé : 204.94 L. Total : 392.22 L. Les consommations suivies sont déduites du carburant restant à partir du dernier enregistrement.';
assert.equal(root.NauticUI.translate('Consommation navigation suivie (L)','nl'),'Bijgehouden vaarverbruik (L)');
assert.equal(root.NauticUI.translate('🟠 Navigation suivie : 204,94 L','en','fuelLegend'),'🟠 Tracked navigation: 204,94 L');
assert.equal(root.NauticUI.translate('Total consommé : 592,22 L sur 750 L','nl','fuelLegend'),'Totaal verbruikt: 592,22 L van 750 L');
assert.match(root.NauticUI.translate(fuel,'nl','fuelSummary'),/Geschat verwarmingsverbruik: 187\.28 L.*204\.94 L.*392\.22 L/);
assert.equal(root.NauticUI.translate(fuel,'fr','fuelSummary'),fuel);
const report=map=>[...map].map(([value,where])=>({value,...where}));
console.log(JSON.stringify({captions:c.uiRecords.length,objects:c.records.length,dynamicPatterns:c.uiPatterns.length,missingDirect:report(missing),reviewFragments:report(notes)},null,2));
if(process.argv.includes('--strict')&&missing.size)process.exitCode=1;
