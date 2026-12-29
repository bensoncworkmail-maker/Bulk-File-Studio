'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),test=require('node:test');
const {required,validate,fields}=require('../build/check-ui-docs');
const original=Object.fromEntries(required.map(f=>[f,fs.readFileSync(f,'utf8')]));
const prefix='docs/ui/UI_',design=prefix+'DESIGN_SYSTEM.md',status=prefix+'IMPLEMENTATION_STATUS.md',history=prefix+'CHANGELOG.md';
const scenario=()=>({files:{...original},exists:fs.existsSync,version:require('../package.json').version,
 changed:[],before:original,body:fields.map(f=>'- '+f+'：測試資料與驗證紀錄').join('\n')});
const clean=c=>assert.deepEqual(validate(c).flat(),[]);
const failures=[
 c=>delete c.files[design],
 c=>c.files[design]+='\n[連結](not-found.md)',
 c=>c.files[design]=c.files[design].replace('### DS15','### DS14'),
 c=>c.changed.push('src/index.html'),
 c=>{c.changed.push('src/example.js');c.files['src/example.js']='document.createElement("div")'},
 c=>c.version='0.0.0',
 c=>c.changed.push('src/components/button.js','src/style.css'),
 c=>c.body+='\nEX9999',
 c=>c.files[status]=c.files[status].replace('|tracking|','|missing-page|'),
 c=>c.body=original['.github/pull_request_template.md']
];
failures.forEach((mutate,i)=>test('DV'+String(i+1).padStart(2,'0')+' rejects missing or inconsistent evidence',()=>{
 const c=scenario();mutate(c);assert.ok(validate(c)[i].length);
}));
test('documentation and backend-only change remain valid',()=>{
 const c=scenario();c.changed.push('src/server-store.js','AGENTS.md');clean(c);
});
test('UI changes require meaningful rows in both files',()=>{
 const c=scenario();c.changed.push('src/app.css',history,status);
 c.files[history]+='\n';c.files[status]+='\n';
 const errors=validate(c);assert.ok(errors[3].length&&errors[4].length);
 c.files[status]=c.files[status].replace(/(\|favorites\|[^\n]+)\|([^|]+)\|$/m,'$1 已核對|$2|');
 const row=c.files[history].split('\n').find(l=>l.includes('|favorites|'));
 c.files[history]=c.files[history].replace(row,row.replace('|DS','|DS14、DS'));
 clean(c);
});
test('deleted renderer is detected from the original DOM usage',()=>{
 const c=scenario();c.before={...original,'src/foo.js':'document.querySelector("main")'};c.changed=['src/foo.js'];assert.ok(validate(c)[3].length);
});
test('DV05 checks the newest changed release per page across a cumulative PR',()=>{
 const c=scenario();
 c.changed=['src/app.css',history,status];
 c.before={...original,[history]:'',[status]:''};
 clean(c);
 const page=c.files[status].split('\n').find(l=>l.startsWith('|favorites|'));
 const entry=c.files[history].split('\n').find(l=>l.includes('|favorites|'));
 c.before[status]=page;
 assert.ok(validate(c)[4].length,'unchanged status must fail');
 c.before[status]='';
 c.files[status]=original[status].replace(page,page.replace(/v\d+\.\d+\.\d+/,'v0.0.1'));
 assert.ok(validate(c)[4].length,'stale version must fail');
 c.files[status]=original[status];
 c.files[history]+='\n'+entry.replace(/v\d+\.\d+\.\d+/,'v999.0.0')+'\n';
 assert.ok(validate(c)[4].length,'newer release buried below older history must fail');
});
