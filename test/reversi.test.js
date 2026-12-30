import test from 'node:test'
import assert from 'node:assert/strict'
import {legalMoves,playReversi,startReversi} from '../public/reversi-rules.js'
import {reversiBot} from '../reversi.js'

test('opening, illegal moves, alternation and authoritative flips',()=>{
  const g=startReversi()
  assert.deepEqual(g.legal.map(m=>m.at),[19,26,37,44])
  const initial=structuredClone(g)
  for(const at of [0,27,-1,64,'19',null]) assert.equal(playReversi(g,0,{at}),false)
  assert.equal(playReversi(g,1,{at:19}),false)
  assert.deepEqual(g,initial)
  assert.ok(playReversi(g,0,{at:19,flips:[28,36]}))
  assert.deepEqual(g.counts,[4,1])
  assert.equal(g.board[27],0)
  assert.equal(g.board[36],1)
  assert.equal(g.turn,1)
  assert.equal(startReversi(2).turn,1)
})

test('diagonal and straight captures in all eight directions, no edge wrapping',()=>{
  const board=Array(64).fill(null)
  for(const d of [-9,-8,-7,-1,1,7,8,9]) {
    board[27+d]=1
    board[27+2*d]=0
  }
  assert.equal(legalMoves(board,0).find(m=>m.at===27).flips.length,8)
  board.fill(null)
  board[8]=1
  board[9]=0
  assert.deepEqual(legalMoves(board,0),[])
})

test('forced pass followed by early finish, no changes after game over',()=>{
  const g=startReversi()
  g.board=Array(64).fill(0)
  g.board[0]=g.board[8]=g.board[63]=null
  g.board[1]=g.board[9]=1
  g.counts=[59,2]
  g.legal=legalMoves(g.board,0)
  assert.ok(playReversi(g,0,{at:8}))
  assert.equal(g.log[0].pass,true)
  assert.equal(g.turn,0)
  assert.ok(playReversi(g,0,{at:0}))
  assert.equal(g.phase,'done')
  assert.deepEqual(g.result,{winner:0,points:1})
  assert.equal(g.board[63],null)
  assert.equal(playReversi(g,0,{at:63}),false)
})

test('a tied board scores no points',()=>{
  const g=startReversi()
  g.board=[null,1,...Array(30).fill(0),...Array(32).fill(1)]
  g.legal=legalMoves(g.board,0)
  g.counts=[30,33]
  assert.ok(playReversi(g,0,{at:0}))
  assert.deepEqual(g.counts,[32,32])
  assert.deepEqual(g.result,{winner:null,points:0})
})

test('bot finishes full games, including a change of starting seat',()=>{
  for(const round of [1,2]) {
    const g=startReversi(round)
    while(g.phase==='play') {
      assert.ok(playReversi(g,g.turn,reversiBot(g)))
      assert.ok(g.log.length<=60)
      for(const i of [0,1]) assert.equal(g.counts[i],g.board.filter(p=>p===i).length)
    }
    for(const i of [0,1]) assert.deepEqual(legalMoves(g.board,i),[])
  }
})
