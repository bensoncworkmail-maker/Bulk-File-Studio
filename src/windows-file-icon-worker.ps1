$ErrorActionPreference = 'Stop'
[Console]::InputEncoding = [System.Text.UTF8Encoding]::new($false)
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
Add-Type -AssemblyName System.Drawing
Add-Type -ReferencedAssemblies System.Drawing.dll -TypeDefinition @'
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;
public static class StudioFileIcon {
 [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr hwnd);
 [DllImport("user32.dll")] public static extern bool ShowWindowAsync(IntPtr hwnd,int cmd);
 [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hwnd);
 [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
 [StructLayout(LayoutKind.Sequential, CharSet=CharSet.Unicode)]
 struct Info {
  public IntPtr icon; public int index; public uint attributes;
  [MarshalAs(UnmanagedType.ByValTStr, SizeConst=260)] public string displayName;
  [MarshalAs(UnmanagedType.ByValTStr, SizeConst=80)] public string typeName;
 }
 [DllImport("shell32.dll", CharSet=CharSet.Unicode, EntryPoint="SHGetFileInfoW", ExactSpelling=true)]
 static extern IntPtr GetInfo(string path, uint attributes, ref Info info, uint size, uint flags);
 [DllImport("shell32.dll", CharSet=CharSet.Unicode, EntryPoint="ExtractIconExW", ExactSpelling=true)]
 static extern uint Extract(string path, int index, out IntPtr large, out IntPtr small, uint count);
 [DllImport("user32.dll")] static extern bool DestroyIcon(IntPtr icon);
 [DllImport("ole32.dll")] static extern int CoInitializeEx(IntPtr reserved, uint mode);
 [DllImport("ole32.dll")] static extern void CoUninitialize();
 public static string Read(string path, bool resource, int index, bool byType) {
  IntPtr small=IntPtr.Zero, large=IntPtr.Zero;
  int initialized=CoInitializeEx(IntPtr.Zero, 2);
  try {
   if(resource) Extract(path,index,out large,out small,1);
   if(small==IntPtr.Zero && !resource) {
    var info=new Info();
    // Archive entries use SHGFI_USEFILEATTRIBUTES. Local files keep per-file icons.
    GetInfo(path,byType ? 0x80u : 0u,ref info,(uint)Marshal.SizeOf(typeof(Info)),byType ? 0x111u : 0x101u);
    small=info.icon;
   }
   if(small==IntPtr.Zero) return "";
   using(var icon=Icon.FromHandle(small))
   using(var bitmap=icon.ToBitmap())
   using(var stream=new MemoryStream()) {
    bitmap.Save(stream,ImageFormat.Png);
    return "data:image/png;base64,"+Convert.ToBase64String(stream.ToArray());
   }
  } finally {
   if(small!=IntPtr.Zero) DestroyIcon(small);
   if(large!=IntPtr.Zero && large!=small) DestroyIcon(large);
   if(initialized>=0) CoUninitialize();
  }
 }
}
'@
# Only extend the selection in the view containing Electron's anchor.
function Show-StudioSelection([string]$directory, [string[]]$items, [long]$owner) {
 $shell = $null
 $result = @{selected=0; foreground=$false; reason='window-not-found'; attempts=0}
 try {
  $shell = New-Object -ComObject Shell.Application
  $root = [IO.Path]::GetFullPath($directory).TrimEnd('\')
  $expected = [Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
  foreach ($path in $items) { [void]$expected.Add($path) }
  $extended = $false
  for ($attempt=1; $attempt -le 40; $attempt++) {
   $result.attempts=$attempt
   foreach ($window in $shell.Windows()) {
    try {
     if ([IO.Path]::GetFileName($window.FullName) -ine 'explorer.exe') { continue }
     $view = $window.Document
     if ($view.Folder.Self.Path.TrimEnd('\') -ine $root) { continue }
     $handle = [IntPtr]([long]$window.HWND)
     if ($handle -eq [IntPtr]::Zero) { continue }
     $chosen = $view.SelectedItems()
     $actual = [Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
     for ($i=0; $i -lt $chosen.Count; $i++) { [void]$actual.Add($chosen.Item($i).Path) }
     if (!$actual.Contains($items[0])) { $result.reason='anchor-not-found'; continue }
     $active = [StudioFileIcon]::GetForegroundWindow()
     $result.foreground = $active -eq $handle
     if (!$result.foreground) {
      if ($active.ToInt64() -ne $owner) { $result.reason='focus-changed'; continue }
      $result.reason='background'
      if ($attempt -eq 4) {
       if ([StudioFileIcon]::IsIconic($handle)) { [void][StudioFileIcon]::ShowWindowAsync($handle,9) }
       if ([StudioFileIcon]::GetForegroundWindow().ToInt64() -eq $owner) {
        [void][StudioFileIcon]::SetForegroundWindow($handle)
       }
      }
      continue
     }
     if ($actual.SetEquals($expected)) {
      $result.selected=$actual.Count
      $result.reason='verified'
      return $result
     }
     $result.reason='selection-mismatch'
     if ($extended -or !$actual.IsSubsetOf($expected)) { continue }
     $extended=$true
     foreach ($file in $items) {
      if ($actual.Contains($file)) { continue }
      if ([StudioFileIcon]::GetForegroundWindow() -ne $handle) {
       $result.foreground=$false
       $result.reason='focus-changed'
       return $result
      }
      $entry=$view.Folder.ParseName([IO.Path]::GetFileName($file))
      if ($null -eq $entry -or $entry.Path -ine $file) { $result.reason='item-missing'; return $result }
      [void]$view.SelectItem($entry,1)
     }
    } catch { $result.reason='view-error' }
   }
   Start-Sleep -Milliseconds 75
  }
 } catch { $result.reason='shell-error' }
 finally { if ($null -ne $shell) { [void][Runtime.InteropServices.Marshal]::ReleaseComObject($shell) } }
 return $result
}
[Console]::WriteLine('{"ready":true}')
while ($null -ne ($line = [Console]::ReadLine())) {
 try {
  $request = $line | ConvertFrom-Json
  if ($request.reveal) {
   $value = Show-StudioSelection -directory ([string]$request.reveal) -items ([string[]]$request.items) -owner ([long]$request.owner)
  } elseif ($request.copyArchives) {
   Add-Type -AssemblyName System.Windows.Forms
   $files = New-Object System.Collections.Specialized.StringCollection
   $files.AddRange([string[]]$request.copyArchives)
   [System.Windows.Forms.Clipboard]::SetFileDropList($files)
   $value = 'copied'
  } else {
   $value = [StudioFileIcon]::Read([string]$request.path, [bool]$request.resource, [int]$request.index, [bool]$request.byType)
  }
  [Console]::WriteLine((@{id=$request.id;ok=$true;value=$value} | ConvertTo-Json -Compress))
 } catch {
  [Console]::WriteLine((@{id=$request.id;ok=$false;error='Unable to read file icon'} | ConvertTo-Json -Compress))
 }
}
