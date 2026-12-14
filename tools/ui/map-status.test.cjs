const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
const dom=new JSDOM('<div id="wrap"></div><button id="dest"></button><button id="status"></button><span id="progress"></span><button id="sign"></button>');
try{
 const doc=dom.window.document,source=fs.readFileSync('app/src/main/assets/nautic-vector.js','utf8');
 const c={document:doc,destinationButton:doc.getElementById('dest'),destinationStatus:doc.getElementById('status'),tripProgress:doc.getElementById('progress'),wrap:doc.getElementById('wrap'),selection:false,destinationInfoDismissed:false,displayed:[],routeState:null,tripRequest:null,currentClosures:()=>[],applicableNotices:()=>[],routeImpacts:()=>[],sectionColor:()=>'',departureText:()=>'',signButton:doc.getElementById('sign'),signs:[],options:{},W:{distance:()=>0},containsSignArea:()=>true,renderWorks:()=>{}};
 vm.createContext(c);for(const name of ['showDestination','displaySigns']){const start=source.indexOf(' function '+name+'('),end=source.indexOf('\n }',start)+3;vm.runInContext(source.slice(start,end),c);}
 c.showDestination('Impossible de calculer le trajet fluvial');assert.equal(c.destinationStatus.hidden,true,'58 hidden without route');c.routeState={trip:{}};c.showDestination('Trajet');assert.equal(c.destinationStatus.hidden,false);c.routeState=null;c.selection=true;c.showDestination('Choisir une destination');assert.equal(c.destinationStatus.hidden,false,'keep active selection instructions');
 const area={north:1,south:0,west:0,east:1};c.displaySigns(null,area);assert.equal(c.signButton.hidden,true,'583 hidden when empty');c.displaySigns({items:[{lat:.5,lon:.5}]},area);assert.equal(c.signButton.hidden,false,'583 reappears when data arrives');c.displaySigns(null,area);assert.equal(c.signButton.hidden,true,'583 hides on empty new area');
 console.log('PASS contextual route and sign statuses, recovery after empty data');
}finally{dom.window.close()}
