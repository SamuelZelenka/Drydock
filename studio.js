const $=s=>document.querySelector(s)
const departments=['Programming','QA','Art','Management']
const palette=['#87bfff','#77e4ba','#ffab91','#c7acff']
const tint=d=>palette[departments.indexOf(d)]||'#baeacb'
let page=location.hash==='#sprints'?'sprints':location.hash==='#commands'?'commands':location.hash==='#attention'?'inbox':'floor',room='All'
const floating=location.hash.startsWith('#office/')
if(floating){
 document.body.classList.add('floating')
 document.title='Drydock · Live office'
 $('#floatOffice').textContent='Close ×'
 const requested=location.hash.slice(8)
 if(departments.includes(requested))room=requested
 window.addEventListener('hashchange',()=>go('floor',departments.find(d=>location.hash==='#office/'+d)||'All'))
}
$('#floatOffice').onclick=()=>{
 if(floating)return window.close()
 const popup=window.open('/#office/'+room,'drydockOffice','popup=yes,width=1100,height=780,resizable=yes,scrollbars=yes')
 if(!popup)return toast('Allow pop-ups for Drydock to open the office window.')
 popup.focus()
}
const visible=item=>room==='All'||item.department===room
const deptOptions=value=>departments.map(d=>'<option '+(value===d?'selected':'')+'>'+d+'</option>').join('')
function go(view,dept=room){
 page=view;room=dept
 document.body.classList.toggle('mapOnly',floating&&page==='floor')
 $('#drawer').hidden=$('#shade').hidden=true
 render()
 window.scrollTo(0,0)
}
const chatKey='liveChatOpen'+(floating?'Popup':'Main')
let logKey='',recipientKey='',lastRead=Date.now(),latestChatAt=0
function showLiveChat(open){
 $('#chatBody').hidden=!open
 $('#clearChat').hidden=!open
 $('#chatToggle').setAttribute('aria-expanded',String(open))
 localStorage.setItem(chatKey,String(open))
 if(open)$('#publicLog').scrollTop=$('#publicLog').scrollHeight
 if(typeof state!=='undefined'&&state)renderLiveChat()
}
$('#chatToggle').onclick=()=>showLiveChat($('#chatBody').hidden)
$('#clearChat').onclick=async()=>{
 const through=latestChatAt
 if(!confirm('Clear team chat in all office windows? Private chats and ticket history will stay intact.'))return
 $('#clearChat').disabled=true
 try{await act({action:'clearOfficeChat',through})}
 finally{renderLiveChat()}
}
function publicAudience(){
 const to=$('#publicTo').value
 const selected=state.team.filter(a=>to==='all'||to==='dept-'+a.department||to==='id-'+a.id)
 return chatAudience(state.team,selected,$('#publicText').value.trim(),$('#publicIntent').value)
}
function updateChatIntent(){
 const intent=$('#publicIntent').value,chat=intent==='chat',work=intent==='work'
 $('#chatProject').hidden=chat
 $('#chatProject select').disabled=chat
 $('#publicForm button').textContent=chat?'Send':work?'Assign':'File'
 $('#publicText').placeholder=chat?'Send a message…':'Describe one ticket…'
 const {people,directed,error}=publicAudience()
 $('#publicText').setCustomValidity(error||'')
 if(error){$('#chatHint').textContent=error;return}
 const busy=people.filter(a=>a.status==='chat'||['working','walking','ready'].includes(a.status)||a.chatWait?.length)
 const freeNote=!people.length?'':!busy.length?(people.length===1?people[0].name+' is available.':'Everyone selected is available.'):busy.slice(0,2).map(a=>{
  const what=a.status==='chat'&&a.chatKind==='ticket'?'writing a ticket':a.status==='chat'?'replying':label(a).toLowerCase()
  const live=(a.status==='chat'?a.chatLive:a.live)||''
  const detail=live&&!/^(Writing a ticket…|Replying…)$/.test(live)?' · '+live.replace(/\s+/g,' ').slice(0,72):''
  return a.name+' is '+what+detail
 }).join('; ')+'. Another request waits until this finishes.'
 $('#chatHint').textContent=(chat?(directed?'Public · Only '+people.map(a=>a.name).join(', ')+' can reply.':'Public · @name or @role to direct replies · /ticket · /work'):work?
  'Public · One Todo ticket. '+(!state.sprint?'Pickup paused.':$('#publicTo').value==='all'?'Auto-route by department.':'Queued for selected recipient.'):'Public · File one ticket without starting work.')+(freeNote?' '+freeNote:'')
}
$('#publicIntent').onchange=$('#publicTo').onchange=updateChatIntent
$('#publicText').oninput=()=>{if(state)updateChatIntent()}
$('#publicForm').onsubmit=async e=>{
 e.preventDefault()
 const input=$('#publicText'),button=e.target.querySelector('button'),to=$('#publicTo').value
 const message=input.value.trim()
 if(!message||button.disabled)return
 const ids=state.team.filter(a=>to==='all'||to==='dept-'+a.department||to==='id-'+a.id).map(a=>a.id)
 button.disabled=true
 const intent=$('#publicIntent').value,project= intent==='chat'?undefined:$('#chatProject select').value
 if(await act({action:'officeChat',ids,message,to,intent,project})){
  $('#publicIntent').value='chat'
  if(input.value.trim()===message)input.value=''
  updateChatIntent()
  const log=$('#publicLog')
  log.scrollTop=log.scrollHeight
 }
 button.disabled=false
 input.focus()
}
function renderLiveChat(){
 const select=$('#publicTo'),log=$('#publicLog')
 const options=[['all','Everyone'],...departments.filter(d=>state.team.some(a=>a.department===d)).map(d=>['dept-'+d,d]),...state.team.map(a=>['id-'+a.id,a.name])]
 const key=JSON.stringify([options,state.projects.map(p=>[p.id,p.name])])
 if(key!==recipientKey){
  const before=select.value
  select.replaceChildren(...options.map(([id,label])=>new Option(label,id)))
  if(options.some(([id])=>id===before))select.value=before
  else if(before)select.selectedIndex=-1
  $('#chatProject').innerHTML=projectPicker($('#chatProject select')?.value||'default')
  recipientKey=key
 }
 updateChatIntent()
 const rows=[...(state.scrum.messages||[]),...state.scrum.feed.filter(m=>m.at>(state.scrum.chatClearedAt||0)).map(m=>({...m,name:m.from+' → '+m.to,text:'#'+m.number+' · '+m.text}))].sort((a,b)=>a.at-b.at).slice(-100)
 latestChatAt=rows.at(-1)?.at||0
 $('#clearChat').disabled=!rows.length
 const open=!$('#chatBody').hidden
 if(open)lastRead=Date.now()
 const unread=rows.filter(m=>m.at>lastRead).length
 $('#chatToggle').textContent='Team chat'+(unread?' ('+unread+')':'')+(open?'   −':'   ＋')
 const live=state.team.filter(a=>a.status==='chat').map(a=>[a.id,a.chatKind||'',a.chatLive||''])
 const next=JSON.stringify([rows,live])
 if(next===logKey)return
 logKey=next
 const bottom=log.scrollHeight-log.scrollTop-log.clientHeight<30,top=log.scrollTop
 log.innerHTML=(rows.map(m=>'<p><time>'+clock(m.at)+'</time> <b style="color:'+tint(m.department)+'">'+esc(m.name)+'</b> '+esc(m.text)+'</p>').join('')||'<p>Ask for an update. Messages and replies are visible to the team.</p>')+
  state.team.filter(a=>a.status==='chat').map(a=>'<p class="live"><b style="color:'+tint(a.department)+'">'+esc(a.name)+'</b> '+esc(busyLine(a))+'</p>').join('')
 log.scrollTop=bottom?log.scrollHeight:top
}
const savedChat=localStorage.getItem(chatKey)
showLiveChat(savedChat===null?floating:savedChat==='true')
function studioView(){
 renderLiveChat()
 document.body.classList.toggle('mapOnly',floating&&page==='floor')
 const team=state.team.filter(visible),tickets=state.board.filter(visible)
 const assigned=a=>state.board.find(t=>t.id===a.ticket)
 const tasks=tickets.filter(t=>!['Done','Backlog'].includes(t.stage))
 $('#goal').hidden=!state.scrum.goal
 $('#goal').textContent='Sprint goal · '+(state.scrum.goal||'')
 renderAttention()
 $('.filters').hidden=page==='commands'||page==='sprints'
 $('#coord').hidden=page==='commands'||page==='sprints'
 if(page==='commands')renderCommands()
 if(page==='sprints')renderSprints()
 document.querySelectorAll('.page').forEach(p=>p.hidden=p.id!==page)
 document.querySelectorAll('#views button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.page===page))
 $('#eyebrow').textContent=room==='All'?'STUDIO 01   /   ALL DEPARTMENTS':room.toUpperCase()+'   /   DEPARTMENT'
 $('#pageTitle').textContent=({floor:'Studio floor',boards:'Scrum boards',inbox:'Attention dashboard',sprints:'Sprints',commands:'QA commands',activity:'Activity log'})[page]
 $('#departments').innerHTML=['All',...departments].map(d=>'<button aria-pressed="'+(room===d)+'" data-room="'+d+'"><i style="background:'+tint(d)+'"></i>'+(d==='All'?'All rooms':d)+'</button>').join('')
 const paused=state.scrum.paused?.includes(room)
 $('#pauseDept').hidden=room==='All'
 $('#pauseDept').textContent=paused?'Resume room':'Pause room'
 $('#pauseDept').onclick=()=>act({action:'departmentPause',department:room,paused:!paused})
 $('#pickup').textContent=!state.sprint?'Pickup paused':paused?'Room paused':'Pickup on'
 $('#pickup').className=state.sprint&&!paused?'online':''
 $('#stats').textContent=team.length+' people   /   '+tasks.filter(t=>t.stage==='Working').length+' working   /   '+tasks.filter(t=>t.stage==='Blocked').length+' blocked'
 $('#mapTitle').textContent=room==='All'?'01   /   OVERVIEW':room.toUpperCase()
 $('#hc').textContent=team.length
 $('#hire').disabled=free()<0
 $('#roster').innerHTML=team.map(a=>{
  const task=assigned(a),n=unseen(a)
  return '<button class="row" data-id="'+a.id+'"><canvas class="avatar" width="32" height="32" data-face="'+a.seat+'"></canvas><div class="info"><div class="line"><b>'+esc(a.name)+'</b>'+employeeStars(a)+(n?'<em>'+n+'</em>':'')+'<span class="spacer"></span><span class="status '+a.status+'">'+esc(label(a))+'</span></div><div class="muted"><i style="background:'+tint(a.department)+'"></i>'+a.department+(a.department===a.role?'':' · '+esc(a.role))+'</div><div class="preview">'+esc(task?'#'+task.number+' '+task.title:a.question||busyLine(a)||(a.status==='idle'?'Available for pickup':a.live||label(a)))+'</div><span class="modelLabel">'+esc(modelLabel(a))+' · ordinary '+esc(chatModel(a))+'</span></div></button>'
 }).join('')||'<p class="empty">Hire a specialist to staff this room.</p>'
 $('#summary').innerHTML='<div class="line"><b>Work queue</b><div class="spacer"></div><button data-page="boards">View board ↗</button></div><div class="metrics">'+['Todo','Working','Blocked','Review'].map(stage=>'<div><strong>'+tasks.filter(t=>t.stage===stage).length+'</strong>'+stage+'</div>').join('')+'</div>'
 $('#feed').innerHTML=team.flatMap(a=>a.log.map(m=>({...m,name:a.name,id:a.id}))).sort((a,b)=>b.at-a.at).slice(0,100).map(m=>'<button data-id="'+m.id+'" class="history"><time>'+new Date(m.at).toLocaleDateString()+' '+clock(m.at)+'</time><b>'+esc(m.name)+'</b><span>'+esc(m.text)+'</span></button>').join('')
 window.updateFloor?.(team,room)
}
function projectWarning(t){
 return /\bDrydock\b/i.test(t.title+' '+t.brief)&&projectName(t)!=='Drydock'
}
function oversightPanel(){
 const s=state.scrum,r=s.planReview,run=state.planning
 const manager=state.team.find(a=>a.id===(run||r)?.manager)
 const active=state.sprint&&s.enabled&&s.autoPlan!==false&&!s.paused.includes('Management')&&state.team.some(a=>a.id===s.lead&&a.department==='Management')
 const name=state.projects.find(p=>p.id===(s.planningProject||'default'))?.name||'Missing project'
 return '<div class="oversight"><div class="line"><b>Project planning</b><span class="spacer"></span><button type="button" data-planning="open">Manage planning</button></div>'+
  '<p class="muted">'+(active?'Automatic':'Paused or manual')+' · '+esc(name)+' · No manager ticket needed</p>'+
  (run?'<p>'+esc(manager?.name)+' is reviewing '+esc(run.name)+'…</p>':r?'<small>'+esc(manager?.name||'Management')+' · '+esc(r.name)+' · '+esc(new Date(r.at).toLocaleString())+'</small><p>'+esc(r.error||r.summary)+'</p>':'')+'</div>'
}
function planningSettings(){
 const managers=state.team.filter(a=>a.department==='Management'),s=state.scrum
 const manager=managers.find(a=>a.id===s.lead)||managers[0]
 if(!manager)return toast('Hire a manager first.')
 modal('Project planning','<form id="planningForm"><label>Project<select name="project">'+state.projects.map(p=>'<option value="'+esc(p.id)+'" '+(p.id===(s.planningProject||'default')?'selected':'')+'>'+esc(p.name)+'</option>').join('')+'</select></label>'+
  '<label class="check"><input name="enabled" type="checkbox" '+(s.autoPlan!==false?'checked':'')+'> Automatic project review by the Scrum Master</label>'+
  '<p class="muted">With coordination and pickup on, an idle Management lead checks for changes. Reviews use the chat model at most every 30 minutes and wait while recommendations are pending.</p>'+
  '<button type="button" id="savePlanning">Save automatic settings</button><hr>'+
  '<label>One-time review by<select name="manager">'+managers.map(a=>'<option value="'+a.id+'" '+(a===manager?'selected':'')+'>'+esc(a.name+' · '+label(a))+'</option>').join('')+'</select></label>'+
  '<label>Focus (optional)<textarea name="direction" maxlength="500" placeholder="Look for missing test coverage and the next release risks."></textarea></label>'+
  '<p>Reviews use project documents, recent commits and the board. New proposals stay in Backlog until approved.</p>'+
  '<button class="primary" '+(state.planning?'disabled':'')+'>'+(state.planning?'Review running…':'Review project now')+'</button></form>')
 const form=$('#planningForm')
 $('#savePlanning').onclick=async()=>{
  if(await act({action:'planningSettings',project:form.elements.project.value,enabled:form.elements.enabled.checked})){
   $('#modal').close();toast('Planning settings saved')
  }
 }
 form.onsubmit=async e=>{
  e.preventDefault()
  e.submitter.disabled=true
  if(await act({action:'planProject',id:form.elements.manager.value,project:form.elements.project.value,direction:form.elements.direction.value})){
   $('#modal').close();toast('Project review requested · see Plan sprint')
  }else e.submitter.disabled=false
 }
}
function planSprint(draft=null){
 const s=state.scrum,current=s.approvedPlan,plans=s.upcoming||[]
 const reserved=new Set(plans.filter(p=>p!==draft).flatMap(p=>p.tickets))
 const backlog=state.board.filter(t=>(draft||visible(t))&&t.stage==='Backlog'&&!reserved.has(t.id)&&(!draft?.project||(t.project||'default')===draft.project)).sort((a,b)=>a.priority-b.priority||a.number-b.number)
 const lead=state.team.find(a=>a.id===(draft?.manager||s.lead))
 const items=[]
 function include(t){
  if(!t||items.includes(t))return
  const dep=backlog.find(d=>d.id===t.depends)
  if(dep)include(dep)
  items.push(t)
 }
 backlog.forEach(include)
 const lines=items.map(t=>{
  const dep=state.board.find(d=>d.id===t.depends&&d.stage!=='Done')
  const owner=state.team.find(a=>a.id===t.target)
  const possible=state.team.filter(a=>a.department===t.department&&(!t.role||a.role===t.role)&&['any',a.id,a.provider].includes(t.target))
  const warning=!possible.length?'No matching employee':!state.projects.some(p=>p.id===(t.project||'default'))?'Missing project':projectWarning(t)?'Check project':dep&&dep.stage==='Backlog'&&!items.includes(dep)?'Select All rooms to include prerequisite':''
  const details=[owner?.name||t.role||targetName(t.target),t.department,projectName(t),priorities[t.priority],fmt(t.tokens)+' tokens',dep?'After #'+dep.number:''].filter(Boolean)
  return '<li><label class="check"><input type="checkbox" name="ids" value="'+t.id+'" '+(warning?'disabled':'checked')+'><span><b>#'+t.number+' · '+esc(t.title)+'</b><br><span class="muted">'+esc(details.join(' · '))+'</span>'+(warning?'<br><span class="question">'+warning+'</span>':'')+'</span></label>'+(t.brief?'<details><summary>What to verify and supporting files</summary>'+scopeGuide(t)+fileLinks(t)+'</details>':'')+'</li>'
 }).join('')
 modal('Sprint proposal','<form id="planForm"><small>'+esc(lead?.name||'Management')+' · '+esc(room)+' · dependencies first</small><label>Sprint goal<input maxlength="200" name="goal" value="'+esc(draft?draft.goal:state.scrum.goal||'')+'" placeholder="What should the team finish together?"></label><ul class="sprintList">'+lines+'</ul>'+(items.length?'':'<p>No backlog cards in this view.</p>')+'<div class="planFooter"><div class="muted" id="planTotal"></div><p>'+(state.sprint?'Approved tasks can start immediately.':'Pickup is paused. Approved tasks wait in Todo.')+' Unchecked tasks stay in Backlog.</p><button class="primary" id="savePlan">Approve selected</button></div></form>')
 const form=$('#planForm')
 if(draft){
  form.insertAdjacentHTML('afterbegin','<p>'+esc(draft.summary)+'</p>')
 }else{
  form.insertAdjacentHTML('afterbegin',oversightPanel()+(plans.length?'<button type="button" id="futureLink">View future sprints ('+plans.length+')</button><p class="muted">Reserved tickets appear in their own proposal.</p>':''))
  if($('#futureLink'))$('#futureLink').onclick=()=>{$('#modal').close();go('sprints','All')}
 }
 const picks=draft?.tickets||[]
 if(draft){
  for(const input of form.querySelectorAll('input[name=ids]')){
   input.checked=!input.disabled&&picks.includes(input.value)
   if(picks.includes(input.value))input.nextElementSibling.insertAdjacentHTML('afterbegin','<small>Recommended</small><br>')
  }
 }
 const later=document.createElement('button')
 later.type='submit';later.value='later';later.textContent='Approve for later'
 $('#savePlan').after(later)
 const futureOnly=!!(draft&&current)
 $('#savePlan').hidden=futureOnly
 $('.planFooter p').textContent=futureOnly?'Finish the current sprint before starting another. Approval keeps selected tickets in Backlog.':'Approve for later keeps tasks in Backlog. '+(state.sprint?'Starting allows immediate pickup.':'Pickup is paused.')
 const selected=()=>items.filter(t=>new FormData(form).getAll('ids').includes(t.id))
 form.onchange=()=>{
  const chosen=selected()
  $('#planTotal').textContent=chosen.length+' selected · '+fmt(chosen.reduce((sum,t)=>sum+t.tokens,0))+' estimated tokens'
  later.disabled=!chosen.length
  $('#savePlan').disabled=!!draft&&!chosen.length
  $('#savePlan').textContent=chosen.length?(current?'Add to active sprint · ':'Start sprint · ')+chosen.length:'Save goal only'
 }
 form.onchange()
 form.onsubmit=async e=>{
  e.preventDefault()
  const cards=selected().map(({id,title,project,department,version})=>({id,title,project,department,version}))
  const defer=futureOnly||e.submitter===later
  $('#savePlan').disabled=later.disabled=true
  if(await act({action:'sprintPlan',cards,goal:form.elements.goal.value,later:defer,current:current?.id||'',plan:draft?.id,revision:draft?.revision})){
   $('#modal').close();go(defer?'sprints':'boards','All')
  }else form.onchange()
 }
}
$('#planSprint').onclick=()=>planSprint()
function questionModal(){
 modal('Queue a question','<form id="askform"><label>Recipients<select id="group">'+['Select people','All employees',...departments].map(d=>'<option>'+d+'</option>').join('')+'</select></label><div id="recipients">'+state.team.map(a=>'<label class="check"><input type="checkbox" name="ids" value="'+a.id+'" '+(visible(a)&&room!=='All'?'checked':'')+'>'+esc(a.name)+' · '+a.department+'</label>').join('')+'</div><label>Question<textarea name="message" required maxlength="4950"></textarea></label><p class="muted">Each recipient uses a chat turn. Busy employees reply after their current work. Review replies in Attention.</p><button class="primary">Queue question</button></form>')
 $('#group').onchange=e=>document.querySelectorAll('#recipients input').forEach((el,i)=>el.checked=e.target.value==='All employees'||state.team[i].department===e.target.value)
 $('#askform').onsubmit=async e=>{
  e.preventDefault();const data=new FormData(e.target)
  if(await act({action:'teamQuestion',ids:data.getAll('ids'),message:data.get('message')})){$('#modal').close();toast('Question queued')}
 }
}
function transferModal(t){
 modal('Hand off #'+t.number,'<form id="handoff"><b>'+esc(t.title)+'</b><label>Send from '+t.department+' to<select name="department">'+departments.filter(d=>d!==t.department).map(d=>'<option>'+d+'</option>').join('')+'</select></label><label>Context for the receiving team<textarea name="message" maxlength="1200"></textarea></label><p class="muted">Keep the project, history and dependency. Release the assignee and specialty. Todo authorizes pickup on your plan.</p><div class="actions"><button value="Backlog">Send to Backlog</button><button class="primary" value="Todo">Queue in Todo</button></div></form>')
 $('#handoff').onsubmit=async e=>{
  e.preventDefault();const data=Object.fromEntries(new FormData(e.target))
  if(await act({action:'transfer',ticket:t.id,assignment:t.assignment,to:e.submitter.value,...data})){$('#modal').close();go('boards',data.department)}
 }
}
function deskSettings(){
 const a=current()
 modal('Department & role','<form id="staff"><label>Room<select name="department">'+deptOptions(a.department)+'</select></label><label>Specialty<input name="role" maxlength="32" required value="'+esc(a.role)+'"></label><p class="muted">Move idle employees after releasing any assigned work. A department match is required for pickup.</p><button class="primary">Save assignment</button></form>')
 $('#staff').onsubmit=async e=>{
  e.preventDefault();const data=Object.fromEntries(new FormData(e.target))
  if(await act({action:'department',id:a.id,...data})){$('#modal').close();go('floor',data.department)}
 }
}
document.addEventListener('click',e=>{
 const d=e.target.closest('button')?.dataset
 if(!d)return
 if(d.planning==='open')return planningSettings()
 if(d.page==='sprints'||d.page==='commands')go(d.page,'All')
 else if(d.page==='inbox'){attentionFilter='all';go('inbox','All')}
 else if(d.page)go(d.page)
 if(d.room)go(page,d.room)
 if(d.transfer)transferModal(state.board.find(t=>t.id===d.transfer))
 if(d.follow){
  const t=state.board.find(t=>t.id===d.follow)
  taskModal({depends:t.id,project:t.project||'default',department:t.department==='QA'?'Programming':'QA',brief:'Follow up on #'+t.number+' · '+t.title+'\n'},'Todo')
 }
})
function closeDesk(){$('#drawer').hidden=$('#shade').hidden=true;render()}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#modal').open&&!$('#drawer').hidden)closeDesk()})
$('#closeDesk').onclick=$('#shade').onclick=closeDesk
$('#editDesk').onclick=deskSettings
$('#ask').onclick=questionModal
$('#newTicket').onclick=()=>taskModal()
$('#deskTask').onclick=()=>taskModal({department:current().department,target:selected,project:current().project||'default'})
