import { setLocale } from '../src/i18n/index.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createGamePlayer, importedGameId, isGbaGame } from '../src/player/game-player.js';

const EMERALD = importedGameId('pokemon-emerald');

function setup(overrides={}, callbacks={}) {
  const calls=[];let hooks;
  const runtime={
    canvas:{},loadROM:async bytes=>calls.push(['load',bytes]),
    resume:()=>calls.push(['resume']),pause:()=>calls.push(['pause']),stop:async()=>calls.push(['stop']),
    press:key=>calls.push(['press',key]),release:key=>calls.push(['release',key]),
    setSoundEnabled:value=>calls.push(['sound',value]),...overrides,
  };
  const canvas={getContext:()=>({ save(){},fillRect(){},restore(){},drawImage:source=>calls.push(['draw',source]) })};
  const roms=new Map();
  const player=createGamePlayer(canvas,callbacks,async()=>({createGbaRuntime:async options=>{hooks=options;return runtime;}}),async id=>roms.get(id)??null);
  return {player,calls,roms,fail:error=>hooks.onError(error)};
}
setLocale('zh-CN');

test('an imported cartridge boots paused, Start maps to the GBA key, and pause can resume without resetting',async()=>{
  const {player,calls,roms}=setup();const rom=new Uint8Array([1,2]);roms.set('pokemon-emerald',rom);
  await player.select(EMERALD);assert.equal(player.getState().phase,'title');
  assert.deepEqual(calls,[['sound',false],['load',rom]]);
  player.start();player.input('Enter',true);player.input('Enter',false);player.pause();
  player.input('z',true);player.pause(false);
  assert.deepEqual(calls.slice(2),[['resume'],['press','START'],['release','START'],['pause'],['resume']]);
  assert.equal(player.getState().phase,'playing');
});
test('missing ROM and failed core boot are reported instead of falling back to a minigame',async()=>{
  const {player,roms}=setup({loadROM:async()=>{throw new Error('core failure');}});
  await assert.rejects(player.select(EMERALD),/游戏文件/);
  roms.set('pokemon-emerald',new Uint8Array([1]));await assert.rejects(player.select(EMERALD),/core failure/);
  await player.stop();assert.equal(player.getState().phase,'idle');
});
test('a failed save during stop leaves the player idle and reports the failure',async()=>{
  const {player,calls,roms}=setup({stop:async()=>{throw new Error('storage full');}});
  roms.set('pokemon-emerald',new Uint8Array([1]));await player.select(EMERALD);player.start();
  await assert.rejects(player.stop(),/storage full/);assert.equal(player.getState().phase,'idle');
  player.input('z',true);assert.equal(calls.filter(c=>c[0]==='press').length,0);
});
test('stopping while the runtime is loading prevents the ROM from starting later',async()=>{
  let resolve;const pending=new Promise(done=>{resolve=done;});let loaded=false;
  const player=createGamePlayer({getContext:()=>({})},{},()=>pending,async()=>new Uint8Array([1]));
  const boot=player.select(EMERALD);await player.stop();
  resolve({createGbaRuntime:async()=>({loadROM:async()=>{loaded=true;}})});await boot;
  assert.equal(loaded,false);assert.equal(player.getState().phase,'idle');
});
test('a fatal core failure stays failed through pause and cannot resume as playing',async()=>{
  const {player,fail,roms}=setup();roms.set('pokemon-emerald',new Uint8Array([1]));await player.select(EMERALD);player.start();
  fail(Object.assign(new Error('core crashed'),{fatal:true}));player.pause();
  assert.equal(player.getState().phase,'error');assert.equal(player.start(),false);
  assert.equal(player.getState().phase,'error');
});
test('a sound change while the core is initializing wins over its initial setting',async()=>{
  let resolve,created;const initializing=new Promise(done=>{resolve=done;});const ready=new Promise(done=>{created=done;});
  const volumes=[];
  const player=createGamePlayer({getContext:()=>({})},{},async()=>({createGbaRuntime:()=>{created();return initializing;}}),async()=>new Uint8Array([1]));
  player.setSoundEnabled(true);const boot=player.select(EMERALD);
  await ready;player.setSoundEnabled(false,.35);
  resolve({setSoundEnabled:(enabled,gain)=>volumes.push([enabled,gain]),loadROM:async()=>{}});await boot;
  player.setSoundEnabled(true);
  player.setSoundEnabled(true,0);
  assert.deepEqual(volumes,[[false,.35],[true,.35],[true,0]]);
});

test('the bundled cartridge uses GBA controls, its own bytes and state, without reading imported dumps',async t=>{
  const bytes=new Uint8Array([7,8,9]),states=[];
  t.mock.method(globalThis,'fetch',async(path,{signal})=>{
    assert.equal(path,'/games/apotris/apotris.gba');assert.equal(signal.aborted,false);
    return new Response(bytes);
  });
  const {player,calls}=setup({}, {onState:state=>states.push(state)});
  for(const id of ['apotris','blindjump',EMERALD,importedGameId('pokemon-ruby')])assert.equal(isGbaGame(id),true);
  for(const id of ['breaker',null,'emerald','__proto__','constructor','toString'])assert.equal(isGbaGame(id),false);
  assert.equal(await player.select('apotris'),true);
  assert.deepEqual(calls.find(call=>call[0]==='load')[1],bytes);
  assert.deepEqual(player.getState(),{id:'apotris',phase:'title',score:0,best:0});
  player.start();player.input('Enter',true);player.input('Enter',false);player.input('z',true);
  player.pause();player.input('z',false);player.pause(false);player.update(.016);player.pointer(.5,.5);
  assert.equal(player.render(0), player.video());
  assert.equal(player.render(0, false, true), player.video());
  assert.deepEqual(states.map(state=>state.phase),['loading','title','playing','paused','playing']);
  assert.ok(!calls.some(call=>call[0]==='draw'), 'GBA playback must bypass the room canvas');
  assert.deepEqual(calls.filter(call=>['press','release'].includes(call[0])),[['press','START'],['release','START'],['press','A'],['release','A']]);
  await player.stop();assert.equal(player.getState().phase,'idle');
  for(const id of ['breaker','invaders','snake']){
    await player.select(id);player.start();assert.equal(player.getState().id,id);
    player.pause();assert.equal(player.getState().phase,'paused');await player.stop();
  }
});

test('each bundled cartridge names itself in HTTP and network errors without initializing the core',async t=>{
  const {player,calls}=setup();
  t.mock.method(globalThis,'fetch',async()=>new Response('',{status:404}));
  for(const [id,name] of [['apotris','Apotris'],['blindjump','BlindJump']]){
    globalThis.fetch.mock.mockImplementation(async()=>new Response('',{status:404}));
    await assert.rejects(player.select(id),new RegExp(`内置 ${name} 读取失败.*HTTP 404`));
    assert.equal(player.getState().phase,'error');assert.equal(calls.length,0);
    globalThis.fetch.mock.mockImplementation(async()=>{throw new TypeError('Failed to fetch');});
    await assert.rejects(player.select(id),new RegExp(`内置 ${name} 读取失败`));
  }
  assert.equal(calls.length,0);
});

test('a hung bundled fetch times out, aborts the request and reports a recoverable boot failure',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  let signal;
  t.mock.method(globalThis,'fetch',(_path,options)=>new Promise((_resolve,reject)=>{
    signal=options.signal;signal.addEventListener('abort',()=>reject(new DOMException('Aborted','AbortError')),{once:true});
  }));
  const {player,calls}=setup();
  const boot=player.select('blindjump'),rejection=assert.rejects(boot,/内置 BlindJump 加载超时/);
  t.mock.timers.tick(15000);await rejection;
  assert.equal(signal.aborted,true);assert.equal(player.getState().phase,'error');assert.equal(calls.length,0);
  await player.stop();assert.equal(player.getState().phase,'idle');
});

test('a slow cartridge body has its own deadline after the server responds',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  let signal,finish;
  t.mock.method(globalThis,'fetch',async(_path,options)=>{
    signal=options.signal;
    return {ok:true,arrayBuffer:()=>new Promise((resolve,reject)=>{
      finish=resolve;
      signal.addEventListener('abort',()=>reject(new DOMException('Aborted','AbortError')),{once:true});
    })};
  });
  const {player,calls}=setup();
  const boot=player.select('blindjump');
  await Promise.resolve();
  t.mock.timers.tick(30000);
  assert.equal(signal.aborted,false);
  finish(new Uint8Array([4,5,6]).buffer);
  assert.equal(await boot,true);
  assert.deepEqual(calls.find(call=>call[0]==='load')[1],new Uint8Array([4,5,6]));
  t.mock.timers.tick(90000);
  assert.equal(signal.aborted,false, 'a completed download clears its timer');

  const next=player.select('apotris');
  const rejection=assert.rejects(next,/内置 Apotris 加载超时/);
  await Promise.resolve();
  t.mock.timers.tick(90000);
  await rejection;
  assert.equal(signal.aborted,true);
  assert.equal(player.getState().phase,'error');
  assert.equal(calls.filter(call=>call[0]==='load').length,1);
});

test('stopping cancels an in-flight bundled fetch without reporting a boot error',async t=>{
  let signal;
  t.mock.method(globalThis,'fetch',(_path,options)=>new Promise((_resolve,reject)=>{
    signal=options.signal;signal.addEventListener('abort',()=>reject(new DOMException('Aborted','AbortError')),{once:true});
  }));
  const {player,calls}=setup(),boot=player.select('apotris');
  await player.stop();assert.equal(await boot,false);
  assert.equal(signal.aborted,true);assert.equal(player.getState().phase,'idle');assert.equal(calls.length,0);
});

test('an old fetch finishing late cannot replace a newly selected cartridge',async t=>{
  let finishFetch;
  t.mock.method(globalThis,'fetch',()=>new Promise(resolve=>{finishFetch=resolve;}));
  const {player,calls,roms}=setup(),emerald=new Uint8Array([1,2]);roms.set('pokemon-emerald',emerald);
  const old=player.select('apotris');
  await player.select(EMERALD);player.start();
  finishFetch(new Response(new Uint8Array([7,8])));assert.equal(await old,false);
  assert.deepEqual(calls.filter(call=>call[0]==='load'),[['load',emerald]]);
  assert.equal(player.getState().id,EMERALD);assert.equal(player.getState().phase,'playing');
});

test('a superseded Apotris core load cleans up before BlindJump loads and never stops the new game',async t=>{
  t.mock.method(globalThis,'fetch',async path=>new Response(new Uint8Array([path.includes('/apotris/')?1:9])));
  let finishOld,started;
  const loading=new Promise(resolve=>{finishOld=resolve;}),ready=new Promise(resolve=>{started=resolve;});
  const order=[];
  const {player}=setup({
    loadROM:async bytes=>{order.push(['load',bytes[0]]);if(bytes[0]===1){started();await loading;}},
    stop:async()=>{order.push(['stop']);},
  });
  const old=player.select('apotris');await ready;
  const next=player.select('blindjump');finishOld();
  assert.equal(await old,false);assert.equal(await next,true);player.start();
  assert.deepEqual(order,[['load',1],['stop'],['load',9]]);
  assert.equal(player.getState().id,'blindjump');assert.equal(player.getState().phase,'playing');
});

test("switching bundled and imported cartridges delivers each cartridge's exact bytes for its own save hash",async t=>{
  const apotris=new Uint8Array([0,1,2,3,0xff]),blindjump=new Uint8Array([9,8,0,7,6]),emerald=new Uint8Array([4,5,6]),ruby=new Uint8Array([4,5,7]);
  const sources=new Map([['/games/apotris/apotris.gba',apotris],['/games/blindjump/blindjump.gba',blindjump]]);
  const fetched=[],loaded=[],hashes=[];
  t.mock.method(globalThis,'fetch',async path=>{fetched.push(path);assert.ok(sources.has(path));return new Response(sources.get(path));});
  const {player,roms}=setup({loadROM:async bytes=>{
    loaded.push(bytes);hashes.push(createHash('sha256').update(bytes).digest('hex'));
  }});
  roms.set('pokemon-emerald',emerald);roms.set('pokemon-ruby',ruby);
  for(const id of ['apotris','blindjump','apotris',EMERALD,importedGameId('pokemon-ruby')]){
    assert.equal(await player.select(id),true);assert.equal(player.getState().id,id);
    player.start();player.pause();await player.stop();
  }
  assert.deepEqual(fetched,['/games/apotris/apotris.gba','/games/blindjump/blindjump.gba','/games/apotris/apotris.gba']);
  assert.deepEqual(loaded,[apotris,blindjump,apotris,emerald,ruby]);
  assert.notEqual(hashes[0],hashes[1]);assert.equal(hashes[0],hashes[2]);assert.notEqual(hashes[1],hashes[3]);assert.notEqual(hashes[3],hashes[4]);
});

test('switching during runtime construction reuses one core and only loads the latest cartridge',async t=>{
  t.mock.method(globalThis,'fetch',async()=>new Response(new Uint8Array([9])));
  let finishCreation,started;
  const creating=new Promise(resolve=>{finishCreation=resolve;}),ready=new Promise(resolve=>{started=resolve;});
  let creations=0;const loaded=[];
  const player=createGamePlayer({getContext:()=>({})},{},async()=>({createGbaRuntime:()=>{creations+=1;started();return creating;}}),async()=>new Uint8Array([1]));
  const old=player.select(EMERALD);await ready;
  const next=player.select('apotris');
  finishCreation({setSoundEnabled(){},loadROM:async bytes=>loaded.push(bytes[0])});
  assert.equal(await old,false);assert.equal(await next,true);
  assert.equal(creations,1);assert.deepEqual(loaded,[9]);assert.equal(player.getState().id,'apotris');
});
