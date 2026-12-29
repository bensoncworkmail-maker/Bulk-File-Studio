'use strict';
(() => {
 const M=window.snippetPickerModel,$=id=>document.getElementById(id);
 function init(){
  const form=$('snippet-picker-settings'),fieldset=form.querySelector('fieldset'),status=$('snippet-picker-settings-status');
  const controls=Object.fromEntries(Object.keys(M.DEFAULTS).map(key=>[key,$('snippet-picker-'+key)]));
  const customAccent=$('snippet-picker-custom-accent');
  let dirty=false,saving=false;
  function readControls(){
    const value=Object.fromEntries(Object.entries(controls).map(([key,control])=>[key,typeof M.DEFAULTS[key]==='boolean'?(control.type==='checkbox'?control.checked:control.value==='true'):typeof M.DEFAULTS[key]==='number'?Number(control.value):control.value]));
    if(!customAccent.checked)value.accent='';
    return value;
  }
  function preview(){
   const prefs=M.normalize(readControls()),example=$('picker-sample');
   const sample=$('picker-example-text');
   $('picker-example-size').textContent=prefs.width+' × '+prefs.height+' px · '+prefs.fontSize+' px';
   example.dataset.tone=prefs.groupTone;
   example.dataset.density=prefs.density;
   example.style.setProperty('--sample-size',prefs.fontSize+'px');
   example.style.setProperty('--sample-width',prefs.width+'px');
   example.style.setProperty('--sample-lines',String(prefs.previewLines));
   example.style.setProperty('--sample-accent',prefs.accent||'var(--accent)');
   example.style.setProperty('--sample-ink',prefs.accent?M.accentForeground(prefs.accent):'var(--panel)');
   sample.hidden=!prefs.previewLines;
   sample.parentElement.hidden=!prefs.defaultExpanded;
   $('picker-example-count').hidden=!prefs.showCounts;
   $('picker-example-hint').hidden=!prefs.showHint;
  }
  function receive(settings){if(!settings||dirty||saving)return;const prefs=M.normalize(settings.snippetPicker);for(const [key,control] of Object.entries(controls))if(typeof prefs[key]==='boolean'&&control.type==='checkbox')control.checked=prefs[key];else control.value=String(prefs[key]);customAccent.checked=Boolean(prefs.accent);controls.accent.value=prefs.accent||'#6644bd';controls.accent.disabled=!customAccent.checked;fieldset.disabled=false;preview();}
  for(const control of [...Object.values(controls),customAccent])control.addEventListener('input',()=>{controls.accent.disabled=!customAccent.checked;preview();dirty=true;window.settingsCenter?.pending('snippet-picker-save',dirty);status.textContent='有尚未套用的設定。';});
  form.addEventListener('submit',async event=>{
   event.preventDefault();if(saving)return;
   try{
    const value=readControls();
    saving=true;fieldset.disabled=true;
    const result=await window.desktopAPI.configure({snippetPicker:M.normalize(value,true)});
    dirty=false;window.settingsCenter?.pending('snippet-picker-save',dirty);saving=false;receive(result.settings);status.textContent='已儲存，下次開啟片段選擇窗時生效。';
   }catch(error){status.textContent=error.message;}
   finally{saving=false;fieldset.disabled=false;}
  });
  $('snippet-picker-reset-groups').addEventListener('click',async()=>{
   if(saving)return;saving=true;fieldset.disabled=true;
   try{await window.desktopAPI.resetSnippetPickerGroups();status.textContent='已清除分類記憶；下次依預設展開狀態顯示。'+(dirty?' 版面變更仍需套用。':'');}
   catch(error){status.textContent=error.message;}
   finally{saving=false;fieldset.disabled=false;}
  });
  window.desktopAPI.onChanged(({settings})=>receive(settings));
  window.desktopAPI.get().then(receive).catch(error=>{status.textContent=error.message;});
 }
 window.snippetPickerSettings={init};
})();
