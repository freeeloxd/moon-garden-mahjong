import test from 'node:test'
import assert from 'node:assert/strict'
import {deal,move,options,resolve,botMove,view} from '../game.js'
import {honorSets,pointsFor} from '../public/points.js'

function game(hand,melds=[]){
  const g=deal()
  g.seats[0]={hand:[...hand],melds,river:[]}
  for(let i=1;i<4;i++) g.seats[i].hand=[]
  g.phase='play'
  g.turn=0
  g.drawn=hand.at(-1)
  return g
}
function won(g) {
  const choice=options(g,0).findIndex(o=>o.kind==='win')
  assert.ok(move(g,0,{choice}))
  assert.equal(g.phase,'done')
  return g.result
}
const base=[0,1,2,9,10,11,18,19,20,7,7]
test('all winds and dragons double a win, including the winning discard',()=>{
  for(let t=27;t<=33;t++){
    const g=game([...base,t,t,t])
    assert.equal(won(g).points,2)
    const claim=game([...base,t,t])
    claim.turn=1
    claim.seats[1].hand=[t]
    move(claim,1,{index:0})
    assert.equal(options(claim,0)[0].kind,'win')
    move(claim,0,{choice:0})
    assert.ok(resolve(claim))
    assert.equal(claim.result.points,2)
    assert.deepEqual(claim.result.bonuses,[{tile:t,kind:'pon'}])
  }
})

test('ordinary groups, single honors and pairs have no multiplier',()=>{
  assert.equal(won(game([0,1,2,9,10,11,18,19,20,7,7,7,31,31])).points,1)
  assert.equal(pointsFor(honorSets({hand:[27,27,28,29,30,31,32,33],melds:[]})),1)
})
test('exposed and concealed bonuses stack, a promoted kong counts only once',()=>{
  const g=game([0,1,2,7,7,27,27,27,31],[
    {kind:'pon',tiles:[31,31,31]},{kind:'kan',tiles:[29,29,29,29]}
  ])
  g.wall=[32,32,32]
  g.seats[0].hand.splice(3,1)
  g.wall.push(7)
  const add=options(g,0).findIndex(o=>o.kind==='add')
  assert.ok(move(g,0,{choice:add}))
  const result=won(g)
  assert.equal(result.points,8)
  assert.deepEqual(result.bonuses.map(b=>b.kind),['kan','kan','pon'])
  assert.equal(won(game([27,27,27,28,28,28,31,31,31,32,32,32,9,9])).points,16)
})
test('bots wait for a live honor early and abandon it after two copies go out',()=>{
  for(let t=27;t<=33;t++){
    const g=game([0,2,3,7,9,10,14,16,19,21,21,22,25,t])
    const discard=()=>g.seats[0].hand[botMove(g,0).index]
    assert.notEqual(discard(),t)
    g.seats[1].river=[t]
    assert.notEqual(discard(),t)
    g.seats[2].river=[t]
    assert.equal(discard(),t)
  }
})
test('bots take a bonus pung and do not give up a ready hand for an isolated honor',()=>{
  const g=game([0,1,2,9,10,11,18,19,20,2,6,6,7,31])
  assert.equal(g.seats[0].hand[botMove(g,0).index],31)
  const p=game([0,1,2,9,10,11,18,19,20,2,6,31,31])
  p.turn=1
  p.seats[1].hand=[31]
  move(p,1,{index:0})
  assert.equal(view(p,0).options[botMove(p,0).choice].kind,'pon')
})
