/* Enlarging the common chart/camera/sounder area is a local layout preference. */
(function(root){
 const clamp=(n,min,max)=>Math.max(min,Math.min(max,Number(n)||0));
 function calculate(value,buttonGap){
  const level=clamp(value,0,100),baseGap=clamp(buttonGap,0,24);
  // First stage consumes the free gaps only. If gaps are already zero, there is
  // nothing to consume and the slider immediately releases panel height.
  const gapStage=baseGap>0?25:0;
  const gap=gapStage?baseGap*(1-Math.min(1,level/gapStage)):0;
  const compression=Math.max(0,(level-gapStage)/(100-gapStage));
  return {level,gap:Math.round(gap*10)/10,upper:1-.44*compression,center:3+.84*compression,lower:.5-.2*compression,landscapeFactor:1-.40*compression};
 }
 function apply(value,buttonGap){
  const p=calculate(value,buttonGap),app=root.document?.getElementById('app');if(!app)return p;
  app.classList.toggle('nautic-central-expanded',p.level>0);
  app.style.setProperty('--nautic-central-gap',p.gap+'px');
  app.style.setProperty('--nautic-upper-weight',p.upper+'fr');
  app.style.setProperty('--nautic-center-weight',p.center+'fr');
  app.style.setProperty('--nautic-lower-weight',p.lower+'fr');
  app.style.setProperty('--nautic-landscape-factor',String(p.landscapeFactor));
  return p;
 }
 root.NauticCentralLayout=Object.freeze({calculate,apply});
})(window);
