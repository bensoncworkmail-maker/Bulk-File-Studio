'use strict';
// Test entry point only. The installed app has no setting to enable automation.
const { app, dialog, globalShortcut, BrowserWindow, webContents } = require('electron');
const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os'),
  assert = require('node:assert/strict');
const [home, dest] = process.argv.slice(-2);
assert.equal(fs.realpathSync.native(path.dirname(home)), fs.realpathSync.native(os.tmpdir()));
assert.match(path.basename(home), /^bfs-electron-check-[a-zA-Z0-9]+$/);
assert.equal(path.dirname(dest), path.resolve('dist/preview-evidence'));
app.setPath('appData', home);
app.setPath('userData', home);
app.setPath('sessionData', home);
app.setVersion(require('../package.json').version);
app.requestSingleInstanceLock = () => true;
// In-memory shortcut registration keeps the acceptance test off the real desktop.
const registered = new Set();
globalShortcut.register = (key) => {
  if (registered.has(key)) return false;
  registered.add(key);
  return true;
};
globalShortcut.unregister = (key) => registered.delete(key);
globalShortcut.unregisterAll = () => registered.clear();
globalShortcut.isRegistered = (key) => registered.has(key);
dialog.showErrorBox = (title, s) => {
  console.error(title, s);
  app.exit(2);
};
const delay = (ms) => new Promise((r) => setTimeout(r, ms));
let started = false;
const steps = [];
const test = (condition, name) => {
  assert.ok(condition, name);
  steps.push(name);
};

// Isolated files and SQLite only. Disable the system tray and intercept native choosers.
require('../src/desktop-shell').DesktopShell.prototype.ensureTray = () => false;
// The entire fixture, including preferences, lives in the isolated profile.
const store = new (require('../src/productivity-store').ProductivityStore)(path.join(home, 'productivity.json'));
const demo = [
  [
    '跟進客戶進度',
    '日常回覆',
    '{{customer}} 您好，\n\n關於 {{project}} 的最新進度，已於 {{today}} 完成測試。\n請確認是否可以安排交付，謝謝。',
  ],
  ['會議時間確認', '日常回覆', '請確認 {{time}} 的會議時間。'],
  ['版本更新通知', '專案管理', '已完成更新，詳情請參閱附件。'],
  ['程式碼審查清單', '開發', 'Review {{branch}} and confirm tests.'],
  ['查詢課程資料', 'SQL', 'SELECT * FROM TRAINING WHERE ID = :id'],
  ['交付前檢查清單', '專案管理', '## 合併前\n- 確認測試結果\n- 更新版本紀錄'],
  ['長標題的片段名稱與檔案記錄'.repeat(5), '開發', '<script>demo</script>'],
  ['備份完成', '專案管理', '{{today}} 已建立備份。'],
];
for (const [name, category, body] of demo) store.save('snippets', { name, category, body });
const first = store.get().snippets[0];
const errors = [];
const nativeConfirmations = [];
dialog.showMessageBox = async (...args) => {
  const options = args.at(-1);
  nativeConfirmations.push(options);
  return { response: options.cancelId ?? 1 };
};
dialog.showOpenDialog = async () => ({ canceled: true, filePaths: [] });
dialog.showSaveDialog = async () => ({ canceled: true });
app.on('web-contents-created', (_, c) => {
  c.on('console-message', (e) => {
    if (
      e.level === 'error' &&
      /(index|prompt-builder|snippet-capture|snippet-picker)\.html$/.test(c.getURL()) &&
      !/frame-ancestors/.test(e.message)
    ) {
      errors.push(e.message);
      console.error(e.message, e.lineNumber);
    }
  });
  c.once('did-finish-load', async () => {
    if (started || !c.getURL().endsWith('index.html')) return;
    started = true;
    const w = BrowserWindow.fromWebContents(c);
    const js = (exp, target = c) => target.executeJavaScript(exp);
    const wait = async (exp, target = c) => {
      for (let i = 0; i < 60; i++) {
        if (await js(exp, target)) return;
        await delay(80);
      }
      throw Error('timeout ' + exp);
    };
    const click = async (sel, target = c) => {
      const ref = 'document.querySelector(' + JSON.stringify(sel) + ')';
      assert.ok(await js(ref + '?.getClientRects().length', target), 'invisible action ' + sel);
      if (target !== c && ['#pb-close-panel', '#close', '[type=submit]'].includes(sel))
        await js('setTimeout(()=>' + ref + '.click(),40);true', target);
      else await js(ref + '.click()', target);
      await delay(170);
    };
    const snap = async (name, target = c) => {
      await delay(155);
      const image = await target.capturePage();
      fs.writeFileSync(dest + '-' + name + '.png', image.toPNG());
    };
    try {
      w.setSize(1440, 900);
      await delay(900);

      const scale = await js('window.devicePixelRatio');
      const $ = (sel, scope = 'document') => scope + '.querySelector(' + JSON.stringify(sel) + ')';
      const shadow = $('#sn-workspace') + '.shadowRoot';
      const input = async (sel, value, target = c, scope = 'document') => {
        await js(
          '(()=>{const n=' +
            $(sel, scope) +
            ';n.value=' +
            JSON.stringify(value) +
            ';n.dispatchEvent(new Event("input",{bubbles:true}));if(n.tagName==="SELECT")n.dispatchEvent(new Event("change",{bubbles:true}))})()',
          target,
        );
        await delay(130);
      };
      const panel = async (page) => {
        for (let i = 0; i < 80; i++) {
          let x = webContents
            .getAllWebContents()
            .find((k) => k.getURL().endsWith('/' + page + '.html') && !k.isLoading());
          if (x) return x;
          await delay(90);
        }
        throw Error(page);
      };
      const sclick = async (name) => {
        const element = $('[data-a="' + name + '"]', shadow);
        test(await js(element + '?.getClientRects().length && !' + element + '.disabled'), 'action ' + name);
        await js(element + '.click()');
        await delay(180);
      };
      const fits = async (sel, target = c, scope = 'document') =>
        js('(()=>{const n=' + $(sel, scope) + ';return n.scrollWidth<=n.clientWidth+2})()', target);
      await js("window.promptBuilderAPI.update({type:'view-size',value:{mode:'full',key:'objective',size:158}}).then(()=>true)");

      await js(`(async()=>{
        await window.settingsUI.update({theme:'light',density:'standard',notesWorkspace:{profile:'new'}});
        window.workspace206.refresh();window.favoritesUI.show('snippets');
      })()`);
      await delay(450);
      test(await js("!document.querySelector('#pb-objective') && document.documentElement.dataset.theme==='light'"),'cold light workspace');
      // Observe the menu and all submitted frames, including the IPC wait.
      // Persist counts only, never window contents.
      const paint=[];
      c.beginFrameSubscription(false,image=>{
        const pixels=image.toBitmap(),{width,height}=image.getSize();
        const bins=new Map();
        let n=0,dark=0,dominant=0;
        for(let y=Math.floor(height*.18);y<height*.9;y+=6){
          for(let x=16;x<width-16;x+=6){
            const rgb=pixels.readUInt32LE((y*width+x)*4)&0xffffff;
            const count=(bins.get(rgb)||0)+1;
            bins.set(rgb,count);
            dominant=Math.max(dominant,count);
            if((rgb>>>16)<60&&((rgb>>>8)&255)<60&&(rgb&255)<60)dark++;
            n++;
          }
        }
        paint.push({n,dark,navy:bins.get(0x090e1b)||0,dominant});
      });
      let frames;
      try{
        await click('#w-pages');
        frames=await js(`(async()=>{
          const root=document.querySelector('#prompt-builder-root'),samples=[];
          const item=[...document.querySelectorAll('#w-menu button')].find(b=>b.textContent.trim()==='提示詞產生器');
          if(!item)throw Error('prompt command missing from More');
          item.click();
          let visible=0;
          for(let frame=0;frame<150;frame++){
            await new Promise(resolve=>requestAnimationFrame(resolve));
            const objective=document.getElementById('pb-objective');
            const active=!!root.clientWidth,shown=active&&objective&&getComputedStyle(objective).visibility==='visible';
            samples.push({active,shown:!!shown,theme:root.dataset.theme,inert:root.inert,design:root.dataset.design,
              width:objective?.getBoundingClientRect().width,advanced:!!document.getElementById('pb-advanced')?.getClientRects().length,
              height:objective?.getBoundingClientRect().height,chars:document.getElementById('pb-preview')?.value.length});
            if(shown&&++visible===3)break;
          }
          return samples;
        })()`);
        await delay(280);
      }finally{c.endFrameSubscription();}
      const displayed=frames.filter(s=>s.shown);
      const failed=paint.filter(s=>!s.n||s.dark>s.n*.85||s.dominant>s.n*.995);
      fs.writeFileSync(dest+'-frames.json',JSON.stringify({scale,frames,paint,failed}));
      console.log('PROMPT_FRAMES',JSON.stringify({scale,paint:paint.length,failed:failed.length,samples:frames.length,first:displayed[0]}));
      test(paint.length>=2&&!failed.length,'first menu visit has no dark or blank frame');
      test(frames.every(s=>!s.active||s.theme==='light')&&displayed.length===3&&displayed.every(s=>!s.inert&&s.chars>0&&Math.abs(s.height-158)<2),'first visible frames use saved size and preview');
      test(displayed.every(s=>s.design==='improved'&&!s.advanced&&s.width>0&&Math.abs(s.width-displayed[0].width)<2),
        'UD172 stable first layout without a transient advanced section');
      if(process.env.BFS_CHECK_FIRST_OPEN==='1'){
        assert.deepEqual(errors,[]);
        fs.writeFileSync(dest+'.json',JSON.stringify({version:app.getVersion(),scale,steps,errors}));
        app.exit(0);
        return;
      }
      await wait("document.querySelector('#pb-preset') && !document.querySelector('#prompt-builder-root').inert");
      await delay(380);
      test(await js($('#pb-copy') + '.disabled'), 'empty objective blocks copy');
      await click('[data-jump="context"]');
      test(await js($('[data-view-group="context"]') + '.open'), 'section navigation opens closed details');
      test(await js("document.querySelector('.pb-jump').getBoundingClientRect().top<=document.querySelector('#pb-editor').getBoundingClientRect().top+1"),'section bar flush with scrollport');
      test(await js("document.querySelector('[data-jump=context]').getAttribute('aria-current')==='location'"),'jump reflects focused section');
      test(await js("document.querySelectorAll('.pb-menu-items [data-export]').length===3&&!document.querySelector('.pb-preview-card [data-export]')"),'export commands grouped in more');
      test(await js("!document.getElementById('pb-advanced').getClientRects().length&&!document.querySelector('[data-jump=advanced]').getClientRects().length"),'UD131 no duplicate advanced tools');
      await click('.pb-toolbar-menu summary');
      test(await js("['layout-edit','shortcuts','settings'].every(k=>document.getElementById('pb-'+k).getClientRects().length)"),'UD132 all advanced tools in menu');
      await click('.pb-toolbar-menu summary');
      await click('[data-jump="task"]');
      await input('#pb-objective', '整理交付文件');
      await input('#pb-req', '檢查格式。');
      await wait($('#pb-preview') + '.value.includes("整理交付文件")');
      test(await js('!' + $('#pb-copy') + '.disabled'), 'ready to copy');
      await js($('#pb-editor') + '.scrollTop=0');
      await snap('prompt');
      const chooseDesign=async design=>{
        await input('.pb-design-choice select',design);
        await wait("document.querySelector('#prompt-builder-root').dataset.design==="+JSON.stringify(design));
        test(await js("document.getElementById('pb-objective').value==='整理交付文件'&&document.querySelector('#settings-tool-design').value==="+JSON.stringify(design)),'retain task and sync '+design);
      };
      await chooseDesign('legacy');
      test(await js("document.querySelectorAll('.pb-legacy-exports [data-export]').length===3&&document.querySelector('#pb-side').hidden"),'legacy inline exports');
      await snap('legacy');
      await chooseDesign('v2211');
      test(await js("document.querySelector('#pb-editor .pb-jump')&&document.querySelectorAll('.pb-menu-items [data-export]').length===3"),'v1.221.1 pinned navigation');
      await snap('2211');
      await chooseDesign('improved');
      await click('.pb-fold');
      test(await js("document.querySelector('#pb-side').offsetWidth<80"),'rail collapse');
      await click('.pb-fold');
      test(await js("document.querySelector('#pb-side').offsetWidth>=190"),'rail expand');
      w.setSize(900,760);
      await wait("document.querySelector('#pb-side').hidden");
      test(await js("!!document.querySelector('.pb-switch').getClientRects().length&&!document.querySelector('#pb-preview-pane').getClientRects().length"),'narrow edit mode');
      await snap('narrow');
      w.setSize(1440,900);
      await wait("!document.querySelector('#pb-side').hidden");
      await click('.pb-library-tabs button:nth-child(2)');
      test(await js('!' + $('#pb-include-task') + '.checked'), 'default omits task');
      await input('#pb-template-name', '交付前檢查');
      await click('#pb-save-template');
      await wait($('#pb-template-list') + '.options.length===1');
      await input('#pb-objective', '本次任務');
      await input('#pb-language', 'zh');
      test(await js($('#pb-template-impact') + '.textContent.includes("保留目前")'), 'scope before apply');
      test(await js("document.querySelector('#pb-preview').getClientRects().length&&document.querySelector('#pb-template-name').getClientRects().length"),'resource and preview together');
      test(await js("document.querySelectorAll('.pb-side [aria-current=location]').length===0&&document.querySelectorAll('.pb-side .pb-library-tabs [aria-pressed=true]').length===1"),'single active template resource');
      await snap('templates');
      await input('#pb-template-filter', 'task');
      test(await js($('#pb-apply-template') + '.disabled'), 'filter empty prevents apply');
      await input('#pb-template-filter', 'settings');
      await click('#pb-apply-template');
      test(await js($('#pb-objective') + '.value==="本次任務"'), 'template retains objective');
      await click('.pb-library-tabs button:nth-child(3)');
      await wait($('.pb-snippet-list button'));
      await input('input[type=search][aria-label*=搜尋片段]', '跟進');
      await click('.pb-snippet-list button');
      test(await js($('#pb-req') + '.value.includes("{{customer}}")'), 'raw tokens retained');
      test(await js("document.querySelectorAll('.pb-side [aria-current=location]').length===1&&!document.querySelector('#prompt-builder-root').dataset.resource"),'restore editor selection');
      await click('#pb-other-view');
      const q = await panel('prompt-builder');
      const quick = BrowserWindow.fromWebContents(q);
      quick.setSize(532, 702);
      await wait('!' + $('#prompt-builder-root') + '.inert && ' + $('#pb-objective') + '.value==="本次任務"', q);
      test(await js('!window.productivityAPI && !window.promptLibrary', q), 'quick window isolated');
      await click('[data-jump="setup"]', q);
      await snap('small', q);
      await click('button[data-pane="preview"]', q);
      test(
        await js($('#pb-preview') + '.getClientRects().length && !' + $('#pb-editor') + '.getClientRects().length', q),
        'single pane',
      );
      quick.setSize(938, 708);
      await delay(420);
      test(
        await js($('#pb-preview') + '.getClientRects().length && !' + $('#pb-editor') + '.getClientRects().length', q),
        'UD136 single pane at wide sizes',
      );
      await snap('wide', q);
      await click('button[data-pane="templates"]',q);
      test(await js("!!document.querySelector('#pb-template-query').getClientRects().length&&!document.querySelector('#pb-preview').getClientRects().length",q),'UD141 quick template picker');
      await click('button[data-pane="edit"]',q);
      test(await js("document.querySelector('#pb-objective').value==='本次任務'&&!!document.querySelector('#pb-insert-snippet').getClientRects().length",q),'UD142 preserved task and insert action');
      // Drive a real Electron menu without blocking on native pointer input.
      const {Menu:quickMenu}=require('electron'),quickBuild=quickMenu.buildFromTemplate;
      try{
        quickMenu.buildFromTemplate=function(rows){
          const menu=quickBuild.call(quickMenu,rows);
          const item=rows.flatMap(r=>r.submenu||[]).find(r=>r.label===demo[0][0]);
          if(item)menu.popup=({callback})=>{item.click();callback();};
          return menu;
        };
        await input('#pb-req','原有內容',q);
        await click('#pb-insert-snippet',q);
        await wait("document.querySelector('#pb-req').value.includes('{{customer}}')",q);
        test(await js("document.querySelector('#pb-req').value.startsWith('原有內容')",q),'UD150 append only selected snippet, retain raw tokens');
      }finally{quickMenu.buildFromTemplate=quickBuild;}
      for(const design of ['legacy','v2211','improved']){
        await js("window.desktopAPI.configure({toolDesign:'"+design+"'})");
        await wait("document.querySelector('#prompt-builder-root').dataset.design==='"+design+"'",q);
        test(await js("!!document.querySelector('#pb-preview').getClientRects().length==="+(design!=='improved'),q),'UD143 wide quick '+design);
      }
      await js("setTimeout(()=>document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true})),30);true",q);
      for(let i=0;i<40&&!quick.isDestroyed();i++)await delay(50);
      test(quick.isDestroyed(),'UD145 Esc closes quick panel');
      await js("window.favoritesUI.show('snippets')");
      await wait($('[data-id]', shadow));
      await snap('snip');
      await sclick('scope:包含參數');
      await sclick('use:' + first.id);
      const smissing = $('[data-a="missing"]', shadow);
      await wait(smissing);
      await sclick('missing');
      test(await js(shadow + '.activeElement.dataset.val==="customer"'), 'first missing field');
      await input('[data-val="customer"]', 'A1', c, shadow);
      await input('[data-val="project"]', '<script>demo</script>', c, shadow);
      await wait('!' + $('[data-a="copyPV"]', shadow) + '.disabled');
      test(
        await js($('#pv', shadow) + '.textContent.includes("<script>demo</script>") && !' + $('#pv script', shadow)),
        'literal text, ready to copy',
      );
      await snap('fill');
      await input('[data-val="project"]', ' ', c, shadow);
      test(await js($('[data-a="copyPV"]', shadow) + '.disabled'), 'parameter edited, stale output blocked');
      if (await js($('#dlg', shadow) + '.open')) await sclick('close');
      const { clipboard } = require('electron');
      test(await js(shadow+".querySelectorAll('.tools .miniCluster [aria-pressed]').length===2"),'independent grouping and details switches');
      await sclick('more');
      test(await js("!"+$('[data-a=browser]',shadow)+" && !"+$('[data-a=import]',shadow)+" && !!"+$('[data-a=export]',shadow)),'organize creation and export commands');
      await sclick('newOptions');
      test(await js("!!"+$('[data-a=browser]',shadow)+" && !!"+$('[data-a=import]',shadow)),'creation dropdown retains browser and import');
      const readText = clipboard.readText;
      try {
        let sample = '文字片段 <示例>';
        clipboard.readText = () => sample;
        await sclick('newOptions');
        await sclick('fromBuffer');
        await wait($('#quickB', shadow) + '.value===' + JSON.stringify(sample));
        await sclick('close');
        sample = 'a'.repeat(100001);
        await sclick('newOptions');
        await sclick('fromBuffer');
        test(await js($('#quickB', shadow) + '.value==="" && ' + $('[data-a="quickSave"]', shadow) + '.disabled'), 'oversized capture never truncated');
        test(await js('window.workflowAPI.clipboard().then(t=>t.length===100000)'), 'legacy clipboard limit');
        await sclick('close');
      } finally {
        clipboard.readText = readText;
      }
      await sclick('newOptions');
      await sclick('capture');
      test(await js($('[data-a="quickSave"]', shadow) + '.disabled'), 'blank quick capture blocked');
      await input('#quickN', '臨時回覆', c, shadow);
      await input('#quickB', '新的內容', c, shadow);
      await sclick('quickSave');
      await wait('window.productivityAPI.get().then(r=>r.data.snippets.length===9)');
      await sclick('templates');
      const parent = '#productivity-parameters .workflow-snippet-grid ';
      const populate = parent + '.workflow-snippet-fields input';
      await wait($(populate));
      test(await js("!!document.querySelector('.workflow-template-toggle input:checked')&&!document.querySelector('#workflow-content .toolbox-steps').getClientRects().length"),'prioritize snippets with parameters');
      await click('.workflow-template-toggle input');
      test(await js("!document.querySelector('.workflow-snippet-grid select option[hidden]')"),'ordinary snippets still accessible');
      await click('.workflow-template-toggle input');
      await input(populate, '客戶 A');
      await input(parent + '.workflow-snippet-fields label:nth-child(2) input', '專案 A');
      const actions='#workflow-tool-dialog.parameter-compact>.modal-buttons .productivity-actions ';
      await click(actions+'button');
      await wait($(parent + 'textarea[readonly]') + '.value.includes("專案 A")');
      await snap('params');
      const changeTemplate = (offset) => js("(()=>{const picker=document.querySelector('.workflow-snippet-grid select');picker.selectedIndex=(picker.selectedIndex+picker.options.length+"+offset+")%picker.options.length;picker.dispatchEvent(new Event('change',{bubbles:true}))})()");
      await changeTemplate(1);await changeTemplate(-1);
      test(await js($(populate)+".value==='客戶 A'"),'template-specific parameter cache');
      await input(populate, '客戶 B');
      test(
        await js(
          $(actions+'.btn-primary') +
            '.disabled && !' +
            $(parent + 'textarea[readonly]') +
            '.value',
        ),
        'stale modal preview cleared',
      );
      await click('#workflow-tool-close');
      if (await js($('#workflow-tool-dialog') + '.open')) await js($('#workflow-tool-dialog') + '.close()');
      await js("window.desktopAPI.openFloatingTool('snippets');true");
      const p = await panel('snippet-picker');
      const pick = BrowserWindow.fromWebContents(p);
      pick.setSize(360, 460);
      await wait($('.picker-row[data-parameter]'), p);
      await click('#only-parameters', p);
      test(await js('!' + $('.picker-row:not([hidden]):not([data-parameter])'), p), 'filter parameterized only');
      await snap('picker', p);
      await js(
        "Array.from(document.querySelectorAll('.picker-row[data-parameter]')).find(b=>b.textContent.includes('跟進客戶進度')).click()",
        p,
      );
      await wait($('#parameter-fields input'), p);
      test(await js($('#parameter-paste') + '.hidden', p), 'copy-only window never offers paste');
      await js(
        "document.querySelectorAll('#parameter-fields input').forEach(n=>{n.value='Sample';n.dispatchEvent(new Event('input'))})",
        p,
      );
      await click('#parameter-generate', p);
      await wait('!' + $('#parameter-copy') + '.disabled', p);
      await snap('picker-preview', p);
      await input('#parameter-fields input', '', p);
      test(await js($('#parameter-copy') + '.disabled', p), 'external preview invalidated');
      await click('#close', p);
      const { Menu } = require('electron');
      const build = Menu.buildFromTemplate;
      try {
        Menu.buildFromTemplate = (rows) => ({ popup: () => rows.at(-1).click() });
        c.emit('context-menu', {}, { selectionText: 'Line 1\r\nLine 2', isEditable: false, pageURL: c.getURL() });
      } finally {
        Menu.buildFromTemplate = build;
      }
      const editor = await panel('snippet-capture');
      BrowserWindow.fromWebContents(editor).setSize(436, 412);
      await wait($('#body') + '.value.includes("Line 2")', editor);
      test(await js($('[type=submit]') + '.disabled', editor), 'empty name blocked');
      await input('#name', '新片段', editor);
      test(await js($('#counter') + '.textContent.includes("2 行")', editor), 'capture count');
      await snap('capture', editor);
      await click('[type=submit]', editor);
      await wait(
        'window.productivityAPI.get().then(r=>r.data.snippets.some(i=>i.name==="新片段" && i.body==="Line 1\\r\\nLine 2"))',
      );
      await js("window.settingsUI.openCategory('snippets')");
      await wait($('#snippet-picker-width') + '.value');
      await input('#snippet-picker-width', '412');
      test(await js($('#picker-example-size') + '.textContent.includes("412")'), 'picker size preview');
      await js("window.settingsUI.update({theme:'graphite'});window.favoritesUI.show('snippets')");
      await delay(350);
      test(await fits('#shell', c, shadow), 'graphite width');
      await snap('graphite');
      w.setSize(1030, 768);
      await js("window.settingsUI.update({theme:'dark'});window.favoritesUI.show('prompt-builder')");
      await delay(420);
      test((await fits('#pb-editor')) && (await fits('#pb-preview-pane')), 'dark narrow split width');
      await snap('dark');
      await js(`(async()=>{
        const api=window.productivityAPI;
        for(const s of (await api.get()).data.snippets){
          if(s.body.includes('{{'))await api.remove('snippets',s.id);
        }
        window.favoritesUI.show('snippets');
      })()`);
      await delay(450);
      await sclick('templates');
      await wait("!!document.querySelector('.workflow-example button')");
      test(await js("!document.querySelector('.workflow-snippet-grid textarea[readonly]').value"),'no implicit preview for ordinary snippets');
      await snap('no-parameters');
      const countBefore=await js('window.productivityAPI.get().then(r=>r.data.snippets.length)');
      await click('.workflow-example button');
      test(await js($('#body',shadow)+'.value.includes("{{customer}}")')&&
        countBefore===await js('window.productivityAPI.get().then(r=>r.data.snippets.length)'),'example is an unsaved editable draft');
      assert.deepEqual(errors, []);
      fs.writeFileSync(dest + '.json', JSON.stringify({ version: app.getVersion(), scale, steps, errors }, null, 2));
      console.log('TEXT_OK', steps);
      app.exit(0);
    } catch (e) {
      console.error(steps, e);
      await snap('error');
      app.exit(1);
    }
  });
});
setTimeout(() => app.exit(4), 150000);
require('../src/main');
