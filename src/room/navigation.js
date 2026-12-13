import * as THREE from 'three';

export function moveInsideRoom(position, dx, dz, bounds, obstacles, radius = .20) {
  const next = { x: position.x, z: position.z };
  const clear = (x, z) => !obstacles.some(o => x > o.minX - radius && x < o.maxX + radius && z > o.minZ - radius && z < o.maxZ + radius);
  // Small swept steps keep larger walking displacements from tunnelling through furniture.
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .08));
  for (let i = 0; i < steps; i++) {
    const x = Math.max(bounds.minX + radius, Math.min(bounds.maxX - radius, next.x + dx / steps));
    if (clear(x, next.z)) next.x = x;
    const z = Math.max(bounds.minZ + radius, Math.min(bounds.maxZ - radius, next.z + dz / steps));
    if (clear(next.x, z)) next.z = z;
  }
  return next;
}

export function createRoomControls(camera, element, { bounds, obstacles = [], onExplore = () => {} }) {
  const target = new THREE.Vector3();
  const orientation = new THREE.Euler(0, 0, 0, 'YXZ');
  const direction = new THREE.Vector3();
  const keys = new Set();
  const velocity = new THREE.Vector2();
  let enabled = true, lookEnabled = true, walkEnabled = true, yaw = 0, pitch = 0, desiredYaw = 0, desiredPitch = 0;
  let drag = null, desiredFov = camera.fov;

  function clearWalking() { keys.clear(); velocity.set(0, 0); }
  function sync() {
    orientation.setFromQuaternion(camera.quaternion, 'YXZ');
    yaw = desiredYaw = orientation.y; pitch = desiredPitch = orientation.x;
    camera.getWorldDirection(direction); target.copy(camera.position).addScaledVector(direction, 4);
    clearWalking();
  }
  function clear() { clearWalking(); drag = null; }
  function zoomTo(fov, immediate = false) {
    desiredFov = THREE.MathUtils.clamp(fov, 32, 78);
    if (immediate) { camera.fov = desiredFov; camera.updateProjectionMatrix(); }
  }
  sync();
  element.addEventListener('pointerdown', e => {
    if (!enabled || !lookEnabled || e.button !== 0) return;
    drag = { id:e.pointerId, x:e.clientX, y:e.clientY, startX:e.clientX, startY:e.clientY, explored:false };
    element.setPointerCapture(e.pointerId);
  });
  element.addEventListener('pointermove', e => {
    if (!enabled || !lookEnabled || !drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    // Drag the room as if turning your head; position remains fixed.
    desiredYaw -= dx * .003;
    desiredPitch = THREE.MathUtils.clamp(desiredPitch - dy * .0027, -.82, .65);
    drag.x=e.clientX;drag.y=e.clientY;
    if (!drag.explored && Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY) > 5) {
      drag.explored=true;onExplore('look');
    }
  });
  const release = e => { if (drag?.id === e.pointerId) drag = null; };
  element.addEventListener('pointerup', release);
  element.addEventListener('pointercancel', release);
  element.addEventListener('lostpointercapture', release);
  element.addEventListener('wheel', e => {
    if (!enabled) return;
    e.preventDefault();
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? element.clientHeight || 800 : 1;
    zoomTo(desiredFov + e.deltaY * unit * .05);
    onExplore('zoom');
  }, { passive:false });
  window.addEventListener('keydown', e => {
    if (!enabled || !walkEnabled || e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)) {
      e.preventDefault(); keys.add(e.code); onExplore('move');
    }
  });
  window.addEventListener('keyup', e => keys.delete(e.code));
  window.addEventListener('blur',clear);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clear();});
  return {
    target, sync, zoomTo,
    get enabled() { return enabled; },
    set enabled(value) { if (value !== enabled) { enabled=value; clear(); if(value)sync(); } },
    get lookEnabled() { return lookEnabled; },
    set lookEnabled(value) { if (value !== lookEnabled) { lookEnabled=value; drag=null; desiredYaw=yaw; desiredPitch=pitch; } },
    get walkEnabled() { return walkEnabled; },
    set walkEnabled(value) { if (value !== walkEnabled) { walkEnabled=value; clearWalking(); } },
    update(dt) {
      if (!enabled) return;
      const smoothing = 1 - Math.exp(-16 * dt);
      yaw += (desiredYaw-yaw) * smoothing; pitch += (desiredPitch-pitch) * smoothing;
      if (camera.fov !== desiredFov) {
        const fov = THREE.MathUtils.lerp(camera.fov, desiredFov, smoothing);
        camera.fov = Math.abs(fov-desiredFov) < .001 ? desiredFov : fov;
        camera.updateProjectionMatrix();
      }
      if (walkEnabled && (keys.size || velocity.lengthSq() > 0)) {
        const forward = Number(keys.has('KeyW')||keys.has('ArrowUp')) - Number(keys.has('KeyS')||keys.has('ArrowDown'));
        const side = Number(keys.has('KeyD')||keys.has('ArrowRight')) - Number(keys.has('KeyA')||keys.has('ArrowLeft'));
        const length = Math.hypot(forward,side)||1;
        const speed = 1.25;
        const x = (Math.cos(yaw)*side-Math.sin(yaw)*forward)*speed/length;
        const z = (-Math.cos(yaw)*forward-Math.sin(yaw)*side)*speed/length;
        velocity.x += (x-velocity.x)*smoothing;velocity.y += (z-velocity.y)*smoothing;
        if (!keys.size && velocity.lengthSq() < .000001) velocity.set(0, 0);
        const next = moveInsideRoom(camera.position,velocity.x*dt,velocity.y*dt,bounds,obstacles);
        camera.position.x=next.x;camera.position.z=next.z;
      }
      camera.rotation.set(pitch,yaw,0,'YXZ');
      camera.getWorldDirection(direction);target.copy(camera.position).addScaledVector(direction,4);
    }
  };
}
