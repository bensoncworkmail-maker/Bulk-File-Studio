'use strict';
const { spawnSync } = require('node:child_process');
const fs = require('node:fs'),
  os = require('node:os'),
  path = require('node:path');
const out = path.resolve('dist/preview-evidence');
fs.mkdirSync(out, { recursive: true });
for (const scale of process.env.BFS_HIGH_SCALE==='1'||process.platform==='win32'?[1,1.25,1.5]:[1,1.25]) {
  runCheck('desktop-tools', 'bfs-electron-check-', scale);
  runCheck('stabilization', 'bfs-electron-check-', scale);
  runCheck('favorites-quick', 'bfs-favorites-check-', scale);
}
function runCheck(name, prefix, scale) {
  const dir = fs.mkdtempSync(path.join(fs.realpathSync.native(os.tmpdir()), prefix));
  const dest = path.join(out, name + '-' + scale);
  const args = [
    ...(process.platform === 'linux' && !process.env.DISPLAY ? ['--ozone-platform=headless','--ozone-override-screen-size=1920,1080'] : []),
    '--disable-gpu',
    '--force-device-scale-factor=' + scale,
    '--user-data-dir=' + dir,
    path.join(__dirname, name + '-electron.cjs'),
    dir,
    ...(name==='favorites-quick'?[]:[dest]),
  ];
  const env = { ...process.env };
  delete env.ELECTRON_RUN_AS_NODE;
  delete env.NODE_OPTIONS;
  try {
    const result = spawnSync(require('electron'), args, { env, stdio: 'inherit', timeout: 180000, windowsHide: false });
    if (result.error) throw result.error;
    if (result.status !== 0 || !fs.existsSync(dest + '.json'))
      throw Error(name + ' Electron acceptance failed at ' + scale + 'x, exit ' + result.status);
    const log = JSON.parse(fs.readFileSync(dest + '.json', 'utf8'));
    if (Math.abs(log.scale - scale) > 0.02 || !log.steps.length) throw Error('Unexpected device scale ' + log.scale);
    console.log(JSON.stringify(log.steps));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 15, retryDelay: 200 });
  }
}
