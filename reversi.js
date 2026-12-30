import {randomInt} from 'node:crypto'
import {startReversi,playReversi,place,legalMoves} from './public/reversi-rules.js'

// Corners are permanent. Squares beside an open corner can give it away.
function value(board,seat) {
  let score=0,margin=0,empty=0
  for(const [k,p] of board.entries()) {
    if(p===null) {empty++;continue}
    const x=k%8,y=Math.floor(k/8),sign=p===seat?1:-1
    const dx=Math.min(x,7-x),dy=Math.min(y,7-y)
    const corner=(x<4?0:7)+(y<4?0:56)
    margin+=sign
    if(!dx && !dy) score+=sign*90
    else if(dx<=1 && dy<=1 && board[corner]===null) score-=sign*(dx && dy?35:14)
    else if(!dx || !dy) score+=sign*6
  }
  return score+margin*(empty<12?4:1)
}

export function reversiBot(g) {
  const i=g.turn
  let best=-Infinity,choices=[]
  for(const move of g.legal) {
    const next=place(g.board,i,move)
    const replies=legalMoves(next,1-i)
    let score
    if(replies.length) {
      score=Math.min(...replies.map(reply=>value(place(next,1-i,reply),i)))-replies.length*4
    } else if(legalMoves(next,i).length) score=value(next,i)+40
    else score=Math.sign(g.counts[i]+1+2*move.flips.length-g.counts[1-i])*10000
    if(score>best) {best=score;choices=[]}
    if(score===best) choices.push(move)
  }
  return choices[randomInt(choices.length)]
}

export const reversiTable={
  seats:[null,null],training:'Мэй',start:startReversi,
  view:(g,i)=>({...g,legal:g.turn===i?g.legal:[]}),
  play:playReversi,
  next(g,players){
    if(players[g.turn].bot) return [950,()=>playReversi(g,g.turn,reversiBot(g))]
  }
}
