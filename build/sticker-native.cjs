
'use strict';
// Isolated Windows acceptance only. No installer, production IPC or arbitrary
// script parameters. Read actual HWND geometry, never infer it from CSS.
const {execFile} = require('node:child_process');
const {promisify} = require('node:util');
const {BrowserWindow,screen} = require('electron');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const hwnd = w => {
  const h=w.getNativeWindowHandle();
  return h.length===8?h.readBigUInt64LE().toString():String(h.readUInt32LE());
};

async function measure(note, plate) {
  const command = `
$ErrorActionPreference='Stop'
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class Frame {
  [StructLayout(LayoutKind.Sequential)] public struct Rect { public int left,top,right,bottom; }
  [StructLayout(LayoutKind.Sequential)] public struct Point { public int x,y; }
  [DllImport("user32.dll")] public static extern IntPtr SetThreadDpiAwarenessContext(IntPtr context);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr w,out Rect rect);
  [DllImport("user32.dll")] public static extern bool GetClientRect(IntPtr w,out Rect rect);
  [DllImport("user32.dll")] public static extern int GetWindowRgn(IntPtr w,IntPtr r);
  [DllImport("gdi32.dll")] public static extern IntPtr CreateRectRgn(int a,int b,int c,int d);
  [DllImport("gdi32.dll")] public static extern bool DeleteObject(IntPtr r);
  [DllImport("gdi32.dll")] public static extern bool PtInRegion(IntPtr r,int x,int y);
  [DllImport("dwmapi.dll")] public static extern int DwmIsCompositionEnabled(out bool enabled);
  [DllImport("dwmapi.dll")] public static extern int DwmGetWindowAttribute(IntPtr w,int attribute,out Rect value,int size);
  [DllImport("user32.dll")] public static extern bool SystemParametersInfo(int action,int a,out bool enabled,int b);
  [DllImport("user32.dll")] static extern IntPtr WindowFromPoint(Point point);
  [DllImport("user32.dll")] static extern IntPtr GetAncestor(IntPtr w,int flags);
  [DllImport("user32.dll")] static extern IntPtr GetDC(IntPtr w);
  [DllImport("user32.dll")] static extern int ReleaseDC(IntPtr w,IntPtr dc);
  [DllImport("gdi32.dll")] static extern uint GetPixel(IntPtr dc,int x,int y);
  public static int Brightness(IntPtr plate,int x,int y) {
    if (plate==IntPtr.Zero || GetAncestor(WindowFromPoint(new Point{x=x,y=y}),2)!=plate) return -1;
    IntPtr dc=GetDC(IntPtr.Zero);
    try {
      uint rgb=GetPixel(dc,x,y);
      return rgb==0xffffffff?-1:(int)((rgb&255)+((rgb>>8)&255)+((rgb>>16)&255))/3;
    } finally { ReleaseDC(IntPtr.Zero,dc); }
  }
}
'@
$old=[Frame]::SetThreadDpiAwarenessContext([IntPtr](-4))
$note=[IntPtr]([long]${hwnd(note)})
$plate=[IntPtr]([long]${plate?hwnd(plate):'0'})
$rect=New-Object Frame+Rect
$client=New-Object Frame+Rect
$bounds=New-Object Frame+Rect
if(![Frame]::GetWindowRect($note,[ref]$rect) -or ![Frame]::GetClientRect($note,[ref]$client)){throw 'Invalid sticker HWND'}
$dwm=$false
$shadow=$false
$null=[Frame]::DwmIsCompositionEnabled([ref]$dwm)
$null=[Frame]::SystemParametersInfo(0x1024,0,[ref]$shadow,0)
$ok=[Frame]::DwmGetWindowAttribute($note,9,[ref]$bounds,16)
$width=$rect.right-$rect.left
$height=$rect.bottom-$rect.top
$r=[Frame]::CreateRectRgn(0,0,0,0)
try {
 $region=[Frame]::GetWindowRgn($note,$r)
 $corners=0
 foreach($x in @(0,($width-1))){
   foreach($y in @(0,($height-1))){
     if($region -eq 0 -or [Frame]::PtInRegion($r,$x,$y)){$corners++}
   }
 }
} finally { $null=[Frame]::DeleteObject($r) }
$mid=[int](($rect.left+$rect.right)/2)
$line=@(2,5,12,32,54) | ForEach-Object {[Frame]::Brightness($plate,$mid,($rect.bottom+$_))}
@{window=@($width,$height);client=@($client.right,$client.bottom);region=$region;corners=$corners;composition=$dwm;dropShadowPolicy=$shadow;dwmStatus=$ok;dwmSize=@(($bounds.right-$bounds.left),($bounds.bottom-$bounds.top));brightness=$line} | ConvertTo-Json -Depth 4 -Compress
`;
  const {stdout}=await promisify(execFile)('powershell.exe',['-NoLogo','-NoProfile','-NonInteractive','-EncodedCommand',Buffer.from(command,'utf16le').toString('base64')],{windowsHide:true,timeout:25000});
  return JSON.parse(stdout.trim());
}

module.exports=async function checkSticker(note,dest,design,scale) {
  const bounds=note.getBounds();
  let plate;
  try {
    // Sample only the isolated hosted runner's own solid test backdrop.
    // Never save a screen grab, sample other windows or read user pixels.
    if(process.env.GITHUB_ACTIONS==='true'&&process.env.RUNNER_ENVIRONMENT==='github-hosted'){
      const work=screen.getDisplayMatching(bounds).workArea;
      const x=work.x+Math.floor((work.width-bounds.width)/2);
      const y=work.y+Math.floor((work.height-bounds.height)/2);
      plate=new BrowserWindow({x:x-70,y:y-70,width:bounds.width+140,height:bounds.height+140,
        frame:false,show:false,backgroundColor:'#eeeeee',skipTaskbar:true,alwaysOnTop:true,hasShadow:false,
        webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false}});
      plate.showInactive();
      note.setPosition(x,y);
      note.moveTop();
      note.focus();
      await new Promise(resolve=>setTimeout(resolve,400));
    }
    const metrics=await measure(note,plate);
    const line=metrics.brightness;
    const shadow=line[4]<0||!line.slice(0,3).some(x=>x>=0)?'unavailable':
      line.slice(0,3).some(x=>x>=0&&x<line[4]-2)?'detected':'no gradient';
    const result={design,scale,hasShadow:note.hasShadow(),shadow,...metrics};
    fs.writeFileSync(`${dest}-native-${design}.json`,JSON.stringify(result,null,2));
    console.log('STICKER_NATIVE '+JSON.stringify(result));
    assert.ok(metrics.client.every(x=>x>0)&&metrics.window.every(x=>x>0));
    if(design!=='v2211')assert.equal(metrics.corners,4,'unexpected clipping in rectangular native note');
    if(metrics.composition)assert.equal(metrics.dwmStatus,0);
  } finally {
    if(plate){plate.destroy();note.setBounds(bounds);}
  }
};
