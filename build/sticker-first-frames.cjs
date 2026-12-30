'use strict';
// Test-only. Register at DOM readiness before showing the real pinned note.
// Record aggregate colour counts and geometry from the isolated fixture only.
module.exports=function observe(contents,win,dest){
 const fs=require('node:fs'),paints=[];
 let visible=false;
 function sample(image,source){
  if(!visible)return;
  const {width,height}=image.getSize(),bytes=image.toBitmap();
  let dark=0,ink=0,n=0;
  if(bytes.length>=width*height*4){
   for(let y=0;y<height;y+=2)for(let x=0;x<width;x+=2){
    const rgb=bytes.readUInt32LE((y*width+x)*4)&0xffffff;
    if(rgb!==0xffffff)ink++;
    if((rgb>>>16)<100&&((rgb>>>8)&255)<100&&(rgb&255)<100)dark++;
    n++;
   }
  }
  paints.push({source,width,height,n,ink,dark});
 }
 contents.beginFrameSubscription(false,image=>sample(image,"submitted"));
 return new Promise(resolve=>{
  const run=async()=>{
   visible=true;
   const timer=setInterval(()=>contents.invalidate(),30);
   try{
    const first=contents.capturePage();
    // Read consecutive renderer frames independently from the compositor.
    // A static document may submit fewer than eight paints on Windows.
    const pixels=(async()=>{
     for(let i=0;i<8;i++){
      await contents.executeJavaScript('new Promise(done=>requestAnimationFrame(done))');
      sample(await contents.capturePage(),'capture-'+i);
     }
    })();
    const [,samples]=await Promise.all([pixels,contents.executeJavaScript(`(async()=>{
     const frames=[];
     for(let i=0;i<8;i++){
      const node=document.querySelector('#draft-rich'),box=node.getBoundingClientRect();
      const scroller=document.querySelector('#record');
      frames.push({bar:document.querySelector('#draft-bar').offsetHeight,
       overflow:scroller.scrollWidth-scroller.clientWidth,scroll:scroller.scrollHeight-scroller.clientHeight,
       design:document.body.dataset.design,chars:node.textContent.length,width:box.width,
       top:box.top,shown:!!node.offsetHeight&&!!document.querySelector('#heading').textContent});
      await new Promise(requestAnimationFrame);
     }
     return frames;
    })()`)]);
    sample(await first,'first');
    sample(await contents.capturePage(),'settled');
    fs.writeFileSync(dest+'-sticker-frames.json',JSON.stringify({samples,paints}));
    resolve(samples.length===8&&samples.every(f=>f.design==='improved'&&f.shown&&f.chars>0&&f.width>0&&f.bar===0&&f.overflow<=1&&f.scroll===samples[0].scroll&&
     Math.abs(samples[0].width-f.width)<2&&Math.abs(samples[0].top-f.top)<2)&&
     paints.filter(f=>f.source.startsWith("capture-")).length===8&&paints.every(f=>f.n&&f.ink>f.n*.02&&f.dark>0&&f.dark<f.n*.85));
   }catch(e){console.error(e);resolve(false);}
   finally{clearInterval(timer);contents.endFrameSubscription();}
  };
  if(win.isVisible())run();else win.once('show',run);
 });
};
