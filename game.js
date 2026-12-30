// Three numbered suits followed by four winds and three dragons.
import { randomInt } from 'node:crypto'
import { honorSets, pointsFor } from './public/points.js'
import { decideClaim, bestDiscard } from './strategy.js'

export const types = Array.from({length:34}, (_, i) => i)
export const counts = hand => {
  const c = Array(34).fill(0)
  for (const t of hand) c[t]++
  return c
}
const terminals = [0,8,9,17,18,26,27,28,29,30,31,32,33]
const sorted = a => a.sort((x,y) => x-y)

function sets(c) {
  const t = c.findIndex(x => x)
  if (t < 0) return true
  if (c[t] >= 3) {
    c[t] -= 3
    if (sets(c)) return true
    c[t] += 3
  }
  if (t < 27 && t%9 < 7 && c[t+1] && c[t+2]) {
    c[t]--; c[t+1]--; c[t+2]--
    if (sets(c)) return true
    c[t]++; c[t+1]++; c[t+2]++
  }
  return false
}

export function win(hand, open=0) {
  if (hand.length !== 14-3*open) return null
  const c = counts(hand)
  if (!open && c.filter(x=>x===2).length === 7) return 'pairs'
  if (!open && terminals.every(t=>c[t]) && terminals.some(t=>c[t]>1)) return 'orphans'
  if (!open) {
    for(const suit of [0,9,18]) {
      const row=c.slice(suit,suit+9)
      if(row.reduce((n,x)=>n+x,0)===14 && row[0]>=3 && row[8]>=3 && row.every(Boolean))
        return 'gates'
    }
  }
  for (const t of types) if (c[t]>=2) {
    c[t] -= 2
    if (sets(c)) return 'normal'
    c[t] += 2
  }
  return null
}

export function deal(round=1) {
  const wall = types.flatMap(i=>[i,i,i,i])
  for (let i=wall.length-1;i>0;i--) {
    const j = randomInt(i+1)
    ;[wall[i],wall[j]] = [wall[j],wall[i]]
  }
  const seats = Array.from({length:4},()=>({
    hand: sorted(wall.splice(0,13)), melds:[], river:[]
  }))
  const g = {round, seats, wall, log:[], turn:(round-1)%4, last:null}
  draw(g,g.turn)
  return g
}

function draw(g,i) {
  if (!g.wall.length) {
    g.phase = 'done'
    g.result = {winner:null,points:0,bonuses:[]}
    return
  }
  g.turn = i
  g.phase = 'play'
  g.drawn = g.wall.pop()
  const p=g.seats[i]
  p.hand.push(g.drawn)
  if (specialWin(p.hand,p.melds.length)) finish(g,i)
}

function specialWin(hand,open) {
  if(open) return false
  const shape=win(hand)
  return shape && shape!=='normal'
}

function finish(g,i,from=null) {
  const p = g.seats[i]
  if (from!==null) {
    p.hand.push(g.last.tile)
    g.seats[from].river.pop()
  }
  sorted(p.hand)
  const bonuses=honorSets(p)
  g.result = {winner:i, from, shape:win(p.hand,p.melds.length), bonuses, points:pointsFor(bonuses)}
  g.phase='done'
}

export function options(g,i) {
  const {hand, melds} = g.seats[i]
  const c = counts(hand), list=[]
  if (g.phase==='play' && g.turn===i) {
    if (win(hand,melds.length)) list.push({kind:'win'})
    if (g.drawn!=null && g.wall.length) {
      for (const t of types) {
        if (c[t]===4) list.push({kind:'kan',tiles:[t,t,t,t]})
        if (c[t] && melds.some(m=>m.kind==='pon' && m.tiles[0]===t))
          list.push({kind:'add',tiles:[t]})
      }
    }
  } else if (g.phase==='claim' && g.turn!==i && !g.answers[i]) {
    const t=g.last.tile
    const won=win([...hand,t],melds.length)
    // An announced win preempts every meld. Only an earlier seat with
    // an eligible win still needs to answer.
    if (g.answers.some(a=>a?.kind==='win')) {
      for(let j=(g.turn+1)%4;j!==i;j=(j+1)%4) if(g.answers[j]?.kind==='win') return []
      return won ? [{kind:'win'},{kind:'pass'}] : []
    }
    if (won) list.push({kind:'win'})
    if (c[t]===3 && g.wall.length) list.push({kind:'kan',tiles:[t,t,t]})
    if (c[t]>=2) list.push({kind:'pon',tiles:[t,t]})
    if (t<27 && i===(g.turn+1)%4) {
      for(let start=t-2;start<=t;start++) {
        if (start<0 || start%9>6) continue
        const tiles=[start,start+1,start+2].filter(v=>v!==t)
        if (tiles.every(v=>c[v])) list.push({kind:'chi',tiles})
      }
    }
    if (list.length) list.push({kind:'pass'})
  }
  return list
}

function meld(g,i,op,claim) {
  const p=g.seats[i]
  for (const t of op.tiles) p.hand.splice(p.hand.indexOf(t),1)
  sorted(p.hand)
  if (op.kind==='add') {
    const m=p.melds.find(m=>m.kind==='pon' && m.tiles[0]===op.tiles[0])
    m.kind='kan'
    m.tiles.push(op.tiles[0])
  } else {
    const tiles=claim ? [...op.tiles,g.seats[g.turn].river.pop()] : [...op.tiles]
    p.melds.push({kind:op.kind, tiles:sorted(tiles)})
  }
  g.log.push({i,kind:op.kind,tile:claim?g.last.tile:op.tiles[0]})
  g.last=null
  g.turn=i
  g.drawn=null
  g.phase='play'
  if (op.kind!=='pon' && op.kind!=='chi') draw(g,i)
}

function discard(g,i,index) {
  const p=g.seats[i]
  const [tile]=p.hand.splice(index,1)
  sorted(p.hand)
  p.river.push(tile)
  g.last={i,tile}
  g.log.push({i,kind:'discard',tile})
  g.drawn=null
  g.phase='claim'
  g.answers=g.seats.map((other,j)=>j!==i && specialWin([...other.hand,tile],other.melds.length)
    ? {kind:'win'} : null)
}

// Claims are resolved by rule priority and then seat order, never by latency.
export function resolve(g) {
  if (g.phase!=='claim' || g.seats.some((_,i)=>options(g,i).length)) return false
  for (const kind of ['win','kan','pon','chi']) {
    for(let d=1;d<4;d++) {
      const i=(g.turn+d)%4
      const op=g.answers[i]
      if (op?.kind!==kind) continue
      if (kind==='win') finish(g,i,g.turn)
      else meld(g,i,op,true)
      return true
    }
  }
  draw(g,(g.turn+1)%4)
  return true
}

export function move(g,i,{index,choice}) {
  if (Number.isInteger(index)) {
    if (g.phase!=='play' || g.turn!==i || index<0 || index>=g.seats[i].hand.length) return false
    discard(g,i,index)
    return true
  }
  if (!Number.isInteger(choice)) return false
  const op=options(g,i)[choice]
  if (!op) return false
  if (g.phase==='claim') g.answers[i]=op
  else if (op.kind==='win') finish(g,i)
  else meld(g,i,op,false)
  return true
}

export function view(g,i) {
  return {
    round:g.round, turn:g.turn, phase:g.phase, last:g.last, result:g.result,
    left:g.wall.length, log:g.log.slice(-60), options:options(g,i),
    fresh:g.phase==='play' && i===g.turn && g.drawn!=null,
    seats:g.seats.map(({hand,melds,river},j)=>({
      hand:i===j || g.phase==='done' ? hand : null, size:hand.length, melds, river
    }))
  }
}

export function botMove(g,i) {
  const v=view(g,i), ops=v.options
  if (ops[0]?.kind==='win') return {choice:0}
  if (v.phase==='claim') return {choice:decideClaim(v,i)}
  const choice=ops.findIndex(o=>o.kind==='kan'||o.kind==='add')
  return choice>=0 ? {choice} : {index:bestDiscard(v,i)}
}
