// One projection for the global navigation count and the department-filtered dashboard.
let attentionFilter='all'
const attentionGroups={all:'Overview',block:'Decisions & blockers',review:'Reviews',mail:'Unread desks',wait:'Queues & drafts'}
function attentionItems(){
 const items=[],tickets=new Map(state.board.map(t=>[t.id,t]))
 const add=(group,kind,a,t,text,action='',at=0)=>items.push({group,kind,a,t,text,action,at,department:t?.department||a?.department})
 const plan=state.scrum.planReview,manager=state.team.find(a=>a.id===plan?.manager)
 if(manager&&plan.error&&!state.board.some(t=>t.blocker?.planning))add('wait','Planning needs attention',manager,null,plan.error,'planning',plan.at)
 for(const p of state.scrum.upcoming||[]){
  const author=state.team.find(a=>a.id===p.manager)
  if(!author||sprintReady(p))continue
  const picks=p.tickets.map(id=>tickets.get(id)).filter(Boolean)
  if(!picks.length)continue
  add('review','Sprint proposal · '+p.name,author,null,[p.summary,...picks.map(t=>'• #'+t.number+' '+t.title)].join('\n'),'proposal',p.at)
  items.at(-1).plan=p.id
 }
 for(const a of state.team){
  const t=tickets.get(a.ticket),last=a.log.at(-1),s=a.status==='chat'?a.chatHold:a.status
  if(a.needs?.length)add('block','Permission',a,t,a.question||a.needs.join(', '),'grant',last?.at)
  else if(a.question)add('block','Question',a,t,a.question,'answer',last?.at)
  else if(['blocked','paused','ready'].includes(s)&&!(s==='ready'&&a.drops)){
   const reason=last?.text||a.result||a.last||'Check the latest desk activity.'
   if(t&&projectWarning(t))add('block','Check project',a,t,'The brief mentions Drydock but this ticket targets '+projectName(t)+'. Check the project before retrying.\n'+reason,'reassign',last?.at)
   else add('block',s==='blocked'&&/permission|refused/i.test(reason)?'Tool refused':status[s],a,t,reason,a.last?'retry':'',last?.at)
  }else if(s==='review'&&!t)add('review','Direct report',a,null,a.result,'close',last?.at)
  const n=unseen(a)
  if(n){
   const latest=a.chat.findLast(m=>m.role==='agent')
   add('mail',n+' unread',a,null,latest.text,'read',latest.at)
  }
  const drafts=chatDrafts(a).filter(d=>{
   const title=d.title.replace(/^\[(Programming|Art|QA|Management)\]\s*/i,'').trim().toLowerCase()
   return !state.board.some(card=>card.title.toLowerCase()===title&&(card.project||'default')===d.project)
  })
  if(drafts.length)add('wait','Unfiled drafts',a,null,drafts.map(d=>d.title).join('\n'),'drafts')
  if(a.chatWait.length||a.queue.length){
   const messages=a.chatWait.map(m=>'Chat · '+(m.office||m)).concat(a.queue.map(m=>'Direction · '+m))
   add('wait','Queued · '+messages.length,a,t,messages.join('\n'),a.chatWait.length?'chatFlush':'next')
  }
 }
 for(const t of state.board){
  const a=state.team.find(b=>b.ticket===t.id)
  if(t.decision&&!t.decisionApproved&&['Backlog','Review'].includes(t.stage)){
   add('block','Design decision',a,t,t.stage==='Review'?(t.report||t.brief||'Approve this design or send it back with changes.'):(t.brief||'Approve this plan before work can start.'),'approveDecision',t.decisionAt)
   if(t.stage!=='Review')continue
  }
  if(t.stage==='Review'){
   if(t.needsProposal){
    add('review','Missing sprint proposal',a,t,'The draft has no saved plan. Publish it to Future sprints before QA review.','publishSprint',t.qa?.at)
    continue
   }
   const q=t.qa,phase=reviewState(t)
   const busy=q?.status==='Reviewing'||q?.retry||q?.pending
   const kind=phase==='Inconclusive'&&/^\s*\**QA_HOLD\b/i.test(q?.text||'')?'Inconclusive · evidence requested':phase
   const question=t.qaQuestion
   add('review',question?'QA question · '+q.name:kind,a,t,(question?question+'\n':q?.name?q.name+' · ':'')+(q?.text||a?.result||t.report||'Check the submission and reviewer availability.'),busy?'':question?'answerQA':phase==='Changes requested'?'correct':'qa',q?.at||a?.log.at(-1)?.at)
  }
  if(t.stage==='Blocked'&&!items.some(i=>i.group==='block'&&i.t===t))add('block','Blocked',a,t,t.report||'Check assignment and retry options.')
  if(t.stage!=='Todo')continue
  const dep=tickets.get(t.depends)
  const possible=state.team.filter(b=>b.department===t.department&&(!t.role||b.role===t.role)&&['any',b.id,b.provider].includes(t.target))
  if(projectWarning(t))add('block','Check project',null,t,'The brief mentions Drydock but this ticket targets '+projectName(t)+'.')
  else if(!state.projects.some(p=>p.id===(t.project||'default')))add('block','Missing project',null,t,'Select an available project.')
  else if(!possible.length)add('block','No matching employee',null,t,'Check the department, specialty and assignee.')
  else if(t.depends&&!dep)add('block','Missing dependency',null,t,'Choose an available prerequisite.')
  else if(dep&&dep.stage!=='Done')add('wait','Dependency',null,t,'Waiting for #'+dep.number+' · '+dep.title,'dependency')
  else if(!state.sprint||state.scrum.paused.includes(t.department))add('wait','Pickup paused',null,t,'Waiting for '+(!state.sprint?'studio pickup':t.department)+' to resume.','boards')
  else if(possible.every(b=>b.ticket||b.status!=='idle'))add('wait','Waiting for a desk',null,t,possible.map(b=>b.name+' · '+label(b)).join(', '))
 }
 return items.sort((x,y)=>Object.keys(attentionGroups).indexOf(x.group)-Object.keys(attentionGroups).indexOf(y.group)||(y.at||0)-(x.at||0))
}

function blockerGuide(t){
 const b=t.blocker
 return '<div class="blockGuide"><p>'+esc(b.why)+'</p><p><strong>Next step</strong> · '+esc(b.next)+'</p>'+
 (b.first?'<button type="button" class="primary" data-first="'+esc(b.first)+'" data-source="'+esc(t.id)+'" data-assignment="'+esc(t.assignment)+'">Run #'+esc(b.number)+' first</button>':'')+
 (b.detail?'<details data-expand="reason-'+esc(t.id)+'"><summary>'+(b.planning?'Planning report':'Details')+'</summary><p>'+reviewText(b.detail)+'</p></details>':'')+'</div>'
}
document.addEventListener('click',async e=>{
 const button=e.target.closest('button[data-first]')
 if(!button)return
 const form=button.closest('form')
 if(form&&[...form.querySelectorAll('input,textarea')].some(el=>el.value!==el.defaultValue)){
  form.querySelector('#blockedError').textContent='Save edits before changing the work order.'
  return
 }
 const {source,first,assignment}=button.dataset
 button.disabled=true
 if(await act({action:'runPrerequisite',ticket:source,first,assignment})){
  if(form)$('#modal').close()
  toast('Work order updated · planning waits until the prerequisite is Done')
 }else button.disabled=false
})
function attentionRow(item){
 const {a,t,kind,group,text,action,at}=item
 const buttons=[]
 const button=(title,attr)=>buttons.push('<button '+attr+'>'+esc(title)+'</button>')
 const busy=a&&['working','walking','chat'].includes(a.status)
 const key=a?'data-focus-action="'+action+'" data-person="'+esc(a.id)+'"':''
 if(action==='proposal')button('Review sprint','data-review-plan="'+item.plan+'"')
 if(action==='approveDecision')button(t.stage==='Review'?'Approve design':'Approve plan','data-approve-decision="'+t.id+'"')
 if(action==='publishSprint')button('Publish sprint','data-publish-sprint="'+t.id+'"')
 if(action==='planning')button('Manage planning','data-planning="open"')
 if(action==='answerQA'){
  button('Answer QA','data-qa-answer="'+t.id+'"')
  if(t.qa.status==='Changes requested'&&state.sprint&&!state.scrum.paused.includes(t.department))button('Send back','data-correct="'+t.id+'"')
 }
 if(action==='qa')button(t.qa?'Review with evidence':'Request QA','data-qa="'+t.id+'"')
 if(action==='correct'&&state.sprint&&!state.scrum.paused.includes(t.department))button('Send back','data-correct="'+t.id+'"')
 if(action==='dependency')button('Open prerequisite','data-edit="'+t.depends+'"')
 if(action==='boards')button('View boards','data-page="boards"')
 if(action==='read')button('Mark read',key)
 if(action==='drafts')button('Review drafts','data-id="'+a.id+'"')
 if(!busy){
  if(action==='reassign')button('Change project',key)
  if(action==='answer')button('Answer & resume',key)
  if(action==='grant')button('Review permission',key)
  if(action==='retry'&&!t?.blocker?.planning)button(a.status==='paused'?'Resume':'Retry',key)
  if(action==='close'&&!a.queue.length)button('Acknowledge',key)
  if(action==='chatFlush')button('Ask now',key)
  if(action==='next'&&!a.question&&!a.needs?.length)button('Run next',key)
 }
 if(t)button(t.stage==='Blocked'?'Resolve ticket':t.stage==='Todo'?'Edit ticket':'Ticket details','data-edit="'+t.id+'"')
 if(a&&action!=='drafts')button(group==='mail'?'Read thread':'Open desk','data-id="'+a.id+'"')
 const title=t?'#'+t.number+' · '+t.title:a.name+' · '+a.role
 const summary=String(text||'').trim()
 const next=t?.qaQuestion?nextReviewStep(t):group==='review'&&summary.match(/\bNext:\**\s*([^\n]+)/i)?.[1]
 const concise=next?'Next step · '+next:summary.replace(/\*\*/g,'').replace(/QA_HOLD\s*/,'').replace(/\s+/g,' ')
 const long=concise!==summary||summary.length>200
 const preview=concise.length>200?concise.slice(0,200)+'…':concise
 return '<article class="attentionRow '+group+'"><div class="attentionCopy"><div class="attentionMeta"><b>'+esc(kind)+'</b><span>'+esc([t&&a?.name,item.department,t&&projectName(t)].filter(Boolean).join(' · '))+'</span>'+(at?'<time>'+esc(new Date(at).toLocaleDateString(undefined,{month:'short',day:'numeric'}))+' · '+clock(at)+'</time>':'')+'</div><h3>'+esc(title)+'</h3>'+
 (group==='block'&&t?.blocker&&action!=='reassign'?blockerGuide(t):long?'<details data-expand="'+group+'-'+esc(t?.id||a.id)+'"><summary>'+esc(preview)+' <strong>More</strong></summary><p>'+reviewText(summary)+'</p></details>':'<p>'+esc(preview)+'</p>')+
 '</div><div class="attentionActions">'+buttons.join('')+'</div></article>'
}

function renderAttention(){
 const all=attentionItems()
 const urgent=all.filter(i=>i.group==='block'||i.group==='review'&&i.action)
 const badge=$('#qc')
 badge.textContent=urgent.length||''
 badge.parentElement.title=urgent.length+' decisions and reviews · '+all.filter(i=>i.group==='mail').length+' desks with unread messages'
 if(page!=='inbox')return
 const items=all.filter(visible),team=state.team.filter(visible)
 const list=items.filter(i=>attentionFilter==='all'||i.group===attentionFilter)
 const count=k=>items.filter(i=>i.group===k).length
 $('#attentionStats').innerHTML=Object.entries(attentionGroups).map(([k,name])=>'<button class="'+k+'" data-focus-group="'+k+'" aria-pressed="'+(k===attentionFilter)+'"><span>'+name+'</span><b>'+(k==='all'?items.length:count(k))+'</b></button>').join('')
 $('#attentionHeading').innerHTML='<h2>'+(attentionFilter==='all'?'Priority queue':attentionGroups[attentionFilter])+'</h2><div class="spacer"></div>'+(count('mail')?'<button class="tiny" data-focus-action="readAll">Mark '+count('mail')+' desk'+(count('mail')===1?'':'s')+' read</button>':'')
 const box=$('#questions')
 const expanded=new Set([...box.querySelectorAll('details[open]')].map(e=>e.dataset.expand))
 const rows=list.map(attentionRow).join('')||'<div class="panel empty">Nothing pending in this view.</div>'
 if(box._rows!==rows){
  box._rows=rows
  box.innerHTML=rows
  for(const d of box.querySelectorAll('details'))d.open=expanded.has(d.dataset.expand)
 }
 $('#deskPulse').innerHTML='<div class="line"><h2>Employee desks</h2><span class="spacer"></span><button class="tiny" data-standings="all">★ Stars</button></div>'+team.map(a=>{
  const task=state.board.find(t=>t.id===a.ticket),n=unseen(a)
  return '<button class="pulseDesk" data-id="'+a.id+'"><canvas class="avatar" width="32" height="32" data-face="'+a.seat+'"></canvas><span><b>'+esc(a.name)+'</b>'+(n?' <em>'+n+'</em>':'')+'<span>'+esc(task?'#'+task.number+' · '+task.title:a.role)+'</span></span><span class="status '+a.status+'">'+esc(label(a))+'</span></button>'
 }).join('')+'<div class="pulseFoot">All desks in this view · Select a name to open the full conversation.</div>'
}

document.addEventListener('click',async e=>{
 const button=e.target.closest('button')
 if(!button)return
 const {focusGroup,focusAction:action,person}=button.dataset
 if(button.dataset.qaAnswer){
  const t=state.board.find(t=>t.id===button.dataset.qaAnswer)
  if(!t?.qaQuestion)return toast('This review changed.')
  modal('Answer '+t.qa.name+' · #'+t.number,'<form id="qaAnswer"><b>'+esc(t.title)+'</b>'+reviewGuide(t)+fileLinks(t)+'<label>Answer or test evidence<textarea name="message" maxlength="3000" required placeholder="What did you observe? Include build, steps and results."></textarea></label><p class="muted">Queues an independent recheck on this revision. Paused pickup or disabled automatic QA will delay it.</p><button class="primary">Send to QA</button></form>')
  const form=$('#qaAnswer')
  form.elements.message.focus()
  form.onsubmit=async ev=>{
   ev.preventDefault()
   form.querySelector('button').disabled=true
   if(await act({action:'answerQA',ticket:t.id,assignment:t.assignment,token:t.qa.token,message:form.elements.message.value})){
    $('#modal').close();toast('Answer recorded for independent review')
   }else form.querySelector('button').disabled=false
  }
  return
 }
 if(focusGroup){attentionFilter=focusGroup;render();return}
 if(!action)return
 const a=state.team.find(b=>b.id===person)
 if(action==='readAll'||action==='read'){
  for(const b of state.team.filter(b=>action==='readAll'?visible(b):b===a)){
   const seen=b.chat.filter(m=>m.role==='agent').reduce((n,m)=>Math.max(n,m.at),0)
  if(seen)markDeskRead(b.id,seen)
  }
  render()
  return
 }
 if(!a)return
 if(action==='reassign'){
  const t=state.board.find(t=>t.id===a.ticket)
  if(!t||t.stage!=='Blocked')return
  modal('Change project · #'+t.number,'<p>'+esc(t.title)+'</p><p>Return this ticket to Backlog and release '+esc(a.name)+'’s desk. Existing work stays in the original worktree. Choose the project in the ticket editor that opens next.</p><button id="releaseForEdit" class="primary">Return to Backlog & edit</button>')
  $('#releaseForEdit').onclick=async ev=>{
   const submit=ev.currentTarget
   submit.disabled=true
   if(await act({action:'reviseBlocked',ticket:t.id,assignment:t.assignment,to:'Backlog'})){
    $('#modal').close()
    taskModal(state.board.find(card=>card.id===t.id))
   }else submit.disabled=false
  }
  return
 }
 const payload={id:a.id,action,deskCheck:{ticket:a.ticket||'',status:a.status,question:a.question||'',needs:a.needs||[],last:a.log.at(-1)?.at||0,chatCount:a.chatWait.length,directionCount:a.queue.length}}
 if(action==='answer'||action==='grant'){
  const answer=action==='answer'
  modal((answer?'Answer ':'Permission for ')+a.name,'<form id="attentionReply"><p>'+esc(a.question)+'</p>'+(answer?'<label>Answer<textarea required maxlength="5000" name="answer"></textarea></label>':'<pre>'+esc(a.needs.join('\n'))+'</pre><p>Permission applies to repository work on this desk. Granting it can restart the task.</p>')+'<button class="primary">'+(answer?'Answer & resume':'Allow & resume')+'</button></form>')
  const form=$('#attentionReply')
  if(answer)form.elements.answer.focus()
  form.onsubmit=async ev=>{
   ev.preventDefault()
   if(answer)Object.assign(payload,{action:'send',chat:true,message:form.elements.answer.value.trim()})
   form.querySelector('button').disabled=true
   if(await act(payload))$('#modal').close()
   else form.querySelector('button').disabled=false
  }
  return
 }
 button.disabled=true
 if(await act(payload))toast('Updated '+a.name+'’s desk')
 button.disabled=false
})
