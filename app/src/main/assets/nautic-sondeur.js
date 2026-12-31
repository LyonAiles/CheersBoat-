(() => {
  const map = document.getElementById('mapWrap');
  if (!map) return;

  const toggle = document.createElement('button');
  toggle.id = 'sondeurToggle';
  toggle.type = 'button';
  toggle.textContent = 'Sonde';
  toggle.setAttribute('aria-expanded', 'false');

  const panel = document.createElement('section');
  panel.id = 'nauticSondeur';
  panel.setAttribute('aria-label', 'Sondeur');
  panel.innerHTML = `
    <div class="sondeur-tools">
      <div class="sondeur-title"><strong id="sondeurTitle">Sonde</strong><small id="sonarPhoneBadge" hidden></small></div>
      <div class="sondeur-measures"><output id="sondeurDepth" class="sondeur-reading" aria-label="Profondeur"><span id="sondeurDepthValue">—</span></output><output id="sondeurTemperature" aria-label="Température de l’eau">— °C</output></div>
      <div class="sondeur-actions">
        <button type="button" id="sondeurPlay" hidden aria-label="Démonstration sans sonde">▶</button>
        <button type="button" id="sondeurOptions" aria-label="Réglages du sondeur" aria-expanded="false">⚙</button>
      </div>
    </div>
    <div class="sondeur-settings" id="sondeurSettings" hidden>
      <h3>Liaison SonarPhone SP200A</h3>
      <output id="sonarPhoneStatus" role="status">Liaison arrêtée</output>
      <button type="button" id="sonarDualWifi" hidden>Double Wi-Fi · point d’accès + sonde</button>
      <button type="button" id="sondeurDemoExplicit">Démonstration sans sonde</button>
      <label>Faisceau <select id="sonarPhoneBeam"><option value="8">20° · étroit</option><option value="2">40° · large</option></select></label>
      <button type="button" id="sonarPhoneConnect">Connecter le SP200A</button>
      <button type="button" id="sondeurDemoStart">Démonstration sans sonde</button>
      <button type="button" id="sonarPhoneControls">Commandes et trames du SP200A…</button>
      <p>Rester connecté au Wi-Fi SonarPhone. Mesure reçue sous la sonde, sans correction d’inclinaison ni d’immersion.</p>
      <h3>Profondeur et seuils</h3>
      <label>Échelle graphique · profondeur maximale <input id="sondeurMax" type="number" min="0.5" max="30" step="0.1"> m</label>
      <label>Prudence · seuil de notification <input id="sondeurCaution" type="number" min="0.1" max="30" step="0.01"> m</label>
      <label>Tirant d’eau <input id="sondeurDraft" type="number" min="0.1" max="30" step="0.01"> m</label>
      <label>Seuil d’alerte <input id="sondeurAlert" type="number" min="0.1" max="2" step="0.01"> m</label>
      <label class="sondeur-wide-setting">Affichage du fond <select id="sondeurFrontView"><option value="bars">Barres</option><option value="front">Onde frontale</option></select></label>
      <label hidden><input id="sondeurAuto" type="checkbox"> Fond automatique au seuil de prudence</label>
      <h3>Profil graphique CheersBoat</h3>
      <label class="sondeur-slider">Transparence <output id="sondeurAlphaValue"></output><input id="sondeurAlpha" type="range" min="0" max="90"></label>
      <label class="sondeur-slider">Position du relevé <output id="sondeurAxisValue"></output><input id="sondeurAxis" type="range" min="10" max="95" step="1"></label>
      <label class="sondeur-slider">Largeur <output id="sondeurWidthValue"></output><input id="sondeurWidth" type="range" min="2" max="24"></label>
      <label>Couleur des barres
        <select id="sondeurBarColor">
          <option value="auto">Selon les seuils</option>
          <option value="black">Noir</option>
          <option value="white">Gris neutre très foncé</option>
          <option value="navy">Bleu très foncé</option>
          <option value="darkgreen">Vert très foncé</option>
        </select>
      </label>
      <label><input type="checkbox" id="sondeurHullOutline"> Ligne de coque</label>
      <label><input type="checkbox" id="sondeurBottomDetail"> Pierres et végétation sur l’historique</label>
      <label>Vision sous-marine <select id="sondeurScene"><option value="photo">Photo d’origine</option><option value="clear">Eau claire</option><option value="deep">Eau profonde</option><option value="blue-surface">Surface bleue</option><option value="deep-rays">Rayons en profondeur</option><option value="none">Sans image</option></select></label>
      <label>Voile d’ondes sur la carte <select id="sondeurWaveBackground"><option value="none">Désactivé</option><option value="fine">Ondes fines</option><option value="wide">Ondes larges</option><option value="green">Vert diffus</option><option value="turquoise">Turquoise diffus</option><option value="deep-blue">Bleu profond</option><option value="blue-waves">Vagues bleues</option><option value="graphite">Relief graphite</option><option value="relief-1">Ruban gris</option><option value="relief-2">Entonnoir gris</option><option value="relief-3">Tunnel vers une gorge</option><option value="relief-4">Tunnel plein cadre</option><option value="relief-5">Tunnel accentué</option><option value="relief-6">Tunnel gris progressif</option><option value="relief-7">Tranche au loin</option><option value="relief-8">Historique des reliefs</option></select></label>
      <label><input type="checkbox" id="sondeurSunRays"> Rayons du soleil</label>
      <label><input type="checkbox" id="sondeurShimmer"> Scintillement du fond</label>
      <h3>Vue et cadence</h3>
      <label>Vue <select id="sondeurDemo"><option value="bars">Barres</option><option value="relief">Relief</option></select></label>
      <label><input type="checkbox" id="sondeurWideMarks"> Repères sur toute la largeur</label>
      <label class="sondeur-slider">Espace d’eau <output id="sondeurWaterSpaceValue"></output><input id="sondeurWaterSpace" type="range" min="100" max="200" step="5"></label>
      <label>Couleur des ondes <select id="sondeurWaveColor"><option value="graphite">Graphite</option><option value="pearl">Blanc perle</option><option value="blue">Bleu</option><option value="turquoise">Turquoise</option><option value="green">Vert</option><option value="purple">Violet</option></select></label>
      <label class="sondeur-slider">Épaisseur des ondes <output id="sondeurWaveThicknessValue"></output><input id="sondeurWaveThickness" type="range" min="50" max="250" step="5"></label>
      <label class="sondeur-slider" hidden>Vitesse de simulation <output id="sondeurSimulationRateValue"></output><input id="sondeurSimulationRate" type="range" min="0.25" max="4" step="0.25"></label>
      <label hidden><input id="sondeurLiveSmooth" type="checkbox"> Lisser les transitions du graphique réel</label>
      <label hidden>Défilement <select id="sondeurScrollSteps"><option value="1">Direct</option><option value="4">Lissé</option></select></label>
      <label hidden>Pas de temps graphique <select id="sondeurTempoMode"><option value="auto">Selon la réception</option><option value="manual">Fixé</option></select></label>
      <label hidden>Pas temporel <input id="sondeurPeriod" type="number" min="0.1" max="60" step="0.01"> s</label>
      <output id="sondeurTempoStatus"></output>
      <h3>Alertes sur la carte</h3>
      <label class="sondeur-wide-setting">Courriel de test <input id="sondeurTestEmail" type="email" placeholder="Ton adresse"></label>
    </div>
    <div class="sondeur-replay" hidden>
      <button type="button" id="sondeurBack" aria-label="Retour rapide vers les alertes">⏪</button>
      <button type="button" id="sondeurReplayPlay" aria-label="Lire les relevés">▶</button>
      <time id="sondeurReplayTime" data-i18n></time>
      <button type="button" id="sondeurReplayGps" aria-label="Centrer la carte sur l’alerte" hidden>⌖</button>
      <button type="button" id="sondeurReplayClose">Quitter</button>
    </div>
    <div class="sondeur-plot" hidden>
      <div id="sondeurConnectionNotice" hidden><span id="sondeurConnectionMessage" role="status"></span> <button type="button" id="sondeurWifiHelp" hidden>Connexion Wi-Fi</button></div>
      <div class="sondeur-picture">
        <div class="sondeur-sun-rays" aria-hidden="true">
          ${[0, 7, 3, 10, 5, 1, 9, 4, 11, 2, 8, 6].map((index, order) => {
            const origin = 35 + index * 2.7;
            const spread = (index - 5.5) * 7.4;
            const start = [0, 1.8, 1.86, 1.94, 2.03, 2.15, 3.4, 3.47, 3.63, 6.2, 6.37, 7.6][order];
            const width = .75 + ((index * 7) % 12) * .2;
            const intensity = .38 + ((index * 5) % 12) * .054;
            return `<i style="--ray-origin:${origin}%;--ray-spread:${spread}%;--ray-delay:${start}s;--ray-width:${width}%;--ray-intensity:${intensity};--ray-animation:${order === 7 ? "sondeur-sun-hold" : "sondeur-sun-ray"}"></i>`;
          }).join('')}
        </div>
      </div>
      <div class="sondeur-scale">
        <div class="sondeur-depth-marks" aria-hidden="true"></div>
        <canvas class="sondeur-relief" aria-hidden="true"></canvas>
        <small class="sondeur-front-caption" hidden>Décor simulé</small>
        <div class="sondeur-bars" aria-hidden="true"></div>
        <div class="sondeur-extension" aria-hidden="true"></div>
        <svg class="sondeur-hull-outline" viewBox="0 0 120 60" preserveAspectRatio="none" aria-hidden="true">
          <path d="M-600 59 H0 Q18 59 120 0"/>
        </svg>
        <div class="sondeur-alert-mark" aria-hidden="true"></div>
      </div>
    </div>`;
  const replayButton = document.createElement('button');
  replayButton.id = 'sondeurReplay';
  replayButton.type = 'button';
  replayButton.textContent = '↶';
  replayButton.setAttribute('aria-label', 'Relire la dernière heure');
  replayButton.textContent = "Relire la dernière heure";
  panel.querySelector('.sondeur-title').append(replayButton);
  panel.querySelector('.sondeur-actions').prepend(toggle);
  const mapVeil = document.createElement('div');
  mapVeil.className = 'sondeur-map-veil';
  mapVeil.hidden = true;
  mapVeil.setAttribute('aria-hidden', 'true');
  map.append(mapVeil, panel);
  const toolbar = panel.querySelector('.sondeur-tools');
  const settingsPanel = panel.querySelector('#sondeurSettings');
  const settingsButton = panel.querySelector('#sondeurOptions');
  const settingsArea = document.createElement('div');
  settingsArea.className = 'sondeur-general-settings';
  settingsArea.hidden = true;

  settingsButton.textContent = 'Réglages détaillés';
  const playControl = panel.querySelector('#sondeurPlay');
  settingsPanel.append(replayButton,playControl);
  // Only link status and nautical depth thresholds are public. Keep the
  // other controls together, with their original ids, for the future
  // authenticated owner settings. There is deliberately no public opener.
  const reservedSettings = document.createElement('div');
  reservedSettings.id = 'sondeurReservedSettings';
  reservedSettings.hidden = true;
  reservedSettings.setAttribute('inert','');
  const publicIds = new Set(['sonarPhoneStatus','sonarDualWifi','sondeurDemoExplicit','sondeurCaution','sondeurDraft','sondeurAlert','sondeurFrontView']);
  for (const element of [...settingsPanel.children]) {
    const control = element.matches('label') ? element.querySelector('input,select') : element;
    const publicHeading = element.matches('h3') &&
      ['Liaison SonarPhone SP200A','Profondeur et seuils'].includes(element.textContent);
    if (!publicHeading && !element.matches('p') && !publicIds.has(control?.id)) reservedSettings.append(element);
  }
  settingsPanel.append(reservedSettings);
  // These two obsolete shortcuts must never start acquisition or demo.
  for (const id of ['sonarPhoneConnect','sondeurDemoStart']) {
    const control=reservedSettings.querySelector('#'+id);
    control.hidden=true;control.disabled=true;
  }
  settingsArea.append(settingsButton,settingsPanel);
  panel.append(settingsArea);
  const get = id => panel.querySelector('#' + id) || settingsArea.querySelector('#' + id) || document.getElementById(id);
  const collapseSettings = () => { settingsPanel.hidden = true;settingsButton.setAttribute('aria-expanded','false'); };
  const closeGeneralSettings = () => {
    const owner=settingsArea.closest('dialog');
    if(owner?.open)owner.close();
  };
  window.nauticMountSondeurSettings = host => {
    if(!host)return;
    collapseSettings();host.replaceChildren(settingsArea);settingsArea.hidden=false;
    const owner=host.closest('dialog');
    owner?.addEventListener('close',()=>{collapseSettings();settingsArea.hidden=true;panel.append(settingsArea);},{once:true});
  };
  const waterTemperature=get('sondeurTemperature'),weatherCard=document.getElementById('weatherCard');
  if(weatherCard)weatherCard.append(waterTemperature);
  waterTemperature.hidden=true;
  let waterTemperatureRaw=null;
  // Avoid replacing the text node when the displayed value is unchanged.
  function setText(node,value){if(node.textContent!==value)node.textContent=value;}
  function showWaterTemperature(){
    const lang=window.NauticCatalog?.language()||'fr',units=window.NauticUnits;
    const value=Number.isFinite(waterTemperatureRaw)?(units?.value(waterTemperatureRaw,'°C')??waterTemperatureRaw):null;
    const unit=units?.unit('°C')||'°C';
    setText(waterTemperature,(value===null?'—':value.toLocaleString({fr:'fr-FR',en:'en-GB',nl:'nl-NL'}[lang]||'fr-FR',{maximumFractionDigits:1}))+' '+unit);
  }
  const depthOutput=get('sondeurDepth');depthOutput.hidden=true;
  // Keep the depth in its own overlay, not in the collapsible menu.
  panel.append(depthOutput);
  // Legacy callers may close the settings, but there is no chart submenu anymore.
  window.nauticSondeurMenu=value=>{if(value===false)collapseSettings();return false;};
  toolbar.hidden=true;
  const extension = panel.querySelector('.sondeur-extension');
  const bars = panel.querySelector('.sondeur-bars');
  const relief = panel.querySelector('.sondeur-relief');
  const reliefContext = relief.getContext('2d');
  const demo = get('sondeurDemo');
  const playButton = get('sondeurPlay');
  const reading = panel.querySelector('.sondeur-reading');
  const wave = (mean, amplitude) => Array.from({length: 100}, (_, i) =>
    Math.round((mean + amplitude * Math.sin(i * Math.PI / 50)) * 100) / 100);
  const samples = window.NauticSounderArchive?.demoSamples?.() || [
    ...wave(2.30, 0.80), ...wave(1.55, 0.20),
    ...wave(2.10, 0.65), ...wave(1.65, 0.30)
  ];
  const plot = panel.querySelector('.sondeur-plot');
  for (const index of [18, 19, 72, 138, 139, 140, 267, 356]) samples[index] = null;
  const marks = panel.querySelector('.sondeur-depth-marks');
  const auto = get('sondeurAuto');
  const settingsKey = 'nautic-sondeur-settings';
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(settingsKey)) || {}; } catch (_) {}
  const clamp = (value, min, max, fallback) => Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
  const inputs = {
    alpha: get('sondeurAlpha'),
    max: get('sondeurMax'),
    alert: get('sondeurAlert'),
    caution: get('sondeurCaution'),
    draft: get('sondeurDraft'),
    axis: get('sondeurAxis'),
    period: get('sondeurPeriod'),
    width: get('sondeurWidth')
  };
  // The graph is a CheersBoat presentation, not an individual preference.
  // Ignore previous visual customisations while preserving nautical thresholds,
  // source choice and physical SP200A configuration.
  const visualProfile=Object.freeze({
    alpha:64,max:3,axis:88,width:2,barColor:'black',hullOutline:false,
    bottomDetail:true,scene:'none',mapWaves:'none',sunRays:false,shimmer:false,
    demo:'bars',wideMarks:true,waterSpace:190,waveColor:'graphite',waveThickness:185
  });
  const caution = clamp(saved.caution, 0.1, 30, 2);
  const settings = {
    alpha: visualProfile.alpha,
    max: visualProfile.max,
    alert: clamp(saved.critical ?? saved.alert ?? 1.80, 0.1, caution, Math.min(1.80, caution)),
    caution,
    axis: visualProfile.axis,
    period: clamp(saved.period, 0.1, 60, 0.5),
    tempoMode: saved.tempoMode === 'manual' ? 'manual' : 'auto',
    draft: clamp(saved.draft === 1.35 && !saved.draftUpdated ? 1.50 : saved.draft, 0.1, 30, 1.50),
    draftUpdated: true,
    width: visualProfile.width,
    auto: saved.auto === true,
    frontView: saved.frontView === 'front' ? 'front' : 'bars'
  };
  for (const [key, input] of Object.entries(inputs)) input.value = settings[key];

  auto.checked = settings.auto;
  // A single automatic choice on opening; a previously saved demo choice is ignored.
  window.nauticSondeurSourceMode=()=>quietDemo?'demo':'live';
  let sonarEnabled = !document.getElementById('app')?.classList.contains('hide-sondeurToggle');
  let manualPlot = false, dailyPlot = false, plotOrientation = null;
  let sonarRequested = false, currentReading = null;
  window.nauticSondeurRunning = () => sonarRequested;
  let autoSuppressed = false;
  const history = [];
  const historyLimit = 2048;
  const recordingsKey = 'nautic-sondeur-recordings';
  const oneHour = 3600000;
  let recordings = [];
  try {
    recordings = JSON.parse(localStorage.getItem(recordingsKey)) || [];
    recordings = recordings.filter(entry => Number.isFinite(entry?.time) && (Number.isFinite(entry.depth) || (entry.missing && entry.depth === null)) && entry.time >= Date.now() - oneHour);
  } catch (_) { recordings = []; }
  let lastSave = 0, saveTask = null, saveIdle = false;
  let alertRecorded = false;
  let simulatedAlertCount = 0, quietDemo=false;
  let initialProbe=null,dualWifiWaiting=false,connectionNotice='';
  const dualButton=get('sonarDualWifi');
  dualButton.hidden=typeof window.NauticAndroid?.openSonarDualWifi!=='function';
  dualButton.onclick=()=>{if(quietDemo)stopSondeCompletely();dualWifiWaiting=true;window.NauticAndroid?.openSonarDualWifi?.();};
  get('sondeurWifiHelp').onclick=()=>{dualButton.onclick();};
  get('sondeurDemoExplicit').onclick=()=>{closeGeneralSettings();if(quietDemo)stopSondeCompletely();else if(sonarEnabled&&!dualWifiWaiting)startQuietDemo();};
  window.nauticSonarDualWifiResult=state=>{
    if(state==='PENDING'){dualWifiWaiting=true;manualPlot=true;connectionNotice='Connexion Android au Wi-Fi SonarPhone…';refreshView();return;}
    const waiting=dualWifiWaiting;dualWifiWaiting=false;
    if(state==='CONNECTED'){
      if(quietDemo)stopSondeCompletely();
      if(waiting||!sonarRequested){manualPlot=true;plotOrientation='horizontal';connectionNotice='';openAutomaticSonde();}
      return;
    }
    if(state==='DISCONNECTED'||state==='OFF'){stopSondeCompletely();return;}
    if(state==='CANCEL'){if(waiting&&!sonarRequested){connectionNotice='';manualPlot=false;refreshView();}return;}
    const reasons={UNSUPPORTED:'Double Wi-Fi non pris en charge par Android',PRIMARY_REQUIRED:'Connecter le point d’accès Wi-Fi',PERMISSION:'Autoriser la localisation précise',LOCATION_OFF:'Activer la localisation Android',ADDRESS_MISSING:'Wi-Fi sondeur sans adresse IP compatible',TIMEOUT:'Android n’a pas confirmé le second Wi-Fi',PRIMARY_LOST:'Le point d’accès a été déconnecté',LOST:'Second Wi-Fi perdu',INVALID:'Nom ou mot de passe Wi-Fi invalide',FAILED:'Connexion Wi-Fi refusée ou indisponible'};
    if(waiting||sonarRequested){cancelInitialProbe();connectionNotice=reasons[state]||'Connexion Wi-Fi non établie';manualPlot=true;refreshView();}
  };
  function cancelInitialProbe(){if(initialProbe!==null){clearTimeout(initialProbe);initialProbe=null;}}
  function nativeRecognizedSonde(){
    try{return window.NauticAndroid?.sonarPhoneResponseRecognized?.()===true;}catch(_){return false;}
  }
  function finishUnansweredProbe(){
    // Native recognition can precede the WebView event; never replace it with a demo.
    if(nativeRecognizedSonde()){cancelInitialProbe();connectionNotice='';refreshView();return;}
    if(initialProbe===null)return;cancelInitialProbe();connectionNotice='Sondeur non détecté · recherche en cours';refreshView();
  }
  function openAutomaticSonde(){
    connectionNotice='';
    if(!window.NauticAndroid?.sonarPhoneConnect){connectionNotice='Sondeur disponible dans l’application Android';refreshView();return;}
    // Without a compatible network the SP200A adapter cannot reach a sensor.
    // Do not wait for UDP retries. An unknown network state still gets discovery.
    let wifiAvailable=true;
    try{wifiAvailable=window.NauticAndroid.sonarPhoneWifiAvailable?.()!==false;}catch(_){}
    // Try the existing Wi-Fi first: a shared hotspot can route to the sonde.
    // The local-only secondary connection remains available from Wi-Fi help.
    if(!wifiAvailable&&window.NauticAndroid?.sonarDualWifiShouldOffer?.()===true){
      dualWifiWaiting=true;window.NauticAndroid.openSonarDualWifi();return;
    }
    if(!wifiAvailable){connectionNotice=window.NauticAndroid?.sonarDualWifiSupported?.()===false?'Double Wi-Fi non pris en charge · connecter le Wi-Fi SonarPhone':sonarLabels.WIFI;sonarStatus.textContent=connectionNotice;refreshView();return;}
    initialProbe=setTimeout(finishUnansweredProbe,10000);connectionNotice=sonarLabels.SEARCH;
    sonarStatus.textContent=sonarLabels.SEARCH;
    connectSonar(true);
  }

  function alertPosition(simulated) {
    const fix = typeof latest === 'undefined' ? null : latest;
    if (!Number.isFinite(fix?.lat) || !Number.isFinite(fix.lon)) return null;
    if (!simulated) {
      return {lat: fix.lat, lon: fix.lon};
    }
    const index = simulatedAlertCount++;
    const distance = [150, 500, 1500, 3500][index % 4];
    const angle = index * 1.4;
    return {
      lat: Math.max(-90, Math.min(90, fix.lat + Math.cos(angle) * distance / 111320)),
      lon: ((fix.lon + Math.sin(angle) * distance / (111320 * Math.max(0.01, Math.cos(fix.lat * Math.PI / 180))) + 540) % 360) - 180
    };
  }

  const alertsKey = 'nautic-sondeur-map-alerts';
  let savedAlerts = [];
  try {
    const saved = JSON.parse(localStorage.getItem(alertsKey));
    if (Array.isArray(saved)) savedAlerts = saved.filter(entry => entry?.gps && !entry.simulated);
  } catch (_) {}
  const alerts = new Map(savedAlerts.map(entry => [entry.time, entry]));
  for (const entry of recordings) {
    if (entry.gps && !entry.simulated) alerts.set(entry.time, entry);
  }

  function saveAlerts() {
    try { localStorage.setItem(alertsKey, JSON.stringify([...alerts.values()])); } catch (_) {}
  }
  saveAlerts();

  const isDraftAlert = depth => Number.isFinite(depth) && depth <= settings.draft;
  window.nauticSondeurAlertPoints = () => [
    ...alerts.values(),
    ...recordings.filter(entry => entry.simulated && entry.gps && entry.time >= Date.now() - oneHour)
  ].filter(entry => !entry.missing && isDraftAlert(entry.depth));

  const testEmail = get('sondeurTestEmail');
  const testEmailKey = 'nautic-sondeur-test-email';
  try { testEmail.value = localStorage.getItem(testEmailKey) || ''; } catch (_) {}
  testEmail.addEventListener('input', () => {
    if (testEmail.validity.valid) {
      try { localStorage.setItem(testEmailKey, testEmail.value); } catch (_) {}
    }
  });

  window.nauticShowSondeurAlerts = () => {
    modal('Alertes du sondeur', '<button type="button" id="sondeurResetAlerts">Remettre les points à zéro</button><div id="sondeurSavedAlerts"></div><button type="button" id="sondeurAlertBack">Retour au journal</button>');
    document.getElementById('sondeurAlertBack').onclick=()=>window.nauticOpenLogbook?.();
    const reset = document.getElementById('sondeurResetAlerts');
    reset.onclick = () => {
      if (!window.confirm((window.NauticUI?.translate||String)('Supprimer tous les points d’alerte enregistrés sur la carte ?'))) return;
      alerts.clear();
      for (const entry of recordings) if(!entry.simulated) delete entry.gps;
      for (const entry of replay?.entries || []) if(!entry.simulated) delete entry.gps;
      get('sondeurReplayGps').hidden = true;
      saveAlerts();
      persistRecordings();
      list.textContent = 'Aucune alerte localisée.';
      reset.disabled = true;
    };
    const list = document.getElementById('sondeurSavedAlerts');
    const entries = window.nauticSondeurAlertPoints().filter(entry=>!entry.simulated).sort((a, b) => b.time - a.time);
    reset.disabled = !entries.length;
    if (!entries.length) list.textContent = 'Aucune alerte localisée.';
    for (const entry of entries) {
      const row = document.createElement('p');
      const focus = document.createElement('button');
      focus.type = 'button';
      const date = new Date(entry.time).toLocaleString('fr-FR');
      const depth = format.format(entry.depth) + ' m';
      focus.textContent = (entry.simulated ? '◇ ' : '! ') + date + ' · ' + depth;
      const revealMap = () => {
        document.getElementById('dialog').close();
        get('sondeurSettings').hidden = true;
        get('sondeurOptions').setAttribute('aria-expanded', 'false');
        endReplay();
        manualPlot = false;
        autoSuppressed = true;
        refreshView();
      };
      focus.onclick = () => { revealMap(); window.nauticFocusSondeurAlert?.(entry.gps); };
      row.append(focus);
      const recipient = entry.simulated ? (testEmail.validity.valid ? testEmail.value.trim() : '') : 'uti.valdeloireseine@vnf.fr';
      if (recipient) {
        const mail = document.createElement('a');
        mail.textContent = entry.simulated ? 'Préparer le courriel de test' : 'Préparer le courriel VNF';
        const subject = (entry.simulated ? '[TEST] ' : '') + 'Signalement à vérifier — haut-fond ou anomalie de profondeur';
        const coordinates = entry.gps.lat.toFixed(6) + ',' + entry.gps.lon.toFixed(6);
        const mapLink = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(coordinates);
        const attachMap = Boolean(window.NauticAndroid?.composeSondeurMail);
        if (attachMap) mail.textContent += ' avec carte (5 km)';
        mail.href = 'mailto:' + recipient;
        let preparing = false;
        mail.onclick = async event => {
          event.preventDefault();
          if (preparing) return;
          preparing = true;
          let commune = '[à préciser]';
          let boat = {};
          try {
            const key = 'nautic-extensions';
            boat = JSON.parse(window.NauticAndroid?.readSetting?.(key) || localStorage.getItem(key) || '{}') || {};
          } catch (_) {}
          if (!entry.simulated) {
            const controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(), 3000);
            try {
              const {lat, lon} = entry.gps;
              const response = await fetch('https://geo.api.gouv.fr/communes?lat=' + lat + '&lon=' + lon + '&fields=nom', {signal: controller.signal});
              if (response.ok) {
                const communes = await response.json();
                if (communes.length === 1 && communes[0].nom) commune = communes[0].nom;
              }
            } catch (_) {
              // Keep the editable commune field if the lookup is unavailable.
            } finally {
              clearTimeout(timeout);
            }
          }
          const body = [
            'Bonjour,', '',
            ...(entry.simulated ? ['Simulation CheersBoat — position et profondeur fictives.', ''] : []),
            'Je vous signale une faible profondeur relevée au sondeur, susceptible d’indiquer un haut-fond ou une anomalie.',
            'Voie d’eau : [à préciser]',
            'Commune : ' + commune,
            'PK : [à confirmer]',
            'Date et heure locales : ' + date,
            'Position GPS du bateau au relevé : ' + coordinates,
            mapLink,
            'Profondeur affichée par le sondeur : ' + depth, '',
            'Pouvez-vous vérifier ce point et m’indiquer la suite donnée ?', '', 'Cordialement,',
            'Bateau : ' + (boat.boatName?.trim() || '[à préciser]'),
            'Téléphone : ' + (boat.contactPhone?.trim() || '[à préciser]')
          ].join('\r\n');
          const mailto = 'mailto:' + recipient + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
          let restoreMap;
          try {
            if (!attachMap) {
              window.location.href = mailto;
              return;
            }
            revealMap();
            restoreMap = await window.nauticCaptureSondeurMap(entry.gps);
            const bounds = map.getBoundingClientRect();
            window.nauticSondeurCaptureDone = restoreMap;
            window.NauticAndroid.composeSondeurMail(recipient, subject, body, bounds.left, bounds.top, bounds.width, bounds.height, window.devicePixelRatio);
          } catch (_) {
            restoreMap?.();
            window.location.href = mailto;
          } finally {
            preparing = false;
          }
        };
        row.append(' ', mail);
      } else {
        row.append(' · Renseigne le courriel de test dans les paramètres du sondeur.');
      }
      list.append(row);
    }
  };
  let replay = null;
  let replayTimer = null;
  const replayBar = panel.querySelector('.sondeur-replay');
  function layoutMenus(){
    map.style.setProperty('--sondeur-menu-stack-height',((toolbar.hidden?0:toolbar.offsetHeight)+(replayBar.hidden?0:replayBar.offsetHeight))+'px');
  }
  if(typeof ResizeObserver==='function'){
    const observer=new ResizeObserver(layoutMenus);observer.observe(toolbar);observer.observe(replayBar);
  }
  layoutMenus();
  for (const controls of [toolbar,replayBar,get('sondeurSettings')]) {
    for (const type of ['pointerdown','pointermove','pointerup','click','dblclick','contextmenu'])
      controls.addEventListener(type,event=>event.stopPropagation());
  }

  function persistRecordings() {
    if (saveTask !== null) {if (saveIdle) window.cancelIdleCallback?.(saveTask);else clearTimeout(saveTask);saveTask = null;}
    try { localStorage.setItem(recordingsKey, JSON.stringify(recordings)); } catch (_) {}
    lastSave = Date.now();
  }

  function scheduleRecordingsSave() {
    if (saveTask !== null) return;
    const save = () => {saveTask = null;persistRecordings();};
    saveIdle = typeof window.requestIdleCallback === 'function';
    saveTask = saveIdle ? window.requestIdleCallback(save,{timeout:5000}) : setTimeout(save,1000);
  }
  function record(depth, asperity, receivedTime, absent = false) {
    const time = Number.isFinite(receivedTime) ? receivedTime : Date.now();
    while (recordings.length && recordings[0].time < time - oneHour) recordings.shift();
    const simulated = !get('sondeurTitle').dataset.live;
    const missing = depth === null;
    const previous = missing ? (quietDemo||dailyPlot&&!sonarRequested ? history : recordings).findLast(entry => entry.simulated === simulated && !entry.missing && Number.isFinite(entry.depth)) : null;
    const heldDepth = missing ? previous?.depth ?? (!simulated ? lastDisplayedDepth : null) : null;
    const entry = {time, depth: missing ? (absent ? heldDepth : null) : depth, simulated, missing, absent};
    if (missing && Number.isFinite(heldDepth)) entry.heldDepth = heldDepth;
    if (asperity) entry.asperity = asperity;
    // Explicit demonstration is transient and never enters the navigation log.
    if (quietDemo||dailyPlot&&!sonarRequested) return entry;
    if (!missing) {
      if (!isDraftAlert(depth)) alertRecorded = false;
      else if (!alertRecorded) {
        const gps = simulated&&quietDemo?null:alertPosition(simulated);
        if (gps) {
          entry.gps = gps;
          if (!simulated) {
            alerts.set(entry.time, entry);
            saveAlerts();
          }
          alertRecorded = true;
        }
      }
    }
    if (!simulated) window.NauticSounderArchive?.record({...entry,caution:settings.caution,alert:settings.alert},window.nauticSounderRouteContext);
    recordings.push(entry);
    if (entry.gps || time - lastSave >= 5000) scheduleRecordingsSave();
    return entry;
  }

  function renderReplay() {
    const entry = replay.entries[replay.index];
    history.splice(0, history.length, ...replay.entries.slice(Math.max(0, replay.index - historyLimit + 1), replay.index + 1));
    get('sondeurReplayGps').hidden = !entry.gps;
    get('sondeurReplayTime').textContent = new Date(entry.time).toLocaleTimeString('fr-FR') + (entry.simulated ? ' · ◇' : '') + (entry.missing ? ' · sans écho' : '');
    refreshView();
  }

  function stopReplayPlayback() {
    clearTimeout(replayTimer);
    replayTimer = null;
    get('sondeurReplayPlay').textContent = '▶';
    get('sondeurReplayPlay').setAttribute('aria-label', 'Lire les relevés');
    get('sondeurBack').setAttribute('aria-pressed', 'false');
  }

  function replayInDirection(direction) {
    if (!replay) return;
    stopReplayPlayback();
    get('sondeurReplayPlay').textContent = '⏸';
    get('sondeurReplayPlay').setAttribute('aria-label', 'Mettre la relecture en pause');
    get('sondeurBack').setAttribute('aria-pressed', String(direction < 0));
    function step() {
      const index = replay.index + direction;
      if (index < 0 || index >= replay.entries.length) {
        stopReplayPlayback();
        return;
      }
      const current = replay.entries[replay.index];
      const upcoming = replay.entries[index];
      const interval = Math.max(100, Math.min(1000, Math.abs(upcoming.time - current.time)));
      const nearAlert = [current, upcoming].some(entry => Number.isFinite(entry.depth) && entry.depth < settings.alert);
      replayTimer = setTimeout(() => {
        replay.index = index;
        renderReplay();
        step();
      }, direction < 0 && !nearAlert ? Math.max(20, interval / 20) : interval);
    }
    step();
  }

  function endReplay() {
    if (!replay) return;
    stopReplayPlayback();
    const restored = [];
    const cutoff = Date.now() - oneHour, simulated = !get('sondeurTitle').dataset.live;
    for (let i=recordings.length-1;i>=0 && restored.length<historyLimit;i--) {
      const entry=recordings[i];if(entry.time<cutoff)break;
      if(entry.simulated===simulated)restored.push(entry);
    }
    restored.reverse();
    history.splice(0, history.length, ...restored.slice(-historyLimit));
    manualPlot = replay.manualPlot;
    replay = null;
    replayBar.hidden = true;
    refreshView();
  }

  replayButton.onclick = () => {
    closeGeneralSettings();
    window.nauticSondeurMenu(false);
    if (quietDemo) stopSondeCompletely();
    if (replay) { endReplay(); return; }
    if (!replayBar.hidden) {replayBar.hidden=true;return;}
    const available = recordings.filter(entry => entry.time >= Date.now() - oneHour);
    if (!available.length) {
      replayBar.hidden = false;
      get('sondeurReplayTime').textContent = 'Aucun relevé';
      return;
    }
    stop(true); // The first paint must not wait for a full localStorage serialization.
    const entries = available;
    replay = {entries, index: entries.length - 1, manualPlot};
    replayBar.hidden = false;
    manualPlot = true;
    renderReplay();
  };
  get('sondeurReplayGps').onclick = () => {
    const gps = replay?.entries[replay.index]?.gps;
    if (!gps) return;
    endReplay();
    manualPlot = false;
    autoSuppressed = true;
    refreshView();
    window.nauticFocusSondeurAlert?.(gps);
  };
  get('sondeurBack').onclick = () => replayInDirection(-1);
  get('sondeurReplayPlay').onclick = () => {
    if (!replay) return;
    if (replayTimer !== null) { stopReplayPlayback(); return; }
    if (replay.index === replay.entries.length - 1) {
      replay.index = 0;
      renderReplay();
    }
    replayInDirection(1);
  };
  get('sondeurReplayClose').onclick = () => {
    replayBar.hidden = true; // Hide immediately, before rebuilding the bounded live history.
    endReplay();
    replayBar.hidden = true;
  };
  window.addEventListener('pagehide', persistRecordings);
  let next = 0;
  let timer = null;
  let lastDisplayedDepth = null;
  const format = new Intl.NumberFormat('fr-FR', {minimumFractionDigits: 2, maximumFractionDigits: 2});

  const cautionSound = new Audio('prudencefond2.mp3');
  const alertSound = new Audio('alertefond.mp3');
  let activeThresholdSound = null;
  for (const sound of [cautionSound, alertSound]) {
    sound.preload = 'auto';
    sound.loop = false;
    const release = () => { if (activeThresholdSound === sound) activeThresholdSound = null; };
    sound.addEventListener('ended', release);
    sound.addEventListener('error', release);
  }

  function updateSound(depth) {
    // The explicitly launched fictitious demonstration may audition threshold sounds.
    // quietDemo still excludes every simulated reading from saved/navigation alerts.
    if (document.hidden || depth === undefined || dailyPlot&&!sonarRequested) {
      for (const sound of [cautionSound, alertSound]) { sound.pause(); sound.currentTime = 0; }
      activeThresholdSound = null;
      return;
    }
    // One complete sound at a time, including while play() is pending.
    if (activeThresholdSound || !Number.isFinite(depth)) return;
    const sound = depth < settings.alert ? alertSound : depth < settings.caution ? cautionSound : null;
    if (!sound) return;
    activeThresholdSound = sound;
    sound.currentTime = 0;
    sound.play().catch(() => { if (activeThresholdSound === sound) activeThresholdSound = null; });
  }

  const waveColors = {
    graphite: [156, 156, 156], pearl: [231, 228, 217], blue: [91, 153, 232],
    turquoise: [76, 195, 192], green: [113, 185, 111], purple: [169, 125, 214]
  };

  function drawRelief() {
    const width = relief.clientWidth;
    const height = relief.clientHeight;
    if (!width || !height || !reliefContext) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const pixelsWide = Math.round(width * ratio);
    const pixelsHigh = Math.round(height * ratio);
    if (relief.width !== pixelsWide) relief.width = pixelsWide;
    if (relief.height !== pixelsHigh) relief.height = pixelsHigh;
    const ctx = reliefContext;
    ctx.setTransform(pixelsWide / width, 0, 0, pixelsHigh / height, 0, 0);
    ctx.clearRect(0, 0, width, height);

    // Project the longitudinal position and the measured vertical depth separately.
    const rows = 22;
    const center = width / 2;
    const maxDepth = settings.max;
    const waterSpace = .12 * settings.waterSpace / 100;
    const verticalScale = (1 - waterSpace) / .88;
    const project = (age, depth) => {
      const scale = .48 + .52 * age;
      return height * (waterSpace + verticalScale * (.48 * age + .38 * scale * Math.min(depth / maxDepth, 1)));
    };
    const base = waveColors[settings.waveColor];
    const withBrightness = (color, target) => {
      const brightness = color[0] * .2126 + color[1] * .7152 + color[2] * .0722;
      const limit = brightness < target ? 255 : 0;
      const amount = (target - brightness) / (limit - brightness);
      return color.map(channel => Math.round(channel + (limit - channel) * amount));
    };
    const waveColor = withBrightness(base, 145);
    const normalCrest = withBrightness(base, 218);
    const visible = history.slice(-rows);
    visible.forEach((entry, index) => {
      const {missing, time, asperity, simulated} = entry;
      const depth = missing ? entry.heldDepth ?? entry.depth : entry.depth;
      if (!Number.isFinite(depth)) return;
      const live = !simulated && !replay;
      const age = live
        ? index === visible.length - 1 ? 0 : ((visible.at(-1).time - time) / displayPeriod() - (1 - reliefProgress)) / (rows - 1)
        : (visible.length - 1 - index) / (rows - 1);
      if (age < 0 || age > 1) return;
      const previous = visible[index - 1];
      const shownDepth = live && settings.liveSmooth && index === visible.length - 1 && previous && !previous.missing
        ? previous.depth + (depth - previous.depth) * reliefProgress : depth;
      const half = width * .53;
      const y = project(age, shownDepth);
      const bend = height * (.013 + .018 * age);
      const thickness = height * (.009 + .012 * age) * settings.waveThickness / 100;
      const shade = (.52 + .48 * age) * (missing ? (entry.absent ? .25 : .55) : 1);
      const fade = color => {
        const gradient = ctx.createLinearGradient(0, 0, width, 0);
        for (const [stop, opacity] of [[0, .16], [.24, 1], [.76, 1], [1, .16]]) {
          gradient.addColorStop(stop, 'rgba(' + color.join(',') + ',' + opacity * shade + ')');
        }
        return gradient;
      };

      // The depth is measured at the center. Crosswise variations are fictitious.
      const phase = (time % 20000) / 20000 * Math.PI * 2;
      const profile = Array.from({length: 33}, (_, point) => {
        const lateral = point / 16 - 1;
        const rise = Math.sin(lateral * 4.7 + phase) - Math.sin(phase);
        const dip = Math.sin(lateral * 8.3 - phase) + Math.sin(phase);
        const offset = simulated ? (.24 * rise + .12 * dip) * (1 - lateral ** 4) : 0;
        const spike = simulated && asperity ? .9 * Math.max(0, 1 - Math.abs(lateral - asperity) / .19) : 0;
        const crossDepth = Math.max(0, shownDepth + offset - spike);
        return {
          depth: crossDepth,
          x: center + half * lateral,
          y: y + project(age, crossDepth) - project(age, shownDepth) + bend * lateral ** 2
        };
      });
      ctx.beginPath();
      ctx.moveTo(profile[0].x, profile[0].y);
      for (const point of profile.slice(1)) ctx.lineTo(point.x, point.y);
      for (let i = profile.length - 1; i >= 0; i--) {
        ctx.lineTo(profile[i].x, profile[i].y + thickness);
      }
      ctx.closePath();
      ctx.fillStyle = fade(waveColor);
      ctx.fill();

      const crestColors = [
        normalCrest,
        [255, 176, 62],
        [255, 82, 103]
      ].map(fade);
      const level = depth => depth < settings.alert ? 2 : depth < settings.caution ? 1 : 0;
      ctx.lineWidth = Math.max(1, thickness * .22);
      ctx.lineCap = 'round';
      const crests = crestColors.map(() => new Path2D());
      for (let i = 1; i < profile.length; i++) {
        const from = profile[i - 1];
        const to = profile[i];
        const stops = [0, 1];
        for (const threshold of [settings.alert, settings.caution]) {
          const crossing = (threshold - from.depth) / (to.depth - from.depth);
          if (crossing > 0 && crossing < 1) stops.push(crossing);
        }
        stops.sort((a, b) => a - b);
        for (let j = 1; j < stops.length; j++) {
          const start = stops[j - 1];
          const end = stops[j];
          const depth = from.depth + (to.depth - from.depth) * (start + end) / 2;
          const crest = crests[level(depth)];
          crest.moveTo(from.x + (to.x - from.x) * start, from.y + (to.y - from.y) * start);
          crest.lineTo(from.x + (to.x - from.x) * end, from.y + (to.y - from.y) * end);
        }
      }
      crests.forEach((crest, index) => {
        ctx.strokeStyle = crestColors[index];
        ctx.stroke(crest);
      });
    });

    const marksByRow = new Map();
    for (const [depth, color] of [
      [settings.caution, '#ffb03e'],
      [settings.alert, '#ff5267'],
      [settings.draft, '#70d7dc']
    ]) {
      if (depth > maxDepth) continue;
      const row = Math.round(project(0, depth));
      if (!marksByRow.has(row)) marksByRow.set(row, []);
      marksByRow.get(row).push(color);
    }
    const length = settings.wideMarks ? width : width * .15;
    const left = (width - length) / 2;
    for (const [row, colors] of marksByRow) {
      const segment = colors.length === 1 ? length : Math.min(6, length / colors.length);
      for (let offset = 0, index = 0; offset < length; offset += segment, index++) {
        ctx.fillStyle = colors[index % colors.length];
        ctx.fillRect(left + offset, row, Math.min(segment, length - offset), 2);
      }
    }
  }

  // One measured depth at the centre, with a lightly curved visual surface.
  // The sign of the curvature follows changes in depth, never a lateral echo.
  function frontWaveGeometry(depth, previous, max, width, height, phase=0) {
    if (!Number.isFinite(depth) || depth < 0 || depth > max || !(max > 0) || !(width>0)) return null;
    const y = height * depth / max;
    const delta = Number.isFinite(previous) ? depth - previous : 0;
    const limit = Math.min(height * .09, y, height - y);
    const bend = Math.max(-limit*.65, Math.min(limit*.65, delta / max * height * .40));
    // Broad, smooth visual undulations, anchored exactly at the real
    // sample. Their amplitude vanishes near the measurement bounds.
    const amplitude=limit*.28;
    const surface=x=>{
      const t=(x-width/2)/(width/2);
      return y-bend*t*t+amplitude*(Math.sin(Math.PI*t+phase)-Math.sin(phase))*.5;
    };
    return {y,bend,width,height,surface};
  }
  // Independent decorative events at irregular positions. The tiny cells
  // are only a stable random seed, not visible spacing or a zone pattern.
  function frontDecor(travel) {
    const hash=n=>{let v=n|0;v=Math.imul(v^(v>>>16),0x45d9f3b);v=Math.imul(v^(v>>>16),0x45d9f3b);return ((v^(v>>>16))>>>0)/4294967296;};
    const cell=.75,range=60,first=Math.floor((travel-range)/cell)-1,last=Math.floor(travel/cell)+1,out=[];
    for(let i=first;i<=last;i++){
      const key=i*101+1837;
      if(hash(key)>.12)continue;
      const age=(travel-(i+hash(key+17))*cell)/range;
      if(age<0||age>1)continue;
      out.push({age,lane:(hash(key+31)-.5)*.88,size:.55+hash(key+49),plant:hash(key+67)>.47,shape:hash(key+83),fade:Math.min(1,age*12,(1-age)*12)});
    }
    return out;
  }
  let frontFix=null, frontDistance=0, frontFrame=null, frontLast=0,frontMotion=null;
  function frontAt(now){
    if(!frontMotion)return null;
    const t=Math.max(0,Math.min(1,(now-frontMotion.start)/Math.max(1,frontMotion.duration))),ease=t*t*(3-2*t);
    return {depth:frontMotion.from+(frontMotion.to-frontMotion.from)*ease,delta:frontMotion.fromDelta+(frontMotion.toDelta-frontMotion.fromDelta)*ease};
  }
  function frontMoving(){return !!(frontMotion&&performance.now()<frontMotion.start+frontMotion.duration);}
  function frontTarget(depth,delta){
    const now=performance.now(),prior=frontAt(now);
    if(frontMotion?.to===depth&&frontMotion?.toDelta===delta)return prior;
    // A lower, newly dangerous reading must not be delayed by a visual transition.
    const danger=prior&&((depth<settings.alert&&prior.depth>=settings.alert)||(depth<settings.caution&&prior.depth>=settings.caution));
    const duration=!prior||replay||danger||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?0:180;
    frontMotion={from:duration?prior.depth:depth,to:depth,fromDelta:duration?prior.delta:delta,toDelta:delta,start:now,duration};
    return duration?prior:{depth,delta};
  }
  const frontCaption=panel.querySelector('.sondeur-front-caption');
  const frontMode=()=>quietDemo||plotOrientation==='front'||(plotOrientation===null&&settings.frontView==='front');
  function frontSpeed() {
    if ((currentReading||history.at(-1))?.missing||replay || document.hidden || window.nauticFlightPriority) return 0;
    if (quietDemo) return timer !== null ? 1.4 * settings.simulationRate : 0;
    return frontFix && Date.now()-frontFix.t<10000 && frontFix.acc<=35 && Number.isFinite(frontFix.speed) && frontFix.speed>=.15
      ? Math.min(20,frontFix.speed) : 0;
  }
  window.addEventListener('nauticgpsfix',event=>{frontFix=event.detail; if(frontMode()&&!plot.hidden) scheduleFront();});
  function stopFront(){if(frontFrame!==null)cancelAnimationFrame(frontFrame);frontFrame=null;frontLast=0;}
  function scheduleFront(){
    if(frontFrame!==null||!frontMode()||plot.hidden||document.hidden||(!frontSpeed()&&!frontMoving())||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
    frontLast=performance.now();
    const tick=now=>{
      frontFrame=null;
      if(!frontMode()||plot.hidden||document.hidden||(!frontSpeed()&&!frontMotion)){frontLast=0;return;}
      if(now-frontLast>=32||!frontMoving()){frontDistance+=frontSpeed()*Math.min(.25,(now-frontLast)/1000);frontLast=now;drawFront();}
      if(frontSpeed()||frontMoving())frontFrame=requestAnimationFrame(tick);else frontLast=0;
    };
    frontFrame=requestAnimationFrame(tick);
  }
  function drawFront(){
    const w=relief.clientWidth,h=relief.clientHeight,ctx=reliefContext;
    if(!w||!h||!ctx)return;
    const ratio=Math.min(window.devicePixelRatio||1,2),pw=Math.round(w*ratio),ph=Math.round(h*ratio);
    if(relief.width!==pw)relief.width=pw;if(relief.height!==ph)relief.height=ph;
    ctx.setTransform(pw/w,0,0,ph/h,0,0);ctx.clearRect(0,0,w,h);
    const entry=replay?history.at(-1):currentReading||history.at(-1);
    const missing=entry?.missing===true;
    const depth=missing?(entry.heldDepth??entry.depth):entry?.depth;
    const caption=missing?'Dernier fond connu · décor simulé':'Décor simulé';setText(frontCaption,window.NauticCatalog?.uiText(caption)||caption);
    if(!Number.isFinite(depth)){frontMotion=null;return;}
    // During a gap retain the last real measurement, explicitly labelled;
    // do not synthesize a fresh measurement, or move the decorative surface.
    const prev=history.findLast((e,i)=>i<history.length-1&&!e.missing&&Number.isFinite(e.depth));
    const delta=missing?(frontMotion?.toDelta??0):prev?depth-prev.depth:0;
    const visual=frontTarget(depth,delta),g=frontWaveGeometry(visual.depth,visual.depth-visual.delta,settings.max,w,h,frontDistance*.045);
    if(!g||g.y>=h)return;
    const surface=g.surface;
    const trace=()=>{ctx.beginPath();ctx.moveTo(0,surface(0));for(let i=1;i<=64;i++){const x=w*i/64;ctx.lineTo(x,surface(x));}};
    trace();ctx.lineTo(w,h);ctx.lineTo(0,h);ctx.closePath();
    const gradient=ctx.createLinearGradient(0,Math.min(...Array.from({length:65},(_,i)=>surface(w*i/64))),0,h);
    gradient.addColorStop(0,'#999da0');gradient.addColorStop(.31,'#64686a');gradient.addColorStop(.70,'#27292b');gradient.addColorStop(1,'#000000');
    ctx.fillStyle=gradient;ctx.fill();
    // Decorative details advect along the ground towards the viewer. They
    // are not detected rocks, vegetation, or predictions of unseen depth.
    ctx.save();ctx.clip();
    for(const detail of frontDecor(frontDistance)){
      const {age,lane,plant,shape,fade}=detail,scale=(.24+.95*age)*detail.size;
      const x=w/2+w*lane*(.30+.70*age),top=surface(x),y=top+(h-top)*(.06+.88*age*age);
      const size=Math.max(2,Math.min(11,w*.025))*scale;
      ctx.globalAlpha=fade;
      if(!plant){
        ctx.beginPath();ctx.ellipse(x,y,size*(1.1+shape*.6),size*(.45+shape*.3),shape*.4-.2,0,Math.PI*2);ctx.fillStyle='#41474a';ctx.fill();
        ctx.beginPath();ctx.ellipse(x-size*.17,y-size*.18,size*.83,size*.30,-.10,0,Math.PI*2);ctx.fillStyle='#777b7b';ctx.fill();
      }else{
        ctx.strokeStyle='#52635b';ctx.lineWidth=Math.max(.7,size*.13);ctx.lineCap='round';
        const stems=shape>.6?5:shape>.25?3:2;
        for(let i=0;i<stems;i++){
          const offset=(i/(stems-1)-.5)*2;
          ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+offset*size*.45,y-size*.8,x+offset*size,y-size*(1.15-Math.abs(offset)*.22));ctx.stroke();
        }
      }
    }
    ctx.restore();
    // The central crest is the one actual measurement; threshold colours
    // remain in the original depth readout and draft indicator.
    trace();ctx.strokeStyle='#c2c6c7';ctx.lineWidth=1;ctx.stroke();
  }
  const frontView=get('sondeurFrontView');frontView.value=settings.frontView;
  frontView.addEventListener('change',()=>{settings.frontView=frontView.value==='front'?'front':'bars';plotOrientation=null;stopFront();saveSettings();refreshView();});
  let barCache = new WeakMap(),barCacheKey = null;
  function draw() {return window.nauticResources?window.nauticResources.measure('Sonde',drawSonar):drawSonar();}
  function drawSonar() {
    const front=frontMode();
    plot.style.opacity = String(1 - settings.alpha / 100);
    plot.classList.toggle('sondeur-front-view',front);frontCaption.hidden=!front;
    if(!front){stopFront();frontMotion=null;}else stopLiveScroll();
    const reliefDemo = settings.demo === 'relief' && !get('sondeurTitle').dataset.live;
    plot.classList.toggle('sondeur-relief-demo', reliefDemo);
    if (reliefDemo && !front) {
      drawRelief();
      return;
    }
    const key = JSON.stringify([settings.max,settings.alert,settings.caution,settings.width,settings.liveSmooth,settings.liveDirect]);
    if (key !== barCacheKey) {barCache = new WeakMap();barCacheKey = key;}
    const step = settings.max <= 4 ? 0.5 : Math.ceil(settings.max / 8);
    const depths = [0];
    for (let depth = step; depth < settings.max; depth += step) depths.push(depth);
    depths.push(settings.max);
    const markKey = depths.join(',');
    if (marks.dataset.scale !== markKey) { marks.dataset.scale = markKey;marks.replaceChildren(...depths.map(depth => {
      const mark = document.createElement('span');
      mark.style.top = (depth / settings.max * 100) + '%';
      mark.textContent = format.format(depth);
      return mark;
    })); }
    if(front){drawFront();scheduleFront();return;}
    get('sondeurAlphaValue').textContent = settings.alpha + ' %';
    get('sondeurWidthValue').textContent = settings.width + ' px';
    const visible = visibleBarEntries(history, bars.clientWidth, displayPeriod());
    const first = history.length - visible.length;
    const columns = visible.map((entry, index) => {
      const {missing, time, simulated} = entry;
      const depth = missing ? entry.heldDepth ?? entry.depth : entry.depth;
      if (!simulated && settings.liveDirect && barCache.has(entry)) return barCache.get(entry);
      const bar = document.createElement('span');
      bar.dataset.depth = Number.isFinite(depth) && !missing ? String(depth) : '';
      if (missing) {bar.className = 'missing ' + (entry.absent ? 'frame-absent' : 'no-echo');bar.dataset.heldDepth = Number.isFinite(depth) ? String(depth) : '';}
      else if (depth < settings.alert) bar.className = 'shallow';
      else if (depth < settings.caution) bar.className = 'caution';
      bar.style.height = Number.isFinite(depth) ? (Math.max(0, settings.max - depth) / settings.max * 100) + '%' : '3px';
      if (!missing && depth < settings.max) {
        const seed = (Math.imul(time | 0, 2654435761) >>> 0) / 4294967296;
        if (seed < .15) bar.dataset.bottomDetail = 'stone';
        else if (seed < .24) bar.dataset.bottomDetail = 'plant';
        const size = depth < settings.alert ? 1 : .65 + ((seed * 97) % 1) * 1.65;
        bar.style.setProperty('--sondeur-detail-size', size);
      }
      bar.style.minHeight = '3px';
      bar.dataset.depthHeight = bar.style.height;
      if (!simulated) bar.style.setProperty('--sondeur-detail-top', (Math.max(0, Math.min(100, depth / settings.max * 100))) + '%');
      if (!simulated) {
        const geometry = liveColumnGeometry({...entry,depth}, history[first + index - 1], displayPeriod());
        bar.style.width = geometry.width + 'px';
      } else bar.style.width = settings.width + 'px';
      if (!simulated && settings.liveDirect) barCache.set(entry,bar);
      return bar;
    });
    const wanted = new Set(columns);
    for (const node of [...bars.children]) if (!wanted.has(node)) node.remove();
    columns.forEach((node,index) => {if (bars.children[index] !== node) bars.insertBefore(node,bars.children[index] || null);});
    const latestBar = columns.at(-1);
    smoothLiveStrip(visible);
    extension.className = 'sondeur-extension ' + (latestBar?.className || '').replace('sondeur-live-bar','');
    extension.style.height = latestBar?.dataset.depthHeight || '0';
  }

  settings.liveDirect = true;
  const scrollSteps = get('sondeurScrollSteps');
  scrollSteps.value = saved.scrollSteps === 2 || saved.scrollSteps === 4 ? '4' : '1';
  settings.scrollSteps = Number(scrollSteps.value);
  settings.liveSmooth = false; // Direct reception takes priority over an interpolated display.
  const liveSmooth = get('sondeurLiveSmooth');
  liveSmooth.checked = settings.liveSmooth;
  liveSmooth.onchange = () => { settings.liveSmooth = liveSmooth.checked; cancelGraphAnimation(); saveSettings(); refreshView(); };
  let scrollAnimation,liveScrollAnimation=null,liveScrollLast=null,liveScrollStart=0,liveScrollDuration=0,liveScrollOffset=0;
  function stopLiveScroll(){liveScrollAnimation?.cancel();liveScrollAnimation=null;liveScrollLast=null;liveScrollOffset=0;}
  function smoothLiveStrip(visible){
    if(replay||!get('sondeurTitle').dataset.live||!bars.animate||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){stopLiveScroll();return;}
    const latest=visible.at(-1);
    if(!latest||latest===liveScrollLast)return;
    const index=visible.indexOf(liveScrollLast),count=index>=0?visible.length-1-index:0,now=performance.now();
    const unfinished=liveScrollAnimation?liveScrollOffset*Math.max(0,1-(now-liveScrollStart)/liveScrollDuration):0;
    liveScrollAnimation?.cancel();liveScrollLast=latest;
    if(!count){liveScrollAnimation=null;return;}
    liveScrollOffset=Math.min(32,unfinished+count*settings.width);liveScrollStart=now;liveScrollDuration=Math.max(100,Math.min(220,displayPeriod()));
    // Paint the real columns once, then ease their position, not their measured height.
    liveScrollAnimation=bars.animate([{translate:liveScrollOffset+'px 0px'},{translate:'0px 0px'}],{duration:liveScrollDuration,easing:'linear'});
  }
  scrollSteps.addEventListener('change', () => {
    scrollAnimation?.cancel();
    settings.scrollSteps = Number(scrollSteps.value);
    saveSettings();
  });

  function displayPeriod() {
    return settings.tempoMode === 'manual' ? settings.period * 1000 : estimatedPeriod() || 500;
  }
  function liveColumnGeometry(entry, previous, period) {
    const elapsed = previous ? Math.max(1, entry.time - previous.time) : period;
    const top = depth => Math.max(0, Math.min(100, depth / settings.max * 100));
    return {width: Math.max(1, Math.round(settings.width)),
      from: top(previous && !previous.missing && !entry.missing ? previous.depth : entry.depth), to: top(entry.depth)};
  }
  function visibleBarEntries(entries, width, period) {
    let first = entries.length, occupied = 0;
    const needed = Math.max(0, width) + settings.width * 2;
    while (first > 0 && occupied < needed) {
      first--;
      const entry = entries[first];
      occupied += entry.simulated ? settings.width : liveColumnGeometry(entry, entries[first - 1], period).width;
    }
    return entries.slice(first);
  }
  let reliefAnimation;
  function cancelGraphAnimation() {
    scrollAnimation?.cancel();
    if (reliefAnimation != null) cancelAnimationFrame(reliefAnimation);
    reliefAnimation = null; reliefProgress = 1;
  }
  let reliefProgress = 1;
  function animateScroll(interval) {
    const live = Boolean(get('sondeurTitle').dataset.live);
    if (live) return; // Real columns have their own presentation-only motion.
    cancelGraphAnimation();
    if ((live ? !settings.liveSmooth : settings.scrollSteps === 1) || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const duration = Math.max(16, interval);
    if (plot.classList.contains('sondeur-relief-demo')) {
      if (!live) return;
      const started = performance.now();let lastFrame = 0;
      reliefProgress = 0;
      const frame = now => {
        reliefAnimation = null;
        if (document.hidden || plot.hidden || settings.demo !== 'relief') { reliefProgress = 1; return; }
        reliefProgress = Math.min(1, (now - started) / duration);
        if (now - lastFrame >= 65 || reliefProgress === 1) { lastFrame = now; drawRelief(); }
        if (reliefProgress < 1) reliefAnimation = requestAnimationFrame(frame);
      };
      reliefAnimation = requestAnimationFrame(frame);
      return;
    }
    if (!bars.animate) return;
    const distance = live ? Math.max(1, settings.width * interval / displayPeriod()) : settings.width;
    scrollAnimation = bars.animate([
      {transform: 'translateX(' + distance + 'px)'}, {transform: 'translateX(0)'}
    ], {duration, easing: 'linear'});
  }

  let receivingBatch = false, batchAlertDepth = null, liveRender = null;
  function append(depth, asperity, receivedTime, absent = false) {
    if (depth !== null && (!Number.isFinite(depth) || depth < 0)) return false;
    const entry = record(depth, asperity, receivedTime, absent);
    if (replay) return true;
    currentReading = entry;
    if (!entry.missing) lastDisplayedDepth = entry.depth;
    const previous = history.at(-1);
    const wasVisible = !plot.hidden;
    // Each received reading advances time, even at rest or without a GPS fix.
    if (entry.simulated || manualPlot || dailyPlot) {
      history.push(entry);
      if (history.length > historyLimit) history.shift();
    }
    if (entry.simulated && depth >= settings.caution) autoSuppressed = false;
    if (receivingBatch) {
      if (!entry.missing && (batchAlertDepth === null || entry.depth < batchAlertDepth)) batchAlertDepth = entry.depth;
      return true;
    }
    if (wasVisible && settings.demo === 'relief' && settings.liveSmooth && !entry.simulated && previous) reliefProgress = 0;
    if(window.nauticFlightPriority){updateSound(entry.missing ? null : entry.depth);return true;}
    refreshView();
    if (wasVisible && !plot.hidden && previous) animateScroll(entry.time - previous.time);
    updateSound(entry.missing ? null : entry.depth);
    return true;
  }

  function scheduleLiveRender() {
    if (liveRender !== null || window.nauticFlightPriority) return;
    liveRender = requestAnimationFrame(() => {liveRender = null;if (sonarEnabled && !document.hidden && !window.nauticFlightPriority) refreshView();});
  }
  window.addEventListener('nauticflightpriority',()=>{if(window.nauticFlightPriority){stopFront();cancelGraphAnimation();stopLiveScroll();if(liveRender!==null)cancelAnimationFrame(liveRender);liveRender=null;}else if(sonarEnabled){refreshView();scheduleFront();}});
  function setPlayButton(running) {
    playButton.textContent = running ? '⏸' : '▶';
    playButton.setAttribute('aria-label', !quietDemo ? 'Démonstration sans sonde' : running ? 'Mettre la simulation en pause' : 'Démarrer ou reprendre la simulation');
  }

  function stop(deferSave = false) {
    cancelGraphAnimation();
    if (liveRender !== null) cancelAnimationFrame(liveRender);liveRender = null;
    if (timer !== null) clearInterval(timer);
    timer = null;
    if (deferSave) scheduleRecordingsSave(); else persistRecordings();
    updateSound();
    if (!deferSave) refreshView();
    setPlayButton(false);
  }

  const tempoMode = get('sondeurTempoMode');
  tempoMode.value = settings.tempoMode;
  const intervals = [];
  let lastArrival = null;
  let missingTimer = null,lastSensorTime = null;

  function estimatedPeriod() {
    if (intervals.length < 3) return null;
    const sorted = intervals.slice().sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length / 2)];
  }

  function refreshTempo() {
    const manual = settings.tempoMode === 'manual';
    inputs.period.disabled = !manual;
    const received = estimatedPeriod();
    get('sondeurTempoStatus').textContent = received
      ? format.format(60000 / received) + ' relevés/min affichables' + (manual ? ' · pas graphique ' + format.format(settings.period) + ' s' : '')
      : 'Cadence en attente de relevés';
  }

  function watchForMissingReading() {
    clearTimeout(missingTimer);
    if (lastArrival === null || document.hidden) return;
    const period = estimatedPeriod() || 500;
    function markMissing() {
      if (document.hidden) return;
      append(null, undefined, undefined, true);
      missingTimer = setTimeout(markMissing, Math.max(250, period));
    }
    missingTimer = setTimeout(markMissing, Math.max(0, lastArrival + Math.max(350, period * 2.5) - performance.now()));
  }

  tempoMode.addEventListener('change', () => {
    settings.tempoMode = tempoMode.value;
    saveSettings();
    refreshTempo();
    watchForMissingReading();
  });
  refreshTempo();

  const simulationRate = get('sondeurSimulationRate');
  settings.simulationRate = clamp(saved.simulationRate, .25, 4, 1);
  simulationRate.value = settings.simulationRate;
  function refreshSimulationRate() {
    get('sondeurSimulationRateValue').textContent = '×' + settings.simulationRate.toLocaleString('fr-FR');
  }
  refreshSimulationRate();
  simulationRate.addEventListener('input', () => {
    settings.simulationRate = Number(simulationRate.value);
    refreshSimulationRate();
    saveSettings();
    if (timer !== null) restartSimulationTimer();
  });

  function restartSimulationTimer() {
    clearInterval(timer);
    const base = settings.tempoMode === 'manual' ? settings.period * 1000 : 500;
    timer = setInterval(simulationTick, base / settings.simulationRate);
  }
  const reliefSamples = Array.from({length: 480}, (_, index) => {
    const progress = index / 479;
    const variation = .16 * Math.sin(progress * Math.PI * 14) * Math.sin(progress * Math.PI);
    const depth = 5 - 3.4 * progress + variation;
    return Math.round(depth * 100) / 100;
  });
  settings.demo = visualProfile.demo;
  demo.value = settings.demo;demo.disabled=true;
  const waveColor = get('sondeurWaveColor');
  const waveThickness = get('sondeurWaveThickness');
  const wideMarks = get('sondeurWideMarks');
  const waterSpace = get('sondeurWaterSpace');
  wideMarks.checked = visualProfile.wideMarks;
  waterSpace.value = visualProfile.waterSpace;
  const waveThicknessValue = get('sondeurWaveThicknessValue');
  waveColor.value = visualProfile.waveColor;
  waveThickness.value = visualProfile.waveThickness;
  function updateWaveSettings() {
    settings.waveColor = waveColor.value;
    settings.waveThickness = Number(waveThickness.value);
    settings.wideMarks = wideMarks.checked;
    settings.waterSpace = Number(waterSpace.value);
    get('sondeurWaterSpaceValue').textContent = settings.waterSpace + ' %';
    waveThicknessValue.textContent = settings.waveThickness + ' %';
  }
  updateWaveSettings();
  for (const control of [waveColor, waveThickness, wideMarks, waterSpace]) control.disabled=true;
  if (typeof ResizeObserver === 'function') {
    new ResizeObserver(() => {
      if(!plot.hidden&&frontMode())drawFront();
      else if (!plot.hidden && plot.classList.contains('sondeur-relief-demo')) drawRelief();
    }).observe(plot);
  }
  function simulationTick() {
      // An explicitly opened demonstration must keep advancing on screen.
      if (document.hidden || !quietDemo || window.nauticFlightPriority) return;
      const sequence = settings.demo === 'relief' ? reliefSamples : samples;
      const depth = sequence[next];
      const bump = next % 61;
      const asperity = settings.demo === 'relief' && bump >= 45 && bump <= 47
        ? (Math.floor(next / 61) % 2 ? -.50 : .44)
        : 0;
      next = (next + 1) % sequence.length;
      append(depth, asperity);
  }

  function play() {
    endReplay();
    // Simulation is explicit: stop the hardware adapter before replacing live data.
    if (window.nauticSonarPhoneEnabled) {
      window.nauticSonarPhoneEnabled = false;
      window.NauticAndroid?.sonarPhoneConnect?.(false, Number(get('sonarPhoneBeam').value));
    }
    if (timer !== null) { stop(); return; }
    if (get('sondeurTitle').dataset.live) {
      next = 0;
      history.length = 0;
    }
    clearTimeout(missingTimer);
    lastArrival = null;
    intervals.length = 0;
    refreshTempo();
    alertRecorded = false;
    delete get('sondeurTitle').dataset.live;
    manualPlot = settings.demo === 'relief' || !settings.auto;
    autoSuppressed = false;
    setPlayButton(true);
    restartSimulationTimer();
    simulationTick();
  }

  function saveSettings() {
    try { localStorage.setItem(settingsKey, JSON.stringify({...settings, critical: settings.alert})); } catch (_) {}
  }

  for (const [key, input] of Object.entries(inputs)) {
    if(Object.hasOwn(visualProfile,key)){input.disabled=true;continue;}
    input.addEventListener('input', () => {
      if (!input.value || !input.validity.valid) return;
      settings[key] = Number(input.value);
      if (key === 'draft') alertRecorded = false;
      if (key === 'period') {
        refreshTempo();
        watchForMissingReading();
      }
      saveSettings();
      refreshView();
      if (!replay && (timer !== null || get('sondeurTitle').dataset.live)) updateSound(history.at(-1)?.missing ? null : history.at(-1)?.depth);
    });
  }

  for (const [key, id] of Object.entries({
    hullOutline: 'sondeurHullOutline',
    shimmer: 'sondeurShimmer',
    sunRays: 'sondeurSunRays',
    bottomDetail: 'sondeurBottomDetail'
  })) {
    const input = get(id);
    settings[key] = input.checked = visualProfile[key];
    input.disabled=true;
    plot.classList.toggle(id, input.checked);
  }

  const barColor = get('sondeurBarColor');
  barColor.value = visualProfile.barColor;barColor.disabled=true;
  const darkBarColors = {black: '#000000', white: '#202020', navy: '#03091b', darkgreen: '#03130b'};
  function applyBarColor() {
    settings.barColor = barColor.value;
    if (barColor.value === 'auto') plot.style.setProperty('--sondeur-uniform-bar-color','#182b36');
    else plot.style.setProperty('--sondeur-uniform-bar-color', darkBarColors[barColor.value]);
  }
  applyBarColor();
  const scene = get('sondeurScene');
  settings.scene = visualProfile.scene;
  scene.value = plot.dataset.scene = settings.scene;scene.disabled=true;

  const waveBackground = get('sondeurWaveBackground');
  settings.mapWaves = visualProfile.mapWaves;
  waveBackground.value = mapVeil.dataset.waves = settings.mapWaves;waveBackground.disabled=true;

  // The imposed visual mix is not exposed as a user setting.
  for(const id of ['sondeurMax','sondeurAlpha','sondeurAxis','sondeurWidth','sondeurBarColor','sondeurHullOutline','sondeurBottomDetail','sondeurScene','sondeurWaveBackground','sondeurSunRays','sondeurShimmer','sondeurDemo','sondeurWideMarks','sondeurWaterSpace','sondeurWaveColor','sondeurWaveThickness','sondeurSimulationRate']){
    const control=get(id);if(control){control.disabled=true;const label=control.closest('label');if(label)label.hidden=true;}
  }
  for(const heading of settingsPanel.querySelectorAll('h3'))if(['Profil graphique CheersBoat','Vue et cadence'].includes(heading.textContent))heading.hidden=true;
  get('sondeurDemoStart').hidden=true;
  // No swipe, tap or double tap can alter the imposed graphical profile.
  function refreshView() {
    inputs.alert.max = settings.caution;
    inputs.caution.min = settings.alert;
    const current = replay ? history.at(-1) : currentReading || history.at(-1);
    panel.classList.toggle('sondeur-demonstration', quietDemo);
    const notice=get('sondeurConnectionNotice');
    notice.hidden=quietDemo||!connectionNotice;setText(get('sondeurConnectionMessage'),connectionNotice);get('sondeurWifiHelp').hidden=dualWifiWaiting||!connectionNotice||typeof window.NauticAndroid?.openSonarDualWifi!=='function';
    setText(get('sondeurDemoExplicit'),quietDemo?'Arrêter la démonstration':'Démonstration sans sonde');
    setText(get('sondeurTitle'),quietDemo?'DÉMO · FICTIF':dailyPlot?'Relevé quotidien':initialProbe!==null?'Recherche sonde…':'Sonde');setText(get('sondeurDemoStart'),quietDemo?'Arrêter la démonstration':'Démonstration sans sonde');
    playButton.hidden = true;
    playButton.title = quietDemo ? (timer !== null ? 'Mettre la simulation en pause' : 'Démarrer ou reprendre la simulation') : 'Démonstration sans sonde';
    get('sondeurSimulationRate').closest('label').hidden = true;
    const latest = current?.depth;
    const missing = current?.missing;
    const lastValid = history.findLast(entry => !entry.missing && Number.isFinite(entry.depth))?.depth;
    if (!currentReading && Number.isFinite(lastValid)) lastDisplayedDepth = lastValid;
    const shownDepth = Number.isFinite(latest) ? latest : lastDisplayedDepth;
    plot.hidden = !sonarEnabled || (!manualPlot&&!dailyPlot);
    mapVeil.hidden = plot.hidden || settings.mapWaves === 'none';
    const deployed=!plot.hidden,changed=map.classList.contains('sondeur-deployed')!==deployed;
    map.classList.toggle('sondeur-deployed',deployed);if(changed)window.dispatchEvent(new Event('nautic-sondeur-menu'));
    toggle.setAttribute('aria-expanded', String(!plot.hidden));
    toggle.dataset.source=quietDemo?'demo':'live';
    const measurementsVisible=sonarEnabled&&(sonarRequested||quietDemo||dailyPlot);
    depthOutput.hidden=!measurementsVisible||plot.hidden;
    waterTemperature.hidden=!measurementsVisible;
    depthOutput.dataset.demo=quietDemo?'true':'false';
    depthOutput.dataset.searching=initialProbe!==null?'true':'false';
    depthOutput.dataset.demoLabel=window.NauticCatalog?.uiText('DÉMO · FICTIF')||'DÉMO · FICTIF';
    depthOutput.dataset.searchLabel=window.NauticCatalog?.uiText('Recherche sonde…')||'Recherche sonde…';
    waterTemperature.dataset.waterLabel=window.NauticCatalog?.uiText('Eau')||'Eau';showWaterTemperature();
    setText(get('sondeurDepthValue'),Number.isFinite(shownDepth) ? format.format(shownDepth) : measurementsVisible?'—':'');
    const receptionKey=missing?(Number.isFinite(shownDepth)?'Dernière mesure':'Sans écho'):'';const receptionLabel=window.NauticCatalog?.uiText(receptionKey)||receptionKey;
    if(reading.dataset.receptionLabel!==receptionLabel)reading.dataset.receptionLabel=receptionLabel;
    const reception=missing?(current?.absent?'absent':'no-echo'):'valid';if(reading.dataset.reception!==reception)reading.dataset.reception=reception;
    reading.title = missing ? (current?.absent ? 'Trame absente · dernière valeur connue' : 'Trame reçue · sans écho exploitable') : Number.isFinite(latest) && latest > settings.max ? 'Mesure hors de l’échelle graphique (' + settings.max + ' m)' : '';
    const level = !Number.isFinite(latest) ? '' : latest < settings.alert ? 'alert' : latest < settings.caution ? 'caution' : '';
    // A reception gap is identified separately; it must not flash the held number.
    const shownLevel=!Number.isFinite(shownDepth)?'':shownDepth<settings.alert?'alert':shownDepth<settings.caution?'caution':'';
    if(reading.dataset.level!==shownLevel)reading.dataset.level=shownLevel;
    plot.dataset.level = level;
    get('sondeurAxisValue').textContent = settings.axis + ' %';
    plot.style.setProperty('--sondeur-axis', settings.axis + '%');
    plot.style.setProperty('--sondeur-bar-width', settings.width + 'px');
    plot.style.setProperty('--sondeur-half-bar', (settings.width / 2) + 'px');
    plot.style.setProperty('--sondeur-draft-position', (settings.draft / settings.max * 100) + '%');
    if (!plot.hidden) draw();else{stopFront();stopLiveScroll();frontMotion=null;}
  }
  auto.addEventListener('change', () => {
    settings.auto = auto.checked;
    manualPlot = false;
    autoSuppressed = false;
    saveSettings();
    refreshView();
  });
  let holdTimer = null, suppressSondeClick = false;
  function stopSondeCompletely() {
    cancelInitialProbe();connectionNotice='';
    if(dualWifiWaiting){dualWifiWaiting=false;window.NauticAndroid?.cancelSonarDualWifi?.();}
    quietDemo=false;sonarRequested = false;manualPlot = false;plotOrientation=null;autoSuppressed = true;waterTemperatureRaw=null;showWaterTemperature();delete waterTemperature.dataset.stale;
    endReplay();stop();clearTimeout(missingTimer);lastArrival = null;lastSensorTime = null;
    delete get('sondeurTitle').dataset.live;
    history.length = 0;currentReading = null;lastDisplayedDepth = null;
    window.nauticSonarPhoneEnabled = false;
    sonarStatus.textContent=sonarLabels.OFF;
    window.nauticWater?.sonarBusy?.(false);
    window.NauticAndroid?.sonarPhoneConnect?.(false,Number(sonarBeam.value));
    refreshView();window.dispatchEvent(new Event('nautic-sondeur-menu'));
  }
  window.nauticSondeurResumeNavigation=()=>{
    window.nauticSondeurMenu(false);
    clearTimeout(holdTimer);
    if(quietDemo||dualWifiWaiting||initialProbe!==null){stopSondeCompletely();return;}
    endReplay();replayBar.hidden=true;manualPlot=false;autoSuppressed=true;
    refreshView();
  };
  toggle.onclick = () => {
    if (suppressSondeClick) {suppressSondeClick = false;return;}
    if (!sonarEnabled || dailyPlot&&!sonarRequested) return;
    window.nauticSondeurMenu(false);
    if(quietDemo||dualWifiWaiting){stopSondeCompletely();return;}
    if (!sonarRequested) {
      manualPlot = true;plotOrientation='horizontal';openAutomaticSonde();
    } else if(initialProbe!==null||connectionNotice) {stopSondeCompletely();return;}
    else if(!manualPlot){manualPlot=true;plotOrientation='horizontal';}
    else if(!frontMode()){plotOrientation='front';}
    else {manualPlot=false;plotOrientation=null;}
    autoSuppressed = !manualPlot;
    refreshView();
  };
  toggle.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    suppressSondeClick = false;clearTimeout(holdTimer);
    holdTimer = setTimeout(() => {suppressSondeClick = true;window.nauticSondeurMenu(false);stopSondeCompletely();},650);
  });
  for (const type of ['pointerup','pointercancel','pointerleave']) toggle.addEventListener(type,() => clearTimeout(holdTimer));
  toggle.addEventListener('contextmenu', event => event.preventDefault());
  refreshView();
  document.addEventListener('visibilitychange', () => {
    if(document.hidden)stopFront();else if(frontMode()&&!plot.hidden){drawFront();scheduleFront();}
    if (document.hidden) {
      // Network discovery survives the Android Wi-Fi selection dialog.
      clearTimeout(missingTimer); cancelGraphAnimation(); updateSound();
    }
    else if (!replay && (timer !== null || get('sondeurTitle').dataset.live)) updateSound(history.at(-1)?.missing ? null : history.at(-1)?.depth);
  });
  function startQuietDemo() {
    if(dailyPlot)return;
    // Only a deliberate user action can start the fictitious profile.
    stopSondeCompletely();quietDemo=true;manualPlot=true;autoSuppressed=false;next=0;
    replayBar.hidden = true;
    waterTemperatureRaw=null;showWaterTemperature();
    get('sondeurSettings').hidden=true;get('sondeurOptions').setAttribute('aria-expanded','false');
    // Show an immediately readable, explicitly fictitious profile using the
    // existing demo sequence. No historical or live records are created.
    refreshView();
    const count=Math.min(samples.length,Math.max(1,Math.ceil((bars.clientWidth||map.clientWidth||320)/settings.width)));
    const time=Date.now();
    for(let i=0;i<count;i++){
      const depth=samples[samples.length-count+i];
      history.push({time:time-(count-i)*500,depth,simulated:true,missing:depth===null,absent:false});
    }
    play();manualPlot=true;refreshView();window.dispatchEvent(new Event('nautic-sondeur-menu'));
  }
  playButton.onclick = () => {
    closeGeneralSettings();
    if (!sonarEnabled||!quietDemo) return;
    play();manualPlot=true;refreshView();
  };

  window.addEventListener('nautic-language-change',refreshView);
  settingsButton.onclick = () => {
    if(!settingsArea.closest('dialog')?.open)return;
    settingsPanel.hidden=!settingsPanel.hidden;
    settingsButton.setAttribute('aria-expanded',String(!settingsPanel.hidden));
    window.nauticNumberDashboard?.();
  };
  // Sensor adapter entry point. Distance is expressed in metres below the transducer.
  window.nauticSondeur = {
    addReading(depth, receivedTime) {
      if (!sonarEnabled || (!sonarRequested&&!dailyPlot)) return false;
      if (depth !== null && (!Number.isFinite(depth) || depth < 0)) return false;
      cancelInitialProbe();if(!dailyPlot||sonarRequested||depth!==null)connectionNotice='';
      if (!get('sondeurTitle').dataset.live) {
        stop();
        history.length = 0;
        lastDisplayedDepth = null;
        next = 0;
        alertRecorded = false;
        get('sondeurTitle').dataset.live = '1';
      }
      const now = performance.now();
      const sensorTime = Number.isFinite(receivedTime) ? receivedTime : Date.now();
      if (lastSensorTime !== null) {
        const interval = sensorTime - lastSensorTime;
        if (interval >= 1 && interval <= 60000) {
          intervals.push(interval);
          if (intervals.length > 9) intervals.shift();
        }
      }
      lastSensorTime = sensorTime;lastArrival = now;
      if (!receivingBatch) {refreshTempo();watchForMissingReading();}
      return append(depth, undefined, receivedTime);
    }
  };
  let sonarOptions = {beam:8, minimum:0, maximum:0, displayHz:0, depthScale:10};
  let sonarMetrics = {};
  let sonarPending = null;
  const deviceDialog = document.createElement('dialog');
  deviceDialog.id = 'sonarDeviceDialog';
  deviceDialog.innerHTML = `
    <h3>SP200A · commandes disponibles</h3>
    <h4>Envoyé au boîtier</h4>
    <label>Faisceau<select id="sonarDeviceBeam"><option value="8">20° · étroit</option><option value="2">40° · large</option></select></label>
    <label><input id="sonarDeviceAuto" type="checkbox"> Portée automatique</label>
    <label>Début de portée<input id="sonarDeviceMin" type="number" min="0" max="72" step="1"> m</label>
    <label>Fin de portée<input id="sonarDeviceMax" type="number" min="1" max="73" step="1"> m</label>
    <p>La portée envoyée au boîtier est indépendante de l’échelle graphique et des seuils CheersBoat. Une portée commençant au-dessus de 0 m masque une partie des faibles profondeurs.</p>
    <h4>Traitement dans CheersBoat</h4>
    <label>Format des décimales<select id="sonarDeviceDepthScale"><option value="10">Dixièmes · 1 + 8 → 1,8 m</option><option value="100">Centièmes · 1 + 8 → 1,08 m</option></select></label>
    <p>Compatibilité du décodage reçu. Ce choix ne modifie pas le boîtier.</p>
    <label hidden>Cadence<select id="sonarDeviceHz"><option value="0">Direct · chaque trame reçue</option></select></label>
    <p>Chaque trame reçue ajoute une barre, y compris si la profondeur est identique. Une trame sans écho est signalée sans réutiliser la profondeur précédente.</p>
    <output id="sonarDeviceMetrics"></output>
    <h4>Autres réglages</h4>
    <p>Dans les réglages CheersBoat : Barres / Relief, échelle graphique, prudence, alerte, tirant d’eau, lissage et décors.</p>
    <p>Unités du flux : mètres. Gain, puissance, fréquence des impulsions et filtrage du boîtier ne sont pas commandés par cette liaison. Inclinaison et immersion : à intégrer séparément.</p>
    <p id="sonarDeviceMessage" role="status"></p>
    <div><button type="button" id="sonarDeviceApply">Appliquer les commandes</button><button type="button" id="sonarDeviceClose">Fermer</button></div>`;
  document.body.append(deviceDialog);
  const deviceGet = id => deviceDialog.querySelector('#' + id);
  const renderSonarMetrics = () => {
    const m = sonarMetrics;
    deviceGet('sonarDeviceMetrics').textContent = 'Trames reçues : ' + (m.packets || 0) + ' · relevés transmis : ' + (m.delivered || 0) + '\nDébit réseau observé : ' + (m.receivedHz || 0).toLocaleString('fr-FR') + ' trames/s · CheersBoat : ' + (sonarOptions.displayHz === 0 ? 'direct' : sonarOptions.displayHz + '/s') + (m.deliveryDropped ? ' · surcharge : ' + m.deliveryDropped + ' trames non affichées' : '') +
      (Number.isFinite(m.battery) ? '\nBoîtier : ' + m.battery.toLocaleString('fr-FR') + ' V · température : ' + m.temperature + ' °C' : '');
  };
  const rangeControls = () => {
    const autoRange = deviceGet('sonarDeviceAuto').checked;
    deviceGet('sonarDeviceMin').disabled = autoRange;deviceGet('sonarDeviceMax').disabled = autoRange;
  };
  get('sonarPhoneControls').onclick = () => {
    deviceGet('sonarDeviceBeam').value = String(sonarOptions.beam);
    deviceGet('sonarDeviceAuto').checked = sonarOptions.maximum === 0;
    deviceGet('sonarDeviceMin').value = String(sonarOptions.minimum);
    deviceGet('sonarDeviceMax').value = String(sonarOptions.maximum || 10);
    deviceGet('sonarDeviceHz').value = String(sonarOptions.displayHz);
    deviceGet('sonarDeviceDepthScale').value = String(sonarOptions.depthScale);
    deviceGet('sonarDeviceMessage').textContent = '';rangeControls();renderSonarMetrics();deviceDialog.showModal();
  };
  deviceGet('sonarDeviceAuto').onchange = rangeControls;
  deviceGet('sonarDeviceClose').onclick = () => deviceDialog.close();
  deviceGet('sonarDeviceApply').onclick = () => {
    const automatic = deviceGet('sonarDeviceAuto').checked;
    const config = {beam:Number(deviceGet('sonarDeviceBeam').value),minimum:automatic?0:Number(deviceGet('sonarDeviceMin').value),maximum:automatic?0:Number(deviceGet('sonarDeviceMax').value),displayHz:0,depthScale:Number(deviceGet('sonarDeviceDepthScale').value)};
    const message = deviceGet('sonarDeviceMessage');
    if (!automatic && (!Number.isInteger(config.minimum) || !Number.isInteger(config.maximum) || config.minimum < 0 || config.minimum >= config.maximum || config.maximum > 73)) { message.textContent = 'Portée invalide : 0 ≤ début < fin ≤ 73 m, en mètres entiers.'; return; }
    if (!window.NauticAndroid?.sonarPhoneOptions) { message.textContent = 'Commandes disponibles avec la prochaine version Android CheersBoat.'; return; }
    sonarPending = config;message.textContent = 'Envoi des commandes…';window.NauticAndroid.sonarPhoneOptions(JSON.stringify(config));
  };
  const sonarStatus = get('sonarPhoneStatus'), sonarConnect = get('sonarPhoneConnect'), sonarBeam = get('sonarPhoneBeam');
  const sonarLabels = {OFF:'Liaison arrêtée', PAUSED:'Liaison en pause · CheersBoat en arrière-plan', WIFI:'Connecter le téléphone au Wi-Fi SonarPhone', SEARCH:'Recherche du SP200A…', WAIT:'SP200A reconnu · attente des mesures…', BUSY:'SP200A reconnu · occupé', MASTER:'Initialiser le mode Maître dans l’application SonarPhone, puis réessayer', LIVE:'SP200A · réception active', NO_ECHO:'SP200A connecté · sans écho exploitable', LOST:'Mesures interrompues · reconnexion…', RETRY:'Liaison indisponible · nouvelle tentative…', FORMAT:'Réponse reçue · format non reconnu', OPTIONS:'Réglages refusés · vérifier les valeurs'};
  window.nauticSonarPhoneEvent = value => {
    let event; try { event = JSON.parse(value); } catch (_) { return; }
    // Native scheduled events open the genuine echo display for the window.
    // They never switch the user's manual navigation preference on or start a demo.
    if(event.source==='sonarphone'&&event.daily===true&&!dailyPlot){
      if(quietDemo)stopSondeCompletely();
      dailyPlot=true;
      if(!sonarRequested){
        endReplay();stop();history.length=0;currentReading=null;lastDisplayedDepth=null;
        clearTimeout(missingTimer);lastArrival=null;lastSensorTime=null;intervals.length=0;
        delete get('sondeurTitle').dataset.live;connectionNotice=sonarLabels.SEARCH;
      }
      refreshView();
    }else if(event.source==='sonarphone'&&event.daily===false&&dailyPlot){
      dailyPlot=false;
      if(!sonarRequested){
        stop();clearTimeout(missingTimer);lastArrival=null;lastSensorTime=null;
        history.length=0;currentReading=null;lastDisplayedDepth=null;connectionNotice='';
        delete get('sondeurTitle').dataset.live;
      }
      refreshView();
    }
    if (event.enabled && !sonarRequested&&!dailyPlot) return;
    if(event.enabled&&event.state==='WIFI'){cancelInitialProbe();connectionNotice=sonarLabels.WIFI;refreshView();}
    if(event.enabled&&(['WAIT','MASTER','BUSY','LIVE','NO_ECHO','LOST','FORMAT'].includes(event.state)||event.sample===true||event.samples?.length)){
      const changed=initialProbe!==null||!!connectionNotice;cancelInitialProbe();connectionNotice='';if(changed){setText(get('sondeurTitle'),'Sonde');refreshView();}
    }
    if(dailyPlot&&!sonarRequested){
      const label=event.state==='LIVE'?'':sonarLabels[event.state]||'';
      if(connectionNotice!==label){connectionNotice=label;refreshView();}
    }
    sonarMetrics = {...sonarMetrics, ...event};
    window.nauticWater?.sonarBusy?.(event.enabled === true && ['LIVE','NO_ECHO'].includes(event.state));
    const temperature = get('sondeurTemperature');
    if (event.sample === true && event.enabled && Number.isFinite(event.temperature)) {
      waterTemperatureRaw=event.temperature;showWaterTemperature();
      temperature.dataset.stale = 'false';temperature.title = 'Température reçue du SP200A';
    } else if (['OFF','PAUSED','WIFI','SEARCH','MASTER','LOST','RETRY','FORMAT'].includes(event.state)) {
      temperature.dataset.stale = 'true';temperature.title = 'Dernière température reçue · liaison inactive';
    }
    for (const key of ['beam','minimum','maximum','displayHz','depthScale']) if (Number.isFinite(event[key])) sonarOptions[key] = event[key];
    if (deviceDialog.open) renderSonarMetrics();
    if (deviceDialog.open && sonarPending && event.state !== 'PAUSED') {
      if (event.state === 'OPTIONS') { deviceGet('sonarDeviceMessage').textContent = 'Réglages refusés.'; sonarPending = null; }
      else if (Object.keys(sonarPending).every(key => sonarPending[key] === event[key])) { deviceGet('sonarDeviceMessage').textContent = 'Réglages mémorisés dans CheersBoat ; application au boîtier pendant la connexion.'; sonarPending = null; }
    }
    window.nauticSonarPhoneEnabled = event.manualEnabled ?? (event.enabled === true);
    sonarConnect.textContent = event.enabled ? 'Déconnecter le SP200A' : 'Connecter le SP200A';
    sonarBeam.value = event.beam === 2 ? '2' : '8';
    sonarStatus.textContent = (sonarLabels[event.state] || 'État inconnu') + (event.packets ? ' · ' + event.packets + ' trames reçues · ' + (event.delivered || 0) + ' relevés graphiques' : '');
    get('sondeurTitle').title = sonarStatus.textContent;
    const badge = get('sonarPhoneBadge');
    badge.hidden = !event.enabled;
    badge.textContent = event.state === 'LIVE' ? 'SP ✓' : 'SP !';
    badge.dataset.live = event.state === 'LIVE' ? 'true' : 'false';
    playButton.hidden = true;
    badge.title = sonarStatus.textContent;
    if (Array.isArray(event.samples) && event.enabled) {
      receivingBatch = true;batchAlertDepth = null;
      try {
        for (const sample of event.samples) {
          if (sample.depth === null || (Number.isFinite(sample.depth) && sample.depth >= .6 && sample.depth <= 73.2)) window.nauticSondeur.addReading(sample.depth,sample.time);
        }
      } finally {receivingBatch = false;}
      refreshTempo();watchForMissingReading();updateSound(batchAlertDepth);scheduleLiveRender();
    } else if (event.sample === true && event.enabled) {
      if (event.depth !== null && (!Number.isFinite(event.depth) || event.depth < .6 || event.depth > 73.2)) return;
      window.nauticSondeur.addReading(event.depth);
    } else if (get('sondeurTitle').dataset.live && ['OFF','PAUSED','WIFI','SEARCH','MASTER','LOST','RETRY','FORMAT','NO_ECHO'].includes(event.state)) {
      clearTimeout(missingTimer);
      append(null, undefined, undefined, true);
      if (event.state === 'OFF' || event.state === 'PAUSED') { clearTimeout(missingTimer); lastArrival = null; }
      else if (sonarRequested) watchForMissingReading();
    }
  };
  const connectSonar = enabled => {
    if(enabled&&!sonarEnabled)return;
    if(quietDemo)stopSondeCompletely();
    sonarRequested = enabled;
    if (!enabled) {stopSondeCompletely();return;}
    manualPlot = true;
    if (!window.NauticAndroid?.sonarPhoneConnect) { sonarRequested=false;manualPlot=false;sonarStatus.textContent = 'Liaison disponible dans l’application Android CheersBoat'; refreshView();return; }
    if (enabled) { endReplay(); stop(); }
    window.NauticAndroid.sonarPhoneConnect(enabled, Number(sonarBeam.value));refreshView();
  };
  // Only 297 initiates discovery. The beam selector, reserved for the
  // owner, does not independently start a connection.
  window.nauticSondeurSetEnabled = enabled => {
    enabled = enabled !== false;
    if (sonarEnabled === enabled) { panel.hidden = !enabled; return; }
    sonarEnabled = enabled;panel.hidden = !enabled;
    window.nauticSondeurEnabled = enabled;
    if (!enabled) {
      cancelInitialProbe();connectionNotice='';if(dualWifiWaiting){dualWifiWaiting=false;window.NauticAndroid?.cancelSonarDualWifi?.();}window.nauticSondeurMenu(false);quietDemo=false;endReplay();stop();clearTimeout(missingTimer);lastArrival = null;
      sonarRequested = false;currentReading = null;lastDisplayedDepth = null;
      delete get('sondeurTitle').dataset.live;history.length = 0;
      manualPlot = false;get('sondeurSettings').hidden = true;
      if (deviceDialog.open) deviceDialog.close();
      window.NauticAndroid?.sonarPhoneConnect?.(false,Number(sonarBeam.value));
    }
    refreshView();window.dispatchEvent(new Event('nautic-sondeur-menu'));
  };
  window.nauticSondeurEnabled = sonarEnabled;
  panel.hidden = !sonarEnabled;
  window.NauticAndroid?.sonarPhoneReady?.();
  if (!sonarEnabled) window.NauticAndroid?.sonarPhoneConnect?.(false,Number(sonarBeam.value));

})();
