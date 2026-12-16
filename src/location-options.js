'use strict';
(()=>{
 // Each service keeps its own opaque key or stable index, never infer it from a label.
 window.locationOptions=(rows,{name=()=>'',current='',key=(_,i)=>String(i)}={})=>rows.map((folder,i)=>{
  const path=typeof folder==='string'?folder:folder.path;
  const label=name(folder)||folder.name;
  const option=document.createElement('option');
  option.value=key(folder,i);option.title=path;
  option.textContent=(label?label+' · ':'')+path+(path===current?'（目前）':'');
  return option;
 });
})();
