import vm from 'node:vm';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const source=fs.readFileSync('agents.js','utf8');
const panes=[{pane:'p1',terminal:'t1',tab:'t',name:'Alpha',status:'working',app:'pi'},{pane:'p2',terminal:'remote/t2',tab:'t',status:'idle'},{pane:'shell',terminal:'shell',tab:'t',status:null},{pane:'mod',terminal:null,tab:'t',status:'working'},{pane:'foreign',terminal:'t3',tab:'other',status:'blocked'}];
const spaces=[{id:'w',tabs:[{id:'t',name:'One'}]},{id:'foreign',tabs:[{id:'other',name:'Other'}]}];
const native=[{address:'t1',space:'w'},{address:'foreign/t',space:'foreign'}];
async function run(agents,source, exercise = methods => methods.localAgents.call({worldId:'w'}), overrides = {}) {
 const context=vm.createContext({});
 const api={agents,panes:()=>panes,spaces:()=>spaces,focused:()=>({space:'w'}),home:()=>'/tmp',run(){},closeOverlay(){},openOverlay(){},props(){},setShared(){},shared(){},window:()=>({visible:true}),...overrides};
 function host(name,exports){return new vm.SyntheticModule(Object.keys(exports),function(){for(const[k,v] of Object.entries(exports))this.setExport(k,v)},{context,identifier:name});}
 const h=host('herdr',api),g=host('gpui-kit',{div(){}}), m=new vm.SourceTextModule(source,{context});
 m.linkRequests(m.moduleRequests.map(r=>r.specifier==='herdr'?h:g));m.instantiate();await m.evaluate();
 return JSON.parse(JSON.stringify(exercise(m.namespace.agentMethods ?? m.namespace.identity)));
}
async function check(s){
 assert.deepEqual(await run(()=>native,s),[native[0]]);
 const fallback=await run({},s);
 assert.deepEqual(fallback.map(a=>a.address),['t1','remote/t2']);
 assert.equal(fallback[0].pane_name,'Alpha');assert.equal(fallback[1].tab_name,'One');assert.equal(fallback[1].status,'idle');
}
const notices=new Map(), closed=[];
await run(()=>native,source,methods=>{
 const cx={stop_propagation(){},notify(){}};
 const origin={instanceId:'world',worldId:'w',pane:'p1',tab:'t',fromSession:'npc'};
 const world={...methods,...origin,tabId:'t',choosingAgent:true,activate(g){assert.equal(g.action,'spaces');this.choosingSpace=true;}};
 world.pickerKey({key:'tab',modifiers:{control:true}},cx);assert.ok(world.choosingAgent);
 world.pickerKey({key:'tab'},cx);assert.equal(world.choosingAgent,false);assert.ok(world.choosingSpace);
 world.choosingSpace=false;world.terminalDialog={id:'terminal',session:'npc'};
 const dialog={...methods,worldId:'w',picker:{origin}};
 dialog.pickerKey({key:'tab'},cx);dialog.close();
 assert.ok(world.consumePortal({space:'w',pane:'p1',tab:'t'},cx));
 assert.deepEqual(closed,['picker','terminal']);assert.ok(world.choosingSpace);assert.equal(world.terminalDialog,null);
 return true;
},{props:()=>({overlay:'picker'}),closeOverlay:id=>closed.push(id),shared:k=>notices.get(k),setShared:(k,v)=>notices.set(k,v)});
const twoSpaces = [{id:'w',tabs:[]},{id:'foreign',active:true,tabs:[{id:'other',name:'Sekai Command'}]}];
await run(()=>native,source,methods=>{
 assert.equal(methods.findCommandAgent.call({worldId:'w'}),null);
 assert.equal(methods.findCommandAgent.call({worldId:'foreign'}).address,'t3');
 assert.equal(methods.localAgents.call({}).length,0);
 return true;
},{spaces:()=>twoSpaces});
await run(()=>native,fs.readFileSync('identity.js','utf8'),methods=>{
 let focusCount=0;
 const view={...methods,isLayout:true,worldId:'w',wasActive:true,agentNpcs:['old'],keys:new Set(['up']),
   saveWorldState(){assert.equal(this.worldId,'w');},closeWorldDialogs(){},initAgentNpcs(){this.agentNpcs=[];},
   loadWorldState(){assert.equal(this.worldId,'foreign');assert.equal(this.agentNpcs.length,0);},consumePortal(){return false;},
   handle:{is_focused:()=>focusCount>0,focus(){focusCount++;}}};
 view.syncFocus({notify(){}}); view.syncFocus({notify(){}});
 assert.equal(focusCount,1);assert.equal(view.keys.size,0);
 return true;
},{spaces:()=>twoSpaces});
const commands=[], transfers=[];
const destinations=[{id:'a',active:true,tabs:[{id:'ta'}]},{id:'b',tabs:[{id:'tb'}]}];
await run(()=>native,fs.readFileSync('identity.js','utf8'),methods=>{
 const tasks=[];const cx={timer:{after(ms,callback){assert.equal(ms,0);tasks.push(callback);}},notify(){}};
 const view={...methods,syncFocus(){this.finishWorkspaceTrip({space:destinations.find(s=>s.active).id});}};
 for (const isLayout of [false,true]) {
   let focused=false;
   const current={...methods,isLayout,choosingSpace:true,workspaceTrip:{target:'old'},handle:{focus(){focused=true;}}};
   current.selectWorkspace(cx,destinations[0]);
   assert.ok(focused);assert.equal(current.choosingSpace,false);assert.equal(current.workspaceTrip,null);
   assert.equal(commands.length,0);assert.equal(tasks.length,0);
 }
 view.selectWorkspace(cx,destinations[1]);
 tasks.shift()(cx);
 assert.equal(commands.length,1); // Wait for Herdr, not the source's still-selected pane.
 destinations[0].active=false; destinations[1].active=true;
 view.observeFocus(cx);tasks.shift()(cx);view.finishWorkspaceTrip({space:'b'});
 assert.deepEqual(commands.map(([cmd])=>cmd),['space.select','pane.focus']);
 assert.equal(commands[1][1].pane,'pb');assert.equal(transfers[0].tab,'tb');
 let focused=false;
 const destination={...methods,worldId:'b',pane:'pb',tabId:'tb',wasActive:true,handle:{focus(){focused=true;},is_focused:()=>focused},consumePortal:()=>false};
 destination.syncFocus({notify(){}});assert.equal(focused,true);
 destinations[1].tabs.push({id:'pin'});
 destinations[1].active=false;destinations[0].active=true;
 view.selectWorkspace(cx,destinations[1]);
 destinations[1].active=true;destinations[0].active=false;
 view.finishWorkspaceTrip({space:'b',pane:'pb'});
 assert.equal(commands.at(-1)[1].pane,'pinned');
 view.selectWorkspace(cx);view.finishWorkspaceTrip({space:'b'});
 destinations[1].active=false;destinations.push({id:'c',active:true,tabs:[]});
 view.finishWorkspaceTrip({space:'c'});assert.equal(commands.at(-1)[0],'tab.new');assert.equal(commands.at(-1)[1].props.worldId,'c');
 view.isLayout=true;view.selectWorkspace(cx,destinations[0]);view.finishWorkspaceTrip({space:'c'});
 assert.equal(commands.at(-1)[0],'space.select');
 return true;
},{spaces:()=>destinations,panes:()=>[{mod:'sekai',pane:'pa',tab:'ta'},{mod:'sekai',pane:'pb',tab:'tb'},{mod:'sekai-pin-v0-1-8',pane:'pinned',tab:'pin'}],focused:()=>({space:'b',tab:'tb',pane:'pb'}),run:(...cmd)=>commands.push(cmd),shared:key=>key==='sekai.focusRequest'?transfers[0]:null,setShared:(key,request)=>{if(key==='sekai.focusRequest')transfers.push(request);}});
let requestId='return';
await run(()=>native,fs.readFileSync('identity.js','utf8'),methods=>{
 const tasks=[];let owner='terminal';
 const cx={timer:{after(ms,fn){assert.equal(ms,0);tasks.push(fn);}},notify(){}};
 const view={...methods,worldId:'w',pane:'p1',tabId:'t',wasActive:true,terminalDialog:{session:'npc'},
   handle:{is_focused:()=>owner==='world',focus(){owner='world';}},consumePortal(){
     if(!this.terminalDialog || requestId!=='return')return false;
     this.terminalDialog=null;this.focusAttempts=3;return true;
   }};
 view.observeFocus(cx);view.observeFocus(cx);assert.equal(tasks.length,1);
 tasks.shift()(cx);assert.equal(owner,'terminal'); // No grab in the turn that closes the overlay.
 tasks.shift()(cx);assert.equal(owner,'world'); // No 150ms idle tick needed.
 view.observeFocus(cx);assert.equal(tasks.length,0);
 requestId='next';view.observeFocus(cx);owner='terminal';view.terminalDialog={session:'new'};
 tasks.shift()(cx);assert.equal(owner,'terminal');assert.equal(tasks.length,0);
 return true;
},{focused:()=>({space:'w',pane:'p1',tab:'t'}),shared:key=>key==='sekai.portalRequest'?{id:requestId}:null});
if(process.argv[2]==='negative') {
 let rejected=false;try{await check(source.replace('if (typeof herdrAgents === "function")','if (true)'));}catch(e){rejected=true;console.log('known broken unguarded native agents export rejected:',String(e));}assert(rejected);
}else {await check(source);console.log('agent lookup, workspace routing and next-turn focus handoffs passed');}
