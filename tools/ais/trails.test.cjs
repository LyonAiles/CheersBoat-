const assert=require('node:assert/strict'),T=require('../../app/src/main/assets/nautic-ais-trails.js');
const p=(x,y)=>({x,y}),a={id:'a',points:[p(0,0),p(100,0)]},b={id:'b',points:[p(100,0),p(0,0)]},c={id:'c',points:[p(10,0),p(90,0)]};
const originals=JSON.stringify([a,b,c]),stack=T.stack([a,b,c]);assert.deepEqual(stack.map(l=>l.offset),[-8,0,8]);assert.equal(JSON.stringify([a,b,c]),originals,'geographic/projected inputs are not mutated');
for(const line of stack){const source=[a,b,c].find(x=>x.id===line.id);assert.deepEqual(line.points[0],source.points[0]);assert.deepEqual(line.points.at(-1),source.points.at(-1),'endpoints stay on the actual boat/ghost');}
const reversed=T.stack([c,a,b]);for(const line of reversed)assert.equal(line.offset,stack.find(l=>l.id===line.id).offset,'lane identity independent of packet order');
const crossing=T.stack([a,{id:'cross',points:[p(50,-50),p(50,50)]}]);assert.deepEqual(crossing.map(l=>l.offset),[0,0],'a true crossing is not a shared track');
const separate=T.stack([a,{id:'far',points:[p(0,30),p(100,30)]}]);assert.deepEqual(separate.map(l=>l.offset),[0,0]);
const pair=T.stack([a,b]);assert.ok(pair[0].points[1].y<pair[1].points[1].y,'opposite directions occupy distinct parallel lanes');
const dup=T.stack([{...a,points:[p(0,0),p(0,0),p(100,0)]},b]);assert.ok(dup[0].points.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)));
console.log('PASS screen-space trail stacking, reverse directions, stable lane order, endpoint anchors, crossings and input immutability');
const clipped=T.clip([p(0,0),p(50,0),p(100,0)]);assert.equal(clipped[0].x,8);assert.equal(clipped.at(-1).x,88,'line stops twelve pixels before ghost centre');assert.equal(T.clip([p(0,0),p(10,0)]).length,0,'short lines never draw over the glyph');
assert.equal(T.ink({color:'red'}).length,1);assert.equal(T.ink({color:'red',outline:true}).length,2);assert.equal(T.ink({color:'red',dotted:true})[0].dash,'2 2');assert.ok(T.ink({color:'red'})[0].opacity<.5);
const middle=T.interpolate({lat:0,lon:0},{lat:0,lon:1},225);assert.ok(middle.lon>0&&middle.lon<1);assert.equal(T.interpolate({lat:0,lon:0},{lat:0,lon:1},450).done,true);
console.log('PASS ghost clearance, optional outline/dense dashes, phantom line opacity and finite catch-up interpolation');
const axial=T.prepare([{id:'axis',points:[p(0,0),p(100,0)],axisStart:p(0,-1),axisEnd:p(0,-1),feature:{properties:{}}}])[0].points;assert.equal(axial[0].x,axial[1].x);assert.equal(axial.at(-1).x,axial.at(-2).x,'line head and tail follow the boat axes');
