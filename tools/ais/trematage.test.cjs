const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('app/src/main/assets/nautic-dashboard.js','utf8'),code=source.slice(source.indexOf(' window.nauticAISTrematage='),source.indexOf(' trematage.oncontextmenu='));
for(const [state,pending,expected]of [[{active:false,busy:false},false,1],[{active:true,busy:false},false,0],[{active:false,busy:true},false,0],[{},false,0],[{active:false,busy:false},true,0]]){
 let clicks=0;const context={window:{},bridge:{},pending,call:()=>JSON.stringify(state),logOperation:()=>{},trematage:{click(){clicks++}}};vm.createContext(context);vm.runInContext(code,context);context.window.nauticAISTrematage();assert.equal(clicks,expected,'never toggle an active/busy/unknown Trématage state');
}
console.log('PASS AIS automatic command never deactivates active Trématage or interferes with a pending command');
