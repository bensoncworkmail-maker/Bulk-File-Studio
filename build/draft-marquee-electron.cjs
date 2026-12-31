'use strict';
// Exercise the real editing surface, pointer capture and native text selection.
// Use viewport coordinates from the rendered paragraphs so the tests work at
// different scale factors and with different installed fonts.
module.exports=async({panel,js,test,delay,capture})=>{
 const w=panel.webContents;
 const run=code=>js('(()=>{'+code+'})()');
 const original=await js("JSON.stringify([doc,p,historyOf(),cursor,$('paper').scrollTop])");
 const text='SET DEFINE OFF\nSET SQLBLANKLINES ON\n\nSET AUTOCOMMIT OFF\nVARIABLE M11_ROWS NUMBER';
 const seed=async(body=text,prefs={})=>{
  await run("resetLocal();Object.assign(doc,{rich:true,body:"+JSON.stringify(body)+",marks:[]});Object.assign(p,{spacing43:'normal',manual:false,bar43:'auto',blank43:true,margin43:false},"+JSON.stringify(prefs)+");render();locate(0);$('paper').scrollTop=0;");
  await delay(65);
 };
 const layout=()=>run("const a=qa('#body>.rtRow').map(el=>{const {left,right,top,bottom}=el.getBoundingClientRect();return {left,right,top,bottom,x:Math.round(left+14),y:Math.round((top+bottom)/2)}});return a");
 const send=(type,{x,y},modifiers=[])=>w.sendInputEvent({type,button:'left',clickCount:1,x:Math.round(x),y:Math.round(y),modifiers});
 const click=async(pt,mod=[])=>{send('mouseDown',pt,mod);send('mouseUp',pt,mod);await delay(65);};
 const drag=async(a,b,hold=0,check=null)=>{
  send('mouseDown',a);
  if(hold)await delay(hold);
  for(let i=1;i<=4;i++)send('mouseMove',{x:a.x+(b.x-a.x)*i/4,y:a.y+(b.y-a.y)*i/4});
  await delay(86);
  if(check)await check();
  send('mouseUp',b);await delay(85);
 };
 const state=()=>js("selectMode?[...picks].sort((a,b)=>a-b).join(','):'text'");
 const assertPicked=async(expect,label)=>{
  const got=await state();
  test(got===expect,label+' ('+got+')');
 };
 const escape=async()=>{
  for(const type of ['keyDown','keyUp'])w.sendInputEvent({type,keyCode:'Escape'});
  await delay(55);
 };
 const gap=(rows,i)=>({x:rows[i].left+92,y:(rows[i].bottom+rows[i+1].top)/2});
 try{
  w.focus();
  test(await js("defaults.blank43===true&&pickMode43(p)==='blank'"),'C+ blank selection is the default');
  test(await run("const b=q('#meta [data-a=multi43]');return b.title.includes('0.35 秒')&&b.title.includes('Esc')&&b.title===b.getAttribute('aria-label')"),'ST06 blank tooltip and accessible name');
  await seed();
  let r=await layout();
  const side={x:r[0].left-9,y:r[0].y},tail={x:r[1].right-36,y:r[1].y};
  const below={x:r[4].left+120,y:r[4].bottom+27};
  test(await run("const b=q('#meta [data-a=multi43]');return b.textContent.trim()===''&&!!b.querySelector('svg')&&b.getAttribute('aria-label').includes('元件多選')&&b.offsetWidth>=30"),'C+ icon-only button with accessible name');
  await js("hide('toast')");await capture('blank-ready');
  await drag(side,r[3],0,async()=>{
   const during=await layout();
   test(await js("!!q('.marquee43')&&qa('#body>.sel43').length===3")&&during.every((a,i)=>a.top===r[i].top),'C+ live preview without paragraph movement');
   await capture('blank-drag');
  });
  await assertPicked('0,1,3','C+ left margin skips blank paragraphs');
  await capture('blank-picked');
  await escape();
  await assertPicked('text','C+ Escape leaves component mode');
  await drag(gap(r,0),r[3]);await assertPicked('1,3','C+ paragraph gap starts a marquee');
  await seed();
  await drag(below,r[3]);await assertPicked('3,4','C+ upwards from below the last row');
  await seed();
  await drag(r[2],r[0]);await assertPicked('0,1','C+ empty paragraph starts a marquee');
  await seed();await click(r[2]);
  w.sendInputEvent({type:'char',keyCode:'X'});await delay(80);
  test(await js('doc.body')===text.replace('\n\n','\nX\n'),'C+ single click on a blank line accepts typing');
  await seed();await click(tail);
  test(await js("getSelection().isCollapsed&&getOff(qa('.rt43')[1])===parts43[1].s.length"),'C+ line-end click places caret');
  await drag(tail,r[4]);await assertPicked('text','C+ immediate drag at line end is a text selection');
  test(await js("!getSelection().isCollapsed"),'C+ immediate drag preserves native text range');
  await seed();await drag(tail,r[4],435);
  await assertPicked('1,3,4','C+ held line end enables component selection');
  await seed();await drag(r[0],r[3],425);
  test(await js("!selectMode&&!getSelection().isCollapsed&&!!getSelection().toString()"),'C+ even a long press on glyphs selects text');
  await seed();
  await drag(r[3],r[0],0,async()=>{
   // Reproduce Chromium moving the caret instead of extending the range.
   await js("getSelection().collapse(qa('.rt43')[0].firstChild,2)");
  });
  test(await js("!selectMode&&getSelection().anchorNode===qa('.rt43')[3].firstChild&&getSelection().focusNode===qa('.rt43')[0].firstChild&&getSelection().toString().includes('SET SQLBLANKLINES ON')"),'C+ reverse cross-row drag recovers a collapsed native caret');
  await seed();await click(r[0],['control']);
  await assertPicked('0','C+ Ctrl-click starts a component selection');
  r=await layout();await click(r[3],['shift']);
  await assertPicked('0,1,3','C+ Shift-click extends range');
  await click(r[1],['control']);await assertPicked('0,3','C+ Ctrl-click toggles selected component');
  await seed();await drag(side,r[4],0,escape);
  test(await js("!selectMode&&!q('.marquee43,.picking44,.pickReady44,.sel43')&&cancelDrag44===null"),'C+ Escape during drag cancels without changing mode');
  await seed();await click(below);await assertPicked('text','C+ blank area click stays in the editor');
  test(await js('doc.body')===text,'C+ selection does not change content');
  await seed();
  r=await layout();
  const right={x:r[0].right+7,y:r[0].y};
  await drag(right,{x:right.x,y:r[3].y});
  await assertPicked('0,1,3','C+ vertical sweep in right margin');
  await seed();
  await run("toolOptions();$('pick43').value='edges';act('apply43')");
  test(await js("p.margin43&&!p.blank43"),'C+ previous edge-only behaviour can be restored');
  test(await run("const b=q('#meta [data-a=multi43]');return b.title.includes('左右兩側')&&b.title.includes('Esc')&&b.title===b.getAttribute('aria-label')"),'ST06 edges tooltip and accessible name');
  await drag(below,r[3]);await assertPicked('text','C+ edge-only excludes bottom whitespace');
  await drag(side,r[1]);await assertPicked('0,1','C+ edge-only still works from the left');
  await seed();
  test(await run("settings('editor');$('pref-pick43').value='button';const ok=captureSettings()&&pickMode43(tmpPrefs)==='button';closeDialog();return ok"),'C+ editor settings share the same choices');
  await run("toolOptions();$('pick43').value='button';act('apply43')");
  await drag(side,r[1]);await assertPicked('text','C+ manual setting leaves margins alone');
  test(await run("const b=q('#meta [data-a=multi43]');return b.title.includes('先按此按鈕')&&b.title.includes('Esc')&&b.title===b.getAttribute('aria-label')"),'ST06 button tooltip and accessible name');
  test(await run("const el=q('#meta [data-a=multi43]');el.focus();return el===document.activeElement"),'C+ keyboard focus reaches the icon');
  for(const type of ['keyDown','keyUp'])w.sendInputEvent({type,keyCode:'Space'});
  await delay(85);
  test(await js("selectMode&&!!q('#mdTools [data-a=multi43]')"),'C+ icon supports keyboard entry and exit');
  await escape();
  await js("q('#meta [data-a=multi43]').focus()");
  w.sendInputEvent({type:'keyDown',keyCode:'Enter'});
  w.sendInputEvent({type:'char',keyCode:'\r'});
  w.sendInputEvent({type:'keyUp',keyCode:'Enter'});await delay(90);
  test(await js('selectMode'),'C+ Enter activates the icon');
  await escape();
  await seed();
  test(await run("const key='draft-view-214',old=localStorage.getItem(key),testPref=v=>{localStorage.setItem(key,JSON.stringify(v));return pickMode43(panelPrefs({},true))};try{return testPref({margin43:false})==='blank'&&testPref({margin43:true})==='blank'&&testPref({margin43:true,blank43:false})==='edges'&&testPref({blank43:false,margin43:false})==='button'&&testPref({blank43:'bad'})==='blank'}finally{if(old===null)localStorage.removeItem(key);else localStorage.setItem(key,old)}"),'C+ existing and invalid preferences load without losing explicit new choices');
  const long=Array.from({length:72},(_,i)=>'SQL '+i+'   '+(i===2?'field, '.repeat(62):'text')).join('\n');
  for(const manual of [false,true]){
   await seed(long,{manual,height:270});
   const row=await layout(),a={x:row[0].left-8,y:row[0].y},b=row[2];
   let grown=0;
   await drag(a,b,0,async()=>{
    const n=await js("qa('#body>.sel43').length");
    await js("$('"+(manual?'body':'paper')+"').scrollTop=175");await delay(105);
    grown=await js("qa('#body>.sel43').length");
    test(grown>n&&await js("q('#body>.sel43').dataset.unit==='0'"),'C+ viewport scroll preserves anchor '+manual);
   });
   test(await js("selectMode&&picks.has(0)&&picks.size>="+grown+"&&$('"+(manual?'body':'paper')+"').scrollTop>100"),'C+ release retains scrolled selection '+manual);
  }
  await seed();r=await layout();
  await drag(side,r[4],0,async()=>{
   await js("window.dispatchEvent(new Event('blur'))");
  });
  test(await js("!selectMode&&!q('.marquee43,.picking44,.sel43')"),'C+ window blur removes the marquee');
  await seed('A\n| X | Y |\n| --- | --- |\n| 1 | 2 |\nB');
  const cell=await run("const a=q('.grid43 td').getBoundingClientRect();return {x:a.x+15,y:a.y+8}");
  await click(cell);
  test(await js("!selectMode&&!!document.activeElement.closest('.grid43')"),'C+ cell clicks remain editable');
  panel.setContentSize(460,800);await delay(155);
  await seed(text,{theme:'light',density:'compact'});await js("hide('toast')");
  r=await layout();
  await drag(gap(r,0),r[3]);
  await assertPicked('1,3','C+ narrow 460px selection');
  test(await js("$('paper').scrollWidth<=$('paper').clientWidth+1"),'C+ narrow viewport has no horizontal overflow');
  await capture('blank-narrow');
 }finally{
  panel.setContentSize(1366,860);await delay(120);
  // An actual typing test can have autosaved while the user was holding the
  // mouse. Restore the fixture through the native write queue with a fresh rev.
  await js('writeQueue');
  const restored=await run("cancelDrag44?.();resetLocal();const [d,prefs,h,pos,scroll]="+original+";const rev=Math.max(doc.rev,versions.get(doc.id).rev)+1;Object.assign(doc,d,{rev});Object.assign(p,prefs);Object.assign(historyOf(),h);typing='';cursor=pos;render(true);$('paper').scrollTop=scroll;return flush()");
  test(restored&&await js("!dirty(doc)&&saveStatus==='ok'"),'C+ native fixture restored before subsequent persistence checks');
 }
};
