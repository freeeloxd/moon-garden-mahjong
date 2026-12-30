import {isHonor,pointsFor} from './public/points.js'

// Shanten (distance to a ready hand). Cache Pareto frontiers per suit.
// Each triple represents complete groups, partial groups and a reserved pair.
const cache=new Map()
function shapes(c,honor=false) {
  let key=honor ? 1 : 2
  for(const n of c) key=key*5+n
  if(cache.has(key)) return cache.get(key)
  const i=c.findIndex(n=>n)
  if(i<0) return [[0,0,0]]
  const frontier=[]
  function take(tiles,m=0,t=0,p=0) {
    for(const j of tiles) c[j]--
    for(const [a,b,d] of shapes(c,honor)) {
      if(d+p>1) continue
      const X=a+m,Y=b+t,Z=d+p
      if(frontier.some(([x,y,z])=>x>=X && y>=Y && z===Z)) continue
      for(let k=frontier.length-1;k>=0;k--) {
        const [x,y,z]=frontier[k]
        if(x<=X && y<=Y && z===Z) frontier.splice(k,1)
      }
      frontier.push([X,Y,Z])
    }
    for(const j of tiles) c[j]++
  }
  if(c[i]>=3) take([i,i,i],1)
  if(!honor && c[i+1] && c[i+2]) take([i,i+1,i+2],1)
  if(c[i]>=2) { take([i,i],0,0,1); take([i,i],0,1) }
  if(!honor && c[i+1]) take([i,i+1],0,1)
  if(!honor && c[i+2]) take([i,i+2],0,1)
  take([i])
  if(cache.size>40000) cache.clear()
  cache.set(key,frontier)
  return frontier
}
const special=[0,8,9,17,18,26,27,28,29,30,31,32,33]

export function distance(c,open=0) {
  let best=8
  if(!open) {
    let distinct=0,pairs=0,ends=0,head=0
    for(const n of c) { if(n) distinct++; if(n>1) pairs++ }
    for(const t of special) { if(c[t]) ends++; if(c[t]>1) head=1 }
    best=Math.min(6-pairs+Math.max(0,7-distinct),13-ends-head)
  }
  const parts=[0,9,18,27].map(k=>shapes(c.slice(k,k+9),k===27))
  function combine(k,m,t,p) {
    if(k===4) {
      best=Math.min(best,8-2*m-Math.min(t,4-m)-p)
      return
    }
    for(const [a,b,d] of parts[k]) if(p+d<2) combine(k+1,m+a,t+b,p+d)
  }
  combine(0,open,0,0)
  return best
}

function count(hand) {
  const c=Array(34).fill(0)
  for(const v of hand) c[v]++
  return c
}
function visible(v,i) {
  return count([...v.seats[i].hand,...v.seats.flatMap(p=>[...p.river,...p.melds.flatMap(m=>m.tiles)])])
}

// Use only the hand and public tiles. A lone honor still needs two copies,
// a pair only needs one and can call it from any discard. One visible copy
// sharply lowers the singleton's prospects. With two out, the bonus is dead.
function honorPotential(c,seen,left,d) {
  const time=Math.min(1,left/50)
  let value=0
  for(let t=27;t<34;t++) {
    const n=c[t],unseen=4-seen[t]
    if(n>=3) value+=23
    else if(n===2 && unseen>0) value+=(unseen===2?16:10)*(.35+.65*time)
    else if(n===1 && unseen>=2 && d>0)
      value+=(unseen===3?10:4)*time*(d===1?.4:1)
  }
  return value
}

function rank(v,i,hand,open,seen) {
  const c=count(hand)
  let min=10, picks=[]
  for(let t=0;t<34;t++) if(c[t]) {
    c[t]--
    const d=distance(c,open)
    c[t]++
    if(d<min) {min=d; picks=[]}
    if(d===min) picks.push(t)
  }
  let best={score:-Infinity,d:min}
  for(const tile of picks) {
    c[tile]--
    let useful=0
    for(let next=0;next<34;next++) if(seen[next]<4) {
      c[next]++
      if(distance(c,open)<min) {
        // For a ready hand compare winning copies weighted by actual payout.
        // Existing exposed bonuses are common to every discard.
        const bonus=min===0 ? pointsFor(c.slice(27).filter(n=>n>=3))
          : 1
        useful+=(4-seen[next])*bonus
      }
      c[next]--
    }
    const value=min===0?0:honorPotential(c,seen,v.left,min)
    c[tile]++
    const edge=isHonor(tile) ? 5 : Math.abs(4-tile%9)
    const risk=v.seats.reduce((total,p,j)=>i===j || p.river.includes(tile)
      ? total : total+(1+p.melds.length)*(1-edge*.105)*(1.15-seen[tile]*.13),0)
    const safety=Math.max(0,(40-v.left)/28)*(min===0?.35:1)
    const score=useful+value+edge*.065-safety*risk
    if(score>best.score) best={tile,score,d:min}
  }
  return best
}

export function bestDiscard(v,i) {
  const p=v.seats[i]
  return p.hand.lastIndexOf(rank(v,i,p.hand,p.melds.length,visible(v,i)).tile)
}
export function decideClaim(v,i) {
  const {hand,melds}=v.seats[i],seen=visible(v,i)
  const base=distance(count(hand),melds.length)
  let choice=v.options.length-1, high=0
  v.options.forEach((op,k)=>{
    if(!op.tiles) return
    const rest=[...hand]
    for(const t of op.tiles) rest.splice(rest.indexOf(t),1)
    const kan=op.kind==='kan'
    const {d,score}=kan ? {d:distance(count(rest),melds.length+1),score:1}
      :rank(v,i,rest,melds.length+1,seen)
    // Lock in a double even at equal speed. Never break a ready hand for it.
    const honor=isHonor(op.tiles[0])
    if(d<base || ((kan || honor) && d===base)) {
      const value=200*(base-d)+score+(honor?32:0)+(kan?1:0)
      if(value>high){ high=value; choice=k }
    }
  })
  return choice
}
