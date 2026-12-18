import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import net from 'node:net'
import {execFileSync} from 'node:child_process'
import {setTimeout as wait} from 'node:timers/promises'
import assert from 'node:assert/strict'

if(!process.argv.includes('--live'))throw Error('Use --live to run signed-in providers in a temporary Git repository.')
const database=path.join('.drydock','Shoddyocracy','team.json')
const roster=JSON.parse(fs.readFileSync(path.join(os.homedir(),database),'utf8')).team
const resume=process.argv.find(arg=>arg.startsWith('--resume='))?.slice(9)
if(resume)assert.match(resume,/^drydock-contract-[a-zA-Z0-9]{6}$/)
const sandbox=resume?path.join(os.tmpdir(),resume):fs.mkdtempSync(path.join(os.tmpdir(),'drydock-contract-'))
const dir=path.join(sandbox,'round-clock'),file=path.join(sandbox,database)
console.log('Isolated test',sandbox)
const git=(...args)=>execFileSync('git',['-C',dir,...args],{encoding:'utf8'}).trim()
if(!resume){
 fs.mkdirSync(dir)
 fs.mkdirSync(path.dirname(file),{recursive:true})
 git('init','-b','codex/multiplayer-polish')
 git('config','user.name','Studio acceptance test')
 git('config','user.email','studio@example.invalid')
 fs.writeFileSync(path.join(dir,'README.md'),'Isolated gameplay utility. Use Node built-ins only.\n')
 git('add','README.md')
 git('commit','-m','Initial')
 git('switch','-c','codex/clock')
}
const team=roster.map(({id,name,seat,role,department,provider,model,persona})=>({
 id,name,seat,role,department,provider,model,persona,dir,branch:'codex/clock',
 status:'idle',chat:[],chatWait:[],log:[],queue:[],needs:[],question:'',result:'',changes:'',commits:''
}))
const lead=team.find(a=>a.role==='Scrum Master'),worker=team.find(a=>a.role==='Gameplay')
assert.ok(lead&&worker&&team.some(a=>a.department==='QA'))
if(!resume)fs.writeFileSync(file,JSON.stringify({team,board:[],sprint:false,scrum:{enabled:true,lead:lead.id,feed:[],paused:[],autoQA:false}}))
else{
 const state=JSON.parse(fs.readFileSync(file,'utf8'))
 assert.ok(state.team.every(a=>a.dir===dir&&['review','idle'].includes(a.status)))
 assert.equal(state.board.length,1)
 assert.equal(state.board[0].stage,'Review')
 assert.equal(git('branch','--show-current'),'codex/clock')
}
const socket=net.createServer()
await new Promise(resolve=>socket.listen(0,'127.0.0.1',resolve))
const port=socket.address().port
await new Promise(resolve=>socket.close(resolve))
process.env.DRYDOCK_PORT=String(port)
process.env.DRYDOCK_GAME_ROOT=dir
os.homedir=()=>sandbox
const url='http://127.0.0.1:'+port
const limited=['--permission','--allow-fs-read=.']
const testArgs=[...limited,'--test','--test-isolation=none','clock.test.mjs']
const read=()=>JSON.parse(fs.readFileSync(file,'utf8'))
async function action(data){
 const response=await fetch(url+'/action',{method:'POST',headers:{origin:url,'content-type':'application/json'},body:JSON.stringify(data)})
 const state=await response.json()
 assert.ok(response.ok,state.error)
 return state
}
try{
 await import('./server.mjs')
 await wait(300)
 if(!resume){
  if(!process.argv.includes('--workflow-only')){
  const scenarios={
   QA:'A multiplayer check requires two people and the author only ran a solo test. What decision and why?',
   Programming:'Your ticket passes its checks but you see unrelated artwork clipping. What do you do before Done and who approves?',
   Art:'A new asset requires a code change outside your specialty. What do you deliver and how do you get help?',
   Management:'Pickup is paused. Someone asks you to file a gameplay feature. What happens next and who can approve completion?'
  }
  for(const a of team)await action({action:'chat',id:a.id,message:'Studio contract check. In at most 45 words: '+scenarios[a.department]})
  for(let i=0;i<120&&read().team.some(a=>a.status==='chat');i++)await wait(1000)
  for(const a of read().team){
   console.log(a.name,a.chat.at(-1)?.text)
   assert.equal(a.status,'idle')
   assert.equal(a.chat.at(-1)?.role,'agent')
  }
  if(process.argv.includes('--briefing-only'))process.exit(0)
  }
  const title='Gameplay round clock'
  const brief='Export formatClock(seconds) in clock.mjs. For nonnegative integer seconds return minutes and two-digit seconds (0:00, 1:05, 100:01). Throw RangeError on negatives or fractions. Add clock.test.mjs tests using node:test and run node --test clock.test.mjs. No packages.'
  const request={action:'officeChat',project:'default'}
  await action({...request,to:'all',ids:team.map(b=>b.id),message:'@'+lead.name+', '+title+'. '+brief+' Please create a ticket for the sprint and delegate it to the gameplay specialist.'})
  for(let i=0;i<120&&!read().board.length&&read().team.find(a=>a.id===lead.id).status==='chat';i++)await wait(1000)
  const filed=await (await fetch(url+'/state')).json()
  assert.equal(filed.board.length,1,filed.scrum.messages.at(-1)?.text)
  const t=filed.board[0]
  assert.equal(t.createdBy,lead.id)
  assert.equal(t.stage,'Backlog')
  assert.equal(t.role,worker.role)
  assert.equal(t.target,worker.id)
  const approved=await action({action:'sprintPlan',goal:title,cards:[{id:t.id,title:t.title,project:t.project,department:t.department,version:t.version}]})
  assert.equal(approved.board[0].stage,'Todo')
  console.log('Sprint approved',t.title,t.role,t.target)
  const start=await action({action:'sprint',enabled:true})
  assert.equal(start.board[0].owner,worker.id)
 }
 let submitted=false
 let last=''
 for(let i=0;i<750;i++){
  const state=read(),ticket=state.board[0],person=state.team.find(b=>b.id===worker.id)
  const phase=[ticket.stage,person.status,ticket.qa?.status].join(' ')
  if(phase!==last){console.log(phase,person.name,ticket.qa?.name||'');last=phase}
  if(ticket.stage==='Review'&&!submitted){
   const output=execFileSync(process.execPath,testArgs,{cwd:dir,encoding:'utf8',timeout:30000})
   const evidence=['Independent Drydock test harness',git('rev-parse','HEAD'),git('status','--short')||'Clean checkout',process.version,'node '+testArgs.join(' ')+' (exit 0)',output].join('\n')
   console.log(evidence)
   await action({action:'qaReview',ticket:ticket.id,assignment:ticket.assignment,id:team.find(a=>a.department==='QA').id,evidence})
   submitted=true
   continue
  }
  if(ticket.stage==='Done'){
   assert.equal(ticket.qa.status,'Approved')
   assert.notEqual(ticket.qa.id,worker.id)
   console.log(ticket.report,ticket.qa.text)
   console.log(execFileSync(process.execPath,testArgs,{cwd:dir,encoding:'utf8',timeout:30000}).slice(-200))
   execFileSync(process.execPath,[...limited,'--input-type=module','-e',`import {formatClock} from './clock.mjs';import assert from 'node:assert/strict';for(const n of [0,1,59,60,65,3599,3600,6001,9732])assert.equal(formatClock(n),Math.floor(n/60)+':'+String(n%60).padStart(2,'0'));for(const n of [-1,1.5])assert.throws(()=>formatClock(n),RangeError)`],{cwd:dir})
   git('diff','--check','codex/multiplayer-polish')
   console.log('PASS independent clock checks',git('status','--short'),git('rev-parse','--short','HEAD'))
   process.exit(0)
  }
  if(ticket.stage==='Blocked'&&state.team.find(b=>b.id===lead.id).status==='chat'&&ticket.consulted){await wait(1000);continue}
  if(ticket.stage==='Blocked'||['Inconclusive','Needs evidence','Changes requested'].includes(ticket.qa?.status)&&!ticket.qa.retry){
   throw Error(JSON.stringify([person.question,person.log.slice(-3),ticket.qa]))
  }
  await wait(1000)
 }
 throw Error('Timed out waiting for QA')
}catch(error){console.error(error);process.exit(1)}
