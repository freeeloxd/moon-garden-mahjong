import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { WebSocket } from 'ws'
import { createServer } from '../server.js'
import { Duplex } from 'node:stream'
import { randomBytes } from 'node:crypto'

// Exercise the actual HTTP upgrade and WebSocket frames using a pair of
// in-memory streams. No port binding or network access required for tests.
function client(server) {
  let handshake=true
  const toBrowser=new Duplex({read(){},write(data,enc,next){
    if(handshake) {
      assert.match(String(data),/101 Switching Protocols/)
      handshake=false
    } else toServer.push(Buffer.from(data))
    next()
  }})
  const toServer=new Duplex({read(){},write(data,enc,next){
    toBrowser.push(Buffer.from(data))
    next()
  }})
  const socket=new WebSocket(null,undefined,{})
  socket._isServer=false
  socket.setSocket(toServer,Buffer.alloc(0),{maxPayload:100000})
  server.emit('upgrade',{url:'/play',method:'GET',headers:{
    origin:'https://test.local',host:'test.local',upgrade:'websocket',
    'sec-websocket-version':'13','sec-websocket-key':randomBytes(16).toString('base64')
  }},toBrowser,Buffer.alloc(0))
  function read() {return once(socket,'message').then(([data])=>JSON.parse(data))}
  return {
    read,
    async request(msg) {
      const result=read()
      socket.send(JSON.stringify(msg))
      return result
    },
    close(){toBrowser.destroy();toServer.destroy()}
  }
}

test('live table: invite, private views, illegal moves, reconnect and explicit departure',{timeout:4000},async t=>{
  const server=createServer()
  const a=client(server),b=client(server),extra=client(server)
  t.after(()=>{a.close();b.close();extra.close();server.close()})
  const {code,token}=await a.request({type:'create',name:'А'})
  assert.match(code,/^[A-Z2-9]{6}$/)
  assert.ok((await a.request({type:'start'})).error)
  const joined=await b.request({type:'join',code,name:'Б'})
  assert.equal(joined.players.filter(p=>p.bot).length,2)
  assert.ok(!JSON.stringify(joined).includes(token))
  assert.ok((await extra.request({type:'join',name:'В',code})).error)
  assert.ok((await b.request({type:'start'})).error)
  const [second,first]=await Promise.all([b.read(),a.request({type:'start'})])
  assert.equal(first.game.seats[first.me].hand.length,14)
  assert.equal(second.game.seats[first.me].hand,null)
  assert.equal(first.game.seats[second.me].hand,null)
  assert.ok((await b.request({type:'play',index:0,seq:first.seq})).error)
  const pause=b.read()
  a.close()
  assert.equal((await pause).paused,true)
  const back=await extra.request({type:'resume',code,token})
  assert.equal(back.paused,false)
  assert.deepEqual(back.game,first.game)
  const after=await extra.request({type:'play',index:0,seq:back.seq})
  assert.equal(after.game.last.tile,first.game.seats[0].hand[0])
  assert.equal(after.game.phase,'claim')
  const [solo,exit]=await Promise.all([b.read(),extra.request({type:'leave'})])
  assert.equal(exit.left,true)
  assert.equal(solo.players[0].bot,true)
  assert.ok((await b.request({type:'leave'})).left)
  assert.equal((await extra.request({type:'resume',code,token})).fatal,true)
})

test('the actual award is sent once, retained on reconnect, and carried into the rematch',{timeout:4000},async t=>{
  const {deal}=await import('../game.js')
  const server=createServer({dealRound(round){
    const g=deal(round)
    if(round===1) g.seats[0].hand=[1,2,3,7,7,11,12,13,27,27,27,31,31,31]
    return g
  }})
  const a=client(server),b=client(server)
  t.after(()=>{a.close();b.close();server.close()})
  const {code,token,seq}=await a.request({type:'create',solo:true,name:'Тест'})
  const result=await a.request({type:'play',choice:0,seq})
  assert.equal(result.game.result.points,4)
  assert.deepEqual(result.players.map(p=>p.score),[4,0,0,0])
  a.close()
  const back=await b.request({type:'resume',code,token})
  assert.equal(back.players[0].score,4)
  const next=await b.request({type:'ready'})
  assert.equal(next.game.round,2)
  assert.equal(next.players[0].score,4)
  assert.ok((await b.request({type:'leave'})).left)
})

test('long nardy invitation, two views, undo, reconnect and handover',{timeout:4000},async t=>{
  const server=createServer()
  const a=client(server),b=client(server),c=client(server)
  t.after(()=>{a.close();b.close();c.close();server.close()})
  assert.ok((await a.request({type:'create',kind:'constructor',name:'А'})).error)
  const {code,token}=await a.request({type:'create',kind:'nardy',name:'А'})
  const guest=await b.request({type:'join',code,name:'Б'})
  assert.equal(guest.kind,'nardy')
  assert.equal(guest.players.length,2)
  assert.equal(guest.me,1)
  const start=await a.request({type:'start'})
  const [watch,rolled]=await Promise.all([b.read(),a.request({type:'play',action:'roll',seq:start.seq})])
  assert.deepEqual(watch.game.dice,rolled.game.dice)
  assert.deepEqual(watch.game.legal,[])
  const step={type:'play',action:'step',seq:rolled.seq,...rolled.game.legal[0]}
  assert.ok((await b.request(step)).error)
  const after=await a.request(step)
  assert.ok((await a.request(step)).error)
  const undo=await a.request({type:'play',action:'undo',seq:after.seq})
  assert.deepEqual(undo.game.rows,rolled.game.rows)
  const pause=b.read()
  a.close()
  assert.equal((await pause).paused,true)
  let current=await c.request({type:'resume',code,token})
  assert.deepEqual(current.game,undo.game)
  while(current.game.legal.length) current=await c.request({type:'play',action:'step',seq:current.seq,...current.game.legal[0]})
  const [next]=await Promise.all([b.read(),c.request({type:'play',action:'finish',seq:current.seq})])
  assert.equal(next.game.turn,1)
  assert.equal(next.game.log.length,1)
  const [remaining]=await Promise.all([b.read(),c.request({type:'leave'})])
  assert.ok(remaining.players[0].bot)
  await b.request({type:'leave'})
})

test('ward: shared clues, stale moves, reconnect, solo continuation and restored checkpoint',{timeout:4000},async t=>{
  const server=createServer(), a=client(server), b=client(server), c=client(server)
  t.after(()=>{a.close();b.close();c.close();server.close()})
  const {code}=await a.request({type:'create',kind:'ward',name:'А'})
  const {token}=await b.request({type:'join',code,name:'Б'})
  const [partner,start]=await Promise.all([b.read(),a.request({type:'start'})])
  assert.deepEqual(start.game,partner.game)
  const [first,opened]=await Promise.all([a.read(),b.request({type:'play',seq:start.seq,action:'open',id:1})])
  assert.deepEqual(first.game,opened.game)
  assert.ok((await a.request({type:'play',seq:start.seq,action:'open',id:0})).error)
  const wait=a.read()
  b.close()
  assert.equal((await wait).paused,true)
  const [unpaused,back]=await Promise.all([a.read(),c.request({type:'resume',code,token})])
  assert.deepEqual(back.game,opened.game)
  assert.equal(unpaused.paused,false)
  const [alone]=await Promise.all([a.read(),c.request({type:'leave'})])
  const both=await a.request({type:'play',action:'open',id:0,seq:alone.seq})
  const answer=await a.request({type:'play',action:'answer',answer:[...'5832'],seq:both.seq})
  const next=await a.request({type:'play',action:'next',seq:answer.seq})
  assert.equal(next.game.index,1)
  await a.request({type:'leave'})
  const again=await a.request({type:'create',kind:'ward',solo:true,name:'Я',checkpoint:next.game.checkpoint})
  assert.deepEqual(again.game,next.game)
})

test('reversi: online turns, reconnect, scoring and rematch',{timeout:5000}, async t=>{
  const server=createServer(),a=client(server),b=client(server),c=client(server)
  t.after(()=>{a.close();b.close();c.close();server.close()})
  const {code}=await a.request({type:'create',kind:'reversi',name:'А'})
  const {token}=await b.request({type:'join',code,name:'Б'})
  let [second,first]=await Promise.all([b.read(),a.request({type:'start'})])
  assert.deepEqual(second.game.legal,[])
  const move={type:'play',seq:first.seq,at:19}
  assert.ok((await b.request(move)).error)
  ;[second,first]=await Promise.all([b.read(),a.request(move)])
  assert.deepEqual(second.game.board,first.game.board)
  assert.ok((await a.request(move)).error)
  const pause=a.read()
  b.close()
  assert.ok((await pause).paused)
  const before=second.game
  ;[first,second]=await Promise.all([a.read(),c.request({type:'resume',code,token})])
  assert.deepEqual(second.game,before)
  while(first.game.phase==='play') {
    const i=first.game.turn
    const at=[first,second][i].game.legal[0].at
    const clients=[a,c],watch=clients[1-i].read()
    const reply=await clients[i].request({type:'play',seq:first.seq,at})
    ;[first,second]=i?[await watch,reply]:[reply,await watch]
    assert.deepEqual(first.game.counts,second.game.counts)
  }
  const scores=first.players.map(p=>p.score)
  assert.equal(scores.reduce((a,b)=>a+b),first.game.result.points)
  await Promise.all([c.read(),a.request({type:'ready'})])
  const [next]=await Promise.all([a.read(),c.request({type:'ready'})])
  assert.equal(next.game.turn,1)
  assert.equal(next.game.round,2)
  assert.deepEqual(next.players.map(p=>p.score),scores)
})
