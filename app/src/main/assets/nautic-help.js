/* Aide hors ligne : les menus et le repérage utilisent exclusivement le catalogue. */
(function(root){
 const catalog=root.NauticCatalog,doc=root.document;
 if(!catalog||!doc)return;
 const tr=(fr,en)=>catalog.language()==='en'?en:fr;
 const locationNames={
  dashboard:['Accueil','Dashboard'],settings:['Paramètres','Settings'],chartOptions:['Choix de la carte','Chart selection'],
  ais:['Fenêtre AIS','AIS window'],shops:['Commerces','Shops'],sounderSettings:['Réglages du sondeur','Sounder settings'],
  destination:['Menu Destination','Destination menu'],equipment:['Équipements','Equipment'],emergency:['Urgences','Emergency contacts'],
  logbook:['Journal de bord','Logbook'],fuel:['Carburant','Fuel'],weather:['Météo détaillée','Weather details'],notes:['Bloc-notes','Notepad'],
  context:['Selon l’écran ou la situation','Depending on the screen or context']
 };
 let dialog,heading,back,close,body,view={kind:'home'};
 const element=(tag,text,className)=>{
  const e=doc.createElement(tag);if(text)e.textContent=text;if(className)e.className=className;return e;
 };
 function button(text,action,className=''){
  const b=element('button',text,className);b.type='button';b.onclick=action;return b;
 }
 function init(){
  if(dialog)return;
  dialog=element('dialog',null,'nautic-help');dialog.id='nauticHelpDialog';dialog.setAttribute('aria-labelledby','nauticHelpTitle');
  const top=element('div',null,'nautic-help-top');
  back=button('‹',goBack);back.setAttribute('aria-label',tr('Retour','Back'));
  heading=element('h2','');heading.id='nauticHelpTitle';
  close=button('✕',()=>dialog.close());close.setAttribute('aria-label',tr('Fermer','Close'));
  top.append(back,heading,close);body=element('div',null,'nautic-help-body');dialog.append(top,body);doc.body.append(dialog);
  const css=element('style');css.textContent=`
   #nauticHelpDialog{box-sizing:border-box;width:min(94vw,620px);max-width:94vw;max-height:88vh;max-height:88dvh;overflow:hidden;padding:0;border:1px solid #6094aa;border-radius:14px;background:#082c40f5;color:#e5f6ff;box-shadow:0 12px 52px #0008}
   #nauticHelpDialog[open]{display:flex;flex-direction:column}
   #nauticHelpDialog::backdrop{background:#03132199}
   .nautic-help-top{display:flex;align-items:center;gap:8px;padding:12px;background:#12435a;border-bottom:1px solid #709bb45c;flex-shrink:0}
   .nautic-help-top h2{flex:1;margin:0;font-size:1.04rem;line-height:1.3}
   .nautic-help-top button{min-width:42px;min-height:42px;padding:4px}
   .nautic-help-body{padding:12px;overflow:auto;overscroll-behavior:contain}
   .nautic-help-body p{margin:8px 0;line-height:1.45}
   .nautic-help-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
   .nautic-help-grid button{min-height:60px;text-align:left;white-space:normal;padding:11px;overflow-wrap:anywhere}
   .nautic-help-list{display:flex;flex-direction:column;gap:6px}
   .nautic-help-list button{display:flex;align-items:center;gap:8px;text-align:left;white-space:normal;width:100%;min-height:44px;padding:8px}
   .nautic-help-number{flex:none;font-size:.85em;color:#ffdf72;text-align:right;font-variant-numeric:tabular-nums;margin-left:auto}
   .nautic-help-locate{display:block;width:100%;margin-top:16px;min-height:48px;color:#10273a!important;background:#f5db62!important}
   .nautic-help-search{box-sizing:border-box;width:100%;margin-bottom:12px;padding:10px;border-radius:6px;color:#e6f6ff;background:#12394f;border:1px solid #6391a6}
   .nautic-help-meta{color:#abd0df;font-size:.9em}
   .nautic-language-row{display:flex;align-items:flex-end;gap:10px;flex-wrap:wrap;margin:8px 0}
   .nautic-language-row label{flex:1;min-width:150px;margin:0}
   .nautic-language-row button{min-height:44px}
  `;doc.head.append(css);
 }
 const familyTitle=id=>catalog.families[id]?.[catalog.language()]||catalog.families[id]?.fr||id;
 const groupTitle=(family,group)=>catalog.families[family]?.groups[group]?.[catalog.language()==='en'?1:0]||group;
 function go(next){view=next;render();}
 function goBack(){
  if(view.kind==='detail')go(view.from||{kind:'group',family:view.family,group:view.group});
  else if(view.kind==='group')go({kind:'family',family:view.family});
  else if(view.kind==='family')go({kind:'home'});
  else dialog.close();
 }
 function listObjects(records,container,from){
  container.replaceChildren();if(!records.length){container.append(element('p',tr('Aucun objet trouvé.','No objects found.')));return;}
  const list=element('div',null,'nautic-help-list');
  for(const record of records){
   const b=button('',()=>go({kind:'detail',family:record.family,group:record.group,id:record.id,from}));
   b.dataset.helpObject=record.id;
   const name=element('span',catalog.text(record.id)),number=element('span','N° '+record.number,'nautic-help-number');
   b.append(name,number);list.append(b);
  }container.append(list);
 }
 function render(){
  init();body.replaceChildren();back.hidden=view.kind==='home';back.setAttribute('aria-label',tr('Retour','Back'));close.setAttribute('aria-label',tr('Fermer','Close'));
  if(view.kind==='home'){
   heading.textContent=tr('Aide Nautic','Nautic help');
   const search=element('input',null,'nautic-help-search');search.type='search';search.placeholder=tr('Numéro ou fonction','Number or function');search.setAttribute('aria-label',search.placeholder);
   const main=element('div');body.append(search,main);
   const draw=()=>{
    const query=search.value.trim().toLocaleLowerCase(catalog.language());
    if(query){
     listObjects(catalog.records.filter(row=>String(row.number).includes(query)||catalog.text(row.id).toLocaleLowerCase(catalog.language()).includes(query)||catalog.text(row.id,'help').toLocaleLowerCase(catalog.language()).includes(query)),main,{kind:'home',query:search.value});
    }else{
     main.replaceChildren();const grid=element('div',null,'nautic-help-grid');
     for(const family of Object.keys(catalog.families)){const b=button(familyTitle(family),()=>go({kind:'family',family}));b.dataset.helpFamily=family;grid.append(b);}
     main.append(grid);
    }
   };search.value=view.query||'';search.oninput=draw;draw();
  }else if(view.kind==='family'){
   heading.textContent=familyTitle(view.family);
   const list=element('div',null,'nautic-help-list');
   for(const group of Object.keys(catalog.families[view.family].groups)){
    if(!catalog.records.some(row=>row.family===view.family&&row.group===group))continue;
    const b=button(groupTitle(view.family,group),()=>go({kind:'group',family:view.family,group}));b.dataset.helpGroup=group;list.append(b);
   }body.append(list);
  }else if(view.kind==='group'){
   heading.textContent=familyTitle(view.family)+' · '+groupTitle(view.family,view.group);
   listObjects(catalog.records.filter(row=>row.family===view.family&&row.group===view.group),body,{...view});
  }else if(view.kind==='detail'){
   const row=catalog.lookup(view.id);
   if(!row){go({kind:'home'});return;}
   heading.textContent=catalog.text(row.id);
   const where=locationNames[row.location.screen]||locationNames.context;
   body.append(element('p','N° '+row.number+' · '+familyTitle(row.family)+' / '+groupTitle(row.family,row.group),'nautic-help-meta'));
   body.append(element('p',catalog.text(row.id,'help')));
   body.append(element('p',tr('Emplacement : ','Location: ')+where[catalog.language()==='en'?1:0],'nautic-help-meta'));
   if(row.location.status==='retired')body.append(element('p',tr('Ancien objet, numéro conservé pour l’historique.','Former object, number retained for historical records.'),'nautic-help-meta'));
   else{
    if(row.location.status==='conditional')body.append(element('p',tr('Cet objet peut nécessiter un écran ou un état particulier.','This object may require a particular screen or state.'),'nautic-help-meta'));
    const locate=button(tr('Afficher le N° '+row.number+' sur l’écran','Locate No. '+row.number+' on screen'),()=>{
     dialog.close();root.nauticLocateObject?.(row.id);
    },'nautic-help-locate');locate.dataset.helpLocate=row.id;body.append(locate);
   }
  }
  body.scrollTop=0;
 }
 root.nauticShowHelp=()=>{root.NauticSAV?.hide();view={kind:'home'};render();if(!dialog.open){dialog.showModal();close.focus();}};
 root.addEventListener('nautic-language-change',()=>{if(dialog?.open)render();});
 // The first translated interface surface is deliberately limited to stable labels.
 // Do not change live values, navigation data, safety messages or configuration.
 const translatedLabels=['nauticSettingsButton','nauticExitButton','nauticPlugsButton','gpsCard','boatCard','logCard','fuelCard','dashboardPhone','notesCard','speedCard','weatherCard','headingCard','mapLayers','mapRecenter','mapZoomIn','mapZoomOut','fullscreenToggle'];
 const originals=new WeakMap();
 function applyLabels(){
  for(const id of translatedLabels){
   const e=doc.getElementById(id);if(!e)continue;
   if(!originals.has(e))originals.set(e,{title:e.getAttribute('title'),aria:e.getAttribute('aria-label')});
   const original=originals.get(e),name=catalog.text(id);
   for(const [attribute,value] of [['title',original.title],['aria-label',original.aria]]){
    if(catalog.language()==='en')e.setAttribute(attribute,name);
    else if(value===null)e.removeAttribute(attribute);
    else e.setAttribute(attribute,value);
   }
  }
 }
 root.addEventListener('nautic-language-change',applyLabels);
 doc.addEventListener('DOMContentLoaded',applyLabels,{once:true});
})(window);
