'use strict';

(()=>{
 function create({viewport,body,createRow}) {
  const view=window.textCompareView;
  const frame=window.requestAnimationFrame?.bind(window)||(callback=>callback());
  let rows=[],indices=[],prefs=view.normalize(),width=0,geometry='',scheduled=false;
  let offsets=new Float64Array(1),measured=new Map(),first=-1,last=-1;
  const height=()=>Math.max(1,(viewport.clientHeight||prefs.layout.resultHeight)-34);
  const scroll=()=>viewport.scrollTop||0;

  function estimate(index) {
   const {fontSize,resultSplit}=prefs.layout;
   const base=11+fontSize*1.55;
   if(!prefs.wrap)return base;
   const available=Math.max(90,width-128);
   const left=Math.max(12,available*resultSplit/100-16),right=Math.max(12,available*(100-resultSplit)/100-16);
   const row=rows[index];
   const lines=Math.max(1,Math.ceil(row[1].length*fontSize*.7/left),Math.ceil(row[3].length*fontSize*.7/right));
   return 11+Math.min(10,lines)*fontSize*1.55;
  }

  function updateOffsets() {
   offsets=view.offsetsFor(indices,index=>measured.get(index)??estimate(index));
  }

  function spacer() {
   const row=document.createElement('tr'),cell=document.createElement('td');
   row.className='text-compare-spacer';
   row.setAttribute('aria-hidden','true');
   cell.colSpan=4;
   row.append(cell);
   return row;
  }

  function schedule() {
   if(scheduled)return;
   scheduled=true;
   frame(()=>{
    scheduled=false;
    if(viewport.clientWidth&&width!==viewport.clientWidth)configure(prefs);
    else render(scroll());
   });
  }

  function render(top,move=false) {
   if(!indices.length){body.replaceChildren();return;}
   const limit=Math.max(0,offsets.at(-1)-height());
   top=Math.max(0,Math.min(top,limit));
   const [start,end]=view.visibleRange(offsets,top,height());
   if(start===first&&end===last){
    if(move)viewport.scrollTop=top;
    return;
   }
   first=start;last=end;
   const anchor=view.rowAt(offsets,top),inset=top-offsets[anchor];
   const above=spacer(),below=spacer(),nodes=[];
   for(let position=start;position<end;position++){
    const index=indices[position],row=createRow(rows[index],index);
    row.setAttribute('aria-rowindex',String(position+2));
    nodes.push(row);
   }
   function setSpacers(){
    above.children[0].style.setProperty('height',offsets[start]+'px');
    below.children[0].style.setProperty('height',(offsets.at(-1)-offsets[end])+'px');
   }
   setSpacers();
   body.replaceChildren(above,...nodes,below);
   let changed=false;
   nodes.forEach((node,local)=>{
    const position=start+local,actual=node.getBoundingClientRect?.().height;
    if(actual>0&&Math.abs(actual-(offsets[position+1]-offsets[position]))>.25){
     measured.set(indices[position],actual);
     changed=true;
    }
   });
   if(changed){
    updateOffsets();
    setSpacers();
    top=offsets[anchor]+Math.min(inset,Math.max(0,offsets[anchor+1]-offsets[anchor]-1));
   }
   if(move||changed)viewport.scrollTop=top;
   if(changed&&end<indices.length&&offsets[end]<scroll()+height())schedule();
  }

  function configure(next) {
   prefs=next;
   width=viewport.clientWidth||width||1000;
   const key=[width,prefs.layout.fontSize,prefs.layout.resultSplit,prefs.wrap].join(':');
   if(key===geometry){render(scroll());return;}
   const anchor=view.rowAt(offsets,scroll());
   geometry=key;
   measured.clear();
   first=-1;
   updateOffsets();
   render(offsets[anchor]||0,true);
  }

  viewport.addEventListener('scroll',schedule,{passive:true});
  if(typeof window.ResizeObserver==='function')new window.ResizeObserver(schedule).observe(viewport);
  return {
   configure,
   set(source,visible,next){
    rows=source;indices=visible;geometry='';
    viewport.scrollTop=0;
    offsets=new Float64Array(1);
    configure(next);
   },
   jump(index){
    const position=indices.indexOf(index);
    if(position>=0)render(offsets[position]-Math.min(60,height()/6),true);
   }
  };
 }
 window.textCompareScroll=Object.freeze({create});
})();
