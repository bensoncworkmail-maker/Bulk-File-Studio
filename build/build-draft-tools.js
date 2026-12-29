'use strict';
// Prepare the renderer before Electron start / packaging. No runtime downloads,
// Node bridge or formatter plugins supplied by the document being edited.
const path=require('node:path'),fs=require('node:fs');
function build(){
 const root=path.resolve(__dirname,'..');
 const settings={
  absWorkingDir:root, entryPoints:['build/draft-tools.mjs'], write:false, bundle:true,
  minify:true, format:'iife',globalName:'Ink',platform:'browser',legalComments:'inline',
  target:'chrome140',metafile:true
 };
 const {buildSync}=require('esbuild');
 const result=buildSync({...settings,define:{DRAFT_THIRD_PARTY:'""'}});
 const sources=new Set(Object.keys(result.metafile.inputs).flatMap(file=>{
  const m=file.match(/^(.*node_modules\/(?:@[^/]+\/)?[^/]+)\//);
  return m?[m[1]]:[];
 }));
 const licenses=[...sources].sort().map(dir=>{
  const folder=path.join(root,dir),meta=JSON.parse(fs.readFileSync(path.join(folder,'package.json'),'utf8'));
  const file=fs.readdirSync(folder).find(name=>/^licen[sc]e(\.|$)/i.test(name));
  return meta.name+' '+meta.version+'\n'+(file?fs.readFileSync(path.join(folder,file),'utf8'):meta.license);
 }).join('\n\n');
 const bundled=buildSync({...settings,define:{DRAFT_THIRD_PARTY:JSON.stringify(licenses)}}).outputFiles[0].text;
 // Lazy compilation without eval, dynamic URLs or a relaxed CSP.
 const output=Buffer.from("Object.defineProperty(window,'Ink',{configurable:true,get(){\n"+bundled+"\nObject.defineProperty(window,'Ink',{value:Ink});window.draftToolsLoaded=true;return Ink;}});\n");
 const file=path.join(root,'src','draft-tools.generated.js');
 if(!fs.existsSync(file)||!fs.readFileSync(file).equals(output))fs.writeFileSync(file,output);
}
if(require.main===module)build();
module.exports={build};
