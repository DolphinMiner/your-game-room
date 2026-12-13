import { test } from 'node:test';
import assert from 'node:assert/strict';
import { transition, GAME_IDS } from '../src/state.js';
import { COLLECTION } from '../src/library/collection.js';
test('original games and GBA cartridges retain their full lifecycle and catalog identity', () => {
  assert.deepEqual(GAME_IDS, ['lantern', 'post', 'breaker', 'invaders', 'snake', 'apotris', 'blindjump']);
  for (const id of GAME_IDS) {
    let s = {phase:'room',id:null};
    for (const [event,phase] of [['PICK','holding'],['INSERT','inserting'],['INSERTED','booting'],['BOOTED','ready'],['START','playing'],['PAUSE','paused'],['START','playing'],['EJECT','ejecting'],['HOME','room']]) {
      s=transition(s,{type:event,id}); assert.equal(s.phase,phase);
      assert.equal(s.id,phase==='room'?null:id);
    }
  }
});
test('failed emulator boot can return the inserted cartridge to its shelf', () => {
  const failed=transition({phase:'booting',id:'pokemon-emerald'},{type:'BOOT_FAILED'});
  assert.deepEqual(failed,{phase:'ejecting',id:'pokemon-emerald'});
  assert.deepEqual(transition(failed,{type:'HOME'}),{phase:'room',id:null});
});
test('duplicate inserts, switching cartridges mid-boot and premature start cannot desynchronize ownership', () => {
  const s={phase:'inserting',id:'snake'};
  for(const action of [{type:'INSERT'},{type:'PICK',id:'breaker'},{type:'START'},{type:'EJECT'},{type:'HOME'}]) assert.equal(transition(s,action),s);
});
test('invalid cartridges are rejected and inspection can be cancelled safely', () => {
  const s={phase:'room',id:null};
  for (const id of ['missing', '__proto__', 'constructor', 'toString']) assert.equal(transition(s,{type:'PICK',id}),s);
  const held=transition(s,{type:'PICK',id:'snake'});
  assert.deepEqual(transition(transition(held,{type:'RETURN'}),{type:'HOME'}),s);
});
test('a classic collection entry can be inspected and returned but cannot enter the playable lifecycle', () => {
  const classic = COLLECTION.find(entry => entry.playableId === null);
  assert.ok(classic, 'The collection must include a browse-only classic.');
  const initial = { phase:'room', id:null };
  const held = transition(initial, { type:'PICK', id:classic.id });
  assert.deepEqual(held, { phase:'holding', id:classic.id });
  for (const type of ['INSERT', 'INSERTED', 'BOOTED', 'START']) assert.equal(transition(held, { type }), held);
  assert.deepEqual(transition(transition(held, { type:'RETURN' }), { type:'HOME' }), initial);
});
test('a box with a cartridge code inserts only after its own dump is imported', () => {
  for (const id of ['pokemon-emerald', 'pokemon-ruby', 'castlevania-aria']) {
    const held = transition({ phase:'room', id:null }, { type:'PICK', id });
    assert.equal(transition(held, { type:'INSERT' }), held);
    assert.equal(transition(held, { type:'INSERT', imported:false }), held);
    let s = transition(held, { type:'INSERT', imported:true });
    for (const [event, phase] of [['INSERTED','booting'],['BOOTED','ready'],['START','playing'],['EJECT','ejecting'],['HOME','room']]) { s = transition(s, { type:event }); assert.equal(s.phase, phase); }
  }
  const ds = transition({ phase:'room', id:null }, { type:'PICK', id:'pokemon-diamond' });
  assert.equal(transition(ds, { type:'INSERT', imported:true }), ds, 'DS boxes have no GBA cartridge code');
});
