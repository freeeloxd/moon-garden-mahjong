import test from 'node:test'
import assert from 'node:assert/strict'
import {deal,win,options,resolve,move,view,botMove,counts} from '../game.js'
import {distance} from '../strategy.js'

test('dealer rotates, wall contains four of each, opponent hands stay private',()=>{
  const g=deal(3),v=view(g,1)
  assert.equal(g.turn,2)
  assert.equal(g.wall.length,83)
  assert.equal(v.seats[2].hand,null)
  assert.equal(v.seats[2].size,14)
  assert.equal(v.seats[1].hand.length,13)
  assert.ok(!('wall' in v) && !('drawn' in v) && !('answers' in v))
  assert.ok(counts([...g.wall,...g.seats.flatMap(p=>p.hand)]).every(x=>x===4))
  assert.equal(move(g,1,{index:0}),false)
  for(const index of [-1,14,2.1,{},'0']) assert.equal(move(g,2,{index}),false)
  assert.equal(move(g,2,{index:2}),true)
  assert.equal(move(g,2,{index:3}),false)
})

test('normal and special hands, suit boundaries and exposed groups',()=>{
  for(const [h,open,expected] of [
    [[1,2,3,7,7,7,9,10,11,21,22,23,31,31],0,'normal'],
    [[1,1,1,2,2,2,3,3,3,4,4,4,5,5],0,'normal'],
    [[1,1,3,3,4,4,6,6,15,15,18,18,29,29],0,'pairs'],
    [[0,8,9,17,18,26,27,28,29,30,31,32,33,33],0,'orphans'],
    [[8,9,10,33,33],3,null], [[27,28,29,1,1],3,null],[[2,3,4,33,33],3,'normal'],
    [[1,1,1,1,4,4,6,6,15,15,18,18,29,29],0,null]
  ]){
    assert.equal(win(h,open),expected)
    assert.equal(distance(counts(h),open)===-1,!!expected)
  }
})

test('win outranks pon and chi regardless of response order',()=>{
  const g=deal()
  g.seats[0].hand=[2]
  g.seats[1].hand=[0,1]
  g.seats[2].hand=[2,2]
  g.seats[3].hand=[0,1,8,8,8,9,9,9,21,21,21,30,30]
  move(g,0,{index:0})
  assert.equal(options(g,1)[0].kind,'chi')
  assert.equal(options(g,2)[0].kind,'pon')
  assert.deepEqual(options(g,3).map(o=>o.kind),['win','pass'])
  move(g,1,{choice:0})
  assert.equal(move(g,1,{choice:0}),false)
  move(g,2,{choice:0})
  assert.equal(resolve(g),false)
  move(g,3,{choice:0})
  assert.ok(resolve(g))
  assert.equal(g.result.winner,3)
  assert.equal(g.result.from,0)
  assert.equal(g.seats[0].river.length,0)
})
test('kan replacement, exhausted wall and draw',()=>{
  const g=deal()
  g.seats[0].hand=[6,6,6,6,28]
  g.wall=[26]
  move(g,0,{choice:0})
  assert.equal(g.seats[0].melds[0].kind,'kan')
  assert.equal(g.drawn,26)
  move(g,0,{index:1})
  for(const i of [1,2,3]) if(options(g,i).length) move(g,i,{choice:options(g,i).length-1})
  resolve(g)
  assert.equal(g.result.winner,null)
})
test('automated rounds terminate, preserve every tile and produce only legal wins',()=>{
  for(let n=1;n<=40;n++) {
    const g=deal(n)
    for(let k=0;k<200 && g.phase!=='done';k++) {
      if(g.phase==='play') assert.ok(move(g,g.turn,botMove(g,g.turn)))
      if(g.phase==='claim'){
        for(let i=0;i<4;i++) if(options(g,i).length) assert.ok(move(g,i,botMove(g,i)))
        assert.ok(resolve(g))
      }
      const all=g.seats.flatMap(p=>[...p.hand,...p.river,...p.melds.flatMap(m=>m.tiles)])
      assert.ok(counts([...g.wall,...all]).every(x=>x===4))
    }
    assert.equal(g.phase,'done')
    if(g.result.winner!=null) {
      const p=g.seats[g.result.winner]
      assert.ok(win(p.hand,p.melds.length))
    }
  }
})
test('nine gates requires the full suit and special hands win on discard without a click',()=>{
  const gates=[9,9,9,10,11,12,13,14,15,16,17,17,17]
  for(let n=9;n<=17;n++) assert.equal(win([...gates,n]),'gates')
  assert.notEqual(win([...gates,18]),'gates')
  const g=deal()
  g.seats[0].hand=[12]
  g.seats[1].hand=gates
  g.seats[2].hand=[12,12]
  g.seats[3].hand=[30]
  move(g,0,{index:0})
  assert.deepEqual(options(g,1),[])
  assert.deepEqual(options(g,2),[])
  assert.equal(resolve(g),true)
  assert.deepEqual(g.result,{winner:1,from:0,shape:'gates',bonuses:[],points:1})
})
test('seven pairs and thirteen orphans win immediately on drawing',()=>{
  for(const [shape,hand,draw] of [
    ['pairs',[2,2,4,4,7,7,15,15,19,19,25,25,30],30],
    ['orphans',[0,8,9,17,18,26,27,28,29,30,31,32,33],27]
  ]){
    const g=deal()
    g.seats[0].hand=[11]
    g.seats[1].hand=hand
    g.seats[2].hand=g.seats[3].hand=[30]
    g.wall=[draw]
    move(g,0,{index:0})
    resolve(g)
    assert.equal(g.phase,'done')
    assert.deepEqual(g.result,{winner:1,from:null,shape,bonuses:[],points:1})
  }
})
