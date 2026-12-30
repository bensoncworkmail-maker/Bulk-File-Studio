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
const clipboard = require('electron').clipboard;
let scratchClip = '單次手動擷取\n第二行';
clipboard.readText = () => scratchClip;
clipboard.writeText = (text) => {
  scratchClip = text;
};
const db = new (require('../src/notes-store').NotesStore)(path.join(home, 'workspace.sqlite'));
const draft = db.createDraft();
db.saveDraft(draft.id, draft.version, { title: '桌面整合測試', body: '檢查報價與附件' });
db.close();
new (require('../src/notes-tools-store').NotesToolsStore)(path.join(home, 'workspace-tools.json')).setFileStickerPin(
  { kind: 'draft', id: draft.id },
  true,
);
const folder = path.join(home, '文件');
fs.mkdirSync(folder);
const samples = Array.from({ length: 102 }, (_, i) => {
  const file = path.join(folder, '參考資料-' + (i + 1) + '.txt');
  fs.writeFileSync(file, '隔離測試');
  return file;
});
const favorites = new (require('../src/favorites-store').FavoritesStore)(path.join(home, 'favorites.json'));
assert.equal(favorites.addPaths(samples, ['文件']).added, 102);
const actions = ['匯入收藏', '檔案收藏', '剪貼簿', '草稿筆記', '日曆與看板'].map((label, i) => ({
  label,
  id: require('node:crypto').randomUUID(),
  enabled: true,
  ...(i
    ? { type: 'open-floating-tool', tool: ['', 'files', 'clipboard', 'drafts', 'planning'][i] }
    : { type: 'import-paths', useClipboard: false, tags: ['測試'] }),
}));
const errors = [];
let opening;

dialog.showMessageBox = async (...args) => {
  const options = args.at(-1);
  return { response: options.cancelId ?? 1 };
};
dialog.showOpenDialog = async () => ({ canceled: true, filePaths: [] });
dialog.showSaveDialog = async () => ({ canceled: true });
app.on('web-contents-created', (_, c) => {
  c.once('dom-ready',()=>{
    if(!opening&&c.getURL().endsWith('/log-sticker.html'))
      opening=require('./sticker-first-frames.cjs')(c,BrowserWindow.fromWebContents(c),dest);
  });
  c.on('console-message', (e) => {
    if (
      e.level === 'error' &&
      /(index|floating|floating-tool-panel|log-sticker|floating-capture|tool-overlay)\.html$/.test(c.getURL()) &&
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
      if (target !== c && ['#capture-close', '#close', '[data-action=close]'].includes(sel))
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
      const fits = async (sel, target = c, scope = 'document') =>
        js('(()=>{const n=' + $(sel, scope) + ';return n.scrollWidth<=n.clientWidth+2})()', target);
      await js("window.settingsUI.update({theme:'light',density:'standard'})");
      const resize = async (target, width, height) => {
        BrowserWindow.fromWebContents(target).setContentSize(width, height);
        await delay(260);
      };
      await js(
        'window.desktopAPI.configure(' +
          JSON.stringify({
            floatingQuickMode: 'popup',
            floatingShowQuickActions: true,
            floatingShowFocusButton: true,
            floatingQuickActions: actions,
            floatingCollapsedWidth: 230,
          }) +
          ')',
      );
      await js('window.desktopAPI.showFloating()');
      const bar = await panel('floating');
      const headless = process.platform === 'linux' && !process.env.DISPLAY;
      if (headless) BrowserWindow.fromWebContents(bar).setResizable(true);
      await js('window.desktopAPI.configure({floatingCollapsedWidth:80})');
      if (headless) await resize(bar, 80, 40);
      await wait('innerWidth>=79 && innerWidth<=82', bar);
      test(await js("document.querySelector('#mini-rail').clientWidth>=32", bar), 'minimum toolbar retains navigation');
      await js('window.desktopAPI.configure({floatingCollapsedWidth:230})');
      if (headless) await resize(bar, 230, 40);
      await wait('innerWidth>=229 && innerWidth<=232', bar);
      await wait("document.querySelectorAll('[data-action-id]').length===5", bar);
      test(await js("getComputedStyle(document.querySelector('.mini-drag-space')).backgroundImage==='none' && document.querySelector('.mini-drag-space').offsetWidth>=9",bar),'SV118 toolbar keeps a clear drag area');
      const firstId="document.querySelector('[data-action-id]').dataset.actionId";
      const priorActionId=await js(firstId,bar);
      const moveFirst=()=>js("document.querySelector('[data-action-id]').dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,cancelable:true,key:'ArrowRight',altKey:true}))",bar);
      await moveFirst();
      await wait(firstId+'!=='+JSON.stringify(priorActionId),bar);
      await moveFirst();
      await wait(firstId+'==='+JSON.stringify(priorActionId),bar);
      test(true,'UD88 move and restore quick action order via keyboard');
      await snap('toolbar', bar);
      // Build the real Electron native menu, substituting only the blocking popup.
      const {Menu}=require('electron');
      const build=Menu.buildFromTemplate;
      let rows;
      try{
        Menu.buildFromTemplate=function(template){
          const menu=build.call(Menu,template);
          if(template.some(r=>r.label==='全部工具…')){
            rows=template;
            menu.popup=options=>options.callback();
          }
          return menu;
        };
        await click('#mini-menu',bar);
        for(let i=0;i<20&&!rows;i++)await delay(70);
        test(rows?.some(r=>r.label==='全部工具…'&&r.icon&&!r.icon.isEmpty()),'native menu with local icon');
        test(rows.filter(r=>r.type==='separator').length>=3,'menu separates related actions');
      } finally {Menu.buildFromTemplate=build;}
      test(await js("!document.querySelector('#mini-menu').hidden&&document.querySelector('#mini-next').hidden&&document.querySelector('#mini-rail').scrollWidth<=document.querySelector('#mini-rail').clientWidth+1",bar),'fit keeps more and avoids clipping');
      await js("window.desktopAPI.configure({floatingToolbarOverflow:'scroll'})");
      await wait("!document.querySelector('#mini-next').hidden",bar);
      test(await js("!document.querySelector('#mini-next').hidden", bar), 'toolbar overflow');
      await click('#mini-next', bar);
      test(await js("document.querySelector('#mini-rail').scrollLeft>0", bar), 'toolbar scroll');
      const key = async (sel, k, t, ctrlKey = false, shiftKey = false) =>
        js(
          $(sel) +
            ".dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,cancelable:true,key:" +
            JSON.stringify(k) +
            ',ctrlKey:' +
            ctrlKey +
            ',shiftKey:' +
            shiftKey +
            '}))',
          t,
        );
      await key('[data-action-id]', 'End', bar);
      test(
        await js("document.activeElement===document.querySelector('[data-action-id]:last-child')", bar),
        'keyboard end',
      );
      await key('[data-action-id]', 'Home', bar);
      await click('[data-action-id]', bar);
      const capture = await panel('floating-capture');
      await resize(capture, 420, 520);
      await wait("!document.querySelector('#capture-check').disabled", capture);
      const sample = path.join(home, '對照.txt');
      fs.writeFileSync(sample, '測試');
      await input('#capture-text', sample, capture);
      test(await js($('#capture-confirm') + '.disabled', capture), 'import guarded before preview');
      await click('#capture-check', capture);
      await wait('!' + $('#capture-confirm') + '.disabled', capture);
      await snap('form', capture);
      test(await fits('#capture-form', capture), 'capture width');
      await input('#capture-tag-search', '測試', capture);
      test(await js('!' + $('#capture-confirm') + '.disabled', capture), 'tag filtering preserves preview');
      await input('#capture-text', sample + '\n' + sample, capture);
      test(await js($('#capture-confirm') + '.disabled', capture), 'edit invalidates preview');
      test(favorites.list().length === 102, 'preview makes no writes');
      await js("setTimeout(()=>document.querySelector('#capture-close').click(),50);true", capture);
      await delay(280);
      async function tool(kind) {
        await js("window.desktopAPI.openFloatingTool('" + kind + "')");
        const t = await panel('floating-tool-panel');
        await resize(t, 364, 485);
        await wait(
          "document.querySelector('input[type=search]') && document.querySelector('section').getAttribute('aria-busy')!=='true'",
          t,
        );
        test(
          await js("typeof require==='undefined' && !window.desktopAPI && !!window.toolOverlayAPI", t),
          kind + ' isolated preload',
        );
        return t;
      }
      const closeTool = async (t) => {
        await js("setTimeout(()=>document.querySelector('[data-action=close]').click(),30);true", t);
        for(let i=0;i<80&&!t.isDestroyed();i++)await delay(50);
        test(t.isDestroyed(), 'close tool');
      };
      const files = await tool('files');
      await wait("document.querySelectorAll('article').length===100", files);
      test(await js("!!document.querySelector('.file-kind')&&document.querySelector('.tool-location').title.includes('所在位置')",files),'file type and location');
      await click('article [aria-haspopup]',files);
      test(await js("document.querySelectorAll('.file-commands:popover-open button').length===3",files),'file command menu');
      await js("document.querySelector('.file-commands:popover-open').hidePopover()",files);
      await snap('files', files);
      await click('.workspace-results>button', files);
      test(await js("document.querySelectorAll('article').length===102", files), 'file results beyond 100');
      await input('input', '資料-102', files);
      test(await js("document.querySelectorAll('article').length===1", files), 'filter full list');
      await key('input', 'Escape', files);
      await wait("document.querySelectorAll('article').length===100", files);
      const oldTop = await js("document.querySelector('[data-action=topmost]').getAttribute('aria-pressed')", files);
      await click('[data-action=topmost]', files);
      await wait(
        "document.querySelector('[data-action=topmost]').getAttribute('aria-pressed')!==" + JSON.stringify(oldTop),
        files,
      );
      test(
        await js("document.querySelector('[data-action=pin]').getAttribute('aria-pressed')==='false'", files),
        'topmost and pin independent',
      );
      await click('[data-action=pin]', files);
      await wait("document.querySelector('[data-action=pin]').getAttribute('aria-pressed')==='true'", files);
      await click('[data-action=collapse]', files);
      await wait("document.querySelector('section').hidden", files);
      if (headless) await resize(files, 364, 80);
      await wait('innerHeight>=78 && innerHeight<=82', files);
      await snap('collapsed', files);
      await click('[data-action=collapse]', files);
      await wait("!document.querySelector('section').hidden", files);
      if (headless) await resize(files, 364, 485);
      await wait('innerHeight>=280', files);
      test(await fits('header', files), 'pin collapse and restore');
      await closeTool(files);
      const clip = await tool('clipboard');
      test(await js("!document.querySelector('article')", clip), 'no automatic clipboard collection');
      await click('.workspace-actions>button', clip);
      await wait("document.querySelector('article')!==null", clip);
      test(
        await js("!document.querySelector('.workspace-confirm').getClientRects().length", clip),
        'standalone clear confirmation hidden by default',
      );
      await snap('clipboard', clip);
      await click('.workspace-actions>button:nth-child(2)', clip);
      test(
        await js("!!document.querySelector('.workspace-confirm').getClientRects().length", clip),
        'show clear confirmation',
      );
      await click('.workspace-confirm button', clip);
      test(await js("!!document.querySelector('article')", clip), 'cancel clear');
      await click('.workspace-actions>button:nth-child(2)', clip);
      await click('.workspace-confirm button:last-child', clip);
      test(await js("!document.querySelector('article')", clip), 'clear with confirmation');
      await closeTool(clip);
      const drafts = await tool('drafts');
      await wait("document.querySelector('article')!==null", drafts);
      await resize(drafts, 320, 300);
      test((await fits('header', drafts)) && (await fits('.workspace-results', drafts)), '320px draft view');
      test(await js("!!document.querySelector('article .note-pin[aria-pressed]')&&!!document.querySelector('article time')",drafts),'draft timestamp and pin state');
      await snap('drafts', drafts);
      const draftWindow = BrowserWindow.fromWebContents(drafts);
      const metrics = async () => ({
        ...draftWindow.getBounds(),
        ...await js('({innerWidth,innerHeight,outerWidth,outerHeight})', drafts),
      });
      const checkGrip = async (k, shift, dx, dy, label) => {
        const before = await metrics();
        await key('.window-size-grip', k, drafts, false, shift);
        for (let i = 0; i < 50; ++i) {
          const { width, height } = draftWindow.getBounds();
          if (width !== before.width || height !== before.height) break;
          await delay(60);
        }
        await delay(150);
        const after = await metrics();
        for (const prop of ['width','height','innerWidth','innerHeight','outerWidth','outerHeight']) {
          const expected = /width/i.test(prop) ? dx : dy;
          assert.ok(Math.abs(after[prop]-before[prop]-expected)<=2,
            label + ' ' + prop + ' ' + JSON.stringify({ before, after, dx, dy }));
        }
        steps.push(label);
      };
      await checkGrip('ArrowRight', false, 8, 0, 'keyboard grip resize');
      await checkGrip('ArrowDown', true, 0, 40, 'shift grip resize');
      await checkGrip('ArrowUp', true, 0, -40, 'shift grip restore');
      await checkGrip('ArrowLeft', false, -8, 0, 'keyboard grip restore');
      await resize(drafts,320,300);
      await key('article button', 'f', drafts, true);
      test(await js("document.activeElement===document.querySelector('input')", drafts), 'find shortcut');
      await js("window.desktopAPI.openFloatingTool('planning')");
      const calendar = await panel('tool-overlay');
      await resize(calendar, 430, 540);
      await wait("!!document.querySelector('[aria-label=固定]')", calendar);
      test(!drafts.isDestroyed(), 'independent calendar and drafts');
      await snap('planning', calendar);
      const sticker = await panel('log-sticker');
      test(await opening,'first native sticky note shows stable content in each sampled frame');
      const editNote=value=>js(`(()=>{
        const editor=document.getElementById('draft-rich');
        if(editor.hidden)throw Error('No editable content');
        editor.focus();const range=document.createRange();range.selectNodeContents(editor);
        getSelection().removeAllRanges();getSelection().addRange(range);
        editor.dispatchEvent(new InputEvent('beforeinput',{inputType:${value?'"insertText"':'"deleteContentBackward"'},data:${JSON.stringify(value)},cancelable:true,bubbles:true}));
      })()`,sticker);
      await resize(sticker, 292, 250);
      await wait("!!document.querySelector('#draft-body').value", sticker);
      await editNote('核對附件與文件內容');
      await delay(600);
      test(await js("!document.querySelector('#copy-draft').getClientRects().length&&!!document.querySelector('.window-size-grip').getClientRects().length",sticker),'sticker grip and initial safety');
      await snap('sticker', sticker);
      const note = BrowserWindow.fromWebContents(sticker);
      const original = note.getBounds();
      for(const design of ['legacy','v2211','improved']){
        await input('#settings-tool-design',design);
        await wait('document.body.dataset.design==='+JSON.stringify(design),sticker);
        await wait('document.documentElement.dataset.toolDesign==='+JSON.stringify(design));
        await delay(160);
        const expected=design==='v2211'?8:0;
        test(await js("parseInt(getComputedStyle(document.body).getPropertyValue('--sticker-radius'))==="+expected,sticker),'corner '+design);
        test(await js("document.querySelector('#draft-body').value==='核對附件與文件內容'",sticker),'keep note '+design);
        test(await fits('#sticker-header',sticker),'header fits '+design);
        if(design!=='v2211'){
          test(await js("(()=>{const box=document.querySelector('#heading').getBoundingClientRect();return Math.abs(box.left+box.right-innerWidth)<2&&getComputedStyle(document.querySelector('#heading')).textAlign==='center'})()",sticker),'symmetrical header '+design);
        }
        test(Math.abs(note.getBounds().width-original.width)<2,'preserve width '+design);
        if(process.platform==='win32')await require('./sticker-native.cjs')(note,dest,design,scale);
        await snap('sticker-'+design,sticker);
        await resize(sticker,160,160);
        test(await fits('#sticker-header',sticker),'tiny header '+design);
        test(await fits('#record',sticker),'tiny content '+design);
        await resize(sticker,original.width,original.height);
      }
      test(
        await js("document.querySelector('#draft-length').textContent.includes('9')", sticker),
        'sticker input count',
      );
      await key('#heading', 'Enter', sticker);
      await wait($('#record') + '.hidden', sticker);
      test(await js("!document.querySelector('.window-size-grip').getClientRects().length",sticker),'folded sticker hides grip');
      await key('#heading', 'Enter', sticker);
      await wait('!' + $('#record') + '.hidden', sticker);
      test(await js($('#draft-body') + '.value==="核對附件與文件內容"', sticker), 'sticker draft survives collapse');
      const links='https://example.org/projects/7aa7d4e9-b593-4b91-82bf-76aa80e24e45\nhttps://example.org/view?q=test&n=2';
      await editNote(links);
      await wait("!document.getElementById('draft-mode').hidden && document.getElementById('draft-status').textContent==='已自動儲存'",sticker);
      await click('#draft-mode',sticker);
      test(await js("document.querySelectorAll('.draft-url').length===2 && document.getElementById('draft-body').hidden",sticker),'URL list without changing stored text');
      const revision=await js("window.logSticker.readDraft().then(d=>d.version)",sticker);
      await click('.draft-url .sticker-link:last-child',sticker);
      test(scratchClip===links.split('\n')[0],'copy complete checked URL');
      await resize(sticker,165,180);
      test(await fits('#record',sticker),'narrow URL reader');
      await snap('links',sticker);
      await click('#draft-mode',sticker);
      test(await js("document.activeElement===document.querySelector('#draft-rich')&&document.querySelector('#draft-body').value==="+JSON.stringify(links),sticker),'edit unmodified original');
      await editNote('');
      await wait("window.logSticker.readDraft().then(d=>d.body==='')",sticker);
      test(await js(`window.logSticker.draftLink(${revision},0,'copy').then(()=>false,()=>true)`,sticker),'stale link rejected');
      await resize(sticker,390,280);
      await editNote('Testing');
      await js(`(()=>{
       const node=document.querySelector('#draft-rich [data-line]').firstChild;
       getSelection().setBaseAndExtent(node,0,node,7);
       document.querySelector('#draft-rich').dispatchEvent(new KeyboardEvent('keydown',{key:'b',ctrlKey:true,bubbles:true,cancelable:true}));
       const text=document.querySelector('#draft-rich span').firstChild;
       getSelection().collapse(text,1);
      })()`,sticker);
      // Use the DOM paste listener and real IPC. Keep the OS clipboard untouched.
      const pasteImage=async n=>js(`(async n=>{
        const canvas=document.createElement('canvas');
        canvas.width=n<=3?160:640;canvas.height=n<=3?96:360;
        const g=canvas.getContext('2d');
        g.fillStyle=['#5265B9','#278172','#8458AC'][n-1]||'hsl('+n*13+' 50% 50%)';
        g.fillRect(0,0,canvas.width,canvas.height);
        g.fillStyle='white';g.font=(n<=3?18:40)+'px sans-serif';
        g.fillText('PNG '+n,24,canvas.height/2);
        const png=await new Promise(r=>canvas.toBlob(r,'image/png'));
        const data=new DataTransfer();
        data.items.add(new File([png],'image.png',{type:'image/png'}));
        const editor=document.querySelector('#draft-rich');
        const accepted=!editor.dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}));
        for(let j=0;j<300&&!editor.isContentEditable;j++)await new Promise(resolve=>setTimeout(resolve,30));
        const status=document.querySelector('#draft-status').textContent;
        const count=document.querySelectorAll('#draft-rich figure').length;
        if(!accepted||!editor.isContentEditable||count!==Math.min(n,24))throw Error('Paste '+n+' / '+count+' '+status);
        return status;
      })(${n})`,sticker);
      const startedPaste=Date.now();
      for(let i=1;i<=3;i++)await pasteImage(i);
      await wait("document.querySelectorAll('#draft-rich figure').length===3",sticker);
      await wait("[...document.querySelectorAll('#draft-rich img')].every(img=>img.naturalWidth)",sticker);
      test(await js("document.querySelectorAll('#attachment-icons button,#attachment-rows tr').length===0 && !document.querySelector('#image-previews figure')&&document.querySelector('#draft-rich figure').getAttribute('aria-label')==='貼上的圖片 1.png'",sticker),'one representation per image');
      test(await js("window.logSticker.readDraft().then(d=>d.body==='Testing'&&d.content.refs.every(r=>r.offset===1)&&d.content.marks.at(-1).s==='esting'&&d.content.marks.at(-1).from===121)",sticker),'styled text split at caret without changing plain text');
      await snap('images',sticker);
      test(await js("document.getElementById('attachment-tools').hidden",sticker),'UD41 search is opt-in');
      test(await js("!document.getElementById('find-files')&&!document.getElementById('content-source')",sticker),'SV111 sticker content has no redundant source or filter buttons');
      await js("document.dispatchEvent(new KeyboardEvent('keydown',{key:'f',ctrlKey:true,bubbles:true,cancelable:true}))",sticker);
      await input('#attachment-search','圖片 2',sticker);
      test(await js("document.querySelectorAll('#draft-rich figure:not([hidden])').length===1 && document.querySelector('#attachment-matches').textContent==='1 / 3'",sticker),'friendly name filter with original indices');
      await key('#attachment-search','Escape',sticker);
      test(await js("document.getElementById('attachment-tools').hidden&&document.getElementById('attachment-search').value===''",sticker),'UD53 Esc clears and collapses');
      for(let i=4;i<=24;i++){
        await pasteImage(i);
        if(i===8)test(await js("document.getElementById('attachment-tools').hidden",sticker),'UD42 no layout shift at eight files');
      }
      const beforeReject=await js("window.logSticker.readDraft().then(d=>d.version)",sticker);
      const blocked=/24 張/.test(await pasteImage(25));
      const batch=await js(`window.logSticker.get().then(data=>({unchanged:data.draft.version===${beforeReject},count:data.links.length}))`,sticker);
      Object.assign(batch,{blocked,method:'ClipboardEvent',elapsedMs:Date.now()-startedPaste});
      fs.writeFileSync(dest+'-paste24.json',JSON.stringify({scale,...batch}));
      test(batch.blocked&&batch.unchanged&&batch.count===24,'UD59 24 PNGs, rejected 25th leaves version intact');
      await wait("document.querySelectorAll('#draft-rich figure').length===24",sticker);
      test(await js("document.getElementById('attachment-tools').hidden",sticker),'UD43 search on demand with 24 images');
      await js("document.querySelector('#draft-rich figure:last-of-type').scrollIntoView()",sticker);
      await wait("document.querySelector('#draft-rich figure:last-of-type img')?.naturalWidth>0",sticker);
      await snap('images24',sticker);
      await key('#heading','f',sticker,true);
      await input('#attachment-search','圖片 24',sticker);
      test(await js("document.querySelector('#attachment-matches').textContent==='1 / 24'&&document.querySelector('#draft-rich figure:not([hidden])').dataset.linkIndex==='23'",sticker),'UD55 filter preserves original index 23');
      await key('#attachment-search','Escape',sticker);
      await resize(sticker,155,160);
      test(await fits('#record',sticker),'native narrow image layout');
      if(process.platform==='win32')await require('./sticker-native.cjs')(note,dest+'-images24','improved',scale);
      await js("document.querySelector('#draft-rich figure:last-of-type').scrollIntoView({block:'center'})",sticker);
      await delay(150);
      await snap('images24-narrow',sticker);
      await require('./sticker-rich-electron.cjs')({sticker,js,wait,test,snap,resize});
      await resize(sticker,original.width,original.height);
      await js("window.settingsUI.openCategory('floating')");
      await wait("!!document.querySelector('#sc-tab-floating-2')");
      await click('#sc-tab-floating-2');
      await wait("document.querySelectorAll('#quick-layout-demo span').length===5");
      await input('#desktop-action-query', '檔案');
      test(await js("document.querySelectorAll('.quick-action-row:not([hidden])').length===1"), 'filter actions');
      await snap('actions');
      await click('#sc-tab-floating-4');
      await input('#settings-floating-tool-layout input[type=number]', '612');
      await js("window.desktopAPI.patchToolLayout('drafts',{opacity:95})");
      await delay(280);
      test(
        await js($('#settings-floating-tool-layout input[type=number]') + ".value==='612'"),
        'preserve pending tool size',
      );
      await snap('layout');
      test(
        await js("document.querySelector('.sc-pending').textContent.includes('1 項')"),
        'pending dimensions in settings center',
      );
      await input('#settings-floating-tool-layout fieldset label:nth-of-type(2) input', '490');
      await click('#panel-size-clipboard');
      await wait('window.desktopAPI.get().then(s=>s.floatingToolLayout.clipboard.panelSize?.width===612)');
      await js("window.settingsUI.openCategory('stickers')");
      await delay(220);
      await click('#sc-tab-stickers-1');
      await snap('prefs');
      await click('[data-corner="4"]');
      test(await js("document.getElementById('sticker-demo-surface').style.borderRadius==='4px'"),'preview sticker corner without applying');
      await input('#sticker-design','v2211');
      await wait("document.getElementById('sticker-settings-radius').value==='8'");
      await input('#sticker-design','legacy');
      await wait("document.getElementById('sticker-settings-radius').disabled");
      await input('#sticker-design','improved');
      await wait("document.getElementById('sticker-settings-radius').value==='4'");
      test(await js("window.desktopAPI.get().then(s=>s.desktopStickers.improvedRadius===0&&s.desktopStickers.radius===8)"),'design switch does not save pending radii');
      await click('#sticker-demo-toggle');
      test(await js($('#sticker-demo-content') + '.hidden'), 'sticker preview');
      await js("window.settingsUI.update({theme:'graphite'})");
      await delay(420);
      await wait("document.documentElement.dataset.theme==='graphite'", drafts);
      await snap('graphite', drafts);
      await js("window.settingsUI.update({theme:'dark',fontSize:'19'})");
      await delay(420);
      await wait(
        "document.documentElement.dataset.fontSize==='19' && document.documentElement.dataset.theme==='dark'",
        drafts,
      );
      await snap('dark', drafts);
      test(await fits('header', drafts), 'dark draft view width');
      await js("window.desktopAPI.patchToolLayout('clipboard',{placement:'main'})");
      await js("window.desktopAPI.openFloatingTool('clipboard')");
      await wait("!!document.querySelector('#floating-main-tool-dialog[open] .workspace-results')");
      test(
        await js("!document.querySelector('#floating-main-tool-content .workspace-confirm').getClientRects().length"),
        'in-app clear confirmation hidden by default',
      );
      await snap('in-app');
      test(await fits('#floating-main-tool-content'), 'in-app clipboard width');
      assert.deepEqual(errors, []);
      fs.writeFileSync(dest + '.json', JSON.stringify({ version: app.getVersion(), scale, steps, errors }, null, 2));
      console.log('DESKTOP_OK', steps);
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
