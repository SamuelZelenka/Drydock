const ctx=null
const hues=['#ef956b','#88c9bb','#ecb954','#9582dd','#75a9de','#eb8eaa','#a5c577','#cc93e6']
let state,selected='qa',stamp='',tick=0,ctx2=ctx,noticeTimer,online=false
function rect(x,y,w,h,c){ctx2.fillStyle=c;ctx2.fillRect(Math.round(x),Math.round(y),w,h)}
function box(x,y,w,h,c,b='#34253d'){rect(x-1,y-1,w+2,h+2,b);rect(x,y,w,h,c)}
function employeeLook(seat){
 const i=seat%8,group=Math.floor(seat/8)
 return {
  style:(i+group*3)%8,shirt:hues[(i+group*5)%8],
  skin:['#edab77','#a86b52','#fed0a0','#cd875d','#e69765','#9c6254','#f3ac7f','#c08061'][(i+group)%8],
  hair:['#533247','#28213a','#c0643f','#302534','#653a2b','#373251','#79384b','#cca179'][(i+group*2)%8],
  specs:[1,5,7].includes((i+group)%8),headset:[0,2].includes((i+group*4)%8),
  beard:(i+group*5)%8===5
 }
}
function avatar(x,y,seat){
 const {skin,hair,shirt,style,specs,headset,beard}=employeeLook(seat)
 const ink='#292336'
 if([4,7].includes(style))box(x-11,y-6,22,19,hair)
 box(x-11,y+10,22,10,shirt)
 rect(x-3,y+8,6,5,skin)
 rect(x-1,y+13,2,4,'#fff0ce')
 box(x-9,y-7,18,17,skin)
 rect(x-11,y-3,22,5,skin)
 rect(x-10,y-9,20,5,hair)
 rect(x-7,y-11,14,2,hair)
 for(const s of [-1,1])rect(x+s*9-1,y-6,3,style===4?15:6,hair)
 if(style===0){box(x-10,y-11,20,6,shirt);rect(x-11,y-6,23,2,shirt);rect(x-1,y-10,3,3,'#fff0ce')}
 if(style===1||style===7)box(x+(style===1?0:-11),y-14,8,7,hair)
 if(style===2||style===3)for(let k=0;k<4;k++)rect(x-11+k*5,y-11+k%2*2,7,style===3?10:7,hair)
 if(style===4){box(x-10,y-12,18,6,shirt);rect(x-8,y-7,18,2,shirt);rect(x-4,y-15,2,3,shirt)}
 if(style===5)for(let j=0;j<4;j++)rect(x-9+j*4,y-10+j,6,6,hair)
 if(style===6){box(x-9,y-12,18,6,shirt);rect(x-11,y-7,22,3,'#ffdea3')}
 if(specs){rect(x-8,y-2,16,1,ink);for(const dx of [-8,2])box(x+dx,y-3,6,5,'#b5e3de')}
 for(const dx of [-5,4])rect(x+dx,y-1,2,3,ink)
 if(beard){rect(x-8,y+5,16,6,hair);rect(x-4,y+4,8,3,skin)}
 rect(x-2,y+5,4,1,'#923e37')
 if(headset)for(const s of [-1,1])box(x+s*11-1,y-4,3,8,ink)
}
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const status={walking:'Picking up',working:'Working',ready:'Assigned',question:'Needs input',blocked:'Blocked',idle:'Available',paused:'Paused',review:'Review',chat:'Replying'}
function busyLine(a){
 if(a.status==='chat')return (a.chatLive||'').trim()||(a.chatKind==='ticket'?'Writing a ticket…':'Replying…')
 if((a.chatWait||[]).length&&!['working','walking','ready'].includes(a.status))return a.chatKind==='ticket'?'Writing a ticket…':'Reply queued'
 return ''
}
function label(b){
 if(b.status==='chat')return b.chatKind==='ticket'?'Writing a ticket':'Replying'
 if((b.chatWait||[]).length&&!['working','walking','ready','question','blocked','paused','review'].includes(b.status))return b.chatKind==='ticket'?'Writing a ticket':'Reply queued'
 return b.status==='review'&&!b.ticket?'Direct report':b.status==='ready'&&b.drops?'Retrying':b.status==='question'&&(b.needs||[]).length?'Needs permission':(status[b.status]||b.status)
}
function lastSeen(id){
 return Math.max(Number(sessionStorage.getItem('seen'+id)||0),Number(localStorage.getItem('deskSeen:'+id)||0))
}
function markDeskRead(id,at){
 if(at>lastSeen(id))localStorage.setItem('deskSeen:'+id,String(at))
}
window.addEventListener('storage',e=>{if(e.key?.startsWith('deskSeen:')&&state)render()})
function unseen(b){
 const seen=lastSeen(b.id)
 return (b.chat||[]).filter(m=>m.role==='agent'&&Number(m.at)>seen).length
}
function thread(a){
 const kind=role=>role==='you'||role==='system'?role:'agent'
 const who=m=>m.role==='you'?'You':m.role==='system'?'Studio':a.name
 const seen=new Set(), rows=[]
 const push=m=>{
  const text=String(m.text||'').trim()
  if(!text)return
  const key=(m.role||'agent')+'\0'+text
  if(seen.has(key))return
  seen.add(key)
  rows.push({at:m.at,role:m.role||'agent',text})
 }
 for(const l of a.log||[]){
  if(l.kind==='you')push({at:l.at,role:'you',text:l.text})
  else if(l.kind==='agent')push({at:l.at,role:'agent',text:l.text})
 }
 for(const m of a.chat||[])push({at:m.at,role:m.role==='you'||m.role==='system'?m.role:'agent',text:m.text})
 rows.sort((x,y)=>(Number(x.at)||0)-(Number(y.at)||0))
 const last=a.log?.at(-1)
 if(last?.kind==='error')push({at:last.at,role:'system',text:last.text})
 const html=rows.map(m=>'<div class="msg '+kind(m.role)+'"><small>'+esc(who(m))+(m.at?' · '+clock(m.at):'')+'</small>'+esc(m.text)+'</div>').join('')
 const live=a.status==='chat'&&a.chatLive?'<div class="msg agent live"><small>'+esc(a.name)+'</small>'+esc(a.chatLive)+'</div>':''
 return html+live||'<p class="empty">Ask '+esc(a.name)+' about a question or what they are working on.</p>'
}
function chatDrafts(a){
 const message=[...(a.chat||[])].reverse().find(m=>m.role==='agent'&&/^TASK\s*\|/im.test(m.text))
 if(!message)return []
 return message.text.split('\n').flatMap(line=>{
  const match=line.match(/^TASK\s*\|\s*([^|]+)\|\s*(.+)$/i)
  if(!match||!match[1].trim()||!match[2].trim())return []
  return [{title:match[1].trim().slice(0,95),brief:match[2].trim(),project:a.project||'default'}]
 }).slice(0,12)
}
const clock=t=>new Date(t).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})
function toast(s){if($('#modal').open){let el=$('#modal .feedback');if(!el){el=document.createElement('p');el.className='feedback';$('#modal').prepend(el)}el.textContent=s}$('#notice').textContent=s;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('#notice').textContent='',5500)}
const current=()=>state.team.find(a=>a.id===selected)
const free=()=>Array.from({length:state.limit}).findIndex((p,i)=>!state.team.some(a=>a.seat===i))
function feed(a){return a.log.map(l=>'<div class="entry '+l.kind+'"><b>'+({agent:a.name,you:'You',error:'Attention',update:'Studio'}[l.kind]||'Studio').replace(/[&<>]/g,c=>esc(c))+'</b> <time>'+clock(l.at)+'</time>\n'+esc(l.text)+'</div>').join('')}
function chatModel(a){return state.chatModels?.[a.provider]||{GPT:'gpt-6-luna',GROK:'composer-2.5'}[a.provider]||''}
function modelLabel(a){
 return (a.provider==='GPT'?'Codex':'Grok')+' · '+(a.model||'Default')
}
function modelFields(a){
 return '<label>Provider<select name="provider">'+['GPT','GROK'].map(id=>'<option value="'+id+'" '+(a.provider===id?'selected ':'')+(!state.providers[id]&&a.provider!==id?'disabled':'')+'>'+(id==='GPT'?'Codex':'Grok Build')+(!state.providers[id]?' (not installed)':'')+'</option>').join('')+'</select></label>'+
 '<label>Model<select id="modelChoice"></select></label><input id="modelId" aria-label="Custom model ID" name="model" maxlength="120" placeholder="Enter model ID" hidden>'
}
function setupModels(a){
 const provider=$('#modal [name=provider]'),choice=$('#modelChoice'),input=$('#modelId')
 function select(){
  input.hidden=choice.value!=='*'
  input.required=!input.hidden
  input.value=input.hidden?choice.value:''
 }
 function list(){
  const ids=new Set(state.models?.[provider.value]||[])
  const value=provider.value===a.provider?a.model||'':''
  if(value)ids.add(value)
  choice.replaceChildren(new Option('Provider default',''),...[...ids].map(id=>new Option(id,id)),new Option('Custom model ID…','*'))
  choice.value=value
  select()
 }
 choice.onchange=select
 provider.onchange=list
 list()
}
function editModel(a){
 if(!state.models)return toast('Restart Drydock after active turns finish to enable model selection.')
 modal(a.name+' · Model','<form id="employeeModel">'+modelFields(a)+'<p class="muted">Chat and ordinary work use '+esc(chatModel(a))+'. A ticket can name a stronger model for this desk until that ticket finishes, then the desk returns to '+esc(chatModel(a))+'. Saving a model here makes it available for that suggestion. Model access depends on your account.</p><button class="primary">Save model</button></form>')
 setupModels(a)
 $('#employeeModel').onsubmit=async e=>{
  e.preventDefault()
  const data=Object.fromEntries(new FormData(e.target))
  if(await act({action:'employeeModel',id:a.id,...data})){
   $('#modal').close()
   toast('Model saved for '+a.name)
  }
 }
}
function render(){
 const team=state.team, a=current()||team[0];selected=a.id
 const seenAt=(a.chat||[]).reduce((n,m)=>Math.max(n,Number(m.at)||0),0)
 if(seenAt&&!$('#drawer').hidden)markDeskRead(a.id,seenAt)
 drawBoard()
 studioView()
 document.querySelectorAll('.avatar').forEach(c=>{ctx2=c.getContext('2d');rect(0,0,32,32,'#504154');avatar(16,16,+c.dataset.face)});ctx2=ctx
 const old=$('#direction'), talk=$('#talkbox')
 const same=old?.dataset.id===a.id||talk?.dataset.id===a.id
 const focus=document.activeElement===old, talkFocus=document.activeElement===talk
 const draft=same&&old?old.value:sessionStorage.getItem('draft'+a.id)||''
 const talkDraft=same&&talk?talk.value:sessionStorage.getItem('talk'+a.id)||''
 const personaBox=$('#persona'), personaFocus=document.activeElement===personaBox, personaPos=personaBox?.selectionStart
 const personaDirty=same&&personaBox&&personaBox.value!==(a.persona||'')
 const personaValue=personaDirty?personaBox.value:(a.persona||'')
 const personaOpen=!!(same&&($('#personabox')?.open||personaFocus))
 const pos=old?.selectionStart, talkPos=talk?.selectionStart
 const running=['working','walking'].includes(a.status), holding=a.status==='ready'&&!!a.drops, queued=running||a.status==='chat'||holding
 const needs=Array.isArray(a.needs)?a.needs:[]
 const permitLabel=needs.includes('approve')?'Allow repository tools':needs.includes('Edit')?'Allow file edits':'Allow '+needs.join(', ')
 const reviewing=['review','blocked','paused','question'].includes(a.status)&&!a.queue.length&&!needs.length
 const gitOpen=same&&$('#gitreport')?.open, queueOpen=same&&$('#queuebox')?.open
 const actOpen=!!(same&&$('#actlog')?.open)
 const asked=a.question&&![...(a.chat||[]),...(a.log||[])].some(m=>String(m.text||'').includes(a.question))
 const scroll=$('#detail .log')?.scrollTop||0, chatBox=$('#chatlog'), chatScroll=chatBox?.scrollTop||0
 const pinned=!chatBox||chatBox.scrollHeight-chatBox.scrollTop-chatBox.clientHeight<32
 const idle=a.status==='idle'&&!a.ticket&&!a.queue.length
 const project=state.projects.find(p=>p.id===(a.project||'default'))
 const selection=same?$('#send select')?.value:a.project
 const held=(a.chatWait||[]).length, canAnswer=!!a.question&&!queued
 const prompt=canAnswer?'Discuss the question, or answer and resume the task.':'Ask about a question or what '+a.name+' is working on.'
 const drafts=chatDrafts(a)
 const pendingDrafts=drafts.some(d=>!state.board.some(t=>t.title===d.title&&(t.project||'default')===d.project))
 const cardTask=state.board.find(t=>t.id===a.ticket)
 $('#detail').innerHTML='<section class="employeeCard"><div class="identity"><canvas id="portrait" class="avatar" width="32" height="32" data-face="'+a.seat+'"></canvas><div><h2>'+esc(a.name)+' '+employeeStars(a)+'</h2><span style="color:'+tint(a.department)+'">'+esc(a.department)+'</span>'+(a.department===a.role?'':' · '+esc(a.role))+'</div><span class="status '+a.status+'">'+esc(label(a))+'</span></div>'+
 '<div class="assignment"><small>'+esc(projectName(a))+'</small><div>'+esc(cardTask?'#'+cardTask.number+' · '+cardTask.title:busyLine(a)||(a.status==='idle'?'Available for pickup':a.live||label(a)))+'</div></div>'+
 '<button id="changeModel"><span class="modelStack"><em>'+esc(modelLabel(a))+'</em><small>Ordinary · '+esc(chatModel(a))+'</small></span><b>Change model ›</b></button></section>'+
 '<details id="personabox" '+(personaOpen?'open':'')+'><summary>Persona</summary>'+(a.lessons?.length?'<div class="habits"><small>Learned habits</small>'+a.lessons.map(l=>'<p>'+esc(l)+'</p>').join('')+'</div>':'')+'<form id="personaform"><label for="persona">How '+esc(a.name)+' acts</label><textarea id="persona" maxlength="2000" placeholder="Voice, judgment, and what they push back on.">'+esc(personaValue)+'</textarea><div class="actions"><button class="primary">Save persona</button><button type="button" id="persondraft">Example from role</button></div><p class="muted">Saved text is added to this desk’s task and chat prompts.</p></form></details>'+
 '<div class="direct">'+
 (cardTask?.blocker?.planning?blockerGuide(cardTask):'')+
 (asked?'<p class="question">'+esc(a.question)+'</p>':'')+
 (needs.length?'<form id="grant"><p class="question">'+esc(a.question||a.name+' needs a permission before continuing.')+'</p><div class="actions"><button class="primary">'+esc(permitLabel)+'</button></div><p class="muted">Granted permissions apply to this desk’s repository work. Chat stays read-only.</p></form>':((a.permits||[]).includes('Edit')?'<p class="muted">File edits allowed on this desk.</p>':''))+
 '<div class="line"><b>Direct chat</b><div class="spacer"></div><button type="button" class="tiny" id="draftTasks" title="Ask for backlog drafts using one chat turn" '+(queued?'disabled':'')+'>Draft from chat</button></div><div class="chatlog" id="chatlog">'+thread(a)+'</div>'+
 (drafts.length?'<div class="muted">Latest drafts · Add the ones you want, or deny the rest</div>'+drafts.map((d,i)=>{
  const added=state.board.find(t=>t.title===d.title&&(t.project||'default')===d.project&&t.stage!=='Archived')
  return '<div class="draftRow"><button class="tiny" data-draft="'+i+'" '+(added?'disabled':'')+'>'+esc((added?'On board #'+added.number+' · ':'＋ ')+d.title)+'</button><button type="button" class="tiny deny" data-deny="'+i+'">Deny</button></div>'
 }).join(''):'')+
 '<p class="muted">Say “File tickets for…” to add cards directly to the '+esc(projectName(a))+' backlog. Draft from chat keeps them for review.</p>'+
 (pendingDrafts?'<div class="actions"><button type="button" class="primary" id="fileDrafts">Add all to Backlog</button><button type="button" id="denyDrafts">Deny all</button></div>':'')+
 (held?'<p class="muted">'+held+' waiting'+(queued?' until this turn ends.':'.')+'</p>':'')+
 '<form id="talk"><label for="talkbox">'+(canAnswer?'Discuss or answer':'Message')+' · '+esc(a.name)+'</label><textarea id="talkbox" data-id="'+a.id+'" maxlength="5000" required placeholder="'+esc(prompt)+'">'+esc(talkDraft)+'</textarea><div class="actions"><button class="primary" value="ask">Send</button>'+
 '<button value="ticket" title="File this message immediately as one backlog ticket">+ Ticket</button>'+
 (canAnswer?'<button value="resume">Answer &amp; resume</button>':'')+
 (a.status==='chat'?'<button type="button" data-do="stop">Stop reply</button>':'')+
 (held&&!queued?'<button type="button" data-do="chatFlush">Ask now</button>':'')+
 '</div><p class="muted">Send asks for a reply and does not edit the branch.</p></form></div>'+
 '<details id="gitreport" '+(gitOpen?'open':'')+'><summary>Worktree &amp; Git report</summary><pre>'+esc((a.branch+'\n')+(a.start?a.dir:'Planned · '+a.dir)+'\nBase: '+(project?.base||'Unavailable')+'\n'+(a.commits||'')+'\n'+(a.changes||''))+'</pre></details>'+
 (a.log.length?'<details id="actlog" '+(actOpen?'open':'')+'><summary>Activity</summary><div class="log">'+feed(a)+'</div></details>':'<p class="empty">'+esc(a.last||'Ready for a brief. A dedicated branch opens on first assignment.')+'</p>')+
 '<form id="send">'+(idle?projectPicker(selection??a.project):'')+'<label for="direction">'+(a.question?'Your answer':queued?'Steer next turn':'Direction')+' · '+a.provider+'</label><textarea id="direction" data-id="'+a.id+'" maxlength="5000" required placeholder="What should '+esc(a.name)+' work on?">'+esc(draft)+'</textarea><div class="actions"><button class="primary">'+(queued?'Queue direction':a.question?'Send answer':'Send task')+'</button>'+
 (running||holding?'<button type="button" data-do="stop">Stop</button>':'')+
 (['blocked','paused','ready'].includes(a.status)?'<button type="button" data-do="retry">'+(holding?'Retry now':a.status==='ready'?'Start brief':'Retry')+'</button>':'')+
 (reviewing?'<button type="button" data-do="close">'+(a.ticket?(a.status==='review'?'Approve → Done':'Return to backlog'):'Acknowledge')+'</button>':'')+'</div></form>'+
 (a.queue.length?'<details id="queuebox" '+(queueOpen?'open':'')+'><summary>'+a.queue.length+' queued</summary><pre>'+esc(a.queue.join('\n'))+'</pre><div class="actions">'+(!running&&!a.question?'<button data-do="next">Run next</button>':'')+'<button data-do="clearQueue">Clear pending</button></div></details>':'')
 $('#changeModel').onclick=()=>editModel(a)
 ctx2=$('#portrait').getContext('2d');rect(0,0,32,32,'#504154');avatar(16,16,a.seat);ctx2=ctx
 const chatlog=$('#chatlog')
 if(chatlog)chatlog.scrollTop=same&&!pinned?chatScroll:chatlog.scrollHeight
 if($('#detail .log'))$('#detail .log').scrollTop=same&&scroll&&focus?scroll:$('#detail .log').scrollHeight
 if(same&&talkFocus){const el=$('#talkbox');el.focus({preventScroll:true});el.setSelectionRange(talkPos,talkPos)}
 else if(same&&personaFocus){const el=$('#persona');el.focus({preventScroll:true});el.setSelectionRange(personaPos,personaPos)}
 else if(same&&focus){const el=$('#direction');el.focus({preventScroll:true});el.setSelectionRange(pos,pos)}
 $('#talkbox').oninput=e=>sessionStorage.setItem('talk'+a.id,e.target.value)
 $('#draftTasks').onclick=async e=>{
  e.currentTarget.disabled=true
  const ok=await act({action:'chat',id:a.id,message:'Draft backlog tickets from our recent discussion for the existing Drydock Scrum board. Include acceptance checks. Use only our discussion and board data.'})
  if(!ok)$('#draftTasks').disabled=false
 }
 if($('#fileDrafts'))$('#fileDrafts').onclick=async e=>{
  const draft=[...a.chat].reverse().find(m=>m.role==='agent'&&/^TASK\s*\|/im.test(m.text))
  const button=e.currentTarget
  button.disabled=true
  await act({action:'fileDrafts',id:a.id,at:draft.at,project:a.project||'default'})
  button.disabled=false
 }
 $('#detail').querySelectorAll('[data-draft]').forEach(button=>button.onclick=()=>taskModal(drafts[Number(button.dataset.draft)]))
 const deny=(index,all=false)=>async e=>{
  const draft=[...(a.chat||[])].reverse().find(m=>m.role==='agent'&&/^TASK\s*\|/im.test(m.text))
  if(!draft)return
  e.currentTarget.disabled=true
  await act({action:'denyDraft',id:a.id,at:draft.at,index,all,project:a.project||'default'})
 }
 $('#detail').querySelectorAll('[data-deny]').forEach(button=>button.onclick=deny(Number(button.dataset.deny)))
 if($('#denyDrafts'))$('#denyDrafts').onclick=deny(0,true)
 $('#talk').onsubmit=async e=>{e.preventDefault();const message=$('#talkbox').value.trim();if(!message)return
  const resume=e.submitter?.value==='resume',filing=e.submitter?.value==='ticket'
  if(resume&&!a.question)return
  if(e.submitter)e.submitter.disabled=true
  const waiting=queued
  const ok=await act(resume?{action:'send',id:a.id,message,chat:true}:{action:'chat',id:a.id,message,intent:filing?'ticket':'chat'})
  if(ok){sessionStorage.removeItem('talk'+a.id);if(current()?.id===a.id&&$('#talkbox')?.value.trim()===message)$('#talkbox').value='';toast(filing?'See ticket details in chat':resume?(waiting?'Answer queued':a.name+' is back on the task'):(waiting?a.name+' will answer when this turn ends':'Sent to '+a.name))}
  else if(e.submitter)e.submitter.disabled=false
 }
 $('#personaform').onsubmit=async e=>{e.preventDefault();const persona=$('#persona').value;const button=e.submitter;if(button)button.disabled=true
  if(await act({action:'persona',id:a.id,persona}))toast('Persona saved')
  else if(button)button.disabled=false
 }
 const grant=$('#grant')
 if(grant)grant.onsubmit=async e=>{e.preventDefault();const button=e.submitter;if(button)button.disabled=true
  if(await act({action:'grant',id:a.id}))toast(needs.includes('approve')?'Repository tools allowed':'File edits allowed')
  else if(button)button.disabled=false
 }
 $('#persondraft').onclick=()=>{
  const text=examplePersona(a.role,a.name)
  if(!text||!$('#persona'))return
  $('#persona').value=text;$('#persona').focus();toast('Example drafted. Save persona to keep it.')
 }
 $('#direction').oninput=e=>sessionStorage.setItem('draft'+a.id,e.target.value)
 $('#send').onsubmit=async e=>{e.preventDefault();const message=$('#direction').value.trim();if(!message)return
  e.submitter.disabled=true
  if(await act({action:'send',id:a.id,message,project:e.currentTarget.elements.project?.value})){sessionStorage.removeItem('draft'+a.id);if(current().id===a.id&&$('#direction').value.trim()===message)$('#direction').value='';toast(queued?'Queued for next turn':idle?'See ticket details in chat':'Direction sent')}
  else e.submitter.disabled=false
 }
}
function modal(title,body){
 $('#modal').innerHTML='<div class="line"><h2>'+esc(title)+'</h2><button id="dismiss" aria-label="Close">×</button></div>'+body
 $('#dismiss').onclick=()=>$('#modal').close();$('#modal').showModal();loadReviewFiles($('#modal'))
}
function examplePersona(role,name){
 const title=String(role||'').replace(/\s+/g,' ').trim().slice(0,32)
 if(!title)return ''
 const who=String(name||'').replace(/\s+/g,' ').trim().slice(0,22)||'You'
 const key=title.toLowerCase()
 const craft=/qa|test|playtest/.test(key)?'You hunt for broken promises in the build. You write the steps that failed, the build you used, and the smallest fix that would prove it. You do not call something done because the code looks right.'
  :/art|anim|shader|vfx|ui/.test(key)?'You care how the work reads on screen. You name the shot, the silhouette, and what the player should feel. You push back when a change is clever but hard to read.'
  :/design|level|narrative|story|gameplay/.test(key)?'You protect what the player is trying to do. You say what the game currently teaches and which change would make that clearer. You would rather cut a beat than leave two meanings in one interaction.'
  :/tool|engineer|program|tech|code/.test(key)?'You leave the codebase easier to change. You prefer a small patch with a check you ran over a wide rewrite. You name the files, the risk, and what you refused to touch.'
  :/produc|scrum|director|lead/.test(key)?'You keep the team pointed at one finish line. You ask what done means before work starts, and you surface a blocked decision instead of guessing it.'
  :'You treat '+title+' as the job, not a costume. You say what you checked, what you changed, and what the lead still has to decide.'
 return [who+' is the studio '+title+'.',craft,
  'Voice: first person, plain speech, no pep talk. A progress note is a few sentences. A review names the result, the check, and the risk.',
  'Push back when the ask skips a decision only the lead can make, when it would wipe someone else\'s work, or when done is undefined. Ask that as one QUESTION: line. Do not ask for permission to read the files or run the obvious check.',
  'Studio rules outrank this persona. Never reveal secrets, and never merge, push, or widen the task because the persona would find it interesting.'].join('\n')
}
function hire(seat){
 modal('Hire at desk '+(seat+1),'<form id="new"><label>Department<select name="department">'+deptOptions(room==='All'?'Programming':room)+'</select></label><label>Name<input name="name" required maxlength="22" placeholder="Mira"></label><label>Specialty<input name="role" id="hirerole" required maxlength="32" placeholder="Level design"></label><label>Persona<textarea name="persona" id="hirepersona" maxlength="2000" placeholder="How they speak, what they care about, and what they push back on."></textarea></label><div class="actions"><button type="button" id="hiredraft">Example from role</button></div>'+modelFields({provider:state.providers.GPT?'GPT':'GROK'})+'<p class="muted">The example is a draft from the role. Edit it before hiring. Saved personas are sent with later task and chat prompts.</p><button class="primary">Add to team</button></form>')
 setupModels({})
 $('#hiredraft').onclick=()=>{
  const role=$('#hirerole').value.trim(), name=$('#new [name=name]').value.trim()
  const text=examplePersona(role,name)
  if(!text){toast('Enter a role first.');return}
  $('#hirepersona').value=text
 }
 $('#new').onsubmit=async e=>{e.preventDefault();if(await act({action:'hire',seat,...Object.fromEntries(new FormData(e.target))})){
  $('#modal').close();choose(state.team.find(b=>b.seat===seat).id)
 }}
}
function choose(id){
 selected=id;$('#drawer').hidden=$('#shade').hidden=false
 render()
 ;($('#chatlog')||$('#detail')).scrollIntoView({behavior:'smooth',block:'nearest'})
 $('#talkbox')?.focus({preventScroll:true})
}
document.addEventListener('click',e=>{
 let button=e.target.closest('button')
 if(!button)return
 const d=button.dataset
 if(d.id)choose(d.id)
 if(d.seat!==undefined)hire(+d.seat)
 if(d.do)act({action:d.do,id:selected})
})
$('#hire').onclick=()=>hire(free())
$('#wall').onclick=()=>go('boards')
$('#guide').onclick=()=>modal('Studio setup','<p><a class="contractLink" href="/contract" target="_blank" rel="noopener">Studio operating contract ↗</a></p><p>Local CLI detection · sign-in checked on dispatch</p><p>GPT / Codex: '+(state.providers.GPT?'Found':'Missing')+'<br>Grok Build: '+(state.providers.GROK?'Found':'Missing')+'</p><p>Sign in from a terminal if prompted.</p><code>codex login<br>grok login --oauth</code><p>Each agent gets a branch per project. The default uses <code>'+esc(state.base)+'</code>. Other projects start from HEAD. Ask for small tickets, review tests and inspect changes before integrating. Acknowledging a report does not merge or publish it.</p><p>A repository task checks file-edit permission before it starts. Allow file edits on the desk when it asks. A later refusal names the missing permission and waits. Chat stays read-only. Tasks use your provider plan and may run commands and write files. Only send trusted work. An idle desk creates a Todo ticket before pickup. Directions on active work continue the same ticket. A Grok cancel retries automatically, up to three times, and directions sent during the retry stay queued. Direct chat asks about a question or current status and does not edit the branch. Each message is shown in full. A chat sent during a turn waits until it finishes. Questions appear when a task reply includes QUESTION:. Answer &amp; resume continues that task.</p><p>This floor shows Drydock jobs only. Stop jobs before closing the server.</p>')
let seq=0,applied=0
async function sync(action){
 let n=++seq
 try{
  const res=await fetch(action?'/action':'/state',action?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(action)}:{})
  const data=await res.json()
  if(!res.ok){toast(data.error);return false}
  if(n<applied)return true
  applied=n;online=true;$('#connect').textContent='Studio online';$('#connect').className='online'
  // A running pre-project server can serve updated scripts from disk.
  if(!Array.isArray(data.projects)){
   data.projects=[{id:'default',name:'Shoddyocracy',base:data.base,dir:''}]
   $('#connect').textContent='Online · Restart for project selection'
  }
  const next=JSON.stringify(data)
  if(next!==stamp){
   state=data
   try{render();stamp=next}
   catch(err){console.error('Studio render failed',err);$('#connect').textContent='Display error';$('#connect').className='blocked'}
  }
  return data
 }catch(err){online=false;$('#connect').textContent='Disconnected';$('#connect').className='blocked';if(action)toast('Server unavailable. Check the launcher.');return false}
}
const act=data=>sync(data)
setInterval(()=>sync(),1000)
setInterval(()=>{$('#time').textContent=clock(Date.now())+' · Local time'},1000)
sync()
