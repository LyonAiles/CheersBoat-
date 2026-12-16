const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
const dom=new JSDOM('<div id="wrap"></div><button id="dest"></button><button id="status"></button><span id="progress"></span><button id="sign"></button>');
try{
 const doc=dom.window.document,source=fs.readFileSync('app/src/main/assets/nautic-vector.js','utf8');
 const c={document:doc,destinationButton:doc.getElementById('dest'),destinationStatus:doc.getElementById('status'),tripProgress:doc.getElementById('progress'),wrap:doc.getElementById('wrap'),selection:false,destinationInfoDismissed:false,displayed:[],routeState:null,tripRequest:null,currentClosures:()=>[],applicableNotices:()=>[],routeImpacts:()=>[],sectionColor:()=>'',departureText:()=>'',signButton:doc.getElementById('sign'),signs:[],options:{},W:{distance:()=>0},containsSignArea:()=>true,renderWorks:()=>{}};
 vm.createContext(c);for(const name of ['showDestination','displaySigns']){const start=source.indexOf(' function '+name+'('),end=source.indexOf('\n }',start)+3;vm.runInContext(source.slice(start,end),c);}
 c.showDestination('Impossible de calculer le trajet fluvial');assert.equal(c.destinationStatus.hidden,true,'58 hidden without route');c.routeState={trip:null};c.showDestination('Aucun trajet fluvial connu');assert.equal(c.destinationStatus.hidden,false,'failed route is visible');c.routeState={trip:{}};c.showDestination('Trajet');assert.equal(c.destinationStatus.hidden,false);c.routeState=null;c.selection=true;c.showDestination('Choisir une destination');assert.equal(c.destinationStatus.hidden,false,'keep active selection instructions');
 const area={north:1,south:0,west:0,east:1};c.displaySigns(null,area);assert.equal(c.signButton.hidden,true,'583 hidden when empty');c.displaySigns({items:[{lat:.5,lon:.5}]},area);assert.equal(c.signButton.hidden,false,'583 reappears when data arrives');c.displaySigns(null,area);assert.equal(c.signButton.hidden,true,'583 hides on empty new area');
 const routes=[],choices=[];
 const first=source.indexOf(' async function selectDestination('),last=source.indexOf(' function calculateTrip(',first);
 const lands=[];const flow={window:{nauticLandRoute:{open:(...args)=>lands.push(args),start:(...args)=>lands.push(args)}},showDestination:()=>{},tripSummary:()=>'',selection:{type:'end'},stableFix:{lat:47,lon:-1},currentDeparture:()=>null,validPoint:p=>Number.isFinite(p.lat)&&Number.isFinite(p.lon),choose:(type,start)=>{flow.selection={type,start};choices.push([type,start]);},calculateTrip:(...args)=>routes.push(args)};
 vm.createContext(flow);vm.runInContext(source.slice(first,last),flow);
 flow.selectDestination({lat:47.1,lng:-1.1});assert.equal(routes.length,1);assert.equal(routes[0][1].lat,47.1);assert.equal(routes[0][1].lon,-1.1);assert.equal(routes[0][3],true,'map destination routes to the exact selected point');
 flow.stableFix=null;flow.selection={type:'end'};flow.selectDestination({lat:47.2,lng:-1.2});assert.equal(choices.at(-1)[0],'pointStart');assert.equal(choices.at(-1)[1].lat,47.2);
 flow.selectDestination({lat:47.3,lng:-1.3});assert.equal(routes.at(-1)[0].lat,47.3);assert.equal(routes.at(-1)[1].lat,47.2);
 flow.selection={type:'roadEnd'};flow.selectDestination({lat:47.4,lng:-1.4});assert.equal(lands.at(-1)[1],'car');assert.equal(lands.at(-1)[0].lat,47.4);flow.selection={type:'footEnd'};flow.selectDestination({lat:47.5,lng:-1.5});assert.equal(lands.at(-1)[1],'foot');
 flow.window.nauticSelectLandDeparture({lat:47.5,lon:-1.5,mode:'foot'});flow.selectDestination({lat:47.6,lng:-1.6});assert.equal(lands.at(-1)[1].lat,47.6);
 console.log('PASS contextual route and sign statuses, point selection with and without GPS, recovery after empty data');
}finally{dom.window.close()}
