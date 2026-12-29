/* Aide hors ligne : les menus et le repérage utilisent exclusivement le catalogue. */
(function(root){
 const catalog=root.NauticCatalog,doc=root.document;
 if(!catalog||!doc)return;
 const langIndex=()=>({fr:0,en:1,nl:2})[catalog.language()]||0;
 const tr=(fr,en,nl)=>{const label=catalog.uiText?.(fr);return label&&label!==fr?label:[fr,en,nl][langIndex()];};
 const locationNames={
  dashboard:['Accueil','Dashboard','Startscherm'],settings:['Paramètres','Settings','Instellingen'],chartOptions:['Choix de la carte','Chart selection','Kaartkeuze'],
  ais:['Fenêtre AIS','AIS window','AIS-venster'],shops:['Commerces','Shops','Winkels'],sounderSettings:['Réglages du sondeur','Sounder settings','Dieptemeterinstellingen'],
  destination:['Menu Destination','Destination menu','Bestemmingsmenu'],equipment:['Équipements','Equipment','Apparatuur'],emergency:['Urgences','Emergency contacts','Noodcontacten'],
  logbook:['Journal de bord','Logbook','Logboek'],fuel:['Carburant','Fuel','Brandstof'],weather:['Météo détaillée','Weather details','Weerdetails'],notes:['Bloc-notes','Notepad','Notitieblok'],
  context:['Selon l’écran ou la situation','Depending on the screen or context','Afhankelijk van het scherm of de situatie']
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
  back=button('‹',goBack);back.setAttribute('aria-label',tr('Retour','Back','Terug'));
  heading=element('h2','');heading.id='nauticHelpTitle';
  close=button('✕',()=>dialog.close());close.setAttribute('aria-label',tr('Fermer','Close','Sluiten'));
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
 const groupTitle=(family,group)=>catalog.families[family]?.groups[group]?.[({it:3,es:4,de:5})[catalog.language()]??langIndex()]||group;
 function go(next){view=next;render();}
 function goBack(){
  if(view.kind==='detail')go(view.from||{kind:'group',family:view.family,group:view.group});
  else if(view.kind==='group')go({kind:'family',family:view.family});
  else if(view.kind==='family')go({kind:'home'});
  else dialog.close();
 }
 function listObjects(records,container,from){
  container.replaceChildren();if(!records.length){container.append(element('p',tr('Aucun objet trouvé.','No objects found.','Geen objecten gevonden.')));return;}
  const list=element('div',null,'nautic-help-list');
  for(const record of records){
   const b=button('',()=>go({kind:'detail',family:record.family,group:record.group,id:record.id,from}));
   b.dataset.helpObject=record.id;
   const name=element('span',catalog.text(record.id)),number=element('span','N° '+record.number,'nautic-help-number');
   b.append(name,number);list.append(b);
  }container.append(list);
 }
 function render(){
  init();body.replaceChildren();back.hidden=view.kind==='home';back.setAttribute('aria-label',tr('Retour','Back','Terug'));close.setAttribute('aria-label',tr('Fermer','Close','Sluiten'));
  if(view.kind==='home'){
   heading.textContent=tr('Aide CheersBoat','CheersBoat help','CheersBoat-hulp');
   const search=element('input',null,'nautic-help-search');search.type='search';search.placeholder=tr('Numéro ou fonction','Number or function','Nummer of functie');search.setAttribute('aria-label',search.placeholder);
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
   const fallback={it:'Guida dettagliata ancora in francese.',es:'Ayuda detallada aún en francés.',de:'Ausführliche Hilfe noch auf Französisch.'};
   const lang=catalog.language();if(fallback[lang]&&!row.translations[lang]?.help)body.append(element('p',fallback[lang],'nautic-help-meta'));
   const help=element('p',catalog.text(row.id,'help'));help.style.color='#ffdf54';body.append(help);
   if(root.NauticAndroid?.readCatalogueExplanation){
    const read=button(tr('Lire','Read','Lezen'),()=>root.NauticAndroid.readCatalogueExplanation(catalog.text(row.id),catalog.text(row.id,'help')));
    read.style.cssText='display:block;margin-left:auto;min-height:40px';body.insertBefore(read,help);
   }
   body.append(element('p',tr('Emplacement : ','Location: ','Locatie: ')+tr(...where),'nautic-help-meta'));
   if(row.location.status==='retired')body.append(element('p',tr('Ancien objet, numéro conservé pour l’historique.','Former object, number retained for historical records.','Voormalig object, nummer behouden voor de geschiedenis.'),'nautic-help-meta'));
   else{
    if(row.location.status==='conditional')body.append(element('p',tr('Cet objet peut nécessiter un écran ou un état particulier.','This object may require a particular screen or state.','Dit object kan een bepaald scherm of een bepaalde toestand vereisen.'),'nautic-help-meta'));
    const locate=button(catalog.language()==='es'?'Mostrar el N.º '+row.number+' en pantalla':catalog.language()==='de'?'Nr. '+row.number+' auf dem Bildschirm anzeigen':catalog.language()==='it'?'Mostra il N° '+row.number+' sullo schermo':tr('Afficher le N° '+row.number+' sur l’écran','Locate No. '+row.number+' on screen','Toon nr. '+row.number+' op het scherm'),()=>{
     dialog.close();root.nauticLocateObject?.(row.id);
    },'nautic-help-locate');locate.dataset.helpLocate=row.id;body.append(locate);
   }
  }
  body.scrollTop=0;
 }
 root.nauticShowHelp=()=>{root.NauticSAV?.hide();view={kind:'home'};render();if(!dialog.open){dialog.showModal();close.focus();}};
 root.addEventListener('nautic-language-change',()=>{if(dialog?.open)render();});
})(window);
