'use strict';
const {stageRollback}=require('../src/upgrade-snapshot');
const path=require('node:path');
if(process.argv.length!==4)throw Error('node build/stage-rollback.cjs <升級快照資料夾> <尚未存在的本機資料夾>');
const count=stageRollback(...process.argv.slice(2).map(p=>path.resolve(p)));
console.log('已核對並另存 '+count+' 項。尚未替換程式資料，請完全退出 Studio，再依回退說明核對。');
