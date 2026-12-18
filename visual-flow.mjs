import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
import {setTimeout as wait} from 'node:timers/promises'
import assert from 'node:assert/strict'
import net from 'node:net'
if(!process.argv.includes('--live'))throw Error('Use --live to open two temporary windows and use the signed-in QA provider.')
const socket=net.createServer()
await new Promise(r=>socket.listen(0,'127.0.0.1',r))
const port=socket.address().port
await new Promise(r=>socket.close(r))
const home=fs.mkdtempSync(path.join(os.tmpdir(),'drydock-visual-review-'))
const dir=path.join(home,'game'),db=path.join(home,'.drydock','Shoddyocracy')
const source=process.env.DRYDOCK_GAME_ROOT||path.resolve('../Shoddyocracy')
execFileSync('git',['clone','--quiet','--no-local',source,dir])
const branch=execFileSync('git',['-C',dir,'branch','--show-current'],{encoding:'utf8'}).trim()
const desk=(id,department,seat)=>({id,name:id,role:department,department,seat,provider:'GPT',branch,dir,
 status:'idle',chat:[],chatWait:[],log:[],queue:[],needs:[],question:'',result:'',changes:'',commits:''})
const owner=desk('June','Programming',0),qa=desk('Pip','QA',1)
Object.assign(owner,{ticket:'demo',status:'review',start:'HEAD',result:'Submitted current game for a two-client check. No code change required.'})
const task={id:'demo',number:1,project:'default',title:'Local multiplayer window check',brief:'Verify a listen host and guest connect, show the Deathmatch HUD and can each pause and resume. Use the automated game frames. Report the visible map name and menu text.',owner:owner.id,department:owner.department,assignment:'test',stage:'Review'}
fs.mkdirSync(db,{recursive:true})
fs.writeFileSync(path.join(db,'team.json'),JSON.stringify({team:[owner,qa],board:[task],sprint:true,scrum:{enabled:true,autoQA:true,feed:[],paused:[]}}))
process.env.CODEX_HOME||=path.join(os.homedir(),'.codex')
Object.assign(process.env,{DRYDOCK_PORT:String(port),DRYDOCK_GAME_ROOT:dir})
os.homedir=()=>home
await import('./server.mjs')
const url='http://127.0.0.1:'+port
let last=''
for(let i=0;i<720;i++){
 await wait(1000)
 const s=await (await fetch(url+'/state')).json(),t=s.board[0]
 const phase=s.windowRun?.message||t.qa?.status
 if(phase!==last){console.log(phase);last=phase}
 if(!s.windowRun&&phase!=='Reviewing'){
  console.log(t.stage,t.qa?.text,s.team[1].chat.at(-1)?.text?.slice(0,200))
  assert.equal(t.stage,'Done')
  assert.equal(t.qa.playtest.passed,true)
  for(const role of ['host','guest'])for(const step of ['play','pause','resume']){
   const res=await fetch(url+'/qa-frames/'+t.qa.playtest.id+'/'+role+'-'+step+'.png')
   assert.equal(res.headers.get('content-type'),'image/png')
   assert.ok((await res.arrayBuffer()).byteLength>1024)
  }
  console.log('PASS automatic window review and all six captures')
  process.exit(0)
 }
}
throw Error('Review timeout')
