'use strict';
const {EventEmitter}=require('node:events');

// Reparent one sandboxed editor. Neither the document nor its undo stack is
// serialized when moving between the page and the detached window.
class DraftSurface extends EventEmitter {
 constructor({BrowserWindow,WebContentsView,main,secure,options,page}){
  super();
  const {webPreferences,...bounds}=options;
  this.main=main;
  this.popup=new BrowserWindow({...bounds,show:false,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,devTools:false}});
  secure(this.popup);
  this.view=new WebContentsView({webPreferences});
  this.webContents=this.view.webContents;
  this.fit=()=>{
   if(!this.host||this.host.isDestroyed())return;
   const [width,height]=this.host.getContentSize();
   this.view.setBounds({x:0,y:0,width,height});
  };
  for(const type of ['move','resize','close'])this.popup.on(type,e=>this.emit(type,e));
  this.popup.once('closed',()=>{
   this.detach();
   if(!this.webContents.isDestroyed())this.webContents.close();
   this.emit('closed');
  });
  this.view.setVisible(false);
  this.mount(page);
 }
 detach(){
  if(this.host&&!this.host.isDestroyed()){
   this.host.removeListener('resize',this.fit);
   this.host.contentView.removeChildView(this.view);
  }
  this.host=null;
 }
 mount(page){
  const host=page?this.main():this.popup;
  if(!host||host.isDestroyed())throw Error('請先開啟主程式');
  if(host!==this.host){
   this.view.setVisible(false);this.detach();this.host=host;this.inMain=page;
   host.contentView.addChildView(this.view);
   host.on('resize',this.fit);this.fit();
   if(page)this.popup.hide();
  }
 }
 reveal(){
  if(!this.host)return;
  this.view.setVisible(true);this.show();this.focus();
 }
 leave(){
  this.view.setVisible(false);this.detach();this.popup.hide();this.inMain=false;
 }
 show(){
  if(!this.host)this.mount(false);
  if(this.host.isMinimized())this.host.restore();
  this.host.show();this.fit();
 }
 focus(){this.host?.focus();this.webContents.focus();}
 isDestroyed(){return this.popup.isDestroyed()||this.webContents.isDestroyed();}
 loadURL(url){return this.webContents.loadURL(url);}
 getNormalBounds(){return this.popup.getNormalBounds();}
 getBounds(){return this.popup.getBounds();}
 isMinimized(){return this.popup.isMinimized();}
 isMaximized(){return this.popup.isMaximized();}
 setBounds(rect){this.popup.setBounds(rect);}
 close(){this.popup.close();}
 destroy(){this.detach();this.popup.destroy();}
}
module.exports={DraftSurface};
