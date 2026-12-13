import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createRoomControls,moveInsideRoom} from '../src/room/navigation.js';
const bounds={minX:-4,maxX:4,minZ:-2.7,maxZ:4};
const table={minX:-.25,maxX:2.05,minZ:-.10,maxZ:1.45};
test('a large walking displacement cannot cross the table',()=>{
 const p=moveInsideRoom({x:.8,z:3},0,-5,bounds,[table]);
 assert.ok(p.z>=table.maxZ+.20);assert.equal(p.x,.8);
});
test('diagonal movement slides alongside furniture without entering it',()=>{
 const p=moveInsideRoom({x:-.55,z:2},1,-2,bounds,[table]);
 assert.ok(p.x<=table.minX-.20 || p.z>=table.maxZ+.20);
 assert.ok(p.x>-.55 || p.z<2);
});
test('navigation remains within the room with a body margin',()=>{
 const p=moveInsideRoom({x:0,z:3},20,20,bounds,[]);
 assert.equal(p.x,3.8);assert.equal(p.z,3.8);
});

function setupControls(t,onExplore=()=>{}) {
 const previous={window:globalThis.window,document:globalThis.document};
 const window=new EventTarget(),document=new EventTarget(),element=new EventTarget();
 globalThis.window=window;globalThis.document=document;
 t.after(()=>{for(const name of ['window','document']){if(previous[name]===undefined)delete globalThis[name];else globalThis[name]=previous[name];}});
 element.setPointerCapture=()=>{};
 const camera=new THREE.PerspectiveCamera(62,1,.05,24);camera.position.set(0,1.65,3);
 const controls=createRoomControls(camera,element,{bounds,obstacles:[table],onExplore});
 const emit=(target,type,values={})=>{const event=Object.assign(new Event(type,{cancelable:true}),values);target.dispatchEvent(event);return event;};
 const advance=()=>{for(let i=0;i<120;i++)controls.update(1/60);};
 return {camera,controls,element,window,emit,advance};
}

test('wheel smoothly changes only FOV and respects zoom limits',t=>{
 const reasons=[];
 const {camera,controls,element,emit,advance}=setupControls(t,reason=>reasons.push(reason));
 const position=camera.position.clone(),projection=camera.projectionMatrix.clone();
 const event=emit(element,'wheel',{deltaY:-400,deltaMode:0});
 assert.equal(event.defaultPrevented,true);assert.equal(camera.fov,62);
 controls.sync();controls.update(1/60);
 assert.ok(camera.fov>42&&camera.fov<62);assert.deepEqual(camera.position,position);
 advance();assert.equal(camera.fov,42);assert.notDeepEqual(camera.projectionMatrix,projection);
 emit(element,'wheel',{deltaY:100000,deltaMode:0});advance();assert.equal(camera.fov,78);
 emit(element,'wheel',{deltaY:-100000,deltaMode:0});advance();assert.equal(camera.fov,32);
 assert.deepEqual(camera.position,position);assert.deepEqual(reasons,['zoom','zoom','zoom']);
});

test('zoomTo survives sync and disabled controls ignore wheel input',t=>{
 const {camera,controls,element,emit,advance}=setupControls(t);
 controls.zoomTo(40);controls.sync();advance();assert.equal(camera.fov,40);
 controls.zoomTo(100,true);assert.equal(camera.fov,78);
 controls.enabled=false;emit(element,'wheel',{deltaY:-1000,deltaMode:0});advance();assert.equal(camera.fov,78);
 controls.enabled=true;advance();assert.equal(camera.fov,78);
 controls.zoomTo(0,true);assert.equal(camera.fov,32);
});

test('walk can be released during the first look without losing the drag',t=>{
 const reasons=[];let controls;
 const env=setupControls(t,reason=>{reasons.push(reason);if(reason==='look')controls.walkEnabled=true;});
 ({controls}=env);const {camera,element,window,emit,advance}=env;
 const position=camera.position.clone();controls.walkEnabled=false;
 const key=emit(window,'keydown',{code:'KeyW'});advance();assert.equal(key.defaultPrevented,false);assert.deepEqual(camera.position,position);
 emit(element,'pointerdown',{button:0,pointerId:1,clientX:100,clientY:100});
 emit(element,'pointermove',{pointerId:1,clientX:140,clientY:100});controls.update(1/60);
 assert.ok(camera.rotation.y<0);const yaw=camera.rotation.y;
 emit(element,'pointermove',{pointerId:1,clientX:170,clientY:100});controls.update(1/60);
 assert.ok(camera.rotation.y<yaw);assert.deepEqual(camera.position,position);
 emit(window,'keydown',{code:'KeyW'});advance();assert.notDeepEqual(camera.position,position);
 assert.deepEqual(reasons,['look','move']);
 controls.walkEnabled=false;const stopped=camera.position.clone();advance();assert.deepEqual(camera.position,stopped);
});

test('slow one-pixel drag reports look once after cumulative movement exceeds five pixels',t=>{
 const reasons=[];
 const {camera,controls,element,emit}=setupControls(t,reason=>reasons.push(reason));
 emit(element,'pointerdown',{button:0,pointerId:1,clientX:100,clientY:100});
 for(let x=101;x<=105;x++)emit(element,'pointermove',{pointerId:1,clientX:x,clientY:100});
 assert.deepEqual(reasons,[]);
 for(let x=106;x<=120;x++){emit(element,'pointermove',{pointerId:1,clientX:x,clientY:100});controls.update(1/60);}
 assert.deepEqual(reasons,['look']);assert.ok(camera.rotation.y<0);
 emit(element,'pointerup',{pointerId:1});
 emit(element,'pointermove',{pointerId:1,clientX:140,clientY:100});
 assert.deepEqual(reasons,['look']);
});

test('TV mode locks look and walking while wheel zoom works, then restores navigation',t=>{
 const reasons=[];
 const {camera,controls,element,window,emit,advance}=setupControls(t,reason=>reasons.push(reason));
 assert.equal(controls.lookEnabled,true);
 emit(element,'pointerdown',{button:0,pointerId:1,clientX:100,clientY:100});
 emit(element,'pointermove',{pointerId:1,clientX:140,clientY:100});controls.update(1/60);
 const position=camera.position.clone(),quaternion=camera.quaternion.toArray(),fov=camera.fov;
 controls.lookEnabled=false;controls.walkEnabled=false;
 assert.equal(camera.fov,fov);assert.deepEqual(camera.position,position);
 emit(element,'pointermove',{pointerId:1,clientX:180,clientY:100});
 emit(element,'pointerdown',{button:0,pointerId:2,clientX:200,clientY:100});
 emit(element,'pointermove',{pointerId:2,clientX:240,clientY:100});
 const key=emit(window,'keydown',{code:'KeyW'});
 emit(element,'wheel',{deltaY:-400,deltaMode:0});advance();
 assert.equal(key.defaultPrevented,false);assert.equal(camera.fov,42);
 assert.deepEqual(camera.position,position);assert.deepEqual(camera.quaternion.toArray(),quaternion);
 assert.deepEqual(reasons,['look','zoom']);
 controls.lookEnabled=true;controls.walkEnabled=true;
 emit(element,'pointermove',{pointerId:1,clientX:280,clientY:100});advance();
 assert.deepEqual(camera.quaternion.toArray(),quaternion);assert.equal(camera.fov,42);
 emit(element,'pointerdown',{button:0,pointerId:3,clientX:100,clientY:100});
 emit(element,'pointermove',{pointerId:3,clientX:140,clientY:100});advance();
 assert.notDeepEqual(camera.quaternion.toArray(),quaternion);
 emit(window,'keydown',{code:'KeyW'});advance();assert.notDeepEqual(camera.position,position);
 assert.deepEqual(reasons,['look','zoom','look','move']);
});
