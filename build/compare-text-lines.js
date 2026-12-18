'use strict';
// Synthetic worker probe. No line limit is accepted from the renderer.
const assert=require('node:assert/strict');
const {compareInWorker}=require('../src/text-compare-ipc');
async function run(){
 for(const count of [50000,75000,100000]){
  const left=[],right=[];
  for(let i=1;i<=count;i++){
   const line='select '+i+' as id, 1 as value; -- 中文\r\n';
   left.push(line);
   right.push(i%100===0?line.replace('1 as value','2 as value'):line);
  }
  const args=[Buffer.from(left.join('')),Buffer.from(right.join('')),false,['auto','auto'],true];
  if(count>50000)await assert.rejects(compareInWorker(args),/50,000/);
  const start=performance.now();
  const result=await compareInWorker([...args,100000]);
  assert.equal(result.rows.length,count);
  assert.deepEqual(result.differences,Array.from({length:count/100},(_,i)=>100*i+99));
  assert.equal(result.rows.at(-1)[3],right.at(-1));
  console.log(JSON.stringify({lines:count,readOnly:Boolean(result.readOnly),blocks:result.differences.length,ms:Math.round(performance.now()-start)}));
 }
}
run().catch(error=>{console.error(error.message);process.exitCode=1;});
