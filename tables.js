import {reversiTable} from './reversi.js'
import {wardTable} from './ward.js'
import {randomInt} from 'node:crypto'
import {deal,view,options,resolve,move,botMove} from './game.js'
import {newMatch,playNardy,nardyBot} from './nardy.js'

// A table supplies its seats, per-player view, move validation and next
// scheduled server action. Invitations, reconnects and scores are shared.
export const tables={
  reversi:reversiTable,
  ward:wardTable,
  mahjong:{
    seats:[null,'Рэн',null,'Мэй'], training:'Юки', start:deal,view,
    play(g,i,msg) {
      if(!move(g,i,msg)) return false
      // All players may answer the same discard, even with network latency.
      return g.phase==='claim' && !Number.isInteger(msg.index)?'answer':true
    },
    next(g,players){
      if(g.phase==='play') {
        if(players[g.turn].bot) return [1000+randomInt(420),()=>move(g,g.turn,botMove(g,g.turn))]
        return
      }
      const pending=[0,1,2,3].filter(i=>options(g,i).length)
      if(!pending.length || pending.some(i=>players[i].bot)) return [550,()=>{
        for(const j of pending) if(players[j].bot && options(g,j).length) move(g,j,botMove(g,j))
        return resolve(g)
      }]
    }
  },
  nardy:{
    seats:[null,null],training:'Рэн',start:newMatch,
    view:(g,i)=>({...g,legal:g.turn===i?g.legal||[]:[]}),
    play:playNardy,
    next(g,players){
      if(players[g.turn].bot) return [g.phase==='roll'?850:650,()=>playNardy(g,g.turn,nardyBot(g))]
    }
  }
}
