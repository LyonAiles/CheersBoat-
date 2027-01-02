/* Aide-mémoire de premiers secours, embarqué dans l'APK. Aucun réseau pour les fiches.
 * Références : DGSCGC, Premiers Secours Citoyen, juillet 2026 ; Croix-Rouge française, SNSM,
 * Assurance Maladie et Ministère de la Santé. Vérification des sources : 02/01/2027.
 * Textes de synthèse originaux, non destinés à remplacer les consignes des secours ou une formation.
 */
(function(root){
 'use strict';
 const psc='https://www.securite-civile.interieur.gouv.fr/sites/securitecivile/files/medias/documents/2026-07/References-techniques-nationales-PSC_juillet-2026.pdf';
 const red='https://www.croix-rouge.fr/les-gestes-de-premiers-secours/';
 const snsm='https://www.snsm.org/conseil/navigation/';
 const refs={
  alert:[['Service Public – numéros d’urgence','https://www.service-public.gouv.fr/particuliers/vosdroits/F33954'],['SNSM – alerter les secours en mer',snsm+'comment-alerter-les-secours-en-mer/']],
  cpr:[['Sécurité civile – PSC, arrêt cardiaque',psc],['Croix-Rouge – gestes de premiers secours',red.slice(0,-1)]],
  child:[['Sécurité civile – PSC, arrêt cardiaque enfant et nourrisson',psc]],
  aed:[['Sécurité civile – PSC, défibrillation',psc],['Croix-Rouge – gestes de premiers secours',red.slice(0,-1)]],
  unconscious:[['Sécurité civile – PSC, perte de connaissance',psc],['Croix-Rouge – gestes de premiers secours',red.slice(0,-1)]],
  choking:[['Sécurité civile – PSC, obstruction des voies aériennes',psc],['Croix-Rouge – gestes de premiers secours',red.slice(0,-1)]],
  bleeding:[['Sécurité civile – PSC, hémorragie',psc],['Croix-Rouge – gestes de premiers secours',red.slice(0,-1)]],
  drowning:[['Croix-Rouge – noyade',red+'noyade'],['SNSM – personne à la mer',snsm+'comment-sauver-un-homme-la-mer/']],
  malaise:[['Assurance Maladie – AVC','https://www.ameli.fr/assure/sante/urgence/pathologies/avc'],['Croix-Rouge – gestes de premiers secours',red.slice(0,-1)]],
  burns:[['Sécurité civile – PSC, brûlures',psc],['Assurance Maladie – brûlures','https://www.ameli.fr/assure/sante/urgence/accidents-domestiques/br%C3%BBlures-peau']],
  trauma:[['Sécurité civile – PSC, traumatismes',psc]],
  co:[['Ministère de la Santé – monoxyde de carbone','https://sante.gouv.fr/sante-et-environnement/batiments/article/intoxications-au-monoxyde-de-carbone']]
 };
 const sites=[
  ['Sécurité civile – références nationales PSC','https://www.securite-civile.interieur.gouv.fr/documentation/secourisme-et-associations/secourisme-references-techniques-nationales.html'],
  ['Croix-Rouge française – premiers secours',red+'4-etapes-pour-porter-secours'],
  ['SNSM – secours en mer','https://www.snsm.org/notre-association/nos-missions/sauvetage-en-mer/'],
  ['Assurance Maladie – urgences','https://www.ameli.fr/assure/sante/urgence/pathologies/avc'],
  ['Service Public – numéros d’urgence','https://www.service-public.gouv.fr/particuliers/vosdroits/F33954']
 ];
 const content={
 fr:{
  ui:['Gestes de secours · hors connexion','Retour aux appels SOS','Fiches de premiers secours','En urgence, alertez les secours sans attendre. Respectez leurs consignes prioritaires ; ces fiches ne remplacent ni leur avis ni une formation pratique. Numéros français ; à l’étranger, suivez les secours locaux (112 dans l’UE).','Sites spécialisés · Internet nécessaire','Sources et vérification : 02/01/2027 (PSC, juillet 2026).','Sources de cette fiche'],
  cards:[
   ['alert','Protéger et alerter','Écartez les dangers sans vous exposer : feu, électricité, hélice, courant. Appelez ou faites appeler immédiatement.','En France, voie intérieure ou à terre : 112 pour toute urgence, 15 pour le SAMU, 18 pour les pompiers ; 114 par écrit si vous ne pouvez pas téléphoner. En mer : VHF 16 (CROSS), ou 196 par téléphone en France. En cas de danger grave et imminent en mer, annoncez MAYDAY sur le canal 16, puis identifiez le bateau et décrivez la détresse.','Indiquez le bateau, les coordonnées GPS ou le PK et le nom de la voie d’eau, l’accès par la rive, le nombre de victimes, leur état et les dangers. Précisez votre numéro. Ne raccrochez que sur demande.'],
   ['cpr','Arrêt cardiaque · adulte','La personne ne réagit pas. Allongez-la sur le dos, soulevez le menton en inclinant doucement la tête. Vérifiez la respiration pendant 10 secondes au plus. Des halètements irréguliers ne sont pas une respiration normale.','Si elle ne respire pas normalement : faites appeler le 112 ou le 15 et apporter un DAE. Seul, téléphone en haut-parleur et commencez immédiatement.','Sur un support ferme, deux mains superposées au milieu de la poitrine, sur la partie inférieure du sternum, bras tendus. Comprimez de 5 à 6 cm, 100 à 120 fois/minute, en relâchant complètement à chaque fois.','Faites 30 compressions puis 2 insufflations si vous le pouvez. Pincez le nez, insufflez environ une seconde pour faire monter le thorax. Si vous ne pouvez pas insuffler, massez sans interruption. Utilisez le DAE dès qu’il arrive. Continuez jusqu’au relais des secours ou au retour d’une respiration normale ; suivez le DAE.'],
   ['child','Arrêt cardiaque · enfant / nourrisson','S’il ne réagit pas et ne respire pas normalement, alertez le 112 ou le 15 en haut-parleur et commencez aussitôt la réanimation. Faites apporter un DAE.','Chez l’enfant, compressez le centre de la poitrine avec le talon d’une main (deux si nécessaire), d’un tiers de l’épaisseur du thorax, environ 5 cm. Chez le nourrisson, entourez le thorax avec les mains et superposez les deux pouces sur la moitié inférieure du sternum, environ 4 cm.','100 à 120 compressions/minute, relâchement complet. Référentiel PSC 2026 : 15 compressions puis 2 insufflations. Chez le nourrisson, tête en position neutre, bouche du sauveteur sur sa bouche et son nez. Insufflez doucement jusqu’au soulèvement du thorax. Si impossible, commencez les compressions seules et suivez le régulateur.','Utilisez les électrodes pédiatriques si disponibles ; sinon suivez le DAE et les secours. Ne superposez pas les électrodes.'],
   ['aed','Défibrillateur (DAE)','Faites apporter le DAE pendant les compressions. Allumez-le et suivez ses messages. Sur un bateau, installez si possible la victime hors de l’eau, sur un support sûr ; essuyez sa poitrine.','Dénudez le thorax, posez les électrodes comme indiqué sur leur dessin. Ne touchez pas la victime pendant l’analyse ni le choc.','Reprenez les compressions immédiatement après l’analyse/le choc lorsque l’appareil le permet. Laissez le DAE branché jusqu’au relais.'],
   ['unconscious','Inconscient mais respire · PLS','Si la respiration est normale et la perte de connaissance n’est pas traumatique, couchez la personne sur le côté (position latérale de sécurité).','Bras proche à angle droit, autre main contre sa joue ; pliez son genou opposé, tirez doucement vers vous. Stabilisez la jambe au-dessus, tête dégagée, bouche vers le sol.','Après une chute, un choc ou si la cause est inconnue, laissez-la sur le dos et maintenez les voies aériennes libres. Suivez les secours ; en cas de vomissement, tournez-la avec aide en gardant tête, cou et tronc alignés si possible.','Alertez, protégez du froid, surveillez la respiration en permanence. Si elle devient anormale, commencez la réanimation.'],
   ['choking','Étouffement','Si la personne peut tousser efficacement ou parler, encouragez-la à tousser, surveillez et demandez un avis médical. Ne donnez pas de claques dans ce cas.','Si elle ne peut plus tousser, parler ou respirer : penchez-la en avant, donnez jusqu’à 5 claques entre les omoplates. Si inefficace, jusqu’à 5 compressions abdominales (poing au-dessus du nombril, vers l’arrière et le haut). Alternez ; arrêtez dès reprise d’une toux efficace.','Nourrisson : soutenez la tête, placez-le face au sol sur l’avant-bras, tête plus basse ; jusqu’à 5 claques dans le dos. Retournez-le sur le dos, tête soutenue et plus basse, puis jusqu’à 5 compressions thoraciques avec les pouces. Jamais de compressions abdominales. Chez une personne enceinte ou dont l’abdomen ne peut être encerclé, compressions thoraciques à la place.','Faites alerter les secours. Si la personne perd connaissance, accompagnez-la au sol et commencez la réanimation. Ne cherchez pas à l’aveugle dans la bouche.'],
   ['bleeding','Hémorragie importante','Appuyez fort et sans relâcher exactement sur le saignement, avec un tissu propre si possible et les mains protégées. Ne retirez pas un objet planté dans la plaie.','Allongez si possible la victime, faites appeler les secours, protégez-la du froid et surveillez son état. Si le tissu est imbibé, continuez d’appuyer.','Si une hémorragie d’un bras ou d’une jambe est impossible à comprimer ou persiste malgré la compression, posez un garrot adapté si disponible, selon ses instructions ou celles du régulateur : entre la plaie et le tronc, idéalement 5 à 7 cm au-dessus, jamais sur une articulation. Notez l’heure, ne le desserrez pas.'],
   ['drowning','Personne à l’eau · noyade','Alertez, gardez la personne en vue, lancez une bouée ou un objet flottant. Notez la position et l’heure. Ne vous jetez pas à l’eau si cela présente un danger.','Manœuvrez avec prudence sans exposer la personne à l’hélice ; neutralisez la propulsion à proximité. Remontez-la si possible sans danger, idéalement à l’horizontale en cas de froid.','Hors de l’eau, vérifiez conscience et respiration. Si respiration anormale : alertez, puis faites 5 insufflations initiales si possible ; poursuivez la réanimation selon l’âge. Si vous ne pouvez pas insuffler, commencez les compressions seules. Utilisez un DAE dès que possible, poitrine sèche.','Si elle respire, surveillez-la, protégez-la du froid, retirez les vêtements mouillés si possible et couvrez-la. Demandez un avis médical même si elle semble rétablie.'],
   ['malaise','Douleur thoracique / AVC','Douleur ou oppression de poitrine, essoufflement, sueurs ou malaise : appelez le 15 ou le 112. Installez la personne au repos dans la position où elle respire le mieux.','Visage déformé, faiblesse d’un bras, parole ou vision soudainement troublée : suspectez un AVC, appelez aussitôt le 15/112, même si les signes disparaissent. Notez l’heure du début ou de la dernière fois où la personne allait bien.','Ne donnez ni nourriture, ni boisson, ni médicament sans avis médical. Surveillez la conscience et la respiration ; si arrêt, commencez la réanimation.'],
   ['burns','Brûlure / accident électrique','Écartez la source de chaleur sans danger. Si accident électrique, ne touchez pas la victime avant coupure du courant.','Brûlure thermique : refroidissez rapidement la zone sous l’eau courante tempérée, au moins 10 min, idéalement 20 min, sans refroidir tout le corps. Enlevez bagues et vêtements non collés. Ni glace, ni pommade, ni cloque percée.','Appelez les secours pour brûlure grave, électrique, chimique, étendue ou du visage, gêne respiratoire ou doute. Suivez leurs consignes.'],
   ['trauma','Chute / choc / traumatisme','N’exposez personne à un nouveau danger. Ne déplacez pas la victime sauf danger immédiat ou nécessité vitale. Demandez-lui de ne pas bouger.','Si choc violent, blessure grave, douleur de tête/cou/dos, confusion ou perte de connaissance, alertez les secours. Maintenez si possible la tête dans sa position, sans forcer.','Traitez le saignement grave, surveillez la respiration et protégez du froid. Si la respiration devient anormale, la réanimation est prioritaire.'],
   ['co','Monoxyde de carbone / fumées','Alarme CO, maux de tête, vertiges, nausées, fatigue, surtout chez plusieurs personnes : suspectez une intoxication.','Sans vous exposer ni retarder la sortie, aérez et arrêtez les appareils à combustion si possible. Évacuez tout le monde à l’air libre ; ne rentrez pas dans une cabine dangereuse.','Appelez le 112, 15 ou 18 depuis un lieu sûr. Ne réintégrez pas les lieux avant autorisation des professionnels. Si une victime accessible ne respire pas normalement, commencez la réanimation en lieu sûr.']
  ]
 },
 en:{
  ui:['First aid · offline','Back to SOS calls','First aid guides','In an emergency, call for help immediately. Follow the emergency dispatcher’s instructions first; these guides do not replace their advice or practical training. French emergency numbers; abroad, follow local emergency services (112 in the EU).','Specialist websites · Internet required','Sources checked: 02/01/2027 (French PSC, July 2026).','Sources for this guide'],
  cards:[
   ['alert','Make safe and call for help','Remove hazards without putting yourself at risk: fire, electricity, propeller, current. Call for help immediately.','France, inland waterways or ashore: 112 emergency, 15 medical, 18 fire/rescue; 114 in writing if you cannot make a voice call. At sea: VHF channel 16 (CROSS), or 196 by phone in France. In grave and imminent danger at sea, announce MAYDAY on channel 16, identify the vessel and describe the distress.','Give the boat name, GPS coordinates or waterway kilometre marker/name, shore access, number and condition of casualties, hazards and your phone number. Stay on the line until told to hang up.'],
   ['cpr','Cardiac arrest · adult','If unresponsive, lay the person on their back. Gently tilt the head and lift the chin; check breathing for no more than 10 seconds. Irregular gasps are not normal breathing.','If not breathing normally, have someone call 112 or 15 and bring an AED. If alone, use the speakerphone and start CPR immediately.','On a firm surface, place both hands on the centre of the chest, lower half of the breastbone, arms straight. Push 5–6 cm at 100–120/minute, allowing full recoil.','Give 30 compressions and 2 rescue breaths if able: pinch the nose and blow for about one second, enough for the chest to rise. If unable, compress continuously. Use the AED as soon as available. Continue until help takes over or normal breathing returns; follow the AED.'],
   ['child','Cardiac arrest · child / infant','If unresponsive and not breathing normally, call 112 or 15 on speakerphone and start CPR immediately. Have someone bring an AED.','Child: heel of one hand (two if needed) on the centre of the chest, compress one third of its depth, about 5 cm. Infant: encircle the chest and use two overlapping thumbs on the lower half of the breastbone, about 4 cm.','100–120 compressions/minute, full recoil. French PSC 2026: 15 compressions, 2 breaths. For an infant, keep the head neutral, cover mouth and nose with your mouth and blow gently until the chest rises. If unable to ventilate, start compressions and follow the dispatcher.','Use child pads if available; otherwise follow the AED and dispatcher. Do not let pads overlap.'],
   ['aed','Automated external defibrillator (AED)','Have someone bring the AED while compressions continue. Switch it on and follow its prompts. Move the casualty out of water if safe and dry the chest.','Expose the chest and apply pads as shown. Nobody touches the person during analysis or shock.','Resume compressions as soon as the AED permits after analysis/shock. Leave the pads connected until help takes over.'],
   ['unconscious','Unresponsive but breathing · recovery position','If breathing normally and no traumatic cause, place on their side in the recovery position.','Near arm at a right angle, far hand against the cheek, bend the far knee and gently roll towards you. Stabilise the top leg, keep airway open and mouth pointing down.','After a fall, impact or unknown cause, leave on their back with airway open and follow the dispatcher. If vomiting, roll with help, keeping head, neck and trunk aligned if possible.','Call for help, protect from cold, watch breathing constantly. Start CPR if breathing becomes abnormal.'],
   ['choking','Choking','If they can cough effectively or speak, encourage coughing, watch them and seek medical advice. Do not give back blows in this case.','If unable to cough, speak or breathe: lean forward, give up to 5 blows between shoulder blades. If ineffective, up to 5 abdominal thrusts (fist above the navel, in and upwards). Alternate until effective coughing returns.','Infant: support the head, hold face-down on forearm with head lower; up to 5 back blows. Turn face-up with head supported and lower, then up to 5 chest thrusts using thumbs. Never abdominal thrusts. Use chest thrusts instead for pregnancy or if abdomen cannot be encircled.','Call for help. If unresponsive, lower to the floor and start CPR. Never sweep the mouth blindly.'],
   ['bleeding','Severe bleeding','Press firmly and continuously on the bleeding point, using a clean cloth if possible and protecting your hands. Do not remove an embedded object.','Lay the casualty down if possible, get help, keep warm and watch their condition. Keep pressing if cloth soaks through.','For life-threatening arm/leg bleeding when pressure is ineffective or impossible, use a suitable tourniquet if available, following instructions or dispatcher guidance: between wound and torso, ideally 5–7 cm above, not over a joint. Note the time, never loosen it.'],
   ['drowning','Person overboard · drowning','Raise the alarm, keep the person in sight and throw flotation. Note position and time. Do not enter the water if unsafe.','Approach carefully away from the propeller; disengage propulsion nearby. Recover the casualty safely if possible, preferably horizontally if cold.','Out of the water, check response and breathing. If abnormal: call for help, give 5 initial breaths if able; then CPR appropriate to age. If unable to give breaths, start compressions. Use AED as soon as possible, chest dry.','If breathing, monitor, protect from cold, remove wet clothing if possible and cover. Seek medical advice even if apparently recovered.'],
   ['malaise','Chest pain / stroke','Chest pressure or pain, breathlessness, sweating or feeling faint: call 15 or 112. Rest in the most comfortable breathing position.','Sudden facial droop, arm weakness, speech or vision problems: suspect stroke and call 15/112 immediately, even if symptoms stop. Note onset or last known well time.','No food, drink or medication without medical advice. Monitor response and breathing; start CPR if needed.'],
   ['burns','Burns / electrical injury','Remove heat source safely. For electrical injury, do not touch the casualty until power is off.','Cool a thermal burn promptly under temperate running water for at least 10 minutes, ideally 20, avoiding whole-body chilling. Remove rings and non-adherent clothes. No ice, creams or bursting blisters.','Call for severe, electrical, chemical, extensive or facial burns, breathing difficulty or uncertainty. Follow advice.'],
   ['trauma','Fall / impact / trauma','Avoid further danger. Do not move the casualty unless immediate danger or vital necessity. Ask them to keep still.','After a major impact, severe injury, head/neck/back pain, confusion or unresponsiveness, call for help. Support the head in its position without forcing.','Control serious bleeding, monitor breathing and keep warm. If breathing becomes abnormal, CPR takes priority.'],
   ['co','Carbon monoxide / fumes','CO alarm, headaches, dizziness, nausea or fatigue, especially in several people: suspect poisoning.','Without exposing yourself or delaying escape, ventilate and switch off combustion devices if possible. Evacuate everyone to fresh air; do not re-enter an unsafe cabin.','Call 112, 15 or 18 from safety. Do not return until cleared by professionals. If an accessible casualty is not breathing normally, start CPR in a safe place.']
  ]
 }
 };
 // French source labels are deliberately retained for the original reference pages.
 const ids=Object.keys(refs);
 const language=()=>root.NauticCatalog?.language?.()||'fr';
 const fallbackNotice={
  nl:'Deze gids is voorlopig beschikbaar in het Frans en Engels. Hieronder staat de Engelse versie.',
  it:'Questa guida è per ora disponibile in francese e inglese. Di seguito la versione inglese.',
  es:'Por ahora, esta guía está disponible en francés e inglés. A continuación, la versión inglesa.',
  de:'Dieser Leitfaden ist vorerst auf Französisch und Englisch verfügbar. Unten steht die englische Version.'
 };
 const data=()=>content[language()]||content.en;
 const make=(doc,tag,text,cls)=>{const el=doc.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el;};
 function links(doc,rows){
  const list=make(doc,'ul',undefined,'nautic-aid-links');
  for(const [label,url] of rows){
   const li=make(doc,'li'),a=make(doc,'a',label);a.href=url;a.rel='noopener noreferrer';li.append(a);list.append(li);
  }
  return list;
 }
 let dispose=null;
 function mount(host){
  if(!host||host.dataset.aidMounted)return;
  dispose?.();
  host.dataset.aidMounted='true';host.setAttribute('data-no-i18n','');
  const doc=host.ownerDocument,toggle=make(doc,'button',undefined,'nautic-aid-toggle');toggle.id='emFirstAidToggle';toggle.type='button';toggle.setAttribute('aria-controls','emFirstAidPanel');toggle.setAttribute('aria-expanded','false');
  const panel=make(doc,'section',undefined,'nautic-aid-panel');panel.id='emFirstAidPanel';panel.hidden=true;host.append(toggle,panel);
  function close(){panel.hidden=true;toggle.setAttribute('aria-expanded','false');panel.replaceChildren();doc.getElementById('emAction')?.focus();doc.getElementById('emAction')?.scrollIntoView?.({block:'nearest'});}
  function render(){
   const d=data(),requested=language(),locale=content[requested]?requested:'en';toggle.textContent=root.NauticCatalog?.text('emFirstAidToggle','name',requested)||d.ui[0];toggle.lang=requested;panel.lang=locale;
   if(panel.hidden)return;
   panel.replaceChildren();
   const back=make(doc,'button',d.ui[1],'nautic-aid-back');back.type='button';back.onclick=close;
   panel.append(back);if(fallbackNotice[requested]){const notice=make(doc,'p',fallbackNotice[requested],'nautic-aid-warning');notice.lang=requested;panel.append(notice);}panel.append(make(doc,'h3',d.ui[2]),make(doc,'p',d.ui[3],'nautic-aid-warning'));
   const cards=make(doc,'div',undefined,'nautic-aid-cards');panel.append(cards);
   for(const [id,title,...steps] of d.cards){
    const detail=make(doc,'details',undefined,'nautic-aid-card'),summary=make(doc,'summary',title),list=make(doc,'ol');
    for(const step of steps)list.append(make(doc,'li',step));
    const source=make(doc,'small',d.ui[6],'nautic-aid-source');
    detail.append(summary,list,source,links(doc,refs[id]));cards.append(detail);
    detail.addEventListener('toggle',()=>{if(detail.open)for(const peer of cards.children)if(peer!==detail)peer.open=false;});
   }
   panel.append(make(doc,'h3',d.ui[4]),links(doc,sites),make(doc,'p',d.ui[5],'nautic-aid-date'));
  }
  toggle.onclick=()=>{if(!panel.hidden){close();return;}panel.hidden=false;toggle.setAttribute('aria-expanded','true');render();panel.scrollIntoView?.({block:'start'});};
  const dialog=host.closest('dialog');
  function cleanup(){root.removeEventListener('nautic-language-change',onLanguage);dialog?.removeEventListener('close',cleanup);if(dispose===cleanup)dispose=null;}
  function onLanguage(){if(!host.isConnected){cleanup();return;}render();}
  dispose=cleanup;root.addEventListener('nautic-language-change',onLanguage);
  dialog?.addEventListener('close',cleanup,{once:true});
  render();
 }
 const api={mount,content,refs,sites,ids};
 if(typeof module==='object')module.exports=api;else root.NauticFirstAid=api;
})(typeof window!=='undefined'?window:globalThis);
