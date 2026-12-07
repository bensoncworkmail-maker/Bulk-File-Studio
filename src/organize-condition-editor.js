'use strict';
(() => {
 const W=window.workflowModel;
 const fields=Object.freeze({
  name:'檔名',stem:'不含副檔名的檔名',extension:'副檔名',size:'檔案大小',
  date:'修改日期',ageDays:'距修改日的天數',folder:'所在資料夾路徑',path:'完整路徑'
 });
 const operators=Object.freeze({
  eq:'等於',ne:'不等於',contains:'包含',notContains:'不包含',starts:'開頭是',ends:'結尾是',
  gt:'大於',gte:'大於或等於',lt:'小於',lte:'小於或等於',empty:'空白',notEmpty:'非空白',in:'任一值'
 });
 const presets=Object.freeze({
  pdf:{field:'extension',op:'eq',value:'pdf'},
  images:{field:'extension',op:'in',value:'jpg,jpeg,png,webp,gif,bmp,tif,tiff,heic'},
  archives:{field:'extension',op:'in',value:'zip,7z,rar'},
  recent:{field:'ageDays',op:'lt',value:7},
  large:{field:'size',op:'gte',value:100*1024*1024}
 });
 const units={B:1,KiB:1024,MiB:1024**2,GiB:1024**3};
 const comparisons=['eq','ne','gt','gte','lt','lte'];
 const strings=['contains','notContains','starts','ends','eq','ne','in','empty','notEmpty'];
 const count=rule=>rule.rules?rule.rules.reduce((sum,item)=>sum+count(item),0):1;
 const numeric=field=>field==='size'||field==='ageDays';
 const noValue=op=>op==='empty'||op==='notEmpty';
 const element=(tag,text,cls)=>{
  const node=document.createElement(tag);
  if(text!==undefined)node.textContent=text;
  if(cls)node.className=cls;
  return node;
 };
 function label(name,control){
  const wrap=element('label',undefined,'field');
  wrap.append(element('span',name),control);
  return wrap;
 }
 function select(entries,value){
  const control=element('select');
  for(const [key,name] of entries){
   const option=element('option',name);option.value=key;control.append(option);
  }
  control.value=value;return control;
 }
 function action(name,handler){
  const button=element('button',name,'btn btn-ghost');button.type='button';
  button.addEventListener('click',handler);return button;
 }
 function validate(node){
  if(node.rules){
   if(!node.rules.length)throw Error('每個群組至少要有一個條件。');
   for(const child of node.rules)validate(child);
   return;
  }
  if(noValue(node.op))return;
  if(String(node.value).trim()==='')throw Error('請填寫「'+(fields[node.field]||node.field)+'」的比較值。');
  if(numeric(node.field)&&(!Number.isSafeInteger(node.value)||node.value<0))throw Error('大小與天數須為零或正整數，並在支援範圍內。');
  if(node.field==='date'&&(!/^\d{4}-\d{2}-\d{2}$/.test(node.value)||!Number.isFinite(Date.parse(node.value))))throw Error('請輸入有效的修改日期。');
 }

 function mount(root,{change}){
  const message=element('p',undefined,'notes-hint'),editor=element('div',undefined,'organize-condition-tree');
  message.setAttribute('role','status');root.append(editor,message);
  let tree,original,edited=false,controls;
  function reset(value){
   original=value;edited=false;
   tree=value?.rules?structuredClone(value):{mode:'all',rules:value?[structuredClone(value)]:[]};
   message.textContent='';paint();
  }
  function mark(){edited=true;message.textContent='';change();}
  function replace(candidate,focus){
   try{tree=W.condition(candidate);}catch(error){message.textContent=error.message;return false;}
   mark();paint(focus);return true;
  }
  function paint(focus){
   controls=new Map();editor.replaceChildren(drawGroup(tree,0));
   if(focus){
    const node=focus(tree);
    controls.get(node)?.focus();
   }
  }
  function insert(group,node){
   group.rules.push(node);
   try{W.condition(tree);}catch(error){group.rules.pop();message.textContent=error.message;return;}
   mark();paint(()=>node);
  }
  function remove(group,index){
   group.rules.splice(index,1);mark();paint(()=>group.rules[index]??group.rules.at(-1)??group);
  }
  function drawGroup(group,depth){
   const box=element('fieldset',undefined,'organize-condition-group');
   box.append(element('legend',depth?'條件群組':'比對方式'));
   const mode=select([['all','全部符合（AND）'],['any','任一符合（OR）']],group.mode);
   mode.setAttribute('aria-label',depth?'條件群組的比對方式':'根條件的比對方式');
   mode.addEventListener('change',()=>{group.mode=mode.value;mark();});
   box.append(mode);controls.set(group,mode);
   for(const [index,rule] of group.rules.entries()){
    const row=element('div',undefined,rule.rules?'organize-condition-branch':'organize-condition-row');
    if(rule.rules)row.append(drawGroup(rule,depth+1));else drawLeaf(rule,row);
    const del=action('移除',()=>remove(group,index));
    del.setAttribute('aria-label',rule.rules?'移除條件群組':'移除 '+(fields[rule.field]||rule.field)+' 條件');
    row.append(del);box.append(row);
   }
   const actions=element('div',undefined,'organize-toolbar');
   actions.append(action('新增條件',()=>insert(group,{field:'name',op:'contains',value:''})));
   if(depth<3)actions.append(action('新增群組',()=>insert(group,{mode:'all',rules:[]})));
   box.append(actions);
   return box;
  }
  function drawLeaf(rule,row){
   const entries=Object.entries(fields);
   if(!Object.hasOwn(fields,rule.field))entries.push([rule.field,rule.field]);
   const field=select(entries,rule.field);
   const allowed=numeric(rule.field)||rule.field==='date'?comparisons:strings;
   const options=[...new Set([...allowed,rule.op])].map(key=>[key,operators[key]]);
   const op=select(options,rule.op);
   controls.set(rule,field);
   field.addEventListener('change',()=>{
    rule.field=field.value;rule.op=numeric(rule.field)?'gte':rule.field==='date'?'eq':'contains';rule.value='';
    mark();paint(()=>rule);
   });
   const valueWrap=element('div',undefined,'organize-condition-value');
   function renderValue(){
    valueWrap.replaceChildren();
    if(noValue(rule.op))return;
    const input=element('input');
    const range=numeric(rule.field)&&comparisons.includes(rule.op);
    const date=rule.field==='date'&&comparisons.includes(rule.op);
    const value=rule.value??'';
    input.type=range?'number':date&&(!value||/^\d{4}-\d{2}-\d{2}$/.test(value))?'date':'text';
    input.value=String(value);
    if(input.type==='text')input.maxLength=4096;
    if(range){input.min='0';input.step='any';}
    if(rule.op==='in')input.placeholder='例如 pdf, docx';
    if(rule.field==='ageDays')input.title='0 代表今天，1 代表昨天。';
    let unit;
    if(rule.field==='size'&&range){
     const key=Object.keys(units).reverse().find(key=>value&&Number(value)%units[key]===0)||'B';
     input.value=value===''?'':String(Number(value)/units[key]);
     unit=select(Object.keys(units).map(key=>[key,key]),key);
    }
    const update=()=>{
     rule.value=range&&input.value!==''?Number(input.value)*(unit?units[unit.value]:1):input.value;
     mark();
    };
    input.addEventListener('input',update);valueWrap.append(label('比較值',input));
    if(unit){unit.addEventListener('change',update);valueWrap.append(label('單位',unit));}
   }
   op.addEventListener('change',()=>{rule.op=op.value;mark();renderValue();});
   renderValue();row.append(label('欄位',field),label('比較',op),valueWrap);
  }

  return {reset,
   focus:()=>controls.get(tree)?.focus(),
   preset(key){
    if(!Object.hasOwn(presets,key))return;
    const condition=presets[key];
    // Applying a shortcut narrows an existing OR expression as a whole.
    const rules=tree.mode==='all'?tree.rules:tree.rules.length?[tree]:[];
    if(rules.some(rule=>!rule.rules&&rule.field===condition.field&&rule.op===condition.op&&rule.value===condition.value)){
     message.textContent='已包含此快速條件。';return;
    }
    if(replace({mode:'all',rules:[...rules,condition]},value=>value.rules.at(-1)))message.textContent='已加入快速條件。';
   },
   value(){
    if(!edited&&original)return original;
    validate(tree);return W.condition(tree);
   }
  };
 }

 window.organizeConditionEditor=Object.freeze({fields,operators,count,mount});
})();
