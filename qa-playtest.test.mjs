import test from 'node:test'
import assert from 'node:assert/strict'
import {needsWindowCheck,ticketPair,steps,verifyViews} from './qa-playtest.mjs'

test('only matching default game reviews launch clients',()=>{
 const t={title:'P2P connection test',brief:'Check london_streets CTF'}
 assert.ok(needsWindowCheck(t))
 for(const fields of [{project:'other'},{qaCommand:'Pip'},{mode:'brief'}])assert.ok(!needsWindowCheck({...t,...fields}))
 assert.equal(ticketPair(t).mode,'ctf')
 assert.equal(ticketPair(t).map,'london_streets')
 assert.equal(ticketPair({title:'deathmatch',brief:'--map ../path'}).map,'seaside_town')
})
const frames=peer=>steps.map(step=>({peer,step,players:2,colors:100,labels:step==='pause'?['Resume']:['HUD']}))
test('reject a blank, disconnected, wrong peer or still-paused window',()=>{
 const views={host:frames(1),guest:frames(24)}
 assert.equal(verifyViews(views),'')
 for(const field of [{colors:1},{labels:[]},{players:1},{peer:1},{labels:['Resume']},{step:'play'}]){
  const broken=structuredClone(views)
  Object.assign(broken.guest[2],field)
  assert.ok(verifyViews(broken))
 }
 assert.ok(verifyViews({host:views.host}))
})
