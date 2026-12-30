// Occupied squares store a seat index. The starting seat plays black.
export function legalMoves(board,seat) {
  const moves=[]
  for(let at=0;at<64;at++) {
    if(board[at]!==null) continue
    const flips=[]
    for(let dy=-1;dy<=1;dy++) for(let dx=-1;dx<=1;dx++) {
      if(!dx && !dy) continue
      const start=flips.length
      let x=at%8+dx,y=Math.floor(at/8)+dy
      while(x>=0 && x<8 && y>=0 && y<8 && board[8*y+x]===1-seat) {
        flips.push(8*y+x)
        x+=dx
        y+=dy
      }
      if(x<0 || x>=8 || y<0 || y>=8 || board[8*y+x]!==seat) flips.length=start
    }
    if(flips.length) moves.push({at,flips})
  }
  return moves
}

export function startReversi(round=1) {
  const turn=(round-1)%2,board=Array(64).fill(null)
  board[28]=board[35]=turn
  board[27]=board[36]=1-turn
  return {round,turn,black:turn,board,phase:'play',counts:[2,2],legal:legalMoves(board,turn),log:[]}
}

export function place(board,seat,{at,flips}) {
  const next=board.slice()
  next[at]=seat
  for(const k of flips) next[k]=seat
  return next
}

export function playReversi(g,i,{at}) {
  if(g.phase!=='play' || g.turn!==i) return false
  const move=g.legal.find(m=>m.at===at)
  if(!move) return false
  g.board=place(g.board,i,move)
  g.counts[i]+=1+move.flips.length
  g.counts[1-i]-=move.flips.length
  g.turn=1-i
  g.legal=legalMoves(g.board,g.turn)
  if(!g.legal.length) {
    g.turn=i
    g.legal=legalMoves(g.board,i)
    if(!g.legal.length) {
      g.phase='done'
      const [a,b]=g.counts
      g.result={winner:a===b?null:a>b?0:1,points:a===b?0:1}
    }
  }
  g.log.push({i,at,count:move.flips.length,pass:g.turn===i && g.phase==='play'})
  return true
}
