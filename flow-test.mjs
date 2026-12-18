import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import net from 'node:net'
import cp from 'node:child_process'
import {syncBuiltinESMExports} from 'node:module'
import {setTimeout as wait} from 'node:timers/promises'

// Dedicated test process. Exercise the real HTTP API, queue, Git checks, callbacks
// and persistence. Only provider processes and their model discovery are simulated.
const home=fs.mkdtempSync(path.join(os.tmpdir(),'drydock-flow-'))
const dir=path.join(home,'game'),db=path.join(home,'.drydock','Shoddyocracy')
const git=(...args)=>cp.execFileSync('git',['-C',dir,...args],{stdio:'pipe'})
fs.mkdirSync(dir)
fs.mkdirSync(db,{recursive:true})
git('init','-b','codex/multiplayer-polish')
fs.writeFileSync(path.join(dir,'sample.txt'),'original\n')
git('add','sample.txt')
git('-c','user.name=Test','-c','user.email=test@example.com','commit','-m','Initial')
git('switch','-c','codex/worker')
const employee=(id,department,seat)=>({
 id,name:id,role:department,department,seat,provider:seat||process.argv[2]==='timeout'?'GROK':'GPT',branch:'codex/'+id,dir,
 status:'idle',chat:[],chatWait:[],log:[],queue:[],needs:[],question:'',result:'',changes:'',commits:''
})
const scenario=process.argv[2]||'approve'
const file=path.join(db,'team.json')
fs.writeFileSync(file,JSON.stringify({team:[employee('worker',scenario==='command'?'QA':'Programming',0),employee('tester','QA',1),employee('lead','Management',2)],
 board:[],sprint:false,scrum:{enabled:true,lead:'lead',feed:[],paused:[]}}))
const socket=net.createServer()
await new Promise(resolve=>socket.listen(0,'127.0.0.1',resolve))
const port=socket.address().port
await new Promise(resolve=>socket.close(resolve))
const url='http://127.0.0.1:'+port
Object.assign(process.env,{DRYDOCK_PORT:String(port),DRYDOCK_GAME_ROOT:dir,CODEX_HOME:path.join(home,'.codex')})
os.homedir=()=>home
const spawn=cp.spawn,exec=cp.execFileSync
cp.execFileSync=(cmd,args,opts)=>cmd==='where.exe'?args[0]:exec(cmd,args,opts)
cp.execFile=(bin,args,opts,cb)=>cb(null,'')
assert.ok(['planning','command','approve','reject','hold','retry','straight','timeout','badQA','return','evidence','question','missing','stale'].includes(scenario))
let turns=0,reviews=0
cp.spawn=(bin,args,opts)=>{
 assert.equal(opts.cwd,dir)
 const qa=args.includes('plan')
 let program
 if(scenario==='planning'&&args[args.indexOf('-p')+1]?.includes('QA reviewer')){
  const prompt=args[args.indexOf('-p')+1]
  assert.match(prompt,/published Drydock snapshot/)
  assert.match(prompt,/Counting down/)
  assert.match(prompt,/"owner":"worker"/)
  assert.match(prompt,/"depends":4/)
  reviews++
  program='console.log(JSON.stringify({type:"text",data:"Verified proposal and owner.\\nQA_APPROVE"}));console.log(JSON.stringify({type:"end"}))'
 }else if(scenario==='planning'){
  assert.ok(qa&&args.includes('--disallowed-tools'))
  assert.match(args[args.indexOf('-p')+1],/Missing countdown/)
  const rows=[{existing:0,after:0,title:turns>1?'Counting down':turns?'Clock tests':'Countdown',description:'Add the missing countdown specified by the roadmap. Keep the existing start button and timers unchanged. Acceptance: verify the display counts down from three, reaches zero once, and resets after restart.',owner:'worker',project:'other'}]
  if(turns>2)rows.push({...rows[0],after:1,title:'Verify countdown',owner:'tester'})
  const answer=turns===2?'QUESTION\nWhich project?':JSON.stringify({summary:'Roadmap lists a missing countdown.',recommendations:rows,noWorkReason:''})
  turns++
  program='setTimeout(()=>console.log(JSON.stringify({type:"text",data:'+JSON.stringify(answer)+'})),300)'
 }else if(qa){
  assert.match(args[args.indexOf('-p')+1],/QA reviewer/)
  assert.ok(args.includes('plan'))
  const evidence=fs.readFileSync(path.join(dir,'sample.txt'),'utf8').trim()
  reviews++
  if(scenario==='question'&&reviews===2)assert.match(args[args.indexOf('-p')+1],/Two testers confirmed/)
  const verdict=scenario==='command'?'Checked the command.\nQA_APPROVE':['question','stale'].includes(scenario)&&reviews===1?'**QA_HOLD**\nQA_QUESTION: Who confirmed the run?':
   scenario==='missing'||(scenario==='evidence'&&reviews===1)?'Please reproduce the sample.\nQA_EVIDENCE':
   scenario==='return'&&reviews<3?'Still incorrect.\nQA_CHANGES':scenario==='badQA'||(scenario==='retry'&&reviews===1)?'No decision':
   scenario==='hold'?'Missing human playtest.\nQA_HOLD':
   scenario!=='reject'&&evidence==='correct'?'Verified corrected file.\nQA_APPROVE':'Correct the sample.\nQA_CHANGES'
  program='console.log(JSON.stringify({type:"text",data:'+JSON.stringify(verdict)+'}));console.log(JSON.stringify({type:"end",usage:{total_tokens:40}}))'
 }else{
  assert.ok(args.includes('workspace-write')||args.includes('auto'))
  turns++
  if(scenario==='timeout'&&turns===1){
   return spawn(process.execPath,['-e','console.log(JSON.stringify({type:"error",message:"the wait for background work ran out after 600s"}));process.exitCode=1'],opts)
  }
  program=`let prompt=''
   process.stdin.on('data',d=>prompt+=d).on('end',()=>{
    const fix=${['straight','timeout','retry','question','stale','evidence','missing'].includes(scenario)}||prompt.includes('QA requested a correction')
    const command=${scenario==='command'}
    if(!command)require('fs').writeFileSync('sample.txt',fix?'correct\\n':'first draft\\n')
    console.log(JSON.stringify({type:'item.completed',item:{type:'agent_message',text:command?${JSON.stringify(turns===1?'Missing block':'Version check\n```powershell\ngodot --version\n```')}:fix?'Corrected sample':'First pass'}}))
    console.log(JSON.stringify({type:'turn.completed',usage:{input_tokens:100,output_tokens:10}}))
   })`
 }
 return spawn(process.execPath,['-e',program],opts)
}
syncBuiltinESMExports()
async function api(data){
 const res=await fetch(url+(data?'/action':'/state'),data?{method:'POST',headers:{origin:url,'content-type':'application/json'},body:JSON.stringify(data)}:{})
 const result=await res.json()
 assert.ok(res.ok,result.error)
 return result
}
try{
 let tick
 if(scenario==='planning'){
  fs.writeFileSync(path.join(dir,'ROADMAP.md'),'Missing countdown')
  const timer=global.setInterval
  global.setInterval=(fn,ms,...rest)=>ms===60000&&fn.name==='oversee'?(tick=fn):timer(fn,ms,...rest)
 }
 await import('./server.mjs')
 if(scenario==='planning'){
  await api()
  tick()
  assert.equal(turns,0)
  await assert.rejects(api({action:'planProject',id:'worker'}),/idle manager/)
  await api({action:'sprint',enabled:true})
  await api({action:'departmentPause',department:'Management',paused:true})
  tick()
  assert.equal(turns,0)
  await api({action:'departmentPause',department:'Management',paused:false})
  tick();tick()
  const running=await api()
  assert.equal(running.planning.manager,'lead')
  assert.equal(running.team[2].ticket,undefined)
  assert.equal(turns,1)
  async function complete(){
   for(let i=0;i<80;i++){
    const state=await api()
    if(!state.planning)return state
    await wait(100)
   }
   throw Error('Manager did not finish')
  }
  const state=await complete()
  assert.equal(state.scrum.planReview.error,undefined)
  assert.equal(state.board[0].stage,'Backlog')
  assert.equal(state.board[0].project,'default')
  assert.equal(state.board[0].target,'worker')
  assert.equal(state.team[2].status,'idle')
  assert.deepEqual(state.scrum.planReview.tickets,[state.board[0].id])
  tick()
  assert.equal(turns,1)
  await api({action:'officeChat',to:'all',ids:['lead','tester','worker'],message:'Okay lead you need to plan the next sprint now. Give Art and Programming work.'})
  const again=await complete()
  assert.equal(turns,2)
  assert.equal(again.board.length,2)
  assert.equal(again.board[0].stage,'Backlog')
  assert.equal(again.scrum.messages.at(-1).name,'lead')
  await api({action:'ticket',title:'Create the next sprint draft',brief:'Plan out the next sprint',mode:'brief',department:'Management',target:'lead',priority:2,stage:'Todo'})
  let final
  for(let i=0;i<130;i++){
   final=await api()
   const card=final.board[2]
   if(card.stage==='Review'||card.stage==='Done')assert.ok(final.scrum.upcoming.some(p=>p.id===card.proposal?.id))
   if(card.stage==='Done')break
   await wait(100)
  }
  assert.equal(final.board[2].stage,'Done')
  assert.equal(turns,4)
  assert.equal(reviews,1)
  assert.equal(final.board[3].stage,'Backlog')
  assert.equal(final.board[4].depends,final.board[3].id)
  assert.equal(final.scrum.upcoming.at(-1).tickets.length,2)
  console.log('PASS ticketless manager, idle scheduling, pauses, scope, owner, chat, approval and duplicate prevention')
  process.exit(0)
 }
 if(scenario==='command'){
  const request={action:'requestCommand',id:'worker',project:'default',title:'Version check',goal:'Show engine version'}
  await assert.rejects(api({...request,id:'lead'}),/QA author/)
  const created=await api(request)
  assert.equal(created.commands.length,0)
  assert.equal(created.board[0].target,'worker')
  await assert.rejects(api(request),/already exists/)
  await api({action:'sprint',enabled:true})
  let state
  for(let n=0;n<200;n++){
   state=await api()
   if(state.commands.length)break
   await wait(100)
  }
  assert.equal(state.board[0].stage,'Done')
  assert.equal(state.commands[0].code,'godot --version')
  assert.equal(state.commands[0].author,'worker')
  assert.equal(reviews,2)
  await assert.rejects(api({action:'launchPair',command:state.commands[0].id}),/changed/)
  console.log('PASS command request, author, format correction, approval and copy-only publication')
  process.exit(0)
 }
 const fromChat={action:'officeChat',ids:['worker'],to:'id-worker',project:'default',message:'Correct sample'}
 const start=await api({...fromChat,intent:'ticket'})
 const ticket=start.board[0].id
 assert.equal(start.board[0].stage,'Backlog')
 const {id,title,project,department,version}=start.board[0]
 const plan={action:'sprintPlan',cards:[{id,title,project,department,version}]}
 await assert.rejects(api({...plan,cards:[{...plan.cards[0],version:'stale'}]}),/changed/)
 await assert.rejects(api({action:'rateTicket',ticket,id:'worker',stars:5,previous:0}),/completed/)
 const queued=await api(scenario==='straight'?{...fromChat,intent:'work'}:plan)
 assert.equal(queued.board.length,1)
 assert.equal(queued.board[0].target,scenario==='straight'?'worker':'any')
 assert.equal(queued.team[0].status,'idle')
 assert.equal(queued.team[0].chatWait.length,0)
 assert.equal(JSON.parse(fs.readFileSync(file)).board[0].stage,'Todo')
 const pending=await api({action:'ticket',title:'Wait for sample',priority:2,stage:'Todo',depends:ticket})
 assert.deepEqual(pending.board.map(t=>t.stage),['Todo','Todo'])
 const automatic=['straight','approve','hold','evidence','question','stale','missing'].includes(scenario)
 if(!automatic)await api({action:'departmentPause',department:'QA',paused:true})
 const picked=await api({action:'sprint',enabled:true})
 assert.equal(picked.team[0].status,'walking')
 assert.equal(picked.board[0].owner,'worker')
 assert.equal(picked.board[0].stage,'Working')
 assert.equal(picked.board[1].stage,'Todo')
 let resumed=automatic,returned=false
 for(let n=0;n<200;n++){
  const state=await api()
  if(state.board[0].stage==='Done')break
  assert.equal(state.board[1].stage,'Todo')
  if(!resumed&&state.board[0].stage==='Review'){
   assert.equal(reviews,0)
   await api({action:'departmentPause',department:'QA',paused:false})
   resumed=true
  }
  if(scenario==='return'&&!returned&&state.board[0].qa?.status==='Changes requested'){
   const {assignment,qa}=state.board[0]
   const request={action:'qaCorrection',ticket,assignment,token:qa.token}
   await api(request)
   await assert.rejects(api(request),/review changed/)
   returned=true
   continue
  }
  if(['question','stale'].includes(scenario)&&!returned&&state.board[0].qaQuestion){
   const card=state.board[0]
   assert.equal(card.qaQuestion,'Who confirmed the run?')
   const reply={action:'answerQA',ticket,assignment:card.assignment,token:card.qa.token,message:'Two testers confirmed the run.'}
   await api({action:'sprint',enabled:false})
   const waiting=await api(reply)
   assert.equal(waiting.board[0].qa.status,'Answer queued')
   await assert.rejects(api(reply),/review changed/)
   if(scenario==='stale')fs.writeFileSync(path.join(dir,'sample.txt'),'changed after evidence')
   const again=await api({action:'sprint',enabled:true})
   if(scenario==='stale'){
    assert.equal(again.board[0].qa.status,'Inconclusive')
    assert.equal(reviews,1)
    console.log('PASS stale evidence blocked after worktree changed')
    process.exit(0)
   }
   returned=true
   continue
  }
  if(['Needs evidence','Changes requested','Inconclusive','Evidence requested'].includes(state.board[0].qa?.status))break
  await wait(100)
 }
 assert.ok(resumed)
 if(['reject','hold','badQA','missing'].includes(scenario)){
  await api({action:'sprint',enabled:true})
  const saved=JSON.parse(fs.readFileSync(file))
  assert.equal(saved.board[0].stage,'Review')
  if(scenario==='hold')assert.match(saved.board[0].qaComments.at(-1).text,/human playtest/)
  assert.equal(saved.board[0].qa.status,scenario==='missing'?'Evidence requested':scenario==='hold'?'Needs evidence':scenario==='badQA'?'Inconclusive':'Changes requested')
  assert.equal(saved.board[1].stage,'Todo')
  assert.equal(saved.team[0].ticket,ticket)
  assert.equal(saved.team[1].status,'idle')
  assert.deepEqual([turns,reviews],scenario==='hold'?[1,1]:scenario==='badQA'?[1,2]:[2,2])
  console.log('PASS',scenario,'keeps ticket open and dependency waiting without repeated dispatch')
  process.exit(0)
 }
 const state=JSON.parse(fs.readFileSync(file))
 const [done,next]=state.board
 assert.equal(done.stage,'Done',JSON.stringify(state.team.map(a=>[a.status,a.log.at(-1)])))
 assert.equal(done.qa.status,'Approved')
 assert.equal(done.qaComments.at(-1).status,'Approved')
 if(scenario==='approve')assert.deepEqual(done.qaComments.map(c=>c.status),['Changes requested','Approved'])
 assert.equal(done.qa.id,'tester')
 assert.equal(done.report,'Corrected sample')
 assert.equal(state.team[1].status,'idle')
 assert.equal(next.stage,'Working')
 assert.equal(state.team[0].ticket,next.id)
 assert.deepEqual([turns,reviews],{question:[1,2],evidence:[2,2],return:[3,3],straight:[1,1],retry:[1,2],timeout:[2,1],approve:[2,2]}[scenario])
 assert.equal(done.qaUsage,40*reviews)
 assert.equal(done.usageByDesk.worker,110*(turns-Number(scenario==='timeout')))
 const award={action:'rateTicket',ticket,id:'worker',stars:5,previous:0,practice:'scope'}
 const rated=await api(award)
 assert.equal(rated.team[0].stars,5)
 await assert.rejects(api(award),/rating changed/)
 const edited=await api({...award,stars:3,previous:rated.board[0].ratings[0].at})
 assert.equal(edited.team[0].stars,3)
 const reviewed=await api({...award,id:'tester',stars:4})
 assert.equal(reviewed.team[1].stars,4)
 assert.equal(JSON.parse(fs.readFileSync(file)).board[0].ratings.length,2)
 if(scenario==='approve')assert.ok(state.scrum.feed.some(m=>m.text.startsWith('Changes requested')))
 console.log('PASS',scenario,'pickup, QA, Done, dependency release and saved ownership')
 process.exit(0)
}catch(e){console.error(e);process.exit(1)}
