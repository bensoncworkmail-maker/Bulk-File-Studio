'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {imageOcrMenu}=require('../src/image-ocr-menu');
const {recognizeData}=require('../src/windows-ocr');
const source='data:image/png;base64,YWJjZA==';

test('image context menus accept owned top-level previews and copy only nonempty OCR results',async()=>{
 let handler,menu,registrations=0,text='辨識內容';
 const messages=[],copies=[],session={registerPreloadScript(options){registrations++;assert.equal(options.type,'frame');}};
 const ipcMain={handle(name,fn){assert.equal(name,'image-ocr-menu');handler=fn;}};
 const ocr=imageOcrMenu({ipcMain,platform:'win32',clipboard:{writeText:value=>copies.push(value)},
  dialog:{showMessageBox:async(_,options)=>messages.push(options.message)},
  Menu:{buildFromTemplate:template=>({popup:()=>{menu=template;}})},recognize:async value=>{assert.equal(value,source);return {text};}});
 const sender={session,mainFrame:{}},window={webContents:sender,isDestroyed:()=>false},event={sender,senderFrame:sender.mainFrame},point={x:1,y:2};
 ocr.install(window);ocr.install(window);assert.equal(registrations,1);
 handler({...event,senderFrame:{}},source,point);
 handler(event,'file:///private.png',point);
 handler({sender:{},senderFrame:{}},source,point);
 assert.equal(menu,undefined);
 handler(event,source,point);
 assert.equal(menu[0].label,'文字辨識並複製');
 await menu[0].click();assert.deepEqual(copies,['辨識內容']);
 text='   ';await menu[0].click();assert.equal(copies.length,1);
 assert.deepEqual(messages,['已複製辨識文字','這張圖片沒有辨識到文字。']);
});

test('preview image OCR accepts bounded data and removes the private snapshot',async()=>{
 let snapshot;
 const run=(file,args,options,done)=>({stdin:{end(input){
  snapshot=JSON.parse(input).path;
  assert.equal(fs.readFileSync(snapshot,'utf8'),'abcd');
  done(null,'{"text":"OCR","language":"zh-Hant"}','');
 }}});
 const result=await recognizeData(source,{platform:'win32',run});
 assert.equal(result.text,'OCR');assert.equal(fs.existsSync(snapshot),false);
 await assert.rejects(recognizeData('data:image/png;base64,a==='),/無法辨識|格式無效/);
 await assert.rejects(recognizeData('https://example.test/image.png'),/無法辨識/);
});
