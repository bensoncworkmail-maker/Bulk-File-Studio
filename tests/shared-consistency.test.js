'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {documentFromHTML}=require('./helpers/dom');
const src=file=>fs.readFileSync(require.resolve('../src/'+file),'utf8');
function setup(){
 const document=documentFromHTML(src('index.html'));
 const window={studioPagination:require('../src/list-pagination'),innerWidth:800,innerHeight:600};
 vm.runInNewContext(src('favorites.js'),{window,document,innerWidth:800,innerHeight:600,setTimeout,clearTimeout});
 return {document,api:window.favoritesUI};
}
test('DS112–113 keep single commands direct, preserve identity and isolate destructive actions',()=>{
 const {api}=setup();
 const inputs=['open','copy path','delete','copy name','send'].map(label=>({label,danger:label==='delete'}));
 const actions=api.groupActions(inputs,[['copy',/^copy/],['send',/^send/]]);
 assert.deepEqual(Array.from(actions,x=>x.label),['open','send','copy','delete']);
 assert.equal(actions[2].children[1],inputs[3]);
 assert.equal(actions[3],inputs[2]);
});
test('DS114–120 keep the root visible and route only the chosen child at bottom right',async()=>{
 const {document,api}=setup(),root=document.getElementById('favorite-context-menu');
 document.body=document.createElement('body');
 root.getBoundingClientRect=()=>({left:560,right:790});
 root.offsetHeight=250;root.offsetWidth=230;
 const make=document.createElement.bind(document);
 document.createElement=k=>Object.assign(make(k),{offsetWidth:224,offsetHeight:120,remove(){this.removed=true;}});
 let calls=0;
 api.showMenu({clientX:790,clientY:590},[{label:'copy',children:[{label:'A',disabled:true},{label:'B',run:()=>calls++}]}]);
 const b=root.children[0];
 b.getBoundingClientRect=()=>({top:580});
 await b.dispatch('click');
 const sub=document.body.children[0];
 assert.equal(b.getAttribute('aria-expanded'),'true');
 assert.equal(root.classList.contains('hidden'),false);
 assert.equal(sub.style.left,'338px');assert.equal(sub.style.top,'472px');
 assert.equal(sub.children[0].disabled,true);
 await sub.children[1].dispatch('click');
 assert.equal(calls,1);assert.ok(sub.removed);assert.ok(root.classList.contains('hidden'));
});
test('DS101 and DS131 shared sizing stays scoped to expanded navigation',()=>{
 assert.doesNotMatch(src('workspace-206.css'),/#notes-search\s*\{[^}]*max-width:760px/);
 assert.doesNotMatch(src('everything-209.css'),/\.filters \.field\s*\{[^}]*max-width:760px/);
 assert.match(src('favorites.css'),/body\.w206:not\(\.w-mini\).*\.notes-sidebar-head/);
});
