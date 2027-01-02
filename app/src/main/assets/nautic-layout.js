/* Enlarging the common chart/camera/sounder area is a local layout preference. */
(function(root){
 const clamp=(n,min,max)=>Math.max(min,Math.min(max,Number(n)||0));
 const track=(percent,offset)=>'calc('+percent.toFixed(5)+'% '+(offset<0?'- ':'+ ')+Math.abs(offset).toFixed(3)+'px)';
 function calculate(value,buttonGap){
  const level=clamp(value,0,100),baseGap=clamp(buttonGap,0,24);
  // Free all vertical spacing first. Never modify the horizontal spacing.
  const gapStage=baseGap>0?60:0;
  const gap=gapStage?Math.round(baseGap*(1-Math.min(1,level/gapStage))*10)/10:0;
  const compression=Math.max(0,(level-gapStage)/(100-gapStage));
  const upperFactor=1-.18*compression,lowerFactor=1-.15*compression;
  // The normal portrait layout allocates 20%, 60%, 10%, 10% of the
  // height left after three outer gaps. A narrow upper group has one
  // additional internal row gap. Freeze the original button heights during
  // gap removal; give every recovered pixel to the flexible chart track.
  const singleBase=track(20,-.6*baseGap);
  const doubleBase=track(20,-1.6*baseGap+gap);
  const lowerBase=track(10,-.3*baseGap);
  return {level,baseGap,gap,upperFactor,lowerFactor,
   singleBase,doubleBase,lowerBase,
   single:track(20*upperFactor,-.6*baseGap*upperFactor),
   double:track(20*upperFactor,-1.6*baseGap*upperFactor+gap),
   lower:track(10*lowerFactor,-.3*baseGap*lowerFactor),
   landscapeFactor:1-.15*compression};
 }
 function apply(value,buttonGap){
  const p=calculate(value,buttonGap),app=root.document?.getElementById('app');if(!app)return p;
  if(root.NauticAdaptiveLayout){root.NauticAdaptiveLayout.schedule();return p;}
  app.classList.toggle('nautic-central-expanded',p.level>0);
  app.style.setProperty('--nautic-central-gap',p.gap+'px');
  for(const name of ['singleBase','doubleBase','lowerBase','single','double','lower']){
   app.style.setProperty('--nautic-central-'+name.replace(/[A-Z]/g,c=>'-'+c.toLowerCase()),p[name]);
  }
  app.style.setProperty('--nautic-landscape-factor',String(p.landscapeFactor));
  return p;
 }
 // Native cutout insets describe the full dashboard window, not individual
 // controls. Keep the WebView itself full-size so camera and SAV coordinates
 // continue to match their native overlays.
 let lastScreenInsets='';
 function screenInsets(raw){
  let options;try{options=typeof raw==='string'?JSON.parse(raw):raw;}catch(_){return false;}
  if(!options||typeof options!=='object')return false;
  const html=root.document?.documentElement;if(!html)return false;
  const safe={};for(const side of ['top','right','bottom','left'])safe[side]=Math.ceil(clamp(options[side],0,512));
  const above=options.batteryAbove===true&&safe.top>=14;
  const flagsAbove=above&&safe.top>=22&&options.flagsAbove===true;
  const flagsX=Math.ceil(clamp(options.flagsX,0,2048)),flagsY=Math.ceil(clamp(options.flagsY,0,safe.top));
  const lift=flagsAbove?Math.floor(clamp(options.headerLift,0,Math.min(6,safe.top))):0;
  const geometry={};for(const name of ['notchLeft','notchRight','notchBottom','batteryLeft','batteryRight','batteryTop','batteryBottom'])geometry[name]=Math.max(0,Number(options[name])||0);
  const key=JSON.stringify({...safe,above,flagsAbove,flagsX,flagsY,lift,...geometry});if(key===lastScreenInsets)return true;lastScreenInsets=key;root.nauticDashboardInsets={...safe,...geometry,batteryAbove:above};
  for(const [side,n] of Object.entries(safe))html.style.setProperty('--nautic-safe-'+side,n+'px');
  html.classList.toggle('nautic-screen-insets',Object.values(safe).some(n=>n>0));
  html.classList.toggle('nautic-battery-above',above);
  html.classList.toggle('nautic-flags-above',flagsAbove);
  html.style.setProperty('--nautic-flags-x',flagsX+'px');
  html.style.setProperty('--nautic-flags-y',flagsY+'px');
  html.style.setProperty('--nautic-header-lift',lift+'px');
  html.style.setProperty('--nautic-header-half-lift',(lift/2)+'px');
  root.dispatchEvent(new root.Event('nautic-screen-insets-change'));
  // One layout pass refreshes the map, native camera bounds, and number tags.
  root.requestAnimationFrame?.(()=>root.dispatchEvent(new root.Event('resize')));
  return true;
 }
 root.nauticScreenInsets=screenInsets;
 try{const raw=root.NauticAndroid?.readScreenInsets?.();if(raw)screenInsets(raw);}catch(_){}
 root.NauticCentralLayout=Object.freeze({calculate,apply});
})(window);
