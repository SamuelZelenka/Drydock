import {test} from 'node:test'
import assert from 'node:assert/strict'
import {initSprints,proposeSprint,syncPlans,futurePlan,sprintStamp,startSprint,endSprint} from './sprints.mjs'
function fixture(){
 const s={lead:'m'}
 initSprints(s)
 const board=Array.from({length:6},(_,i)=>({number:i+1,id:String(i),stage:'Backlog',title:'Task '+i,usage:0}))
 return {s,board}
}
test('legacy plans recover once and retain the manager',()=>{
 const s={approvedPlan:{tickets:['1'],at:1},planReview:{tickets:['2'],at:2,manager:'lead'}}
 initSprints(s);initSprints(s)
 assert.equal(s.approvedPlan.number,1)
 assert.equal(s.upcoming.length,1)
 assert.equal(s.upcoming[0].manager,'lead')
})
test('independent future plans wait for an explicit start',()=>{
 const {s,board}=fixture()
 const draft=proposeSprint(s,{manager:'m',tickets:['0','1']})
 const next=proposeSprint(s,{manager:'m',tickets:['1','2']})
 assert.deepEqual(next.tickets,['2'])
 const req={plan:draft.id,revision:draft.revision,later:true,goal:'first'}
 startSprint(s,req,[board[0]],['v1'])
 assert.equal(board[0].stage,'Backlog')
 assert.equal(s.approvedPlan,undefined)
 assert.throws(()=>futurePlan(s,req))
 startSprint(s,{...req,later:false,revision:draft.revision},[board[0]])
 assert.equal(board[0].stage,'Todo')
 assert.equal(s.upcoming[0].id,next.id)
 assert.throws(()=>startSprint(s,{plan:next.id,revision:next.revision},[board[2]]))
 assert.equal(board[2].stage,'Backlog')
})
test('finish preserves the exact state and never interrupts a desk',()=>{
 const {s,board}=fixture()
 startSprint(s,{goal:'one'},board.slice(0,4))
 startSprint(s,{goal:'one'},[board[4]])
 const stamp=sprintStamp(s,board)
 const stages=['Done','Working','Review','Blocked','Todo','Backlog']
 board.forEach((t,i)=>t.stage=stages[i])
 assert.throws(()=>endSprint(s,board,[],{stamp}))
 endSprint(s,board,[],{stamp:sprintStamp(s,board),notes:'Carry forward'})
 assert.deepEqual(board.map(t=>t.stage),['Done','Working','Review','Blocked','Backlog','Backlog'])
 assert.equal(s.history[0].notes,'Carry forward')
 board[1].stage='Done';board[1].title='Revised'
 assert.equal(s.history[0].items[1].title,'Task 1')
 assert.deepEqual(s.history[0].items.map(t=>t.stage),stages.slice(0,5))
 assert.throws(()=>endSprint(s,board,[],{stamp}))
 startSprint(s,{},[board[4]])
 assert.equal(s.approvedPlan.number,2)
})
test('tickets leaving the backlog invalidate approval',()=>{
 const {s,board}=fixture()
 startSprint(s,{later:true},board,['a','b','c','d','e','f'])
 board[0].stage='Archived'
 syncPlans(s,board)
 assert.equal(s.upcoming[0].approved,undefined)
 assert.equal(s.upcoming[0].tickets.length,5)
})
