'use strict';
(() => {
 const api=window.snippetCaptureAPI,form=document.querySelector('form'),fields=form.querySelector('fieldset');
 const name=document.getElementById('name'),category=document.getElementById('category'),body=document.getElementById('body'),status=document.getElementById('status');
 const showError=error=>{status.textContent=String(error.message||error).replace(/^.*?Error: /,'');};
 const close=()=>void api.close().catch(showError);
 let ready=false,saving=false,originalBody,displayedBody;
 const submit=form.querySelector('[type=submit]');
 function refresh(){
  const value=body.value===displayedBody?originalBody:body.value;
  const total=value.length;
  document.getElementById('counter').textContent=total.toLocaleString()+' / 20,000 字元 · '+value.split(/\r\n?|\n/).length+' 行';
  submit.disabled=!ready||saving||!name.value.trim()||!value.trim()||total>20000;
  status.textContent=total>20000?'內容超過 20,000 字元，請縮短。':'';
 }
 form.addEventListener('input',refresh);
 api.get().then(data=>{
  document.documentElement.dataset.theme=data.theme;
  originalBody=data.body;
  body.value=originalBody;
  displayedBody=body.value;
  for(const value of data.categories){
   const option=document.createElement('option');
   option.value=value;
   document.getElementById('categories').append(option);
  }
  ready=true;
  fields.disabled=false;
  refresh();name.focus();
 }).catch(error=>{fields.disabled=false;form.querySelector('[type=submit]').disabled=true;showError(error);});

 form.addEventListener('submit',async event=>{
  event.preventDefault();
  if(!ready||saving||submit.disabled)return;
  status.textContent='';
  fields.disabled=true;
  saving=true;
  try{await api.save({name:name.value,category:category.value,body:body.value===displayedBody?originalBody:body.value});}
  catch(error){showError(error);saving=false;fields.disabled=false;}
 });
 document.getElementById('cancel').addEventListener('click',close);
 document.addEventListener('keydown',event=>{
  if(event.isComposing||event.keyCode===229||event.repeat)return;
  if(event.key==='Enter'&&(event.ctrlKey||event.metaKey)&&!submit.disabled){event.preventDefault();form.requestSubmit(submit);}
  if(event.key==='Escape'&&!saving){event.preventDefault();close();}
 });
})();
