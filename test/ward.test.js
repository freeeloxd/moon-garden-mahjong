import test from 'node:test'
import assert from 'node:assert/strict'
import {startWard,wardView,playWard} from '../ward.js'
import {wardBoard} from '../public/ward.js'

const answers=['5832','2123',['Мак','Тис','Лён','Дуб'],'↑→↓↓←','МАЯК','АБГ','○△☾✦','МОРЕ','8697','3528']
const act=(g,action,id,answer)=>playWard(g,0,{action,id,answer})
function check(g){
  const game=wardView(g)
  const html=wardBoard({game,players:[{name:'Я'}],me:0},String)
  assert.ok(!html.includes('undefined'))
  if(game.phase!=='done') assert.deepEqual(wardView(startWard(1,game.checkpoint)),game)
  return game
}
test('all four outcomes, both parts, restore at each stage and conceal future clues',()=>{
  const ends=new Set()
  for(const first of [0,1]) for(const second of [0,1]){
    const g=startWard()
    for(const [i,answer] of answers.entries()){
      const v=check(g)
      assert.equal(v.index,i)
      assert.equal(v.journal.length,i)
      assert.ok(v.evidence.every(c=>c.length===1))
      assert.equal(v.reveal,undefined)
      assert.equal(v.clues.length,0)
      assert.ok(!act(g,'next'))
      assert.ok(!act(g,'answer',null,[...answer]))
      assert.ok(act(g,'open',1))
      assert.ok(!act(g,'open',1))
      check(g)
      assert.ok(act(g,'open',0))
      assert.ok(act(g,'help'))
      assert.equal(check(g).clues.length,1)
      assert.ok(act(g,'help'))
      assert.ok(act(g,'help'))
      assert.ok(!act(g,'help'))
      assert.equal(check(g).clues.length,3)
      assert.ok(act(g,'answer',null,[...answer]))
      assert.equal(check(g).phase,'solved')
      if(i===2 || i===4) assert.ok(!act(g,'next',2))
      assert.ok(act(g,'next',i===2?first:second))
    }
    const done=check(g)
    assert.equal(done.phase,'done')
    assert.ok(!act(g,'next'))
    ends.add(done.ending[0])
  }
  assert.equal(ends.size,4)
})
test('invalid actions and forged save contents cannot become story markup',()=>{
  const g=startWard(1,{solved:['<html>'],choices:[]})
  assert.deepEqual(g,startWard())
  for(const id of ['0',-1,null,9]) assert.equal(act(g,'open',id),false)
  assert.ok(!act(g,'help'))
  act(g,'open',0)
  act(g,'open',1)
  for(const a of ['5832',['5832'],[],[5,8,3,2],['<i>','8','3','2']]) assert.ok(!act(g,'answer',null,a))
  assert.ok(act(g,'answer',null,[...'5833']))
  assert.equal(wardView(g).wrong,true)
  assert.equal(g.misses,1)
  assert.equal(g.phase,'search')
  assert.ok(act(g,'answer',null,[...'5832']))
  assert.equal(wardView(g).wrong,false)
})
