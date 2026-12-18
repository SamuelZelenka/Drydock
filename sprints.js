const sprintDate=at=>new Date(at).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'})
const sprintItems=plan=>plan.tickets.map(id=>state.board.find(t=>t.id===id)).filter(Boolean)
const sprintReady=plan=>plan.approved&&plan.tickets.every((id,i)=>state.board.find(t=>t.id===id)?.version===plan.approved[i])
function sprintRows(items,historical=false){
 return '<ul class="sprintList">'+items.map(t=>{
  const owner=historical?t.employee:targetName(t.owner||t.target)
  const dep=!historical&&t.depends&&state.board.find(b=>b.id===t.depends)
  const detail=[owner,t.department,t.projectName,dep?'After #'+dep.number:'',historical?t.qa:t.qa?.status,t.tokens?fmt(t.tokens)+' est. tokens':''].filter(Boolean).join(' · ')
  const report=historical?t.report:t.brief
  return '<li><div class="line"><b>#'+t.number+' · '+esc(t.title)+'</b><span class="spacer"></span><small>'+esc(t.stage)+'</small></div><div class="muted">'+esc(detail)+'</div>'+
   (report?'<details><summary>'+(historical?'Report':'What to verify')+'</summary>'+(historical?'<p>'+reviewText(report)+'</p>':scopeGuide(t)+'<button type="button" data-files-for="'+t.id+'">Documents and files</button>')+'</details>':'')+'</li>'
 }).join('')+'</ul>'
}
function sprintTitle(plan){
 return 'Sprint '+plan.number+(plan.goal?' · '+esc(plan.goal):'')
}
function progressLine(items){
 const n=items.filter(t=>t.stage==='Done').length
 const usage=items.reduce((sum,t)=>sum+(t.usage||0)+(t.qaUsage||0),0)
 return '<p class="muted">'+n+' of '+items.length+' done · '+(items.length-n)+' unfinished'+(usage?' · '+fmt(usage)+' reported tokens':'')+'</p>'+
 '<progress value="'+n+'" max="'+Math.max(items.length,1)+'" aria-label="Completed tickets"></progress>'
}
function renderSprints(){
 const s=state.scrum,current=s.approvedPlan,plans=s.upcoming||[],past=s.history||[]
 const active=current?sprintItems(current):[]
 const accounted=new Set([...(current?.tickets||[]),...past.flatMap(p=>p.tickets)])
 const earlier=state.board.filter(t=>t.stage==='Done'&&!accounted.has(t.id))
 const html='<div class="sprintGrid"><div><section class="panel sprintActive"><small>ACTIVE SPRINT</small>'+
  (current?'<h2>'+sprintTitle(current)+'</h2><p class="muted">Started '+sprintDate(current.at)+' · '+esc(targetName(current.lead))+'</p>'+progressLine(active)+sprintRows(active)+'<button class="primary" data-finish-sprint="yes">Finish sprint</button>':
  '<h2>No active sprint</h2><p>Start a saved proposal or select work from the backlog. Pickup for other tickets is independent.</p><button class="primary" data-new-plan="yes">Select backlog tickets</button>')+
  '</section><section class="panel"><h2>History · '+past.length+'</h2>'+
  (past.map(p=>'<details class="pastSprint"><summary><b>'+sprintTitle(p)+'</b> · '+p.items.filter(t=>t.stage==='Done').length+'/'+p.items.length+' done<br><span class="muted">'+sprintDate(p.at)+' – '+sprintDate(p.finished)+' · '+esc(p.leadName||'Studio')+'</span></summary>'+
    progressLine(p.items)+(p.notes?'<p class="sprintNotes">'+esc(p.notes)+'</p>':'')+sprintRows(p.items,true)+'</details>').join('')||'<p class="muted">Finished sprints will appear here with their results and notes.</p>')+
   (earlier.length?'<details class="pastSprint"><summary>Completed outside recorded sprints · '+earlier.length+'</summary>'+sprintRows(earlier)+'</details>':'')+
  '</section></div><div><section class="panel"><div class="line"><h2>Future sprints · '+plans.length+'</h2><span class="spacer"></span><button data-planning="open">Ask a manager</button></div>'+
  (state.planning?'<p>Reviewing '+esc(state.planning.name)+'…</p>':'')+
  (plans.map(p=>{
   const ready=sprintReady(p),items=sprintItems(p)
   return '<article class="sprintDraft"><small>'+(!p.approved?'AWAITING REVIEW':ready?'APPROVED FOR LATER':'TICKETS CHANGED · REVIEW AGAIN')+'</small>'+
   '<h3>'+esc(p.goal||items[0]?.title||'Proposed sprint')+'</h3><div class="muted">'+esc(p.manager?targetName(p.manager):'Director')+' · '+esc(p.name||'Studio')+' · '+sprintDate(p.at)+' · '+fmt(items.reduce((sum,t)=>sum+t.tokens,0))+' estimated tokens</div>'+
   (p.source?'<button class="tiny" data-more="'+state.board.find(t=>t.number===p.source)?.id+'">Planning ticket #'+p.source+'</button>':'')+'<p>'+reviewText(p.summary)+'</p>'+sprintRows(items)+
   '<button class="primary" data-review-plan="'+p.id+'">'+(ready&&!current?'Review and start':'Review plan')+'</button> <button data-dismiss-plan="'+p.id+'">Dismiss</button></article>'
  }).join('')||'<p class="muted">Manager proposals and plans approved for later appear here. Nothing starts automatically.</p>')+
  '</section></div></div>'
 const root=$('#sprints')
 if(root._html!==html){root.innerHTML=html;root._html=html}
}
function finishSprint(){
 const plan=state.scrum.approvedPlan,stamp=state.sprintStamp,items=sprintItems(plan)
 modal('Finish sprint','<form id="endSprint"><h3>'+sprintTitle(plan)+'</h3>'+progressLine(items)+
 '<p>Unstarted Todo items return to Backlog. Working, blocked and review tickets keep their desks and current states. The next sprint waits for you to start it.</p>'+
 sprintRows(items.filter(t=>t.stage!=='Done'))+'<label>Retrospective notes (optional)<textarea name="notes" maxlength="2000" placeholder="What worked? What should change next time?"></textarea></label><button class="primary">Finish and save history</button></form>')
 $('#endSprint').onsubmit=async e=>{
  e.preventDefault();e.submitter.disabled=true
  if(await act({action:'finishSprint',stamp,notes:e.target.elements.notes.value})){
   $('#modal').close();toast('Sprint saved to History')
  }else e.submitter.disabled=false
 }
}
document.addEventListener('click',async e=>{
 const d=e.target.closest('button')?.dataset
 if(!d)return
 if(d.publishSprint){
  const task=state.board.find(t=>t.id===d.publishSprint)
  if(task?.needsProposal&&await act({action:'publishSprint',ticket:task.id,assignment:task.assignment})){
   $('#modal').close();go('sprints','All')
  }
  return
 }
 if(d.newPlan)return planSprint()
 if(d.finishSprint)return finishSprint()
 if(!d.reviewPlan&&!d.dismissPlan)return
 const plan=state.scrum.upcoming.find(p=>p.id===(d.reviewPlan||d.dismissPlan))
 if(!plan)return toast('This proposal changed.')
 if(d.reviewPlan)return planSprint(plan)
 if(confirm('Dismiss this proposal? Its tickets will remain in Backlog.'))await act({action:'dismissSprint',plan:plan.id,revision:plan.revision})
})
if(!floating)window.addEventListener('hashchange',()=>{if(location.hash==='#sprints'&&state)go('sprints','All')})
