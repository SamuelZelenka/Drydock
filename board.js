const phases=['Backlog','Todo','Working','Blocked','Review','Done']
const priorities=['Urgent','High','Normal','Low']
const fmt=n=>Number(n).toLocaleString('en-US')
function targetName(id){return state.team.find(a=>a.id===id)?.name||({any:'Any agent',GPT:'GPT',GROK:'Grok'}[id]||'Unassigned')}
function projectName(item){
 return state.projects.find(p=>p.id===(item.project||'default'))?.name||(item.projectName||'Project')+' · unavailable'
}
function projectPicker(id='default'){
 const options=state.projects.map(p=>{
  const duplicate=state.projects.some(other=>other.id!==p.id&&other.name===p.name)
  return '<option value="'+esc(p.id)+'" title="'+esc(p.dir)+'" '+(p.id===id?'selected':'')+'>'+esc(p.name+(duplicate?' · '+p.dir:''))+'</option>'
 })
 if(!state.projects.some(p=>p.id===id))options.unshift('<option value="" selected disabled>Project unavailable · select another</option>')
 return '<label>Codex project<select name="project" required>'+options.join('')+'</select></label>'
}
function reviewState(t){
 if(t.qa)return t.qa.status
 if(!state.sprint)return 'Pickup paused'
 if(!state.scrum.enabled||state.scrum.autoQA===false)return 'Manual review'
 if(state.scrum.paused.some(d=>d==='QA'||d===t.department))return 'Room paused'
 const owner=state.team.find(a=>a.id===t.owner)
 if(owner?.status!=='review'||owner.chatWait.length)return 'Owner busy'
 const others=state.team.filter(a=>a.department==='QA'&&a.id!==t.owner)
 if(!others.length)return 'Needs independent review'
 return 'Waiting for QA'
}
function ticketActions(t){
 const who=state.team.find(a=>a.ticket===t.id)
 const waiting=['Backlog','Todo'].includes(t.stage)
 const id=t.id,buttons=[]
 function add(label,attr){buttons.push('<button type="button" '+attr+'>'+label+'</button>')}
 if(waiting){
  if(t.decision&&!t.decisionApproved)add('Approve plan','data-approve-decision="'+id+'"')
  else add(t.stage==='Backlog'?'Queue →':'← Backlog','data-move="'+id+'" data-to="'+(t.stage==='Backlog'?'Todo':'Backlog')+'"')
 }
 if(t.stage==='Blocked')add('Resolve','data-edit="'+id+'"')
 if(t.stage==='Review'){
  if(t.qa?.status==='Changes requested')add('Send back','data-correct="'+id+'"')
  if(t.qa?.status!=='Reviewing')add('Request QA','data-qa="'+id+'"')
  else add('QA details','data-edit="'+id+'"')
  if(t.decision&&!t.decisionApproved)add('Approve design','data-approve-decision="'+id+'"')
  else if(who?.status==='review')add('Approve → Done','data-move="'+id+'" data-to="Done"')
  add('Send back','data-return="'+id+'"')
 }
 if(who)add('Open desk','data-visit="'+who.id+'"')
 if(waiting||t.stage==='Blocked')add('Transfer','data-transfer="'+id+'"')
 add('Follow-up','data-follow="'+id+'"')
 return buttons
}
function card(t){
 const waiting=['Backlog','Todo'].includes(t.stage)
 const dependency=state.board.find(p=>p.id===t.depends)
 const assigned=state.team.find(a=>a.id===t.owner||a.id===t.target)
 const possible=state.team.filter(a=>a.department===t.department&&(!t.role||a.role===t.role)&&['any',a.id,a.provider].includes(t.target))
 const flag=t.stage!=='Done'&&projectWarning(t)?'Check project':waiting&&!possible.length?'No match':
  t.stage==='Todo'&&state.scrum.paused.includes(t.department)?'Paused':
  dependency&&dependency.stage!=='Done'?'After #'+dependency.number:
  t.decision&&!t.decisionApproved?'Needs approval':
  t.stage==='Review'?reviewState(t):t.stage==='Todo'&&possible.every(a=>a.ticket||a.status!=='idle')?'Waiting':''
 const owner=assigned?.name||t.role||(t.target==='any'?t.department:targetName(t.target))
 return '<article class="ticketMini" draggable="'+(waiting||['Review','Blocked'].includes(t.stage))+'" data-ticket="'+t.id+'" style="--dept:'+tint(t.department)+'">'+
 '<button class="cardTitle" data-edit="'+t.id+'" title="'+esc(t.title)+'"><span class="ticketMeta"><i class="urgency p'+t.priority+'" title="'+priorities[t.priority]+'"></i>#'+t.number+' <span>'+esc(owner)+'</span></span><strong>'+esc(t.title)+'</strong></button>'+
 '<div class="quickRow">'+(ticketStars(t)||ticketActions(t)[0])+(flag?'<span title="'+esc(flag)+'">'+esc(flag)+'</span>':'')+'<button class="moreTicket" data-more="'+t.id+'" aria-label="More actions for #'+t.number+'">•••</button></div></article>'
}
function moreTicket(t){
 const dep=state.board.find(b=>b.id===t.depends)
 modal('#'+t.number+' · '+t.title,'<p class="muted">'+esc(t.department)+' · '+esc(projectName(t))+' · '+priorities[t.priority]+'</p>'+
 (dep?'<p>After #'+dep.number+' · '+esc(dep.title)+'</p>':'')+
 '<div class="moreActions"><button data-edit="'+t.id+'">Ticket details</button>'+ticketStars(t)+ticketActions(t).join('')+'</div>')
}
function qaControls(t,detail=false){
 if(t.needsProposal)return '<button data-publish-sprint="'+t.id+'">Publish sprint before QA</button>'
 const q=t.qa
 const waiting=t.stage==='Review'?'<p class="muted">'+esc(reviewState(t))+'</p>':''
 const summary=q?'<div class="qaResult"><b>QA · '+esc(q.name)+'</b> '+esc(q.status)+'</div>':waiting
 const correct=q?.status==='Changes requested'&&t.stage==='Review'?'<button data-correct="'+t.id+'">Return to owner with QA feedback</button>':''
 const previous=(t.qaComments||[]).filter(c=>c.at!==q?.at)
 const history=detail&&previous.length?'<details><summary>Earlier QA comments ('+previous.length+')</summary>'+previous.slice().reverse().map(c=>'<div class="qaResult"><b>'+esc(c.name)+' · '+esc(c.status)+'</b> · '+esc(new Date(c.at).toLocaleString())+'<p>'+esc(c.text)+'</p></div>').join('')+'</details>':''
 const answers=detail&&t.qaAnswers?.length?'<details><summary>Director answers ('+t.qaAnswers.length+')</summary>'+t.qaAnswers.map(m=>'<p><b>'+esc(m.question)+'</b><br>'+esc(m.response)+'</p>').join('')+'</details>':''
 return summary+(detail?playtestEvidence(q?.playtest):'')+history+answers+correct+(t.qaQuestion?'<button data-qa-answer="'+t.id+'">Answer QA</button>':'')+(t.stage==='Review'&&q?.status!=='Reviewing'?'<button class="tiny" data-qa="'+t.id+'">Request QA review</button>':'')
}
function qaPicker(t){
 const reviewers=state.team.filter(a=>a.department==='QA'&&a.id!==t.owner)
 const busy=a=>['walking','working','chat','ready'].includes(a.status)||a.chatWait.length
 modal('QA review · #'+t.number,'<p>'+esc(t.title)+'</p>'+reviewGuide(t)+fileLinks(t)+'<p class="muted">QA checks the submission and report. Approval moves the ticket to Done. Other decisions keep it in Review.</p>'+
 (reviewers.length?'<form id="qaForm"><label>Reviewer<select name="reviewer" required>'+reviewers.map(a=>'<option value="'+esc(a.id)+'" '+(busy(a)?'disabled':'')+'>'+esc(a.name)+(busy(a)?' · Busy':'')+'</option>').join('')+'</select></label><button class="primary" '+(reviewers.every(busy)?'disabled':'')+'>Start review</button></form>':'<p>Hire or move an employee into QA to start a review.</p>'))
 const form=$('#qaForm')
 if(form)form.querySelector('button').insertAdjacentHTML('beforebegin','<label>Additional evidence (optional)<textarea name="evidence" maxlength="4000" placeholder="Build or commit, who verified it, test command and observed results"></textarea></label>')
 if(form)form.onsubmit=async e=>{
  e.preventDefault()
  const button=form.querySelector('button')
  button.disabled=true
  if(await act({action:'qaReview',ticket:t.id,assignment:t.assignment,id:form.elements.reviewer.value,evidence:form.elements.evidence.value})){
   $('#modal').close()
   toast('QA requested for #'+t.number)
  }else button.disabled=false
 }
}
function drawCoordination(list){
 const s=state.scrum
 if(!s)return
 const lead=state.team.find(a=>a.id===s.lead)
 const waiting=list.filter(t=>t.stage==='Todo'&&t.depends&&!list.some(d=>d.id===t.depends&&d.stage==='Done'))
 const issues=list.filter(t=>t.stage==='Blocked')
 const paused=state.team.filter(a=>a.resumeGrok&&a.status==='paused'&&a.ticket)
 const open=$('#handoffs')?.open
 $('#coord').innerHTML='<div class="bar"><div><small>TEAM COORDINATION</small><h2>Scrum Master</h2></div><div class="spacer"></div><select aria-label="Scrum Master" id="lead" '+(s.enabled?'disabled':'')+'>'+state.team.map(a=>'<option value="'+esc(a.id)+'" '+(lead===a?'selected':'')+'>'+esc(a.name+' · '+a.role)+'</option>').join('')+'</select><button id="autonomy" class="primary">'+(s.enabled?'Stop coordination':'Enable coordination')+'</button></div>'+
 '<p class="muted">'+(s.enabled?(state.sprint?'Active':'Paused with pickup'):'Off')+' · '+issues.length+' blocked · '+waiting.length+' waiting on dependencies · '+list.filter(t=>t.stage==='Review').length+' awaiting approval</p>'+
 '<p>Share approved handoffs and route technical questions to the lead. Allows one read-only consultation and one follow-up work turn per pickup on your plan. Request a QA review on any Review card, or approve it yourself.</p>'+
 '<label class="check"><input type="checkbox" id="autoQA" '+(s.autoQA!==false?'checked':'')+'> Automatic QA with coordination and pickup</label><p class="muted">An available QA teammate checks submitted work. An interrupted or inconclusive check retries once. Approval closes the ticket. One correction and recheck are allowed. Missing evidence stays in Review.</p>'+
 [...issues,...waiting].map(t=>'<button class="tiny" data-edit="'+t.id+'">#'+t.number+' · '+esc(t.title)+' ↗</button>').join('')+
 '<details id="handoffs" '+(open?'open':'')+'><summary>Team handoffs ('+s.feed.length+')</summary><div class="log">'+(s.feed.map(m=>'<div class="entry"><time>'+clock(m.at)+'</time> <b>#'+m.number+' · '+esc(m.from)+' → '+esc(m.to)+'</b><br>'+esc(m.text)+'</div>').join('')||'No messages yet.')+'</div></details>'
 $('#coord').insertAdjacentHTML('beforeend',oversightPanel())
 if(paused.length){
  const resume=document.createElement('button')
  resume.className='primary'
  resume.textContent='Resume Grok tasks · '+paused.map(a=>a.name).join(', ')
  resume.onclick=async()=>{resume.disabled=true;await act({action:'resumeGrok'});resume.disabled=false}
  $('#coord').prepend(resume)
 }
 $('#autoQA').onchange=e=>act({action:'autoQA',enabled:e.target.checked})
 $('#autonomy').onclick=()=>act({action:'scrum',lead:$('#lead').value,enabled:!s.enabled})
}
function drawBoard(){
 const list=state.board.filter(t=>visible(t)||(room==='QA'&&t.stage==='Review')).sort((a,b)=>a.priority-b.priority||a.number-b.number)
 const before=$('.lanes')?.scrollLeft||0
 const estimate=items=>fmt(items.reduce((n,t)=>n+t.tokens,0))
 const todo=list.filter(t=>t.stage==='Todo')
 $('#scrum').innerHTML='<div class="bar"><div><small>SPRINT &nbsp; / &nbsp; '+estimate(todo)+' TOKENS QUEUED</small><h2>'+(room==='All'?'All departments':esc(room))+'</h2></div><div class="spacer"></div><button data-standings="all">★ Studio stars</button><button id="sprint" title="All departments">'+(state.sprint?'Ⅱ Pause all pickup':'▶ Resume all pickup')+'</button></div><p class="muted">'+(state.sprint?'Pickup on · Moving to Todo authorizes work on your account.':'Pickup paused · Arrange Todo before resuming. Active jobs continue.')+' Highest priority first, then oldest ticket. Estimates are planning figures, not spending caps.</p><div class="lanes">'+phases.map((stage,i)=>{
 const items=list.filter(t=>t.stage===stage)
 return '<section class="lane" data-phase="'+stage+'"><div class="line"><b>'+stage+(room==='QA'&&stage==='Review'?' · All teams':'')+'</b><span class="count">'+items.length+'</span></div><div class="muted">'+estimate(items)+' tokens est.</div>'+items.map(card).join('')+(i<2?'<button class="newcard" data-new="'+stage+'">＋ Add task</button>':'')+'</section>'
 }).join('')+'</div>'
 $('.lanes').scrollLeft=before
 drawCoordination(list)
 $('#sprint').onclick=()=>act({action:'sprint',enabled:!state.sprint})


}
function blockedModal(t,a){
 modal('Blocked · #'+t.number,'<form id="blockedform"><div class="line"><b>'+esc(projectName(t))+' · '+esc(a.name)+'</b><button type="button" data-visit="'+a.id+'">Open desk</button></div>'+
  '<p class="muted">'+esc(t.department)+' · '+priorities[t.priority]+' · '+fmt(t.tokens)+' tokens est. · '+fmt(t.usage||0)+' used</p>'+
  (t.blocker?blockerGuide(t):'<p class="question">'+reviewText(a.question||a.log.at(-1)?.text||'Check the desk report.')+'</p>')+fileLinks(t)+
  (a.result?'<details><summary>Last report</summary><div class="log">'+esc(a.result)+'</div></details>':'')+
  '<label>Title<input name="title" required maxlength="95" value="'+esc(t.title)+'"></label>'+
  '<label>Brief and acceptance checks<textarea name="brief" maxlength="4000">'+esc(t.brief)+'</textarea></label>'+
  '<p class="muted">Working restarts '+esc(a.name)+' immediately on the same branch, even when pickup is paused. Backlog releases the desk so you can change the project or assignee.</p>'+
  '<p id="blockedError" role="alert"></p><div class="actions" style="flex-wrap:wrap"><button value="Blocked">Save edits</button><button value="Backlog">Save to Backlog</button><button value="Todo">Requeue to Todo</button><button class="primary" value="Working">Save &amp; restart</button></div></form>')
 const form=$('#blockedform')
 form.onsubmit=async e=>{
  e.preventDefault()
  const to=e.submitter?.value||'Blocked'
  const buttons=form.querySelectorAll('button')
  buttons.forEach(b=>b.disabled=true)
  const ok=await act({action:'reviseBlocked',ticket:t.id,assignment:t.assignment,to,...Object.fromEntries(new FormData(form))})
  if(ok){$('#modal').close();toast(to==='Working'?'Restarted with the revised brief':to==='Blocked'?'Edits saved · still blocked':'Saved to '+to)}
  else{buttons.forEach(b=>b.disabled=false);form.querySelector('#blockedError').textContent=$('#notice').textContent}
 }
}
function taskModal(t={},stage='Backlog'){
 const editable=!t.id||['Backlog','Todo'].includes(t.stage)
 const a=state.team.find(b=>b.ticket===t.id)
 if(t.stage==='Blocked'&&a)return blockedModal(t,a)
 if(!editable){
  modal('#'+t.number+' · '+t.title,'<small>'+priorities[t.priority]+' · '+t.stage+' · '+esc(t.department)+' · '+esc(projectName(t))+'</small><p class="muted">'+esc(targetName(t.owner||t.target))+' · '+esc(t.role||'Any specialty')+' · '+(t.mode==='brief'?'Written':'Repository')+(t.model?' · Suggested model '+esc(t.model):'')+(t.depends?' · After #'+(state.board.find(p=>p.id===t.depends)?.number||'?'):'')+'</p>'+(['Review','Done'].includes(t.stage)?reviewGuide(t):scopeGuide(t))+fileLinks(t)+'<details><summary>Branch and token usage</summary><code>'+esc(t.branch||'')+'</code><p>'+fmt(t.tokens)+' tokens estimated · '+(t.usage?fmt(t.usage)+' reported':'usage unavailable')+'</p></details>'+
   (t.transfer?'<p>Handoff from '+esc(t.transfer.source)+' · '+esc(t.transfer.message)+'</p>':'')+
   (t.artifact?'<details><summary>'+esc(t.artifact.name)+' · '+esc(t.artifact.commit)+'</summary><div class="log">'+reviewText(t.artifact.doc)+'</div></details>':'')+'<details><summary>Employee report</summary><div class="log">'+reviewText(t.report||a?.result||a?.live||a?.log.at(-1)?.text||'In progress')+'</div></details>'+(t.changes?.length?'<details open><summary>Requested changes</summary>'+t.changes.slice().reverse().map(c=>'<p>'+esc(c.text)+'</p>').join('')+'</details>':'')+qaControls(t,true)+'<div class="actions">'+ticketStars(t)+(a?'<button data-visit="'+a.id+'">Open desk</button>':'')+
   (a?.status==='review'?'<button data-attach="'+t.id+'">Link committed doc</button>':'')+
   (t.stage==='Review'&&t.decision&&!t.decisionApproved?'<button class="primary" data-approve-decision="'+t.id+'">Approve design</button>':'')+
   (t.stage==='Backlog'&&t.decision&&!t.decisionApproved?'<button class="primary" data-approve-decision="'+t.id+'">Approve plan</button>':'')+
   (a?.status==='review'&&!(t.decision&&!t.decisionApproved)?'<button class="primary" data-move="'+t.id+'" data-to="Done">Approve</button>':'')+'</div>'+(t.stage==='Review'?'<form id="returnTicket"><label>What needs to change<textarea name="comment" required maxlength="2000" placeholder="Tell them what to change. The ticket goes back to Todo with this note."></textarea></label><button>Send back to Todo</button></form>':''))
  const sendBack=$('#returnTicket')
  if(sendBack)sendBack.onsubmit=async e=>{
   e.preventDefault()
   e.submitter.disabled=true
   if(await act({action:'returnTicket',ticket:t.id,assignment:t.assignment,comment:sendBack.elements.comment.value})){
    $('#modal').close()
    toast('#'+t.number+' is back in Todo')
   }else e.submitter.disabled=false
  }
  return
 }
 const opts=(arr,v)=>arr.map(([k,label])=>'<option value="'+esc(k)+'" '+(k===v?'selected':'')+'>'+esc(label)+'</option>').join('')
 const column=t.stage||stage
 modal((t.id?'Edit #'+t.number:'New task')+' · '+column,'<form id="taskform"><label>Title<input name="title" required maxlength="95" value="'+esc(t.title)+'" placeholder="Check the lobby layout"></label><label>Brief and acceptance checks<textarea name="brief" maxlength="4000">'+esc(t.brief)+'</textarea></label>'+
 projectPicker(t.project)+
 '<div class="pair"><label>Department<select name="department">'+deptOptions(t.department||(room==='All'?'Programming':room))+'</select></label><label>Required specialty<select name="role"></select></label></div>'+
 (t.transfer?'<p>From '+esc(t.transfer.source)+' · '+esc(t.transfer.message)+'</p>':'')+
 (state.scrum?'<label>Starts after<select name="depends"></select></label>':'')+
 '<div class="pair"><label>Priority<select name="priority">'+opts(priorities.map((p,i)=>[i,p]),t.priority??2)+'</select></label><label>Eligible agent<select name="target">'+opts([["any","Any agent"],["GPT","Any GPT"],["GROK","Any Grok"],...state.team.map(b=>[b.id,b.name+' · '+b.provider])],t.target||'any')+'</select></label></div>'+
 '<label>Work type<select name="mode">'+opts([['repo','Repository · edit and test'],['brief','Written · return a draft']],t.mode||'repo')+'</select></label>'+
 '<label>Reference files from selected project (optional)<input name="files" placeholder="README.md, scripts/menu.gd" value="'+esc((t.files||[]).join(', '))+'"></label>'+
 '<label>Estimated tokens<input type="number" min="1" max="10000000" name="tokens" placeholder="Auto · includes supplied files" value="'+(t.manual?t.tokens:'')+'"></label><div id="forecast" class="muted"></div>'+
 '<p class="muted">'+(column==='Todo'&&state.sprint?'An eligible agent can start immediately.':'Only Todo tasks are eligible for pickup.')+'</p><div class="actions"><button class="primary">'+(t.id?'Save task':'Add to '+column)+'</button>'+(t.id&&column==='Backlog'?'<button type="button" id="archive">Archive</button>':'')+'</div></form>')
 const form=$('#taskform')
 if(t.id){form.insertAdjacentHTML('beforebegin',(t.changes?.length?'<details open><summary>Requested changes</summary>'+t.changes.slice().reverse().map(c=>'<p>'+esc(c.text)+'</p>').join('')+'</details>':'')+fileLinks(t));loadReviewFiles($('#modal'))}
 const f=form.elements
 function employees(role,target){
  const pool=state.team.filter(a=>a.department===f.department.value)
  const roles=new Set(pool.map(a=>a.role))
  if(role)roles.add(role)
  f.role.innerHTML=opts([['','Any specialty'],...Array.from(roles,r=>[r,r])],role)
  const allowed=pool.filter(a=>!role||a.role===role)
  f.target.innerHTML=opts([['any','Anyone in department'],['GPT','GPT only'],['GROK','Grok only'],...allowed.map(b=>[b.id,b.name+' · '+b.provider])],target)
 }
 employees(t.role||'',t.target||'any')
 f.department.onchange=()=>employees('','any')
 f.role.onchange=()=>employees(f.role.value,'any')
 if(form.elements.depends){
  const dependencies=id=>form.elements.depends.innerHTML=opts([['','No dependency'],...state.board.filter(b=>b.id!==t.id&&(b.project||'default')===form.elements.project.value).map(b=>[b.id,'#'+b.number+' · '+b.title])],id)
  dependencies(t.depends)
  form.elements.project.onchange=()=>dependencies('')
 }
 form.oninput=()=>{
  const {tokens,title,brief,mode}=Object.fromEntries(new FormData(form)),text=title+' '+brief
  const written=mode==='brief'
  const provider=state.team.find(b=>b.id===form.elements.target.value)?.provider||form.elements.target.value
  const history=state.board.filter(t=>t.mode===mode&&t.usage>0&&(provider==='any'||state.team.find(b=>b.id===t.owner)?.provider===provider)).slice(-8)
  const typical=history.length?Math.ceil(history.reduce((sum,t)=>sum+t.usage,0)/history.length/500)*500:0
  const prediction=Math.ceil(((written?3000:12000)+text.length/3.6+(/multiplayer|shader|animation|refactor|physics|network/i.test(text)?(written?1000:16000):0))/500)*500
  $('#forecast').textContent=tokens?'Manual estimate':'About '+fmt(Math.max(typical,prediction))+' tokens before file context'+(typical?' · includes history':'')
 }
 form.oninput()
 form.onsubmit=async e=>{e.preventDefault();e.submitter.disabled=true
  if(await act({action:'ticket',ticket:t.id,stage:column,...Object.fromEntries(new FormData(form))})){
   $('#modal').close()
   if(column==='Todo'&&state.team.some(b=>b.status==='walking'))$('.room').scrollIntoView({behavior:'smooth',block:'center'})
  }
  else e.submitter.disabled=false
 }
 if($('#archive'))$('#archive').onclick=async()=>{if(await act({action:'archive',ticket:t.id}))$('#modal').close()}
}
document.addEventListener('click',async e=>{
 const d=e.target.closest('button')?.dataset
 if(!d)return
 if(d.correct){
  const t=state.board.find(t=>t.id===d.correct)
  if(t?.qa?.status!=='Changes requested')return toast('Review changed. Open the ticket again.')
  const button=e.target.closest('button')
  button.disabled=true
  if(await act({action:'qaCorrection',ticket:t.id,assignment:t.assignment,token:t.qa.token})){
   $('#modal').close()
   toast('Returned to the original employee')
  }else button.disabled=false
  return
 }
 if(d.approveDecision){
  const ticket=state.board.find(t=>t.id===d.approveDecision)
  const button=e.target.closest('button')
  button.disabled=true
  if(await act({action:'approveDecision',ticket:ticket?.id})){$('#modal').close();toast(ticket?.stage==='Review'?'Design approved':'Plan approved · now in Todo')}
  else button.disabled=false
  return
 }
 if(d.return){returnModal(state.board.find(t=>t.id===d.return));return}
 if(d.more){moreTicket(state.board.find(t=>t.id===d.more));return}
 if(d.qa){qaPicker(state.board.find(t=>t.id===d.qa));return}
 if(d.attach){
  const filename=prompt('Committed document in this agent’s branch','docs/')
  if(filename&&await act({action:'attach',ticket:d.attach,path:filename})){
   $('#modal').close();taskModal(state.board.find(t=>t.id===d.attach))
  }
 }
 if(d.new)taskModal({},d.new)
 if(d.edit)taskModal(state.board.find(t=>t.id===d.edit))
 if(d.move){
  const button=e.target.closest('button')
  button.disabled=true
  if(!await act({action:'move',ticket:d.move,to:d.to})){button.disabled=false;return}
  $('#modal').close()
  if(d.to==='Todo'&&state.board.find(t=>t.id===d.move)?.stage==='Working')$('.room').scrollIntoView({behavior:'smooth',block:'center'})
 }
 if(d.visit){$('#modal').close();choose(d.visit)}
})
document.addEventListener('dragstart',e=>{
 const item=e.target.closest('[data-ticket]')
 if(item)e.dataTransfer.setData('text/plain',item.dataset.ticket)
})
document.addEventListener('dragover',e=>{if(e.target.closest('.lane'))e.preventDefault()})
document.addEventListener('drop',e=>{
 const lane=e.target.closest('.lane')
 if(!lane)return
 e.preventDefault()
 const id=e.dataTransfer.getData('text/plain')
 const card=state.board.find(t=>t.id===id)
 if(!card||card.stage===lane.dataset.phase)return
 if(card.stage==='Review'&&lane.dataset.phase==='Todo')return returnModal(card)
 act({action:'move',ticket:id,to:lane.dataset.phase})
})
function returnModal(t){
 if(!t||t.stage!=='Review')return toast('This ticket is no longer in Review.')
 modal('Send #'+t.number+' back','<form id="returnTicket"><p>'+esc(t.title)+'</p><label>What needs to change<textarea name="comment" required maxlength="2000" placeholder="Tell them what to change. The ticket goes back to Todo with this note."></textarea></label><button class="primary">Send back to Todo</button></form>')
 const form=$('#returnTicket')
 form.elements.comment.focus()
 form.onsubmit=async e=>{
  e.preventDefault()
  e.submitter.disabled=true
  if(await act({action:'returnTicket',ticket:t.id,assignment:t.assignment,comment:form.elements.comment.value})){
   $('#modal').close()
   toast('#'+t.number+' is back in Todo')
  }else e.submitter.disabled=false
 }
}
function ticketStars(t){
 if(t.stage!=='Done'||!t.contributors?.length)return ''
 const total=(t.ratings||[]).reduce((n,r)=>n+r.stars,0)
 return '<button class="starAction" data-rate="'+t.id+'" aria-label="Rate contributors to ticket '+t.number+'">'+(total?'★ '+total:'☆ Rate')+'</button>'
}
function ratingForm(t,id=t.owner){
 const people=t.contributors.map(key=>state.team.find(b=>b.id===key)).filter(Boolean)
 const a=people.find(b=>b.id===id)||people[0]
 if(!a)return toast('No recorded contributor.')
 const current=t.ratings?.find(r=>r.id===a.id)
 const role=b=>[b.id===t.owner?'Owner':'',t.createdBy===b.id?'Planning':'',t.qa?.id===b.id||t.qaComments?.some(c=>c.id===b.id)?'QA':''].filter(Boolean).join(' + ')
 const tokens=t.usageByDesk?.[a.id]
 const rows=people.map(b=>'<option value="'+esc(b.id)+'" '+(b===a?'selected':'')+'>'+esc(b.name+' · '+role(b))+'</option>').join('')
 const result=t.report||t.artifact?.doc||'No completion report recorded.'
 const verdict=t.qa?.text||'No independent review recorded.'
 modal('Rate #'+t.number,'<form id="rateForm"><b>'+esc(t.title)+'</b>'+
 '<div class="tokenTotals"><span>Estimated work<b>'+fmt(t.tokens||0)+'</b></span><span>Reported work<b>'+(t.usage?fmt(t.usage):'Unknown')+'</b></span><span>QA tokens<b>'+(t.qaUsage?fmt(t.qaUsage):'Unknown')+'</b></span></div>'+
 '<details><summary>Outcome and review</summary><div class="log">'+esc(result+'\n\n'+verdict)+'</div></details>'+
 '<label>Contributor<select name="contributor">'+rows+'</select></label>'+
 '<div class="muted">'+(tokens?fmt(tokens)+' tokens attributed to this desk':'No individual token breakdown')+' · '+a.stars+' lifetime stars</div>'+
 '<div id="starChoice" role="group" aria-label="Choose one to five stars">'+[1,2,3,4,5].map(n=>'<button type="button" aria-label="'+n+' stars" data-stars="'+n+'">★</button>').join('')+'<b id="scoreLabel"></b></div>'+
 '<label id="practiceField">What worked well? (optional)<select name="practice"><option value="">Use verified ticket signals</option>'+Object.entries(state.practices).map(([v,label])=>'<option value="'+v+'" '+(current?.practice===v?'selected':'')+'>'+esc(label)+'</option>').join('')+'</select></label>'+
 '<p class="muted">Consider the result, quality and token use. A revised score replaces your earlier rating. Repeated strengths on 4–5 star tickets shape working habits.</p><button class="primary" id="saveRating">Save rating</button></form>')
 const form=$('#rateForm')
 let score=current?.stars||0
 function paint(){
  form.querySelectorAll('[data-stars]').forEach(button=>{
   button.classList.toggle('earned',+button.dataset.stars<=score)
   button.setAttribute('aria-pressed',String(+button.dataset.stars===score))
   button.onclick=()=>{score=+button.dataset.stars;paint()}
  })
  $('#scoreLabel').textContent=score?score+' / 5':'Unrated'
  $('#practiceField').hidden=score<4
  $('#saveRating').disabled=!score
 }
 paint()
 form.elements.contributor.onchange=e=>ratingForm(t,e.target.value)
 form.onsubmit=async e=>{
  e.preventDefault()
  const submit=$('#saveRating')
  submit.disabled=true
  if(await act({action:'rateTicket',ticket:t.id,id:a.id,stars:score,practice:score>=4?form.elements.practice.value:'',previous:current?.at||0})){
   $('#modal').close();toast(a.name+' · '+score+' / 5 saved')
  }else submit.disabled=false
 }
}
function employeeStars(a){
 return '<span class="starTally" title="'+(a.rated||0)+' rated tickets">★ '+(a.stars||0)+'</span>'
}
function standings(){
 const people=[...state.team].sort((a,b)=>b.stars-a.stars||a.name.localeCompare(b.name))
 modal('Studio stars','<p class="muted">Director ratings on completed tickets. Quality and efficient work count together.</p>'+people.map(a=>'<button class="standing" data-visit="'+a.id+'">'+employeeStars(a)+'<b>'+esc(a.name)+'</b><span class="spacer"></span>'+a.rated+' rated · '+(a.rated?(a.stars/a.rated).toFixed(1)+' / 5':'Unrated')+'</button>').join(''))
}
document.addEventListener('click',e=>{
 const d=e.target.closest('button')?.dataset
 if(d?.rate)ratingForm(state.board.find(t=>t.id===d.rate))
 if(d?.standings)standings()
})
