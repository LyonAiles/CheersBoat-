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
  app.classList.toggle('nautic-central-expanded',p.level>0);
  app.style.setProperty('--nautic-central-gap',p.gap+'px');
  for(const name of ['singleBase','doubleBase','lowerBase','single','double','lower']){
   app.style.setProperty('--nautic-central-'+name.replace(/[A-Z]/g,c=>'-'+c.toLowerCase()),p[name]);
  }
  app.style.setProperty('--nautic-landscape-factor',String(p.landscapeFactor));
  return p;
 }
 root.NauticCentralLayout=Object.freeze({calculate,apply});
})(window);
