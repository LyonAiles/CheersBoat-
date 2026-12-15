/* One attention signal per movement episode; nearby start events form a single series. */
(function(root){
 function movementGate(){const states=new Map();let lastStart=-Infinity,lastSound=-Infinity;
  return {
   observe(r,{moving,eligible,now}){
    const id=String(r.mmsi),s=states.get(id)||{time:-Infinity,announced:false,stopSince:null,stopReports:0,seen:now};
    if(r.time<=s.time)return false;s.time=r.time;s.seen=now;states.set(id,s);
    if(!eligible)return false;
    if(moving){s.stopSince=null;s.stopReports=0;if(s.announced)return false;s.announced=true;const grouped=now-lastStart<45000||now-lastSound<60000;lastStart=now;if(grouped)return false;lastSound=now;return true;}
    // Missing frames, slow reports and loss of reception never count as a stop.
    if(Number.isFinite(r.speed)&&r.speed<=.7){if(s.stopSince===null)s.stopSince=now;s.stopReports++;if(s.stopReports>=2&&now-s.stopSince>=60000)s.announced=false;}
    else{s.stopSince=null;s.stopReports=0;}
    return false;
   },
   prune(now){for(const [id,s]of states)if(now-s.seen>7200000)states.delete(id);},
   clear(){states.clear();}
  };
 }
 if(typeof module!=='undefined')module.exports={movementGate};else root.NauticAISNotify={movementGate};
})(globalThis);
