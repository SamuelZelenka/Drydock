import {randomUUID,createHash} from 'node:crypto'

export function initSprints(s){
 s.history??=[]
 s.upcoming??=[]
 if(s.approvedPlan){
  s.approvedPlan.id??=randomUUID()
  s.approvedPlan.number??=s.history.length+1
 }
 if(!s.plansMigrated){
  if(s.planReview?.tickets?.length)proposeSprint(s,s.planReview)
  s.plansMigrated=true
 }
}
export function proposeSprint(s,report){
 const tickets=[...new Set(report.tickets)].filter(id=>!s.upcoming.some(p=>p.tickets.includes(id)))
 if(!tickets.length)return
 const plan={id:randomUUID(),at:report.at,manager:report.manager,project:report.project,name:report.name,summary:report.summary,goal:report.goal||'',tickets,revision:randomUUID()}
 s.upcoming.push(plan)
 return plan
}
export function syncPlans(s,board){
 const backlog=new Set(board.filter(t=>t.stage==='Backlog').map(t=>t.id))
 for(const plan of s.upcoming){
  const remaining=plan.tickets.filter(id=>backlog.has(id))
  if(remaining.length!==plan.tickets.length){
   plan.tickets=remaining
   plan.revision=randomUUID()
   delete plan.approved
  }
 }
 s.upcoming=s.upcoming.filter(p=>p.tickets.length)
}
export function futurePlan(s,data){
 const p=s.upcoming.find(p=>p.id===data.plan)
 if(!p||data.revision!==p.revision)throw Error('This proposal changed. Reopen Sprints.')
 return p
}
export function sprintStamp(s,board){
 const plan=s.approvedPlan
 if(!plan)return ''
 const rows=plan.tickets.map(id=>{
  const t=board.find(b=>b.id===id)
  return [id,t?.stage,t?.assignment,t?.title,t?.owner,t?.qa?.status]
 })
 return createHash('sha256').update(JSON.stringify([plan.id,plan.goal,rows])).digest('hex').slice(0,20)
}
export function startSprint(s,data,selection,versions){
 const draft=data.plan?futurePlan(s,data):null
 const current=s.approvedPlan
 const goal=String(data.goal||'').trim().slice(0,200)
 const tickets=selection.map(t=>t.id)
 if(data.later){
  if(!tickets.length)throw Error('Choose at least one ticket.')
  if(s.upcoming.some(p=>p!==draft&&p.tickets.some(id=>tickets.includes(id))))throw Error('A selected ticket belongs to another future sprint.')
  const p=draft||proposeSprint(s,{at:Date.now(),tickets,summary:'Director plan'})
  Object.assign(p,{tickets,goal,revision:randomUUID(),approved:versions})
  return
 }
 if(data.current!==undefined&&data.current!==(current?.id||''))throw Error('The active sprint changed. Reopen the plan.')
 if(current&&draft)throw Error('Finish the active sprint first.')
 if(draft&&!tickets.length)throw Error('Select tickets or dismiss the proposal.')
 if(current){
  current.tickets=[...new Set([...current.tickets,...tickets])]
  current.goal=goal
 }else if(tickets.length){
  s.approvedPlan={id:randomUUID(),number:s.history.length+1,at:Date.now(),lead:draft?.manager||s.lead,goal,tickets,summary:draft?.summary}
 }
 s.goal=goal
 if(draft)s.upcoming=s.upcoming.filter(p=>p!==draft)
 for(const t of selection)t.stage='Todo'
}
export function endSprint(s,board,team,data){
 const active=s.approvedPlan
 if(!active||data.stamp!==sprintStamp(s,board))throw Error('Sprint progress changed. Review it again before finishing.')
 const name=id=>team.find(a=>a.id===id)?.name||''
 const items=active.tickets.map(id=>{
  const t=board.find(b=>b.id===id)
  if(!t)throw Error('Sprint ticket unavailable.')
  return {id,number:t.number,title:t.title,stage:t.stage,department:t.department,projectName:t.projectName,
   employee:name(t.owner||t.target),qa:t.qa?.status,reviewer:t.qa?.name,usage:t.usage||0,qaUsage:t.qaUsage||0,tokens:t.tokens,report:t.report?.slice(0,1500)}
 })
 s.history.unshift({...active,leadName:name(active.lead),finished:Date.now(),items,notes:String(data.notes||'').trim().slice(0,2000)})
 for(const t of board)if(active.tickets.includes(t.id)&&t.stage==='Todo')t.stage='Backlog'
 delete s.approvedPlan
 s.goal=''
}
