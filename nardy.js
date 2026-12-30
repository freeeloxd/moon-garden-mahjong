import {randomInt} from 'node:crypto'

// Each row is in its owner's direction of travel. 0 = head, 18..23 = home,
// 24 = borne off. The two heads are twelve physical points apart.
const opposite=n=>(n+12)%24
const pieceRow=()=>[15,...Array(24).fill(0)]
export function newMatch(round=1){
  return {round,rows:[pieceRow(),pieceRow()],turn:(round-1)%2,phase:'roll',
    turns:[0,0],dice:[],remaining:[],steps:[],log:[],heads:0}
}

// Check each six-point run in the opponent's route. A run cannot straddle
// their exit and entrance, nor block all fifteen even for one intermediate step.
function trapsAll(row,enemy) {
  if(enemy[24]) return false
  let run=0
  for(let i=23;i>=0;i--) {
    if(enemy[i]) return false
    run=row[opposite(i)]?run+1:0
    if(run===6) return true
  }
  return false
}

function shift(row,step,delta=1) {
  row[step.from]-=delta
  row[step.to]+=delta
}

// Each branch is a complete legal turn, not just a locally valid landing.
// This lets the UI offer only moves that preserve full use of the dice.
export function paths(g) {
  const who=g.turn,enemy=g.rows[1-who],row=g.rows[who].slice()
  const limit=!g.turns[who] && g.dice[0]===g.dice[1] && [3,4,6].includes(g.dice[0]) ? 2 : 1
  const trail=[]
  let best=0,high=0,lines=[]
  function visit(remaining,heads) {
    const first=row.findIndex(n=>n>0)
    let moved=false
    for(const die of new Set(remaining)) {
      const rest=remaining.slice()
      rest.splice(rest.indexOf(die),1)
      for(let from=first;from<24;from++) {
        if(!row[from] || (from===0 && heads>=limit)) continue
        const to=Math.min(24,from+die)
        if(to===24) {
          if(first<18 || (from+die>24 && first!==from)) continue
        } else if(enemy[opposite(to)]) continue
        const step={from,to,die}
        shift(row,step)
        if(to===24 || row[to]>1 || !trapsAll(row,enemy)) {
          moved=true
          trail.push(step)
          visit(rest,heads+Number(from===0))
          trail.pop()
        }
        shift(row,step,-1)
      }
    }
    if(moved || !trail.length || trail.length<best) return
    const weight=trail.length===1 ? trail[0].die : 0
    if(trail.length>best || weight>high) {
      best=trail.length
      high=weight
      lines=[]
    }
    if(weight===high) lines.push(trail.slice())
  }
  visit(g.remaining,g.heads)
  return lines
}
function refresh(g) {
  const unique=new Map()
  for(const [step] of paths(g)) unique.set(step.from+':'+step.die,step)
  g.legal=[...unique.values()]
}
export function roll(g,dice) {
  if(g.phase!=='roll') return false
  g.dice=dice
  g.remaining=dice[0]===dice[1] ? Array(4).fill(dice[0]) : dice.slice()
  g.phase='moving'
  refresh(g)
  return true
}
function commit(g) {
  const me=g.turn, row=g.rows[me]
  g.log.push({i:me,dice:g.dice,steps:g.steps})
  if(g.log.length>60) g.log.shift()
  g.turns[me]++
  g.steps=[]; g.heads=0; g.dice=[]; g.remaining=[]; g.legal=[]
  if(row[24]===15) {
    g.phase='done'
    g.result={winner:me,points:g.rows[1-me][24]===0?2:1}
  } else {
    g.turn=1-me
    g.phase='roll'
  }
}

export function playNardy(g,i,{action,from,die}) {
  if(i!==g.turn || g.phase==='done') return false
  if(action==='roll' && g.phase==='roll') return roll(g,[randomInt(1,7),randomInt(1,7)])
  if(g.phase!=='moving') return false
  if(action==='undo' && g.steps.length) {
    const step=g.steps.pop()
    shift(g.rows[i],step,-1)
    if(step.from===0) g.heads--
    g.remaining.push(step.die)
    refresh(g)
    return true
  }
  if(action==='finish' && !g.legal.length) {
    commit(g)
    return true
  }
  if(action!=='step') return false
  const step=g.legal.find(s=>s.from===from && s.die===die)
  if(!step) return false
  shift(g.rows[i],step)
  g.steps.push(step)
  g.remaining.splice(g.remaining.indexOf(die),1)
  if(step.from===0) g.heads++
  refresh(g)
  return true
}

// Prefer completed checkers, points in front of opposing stacks, connected
// barriers, and balanced distribution in the home board.
function evaluate(me,other) {
  let score=me[24]*24,run=0,behind=0
  for(let i=0;i<24;i++) {
    behind+=other[i]
    const t=opposite(i),n=me[t]
    if(!n){run=0;continue}
    run++
    score+=t*n*.24+Math.min(5,run)*Math.min(1,behind/4)*2
    if(!t) score-=n*3
    if(t>=18) score+=2.6-Math.max(n-2,0)*1.5
    else score+=1.2-Math.max(n-2,0)*.8
    for(let d=1;d<=6 && i>=d;d++) score+=Math.min(2,other[i-d])*.42
  }
  return score
}

export function nardyBot(g) {
  if(g.phase==='roll') return {action:'roll'}
  if(!g.legal.length) return {action:'finish'}
  let best=-Infinity,choice
  const row=g.rows[g.turn].slice(),other=g.rows[1-g.turn]
  const seen=new Set()
  for(const line of paths(g)) {
    for(const step of line) shift(row,step)
    const key=row.join(',')
    if(!seen.has(key)) {
      seen.add(key)
      const score=evaluate(row,other)
      if(score>best) {best=score;choice=line[0]}
    }
    for(const step of line) shift(row,step,-1)
  }
  return {action:'step',...choice}
}
