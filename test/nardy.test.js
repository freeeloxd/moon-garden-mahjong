import test from 'node:test'
import assert from 'node:assert/strict'
import {newMatch,roll,paths,playNardy,nardyBot} from '../nardy.js'
import {createNardyUI} from '../public/backgammon.js'
import {tables} from '../tables.js'

function move(g,s) {
  assert.ok(playNardy(g,g.turn,{action:'step',...s}))
}
test('opening doubles allow two heads only for 3, 4 and 6 on either side',()=>{
  for(const round of [1,2]) for(let d=1;d<=6;d++){
    const g=newMatch(round)
    roll(g,[d,d])
    const lines=paths(g)
    assert.ok(lines.length)
    for(const line of lines){
      assert.equal(line.length,d===6?2:4)
      assert.equal(line.filter(s=>!s.from).length,[3,4,6].includes(d)?2:1)
    }
    const next=newMatch(round)
    next.turns[next.turn]=1
    roll(next,[d,d])
    for(const line of paths(next)) assert.equal(line.filter(s=>!s.from).length,1)
  }
})
test('mandatory larger die, reject early finish, undo restores head, pass if stuck',()=>{
  const g=newMatch()
  g.rows[1][0]--
  g.rows[1][15]=1
  roll(g,[1,2])
  assert.deepEqual(g.legal,[{from:0,to:2,die:2}])
  assert.ok(!playNardy(g,0,{action:'finish'}))
  move(g,g.legal[0])
  assert.equal(g.legal.length,0)
  assert.ok(playNardy(g,0,{action:'undo'}))
  assert.equal(g.rows[0][0],15)
  assert.equal(g.heads,0)
  move(g,g.legal[0])
  assert.ok(playNardy(g,0,{action:'finish'}))
  assert.equal(g.turn,1)
  const blocked=newMatch()
  blocked.rows[1][0]=13
  blocked.rows[1][13]=blocked.rows[1][14]=1
  roll(blocked,[1,2])
  assert.ok(playNardy(blocked,0,{action:'finish'}))
  assert.deepEqual(blocked.log[0].steps,[])
})
test('no six-point wall unless opponent has passed, legal first step preserves full roll',()=>{
  const g=newMatch()
  g.rows[0][0]=9
  g.rows[0].fill(1,13,18)
  g.rows[0][17]=2
  roll(g,[1,2])
  assert.ok(!g.legal.some(s=>s.from===17 && s.to===18))
  const h=newMatch()
  h.rows[1][0]=14
  h.rows[1][7]=1
  h.rows[0]=g.rows[0].slice()
  roll(h,[1,2])
  assert.ok(h.legal.some(s=>s.from===17 && s.to===18))
  const k=newMatch()
  k.rows[0][0]=0
  k.rows[0][21]=1
  k.rows[0][24]=14
  roll(k,[1,3])
  assert.deepEqual(k.legal,[{from:21,to:22,die:1}])
})
test('bear off only from home, overshoot furthest first, commit mars or ordinary win',()=>{
  const g=newMatch()
  g.rows[0][0]=1
  g.rows[0][23]=14
  roll(g,[1,5])
  assert.ok(!g.legal.some(s=>s.to===24))
  for(const off of [0,1]){
    const h=newMatch()
    h.rows[0][0]=0
    h.rows[0][24]=13
    h.rows[0][21]=h.rows[0][23]=1
    h.rows[1][24]=off
    h.rows[1][0]-=off
    roll(h,[5,6])
    assert.ok(h.legal.every(s=>s.from===21))
    move(h,h.legal[0])
    move(h,h.legal[0])
    assert.ok(playNardy(h,0,{action:'finish'}))
    assert.deepEqual(h.result,{winner:0,points:off?1:2})
  }
})
test('bot finishes a full game with legal moves and both clients see 24 points',()=>{
  const g=newMatch()
  const ui=createNardyUI({button:()=>'',escape:String})
  const players=[{name:'А',score:0},{name:'Б',score:0}]
  for(let i=0;i<1200 && g.phase!=='done';i++){
    if(i<10) for(const me of [0,1]){
      const game=tables.nardy.view(g,me)
      const board=ui.board({players,me,game},-1)
      assert.equal(board.match(/data-point=/g).length,24)
      assert.ok(!board.includes('undefined'))
    }
    assert.ok(playNardy(g,g.turn,nardyBot(g)))
    for(const row of g.rows) assert.equal(row.reduce((a,b)=>a+b),15)
    for(let n=0;n<24;n++) assert.ok(!g.rows[0][n] || !g.rows[1][(n+12)%24])
  }
  assert.equal(g.phase,'done')
})
