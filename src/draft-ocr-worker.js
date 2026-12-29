'use strict';
// A dedicated renderer worker. Only packaged code runs here; language data is never executable.
importScripts('../node_modules/tesseract.js-core/tesseract-core-lstm.js');
self.onmessage=async({data:{wasm,model,lang,source,extras}})=>{
 let api,M
 try{
  M=await TesseractCore({wasmBinary:wasm,printErr:()=>{},print:()=>{}})
  M.FS.writeFile('/eng.traineddata',model)
  for(let [k,bytes] of Object.entries(extras))if(['chi_tra','chi_sim'].includes(k))M.FS.writeFile('/'+k+'.traineddata',bytes)
  api=new M.TessBaseAPI()
  if(api.Init(null,lang,1)!==0)throw Error('model')
  self.postMessage({state:'reading'})
  M.FS.writeFile('/input',source)
  if(api.SetImageFile(1,0))throw Error('image')
  api.SetPageSegMode(6)
  let text=api.GetUTF8Text().trim()
  self.postMessage({text})
 }catch(err){self.postMessage({error:true})}
 finally{if(api){api.End();M.destroy(api)}}
}
