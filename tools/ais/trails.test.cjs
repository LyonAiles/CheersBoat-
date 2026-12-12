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
