const assert=require('node:assert/strict'),P=require('../../app/src/main/assets/nautic-portability.js');
const raw=P.make({theme:'day',scale:100,accent:'#123456',password:'SECRET',boatName:'Cheers',camera:'rtsp://secret',gps:{lat:5,lon:1}},'nl');
assert.ok(!/SECRET|Cheers|rtsp|gps/.test(raw));assert.deepEqual(P.read(raw),{appearance:{theme:'day',scale:100,accent:'#123456'},language:'nl'});
assert.throws(()=>P.read('{"format":"cheersboat-appearance","version":1,"appearance":{"scale":2000}}'));
assert.throws(()=>P.read('{"format":"cheersboat-appearance","version":0,"appearance":{"scale":100}}'));
assert.deepEqual(P.read('{"format":"cheersboat-appearance","version":1,"appearance":{"theme":"day","password":"ignore","__proto__":{"unsafe":true}}}').appearance,{theme:'day'});
console.log('PASS: versioned appearance transfer, explicit allowlist, no secrets or unsafe settings');

assert.equal(P.read(P.make({theme:'day'},'it')).language,'it');

for(const lang of ['es','de'])assert.equal(P.read(P.make({theme:'day'},lang)).language,lang);
