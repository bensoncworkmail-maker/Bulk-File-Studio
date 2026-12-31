'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {StickerCloseGuard}=require('../src/sticker-close-guard');
const model=require('../src/sticker-content');

function fixture(timeout=500){
 const messages=[];
 const entry=(id,kind='draft')=>({
  id,detail:{kind},window:{
   isDestroyed:()=>false,webContents:{send:(channel,token)=>messages.push([id,channel,token])}
  }
 });
 const a=entry('a'),b=entry('b'),other=entry('c','record');
 const manager={windows:new Map([a,b,other].map(w=>[w.id,w]))};
 const guard=new StickerCloseGuard(manager,timeout);
 const releases=()=>messages.filter(m=>m[1]==='log-sticker-release-close').map(m=>m[0]);
 return {guard,manager,messages,releases,entry,a,b,other};
}
test('ST01 a paint timeout, unrelated renderer or late ready never releases an obsolete unpin',async()=>{
 const {EventEmitter}=require('node:events');
 const {guard,a,b}=fixture(30);
 a.window=new EventEmitter();
 a.contentReady=true;
 const pending=guard.waitForEditor(a);
 guard.editorReady(b);
 await assert.rejects(guard.waitForEditor(a),/正在等待/);
 await assert.rejects(pending,/保留釘選/);
 assert.equal(a.window.listenerCount('closed'),0);
 assert.equal(a.awaitingUnpin,undefined);
 const closing=guard.waitForEditor(a);
 a.window.emit('closed');
 await assert.rejects(closing,/狀態已變更/);
 guard.editorReady(a);
 assert.equal(a.awaitingUnpin,undefined);
});
test('ST01–02 a group requires all editor owners and the same token, never a duplicate, stale or non-editor reply',async()=>{
 const {guard,releases,messages,a,b,other}=fixture();
 let commits=0;
 const pending=guard.run(()=>++commits),token=messages[0][2];
 assert.equal(messages.length,2);
 await assert.rejects(guard.run(()=>++commits),/正在確認/);
 assert.equal(guard.reply(other,token,true),false);
 assert.equal(guard.reply(a,token+1,true),false);
 assert.equal(guard.reply(a,token,true),true);
 assert.equal(guard.reply(a,token,true),false);
 assert.equal(commits,0);
 assert.equal(guard.reply(b,token,true),true);
 assert.equal(await pending,1);
 assert.deepEqual(releases(),['a','b']);
 assert.equal(guard.reply(b,token,true),false);
});
test('ST02 denial, cancellation, missing responses and errors never drop a pin or strand the other editor',async()=>{
 for(const failure of ['refuse','timeout','crash','added','replaced','loading','commit']){
  const {guard,manager,entry,releases,messages,a,b}=fixture(failure==='timeout'?20:500);
  let changed=false;
  const pending=guard.run(()=>{
   if(failure==='commit')throw Error('write refused');
   changed=true;
  });
  const token=messages[0][2];
  guard.reply(a,token,true);
  if(failure==='crash')b.window.isDestroyed=()=>true;
  if(failure==='added')manager.windows.set('d',entry('d'));
  if(failure==='replaced')manager.windows.set('b',entry('b'));
  if(failure==='loading')b.window.webContents.isLoadingMainFrame=()=>true;
  if(failure!=='timeout')guard.reply(b,token,failure!=='refuse');
  await assert.rejects(pending);
  assert.equal(changed,false,failure);
  assert.equal(guard.pending,null,failure);
  assert.ok(releases().includes('a'),failure);
  assert.equal(guard.reply(b,token,true),false);
 }
});
test('ST02 timing out a previous attempt cannot unlock the next close',async()=>{
 const {guard,messages,a,b}=fixture(30);
 await assert.rejects(guard.run(()=>assert.fail('timeout committed')),/未回應/);
 const old=messages[0][2];
 const next=guard.run(()=>true);
 assert.equal(guard.reply(a,old,true),false);
 const token=messages.at(-1)[2];
 guard.reply(a,token,true);guard.reply(b,token,true);
 assert.equal(await next,true);
});
test('ST04 mixed and nested runs share one selection decision, survive a picture and retain other styles',()=>{
 const styled=(tag,style={},children=['B'])=>({tag,style,title:'note',children});
 const a={row:0,at:1},b={row:2,at:1};
 for(const [tag,style] of [['strong',{fontWeight:'700'}],['em',{fontStyle:'italic'}],['u',{textDecorationLine:'underline'}],['s',{textDecorationLine:'line-through'}]]){
  const second=tag==='u'?'line-through':'underline';
  const rows=[{s:'AB',mark:{spans:['A',styled(tag,{},[styled('span',{color:'#6644dd',textDecoration:second})])]},after:{index:0}},
   {s:'',mark:{}},{s:'CD',mark:{}}];
  const first=model.formatRange(rows,a,b,style);
  const payload=model.pack(first,true);
  assert.deepEqual(payload.refs,[{index:0,offset:2}]);
  assert.equal(payload.body,'AB\nCD');
  const reopened=model.unpack(payload);
  for(const i of [0,2]){
   const part=reopened[i].mark.spans.find(x=>x.style);
   assert.ok(part.style[Object.keys(style)[0]].includes(Object.values(style)[0]),tag);
  }
  const off=model.formatRange(reopened,a,b,style);
  assert.equal(off[2].mark.spans,undefined);
  assert.equal(off[0].mark.spans[1].title,'note');
  assert.equal(off[0].mark.spans[1].style.color,'#6644dd');
  assert.equal(off[0].mark.spans[1].style.textDecorationLine,second);
  assert.equal(off[0].mark.spans[0],'A');
  assert.equal(off[2].s,'CD');
 }
});
