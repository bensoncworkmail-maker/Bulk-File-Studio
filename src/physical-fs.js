'use strict';
// User files are physical paths, even when their extension happens to be .asar.
// Never toggle process.noAsar globally while other Electron tasks are running.
module.exports=process.versions.electron?require('original-fs'):require('node:fs');
