// Every room sound is synthesised with Web Audio; no audio files are loaded.
const PREFERENCE_KEY = 'your-game-room:sound';

export function readSoundPreference(storage) {
  try { return (storage ?? globalThis.localStorage)?.getItem(PREFERENCE_KEY) !== 'off'; } catch { return true; }
}

export function writeSoundPreference(enabled, storage) {
  try { (storage ?? globalThis.localStorage)?.setItem(PREFERENCE_KEY, enabled ? 'on' : 'off'); } catch { /* private mode keeps the session choice */ }
}

// Cricket chirps arrive in small pulse groups at slightly irregular intervals.
export function cricketPattern(random, start, until) {
  const groups = [];
  for (let at = start; at < until; at += .75 + random() * 1.1) {
    const pulses = 3 + Math.floor(random() * 2);
    groups.push({ at, pulses, frequency: 4400 + random() * 450, gap: .024 + random() * .006 });
  }
  return groups;
}

const BEEPS = {
  pickup: [310, 420], insert: [170, 100], boot: [262, 330, 392, 523],
  shoot: [650, 250], hit: [420, 650], lose: [220, 165, 110],
  win: [392, 523, 659, 784], eat: [440, 660], click: [180], eject: [160, 290]
};

export function createRoomAudio({ clock, window: windowPosition, tv, console: consolePosition }) {
  let ctx = null, master, ambientBus, fxBus, gameBus, noise, scheduler = null;
  let clockOut, cricketGain, consoleOut, crtGain, tvOut;
  let enabled = readSoundPreference(), tvOn = false, gameActive = false, hidden = false;
  let gameLevel = .65, roomLevel = .65;
  let weather = 'clear', rainGain;
  let nextTick = 0, tickIndex = 0, nextCricket = 0;
  let seed = 9127;
  const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

  function panner(position, refDistance = 1, rolloffFactor = 1.1) {
    const node = new PannerNode(ctx, { panningModel: 'HRTF', distanceModel: 'inverse', refDistance, rolloffFactor, positionX: position.x, positionY: position.y, positionZ: position.z });
    node.connect(ambientBus);
    return node;
  }

  const noiseSource = (loop = false) => new AudioBufferSourceNode(ctx, { buffer: noise, loop });

  // A short filtered noise burst is the basis of clicks, ticks and paper movement.
  function burst(at, { duration, frequency, q = 1, peak, type = 'bandpass', sweepTo, destination = fxBus, attack = .002 }) {
    const source = noiseSource(), filter = new BiquadFilterNode(ctx, { type, frequency, Q: q }), gain = new GainNode(ctx, { gain: 0 });
    if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, at + duration);
    gain.gain.setValueAtTime(0, at); gain.gain.linearRampToValueAtTime(peak, at + attack);
    gain.gain.exponentialRampToValueAtTime(.0001, at + duration);
    source.connect(filter).connect(gain).connect(destination);
    source.start(at, random() * 1.5); source.stop(at + duration + .02);
  }

  function tone(at, { frequency, to, duration, peak, type = 'sine', destination = fxBus, attack = .004 }) {
    const oscillator = new OscillatorNode(ctx, { type, frequency }), gain = new GainNode(ctx, { gain: 0 });
    if (to) oscillator.frequency.exponentialRampToValueAtTime(to, at + duration);
    gain.gain.setValueAtTime(0, at); gain.gain.linearRampToValueAtTime(peak, at + attack);
    gain.gain.exponentialRampToValueAtTime(.0001, at + duration);
    oscillator.connect(gain).connect(destination); oscillator.start(at); oscillator.stop(at + duration + .02);
  }

  function build() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = new GainNode(ctx, { gain: 0 }); master.connect(ctx.destination);
    ambientBus = new GainNode(ctx, { gain: .9 }); ambientBus.connect(master);
    fxBus = new GainNode(ctx, { gain: 1 }); fxBus.connect(master);
    gameBus = new GainNode(ctx, { gain: gameLevel }); gameBus.connect(master);
    noise = new AudioBuffer({ length: ctx.sampleRate * 2, sampleRate: ctx.sampleRate });
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    clockOut = new GainNode(ctx, { gain: .55 }); clockOut.connect(panner(clock, .6, 1.4));
    const windowOut = panner(windowPosition, 1.4, .9);
    // Night air outside the window: a quiet low-passed hiss with a slow swell.
    const air = noiseSource(true), airFilter = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 380 }), airGain = new GainNode(ctx, { gain: .05 });
    const swell = new OscillatorNode(ctx, { frequency: .07 }), swellDepth = new GainNode(ctx, { gain: .025 });
    swell.connect(swellDepth).connect(airGain.gain);
    air.connect(airFilter).connect(airGain).connect(windowOut); air.start(); swell.start();
    cricketGain = new GainNode(ctx, { gain: .05 }); cricketGain.connect(windowOut);

    rainGain=new GainNode(ctx,{gain:0});
    const rain=noiseSource(true), low=new BiquadFilterNode(ctx,{type:'lowpass',frequency:2300});
    rain.connect(low).connect(rainGain).connect(windowOut);rain.start();
    tvOut = panner(tv, .8, 1.2); crtGain = new GainNode(ctx, { gain: 0 });
    crtGain.connect(tvOut);
    const hum = new OscillatorNode(ctx, { type: 'sawtooth', frequency: 50 }), humFilter = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 260 }), humGain = new GainNode(ctx, { gain: .06 });
    const whine = new OscillatorNode(ctx, { frequency: 15625 }), whineGain = new GainNode(ctx, { gain: .006 });
    hum.connect(humFilter).connect(humGain).connect(crtGain); whine.connect(whineGain).connect(crtGain);
    hum.start(); whine.start();
    consoleOut = panner(consolePosition, .7, 1.2);

    nextTick = nextCricket = ctx.currentTime + .1;
    scheduler = setInterval(schedule, 120);
    applyLevels(true);
  }

  // Ambient events are scheduled slightly ahead so timer jitter never reaches the audio clock.
  function schedule() {
    if (!ctx || ctx.state !== 'running') return;
    const horizon = ctx.currentTime + .4;
    // After throttled timers, skip missed ticks instead of firing them all at once.
    nextTick = Math.max(nextTick, ctx.currentTime + .02); nextCricket = Math.max(nextCricket, ctx.currentTime + .02);
    while (nextTick < horizon) {
      const tock = tickIndex++ % 2;
      burst(nextTick, { duration: .035, frequency: tock ? 2300 : 3100, q: 9, peak: .5, destination: clockOut });
      tone(nextTick, { frequency: tock ? 1500 : 1900, duration: .03, peak: .04, destination: clockOut, attack: .001 });
      nextTick += 1;
    }
    if (nextCricket < horizon) {
      for (const group of cricketPattern(random, nextCricket, horizon + .6)) {
        const oscillator = new OscillatorNode(ctx, { frequency: group.frequency }), gain = new GainNode(ctx, { gain: 0 });
        for (let pulse = 0; pulse < group.pulses; pulse++) {
          const at = group.at + pulse * group.gap;
          gain.gain.setValueAtTime(0, at); gain.gain.linearRampToValueAtTime(.6, at + .004); gain.gain.linearRampToValueAtTime(0, at + .016);
        }
        oscillator.connect(gain).connect(cricketGain);
        oscillator.start(group.at); oscillator.stop(group.at + group.pulses * group.gap + .05);
        nextCricket = group.at + 1;
      }
    }
  }

  function applyLevels(immediate = false) {
    if (!ctx) return;
    const now = ctx.currentTime, ramp = immediate ? .01 : .6;
    master.gain.setTargetAtTime(enabled && !hidden ? .7 : 0, now, ramp / 3);
    const duck = gameActive ? 1 / 3 : 1;
    ambientBus.gain.setTargetAtTime(roomLevel * duck * 1.25, now, .04);
    fxBus.gain.setTargetAtTime(roomLevel * 1.4, now, .035);
    gameBus.gain.setTargetAtTime(gameLevel * 1.4, now, .035);
    rainGain.gain.setTargetAtTime(weather === 'rain' ? .38 : 0, now, .2);
    cricketGain.gain.setTargetAtTime(weather === 'clear' ? .05 : 0, now, .3);
    crtGain.gain.setTargetAtTime(tvOn ? 1 : 0, now, tvOn ? .5 : .08);
  }

  function ready() {
    if (!enabled || hidden) return false;
    if (!ctx) { try { build(); } catch { enabled = false; return false; } }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx.state !== 'closed';
  }

  const cues = {
    pickup(at) { burst(at, { duration: .2, frequency: 900, sweepTo: 2400, q: 1.4, peak: .22, attack: .03 }); },
    putback(at) {
      burst(at, { duration: .18, frequency: 2200, sweepTo: 800, q: 1.4, peak: .18, attack: .02 });
      tone(at + .16, { frequency: 150, to: 70, duration: .1, peak: .2 });
    },
    flip(at) { burst(at, { duration: .14, frequency: 1300, sweepTo: 2600, q: 2, peak: .14, attack: .02 }); },
    unclip(at) {
      burst(at,{duration:.055,frequency:1260,sweepTo:3960,q:2,peak:.17});
      tone(at+.045,{frequency:430,to:240,duration:.042,peak:.09,type:'triangle'});
    },
    insert(at) {
      burst(at, { duration: .012, frequency: 2600, type: 'highpass', peak: .35, destination: consoleOut });
      burst(at + .09, { duration: .02, frequency: 1800, q: 3, peak: .55, destination: consoleOut });
      tone(at + .09, { frequency: 130, to: 80, duration: .08, peak: .25, destination: consoleOut });
    },
    eject(at) {
      burst(at, { duration: .015, frequency: 2400, q: 3, peak: .45, destination: consoleOut });
      tone(at + .01, { frequency: 900, to: 280, duration: .07, peak: .08, type: 'triangle', destination: consoleOut });
    },
    // A CRT wakes with a low thump and a decaying degauss buzz before the hum settles.
    crtOn(at) {
      tone(at, { frequency: 58, to: 40, duration: .3, peak: .4, destination: tvOut });
      tone(at + .02, { frequency: 50, duration: 1.1, peak: .12, type: 'sawtooth', destination: tvOut, attack: .05 });
      burst(at, { duration: .5, frequency: 240, q: .8, peak: .12, destination: tvOut });
    },
    click(at) { burst(at, { duration: .02, frequency: 1600, q: 4, peak: .3 }); }
  };

  document.addEventListener('visibilitychange', () => {
    hidden = document.hidden;
    if (!ctx) return;
    applyLevels();
    if (hidden) setTimeout(() => { if (hidden) ctx.suspend().catch(() => {}); }, 300);
    else if (enabled) ctx.resume().catch(() => {});
  });

  return {
    get enabled() { return enabled; },
    // Browsers only allow audio after a user gesture; call this from one.
    unlock() { if (ready()) applyLevels(); },
    setEnabled(value) {
      enabled = Boolean(value); writeSoundPreference(enabled);
      // Before the first gesture there is no context yet; unlock() creates it.
      if (enabled && ctx) ready();
      applyLevels();
    },
    setVolumes(game, room) {
      gameLevel = game;
      roomLevel = room;
      applyLevels();
    },
    setWeather(value) { weather = value; applyLevels(); },
    setTvOn(value) { tvOn = Boolean(value); applyLevels(); },
    setGameActive(value) { gameActive = Boolean(value); applyLevels(); },
    cue(kind) { if (ready() && cues[kind]) cues[kind](ctx.currentTime + .01); },
    beep(kind) {
      if (!ready()) return;
      (BEEPS[kind] || [330]).forEach((frequency, i) => {
        tone(ctx.currentTime + i * .075, { frequency, duration: .11, peak: .035, destination: gameBus, type: ['shoot', 'hit'].includes(kind) ? 'square' : 'triangle', attack: .009 });
      });
    },
    updateListener(camera) {
      if (!ctx || ctx.state !== 'running') return;
      const listener = ctx.listener, e = camera.matrixWorld.elements;
      const position = camera.position, at = ctx.currentTime;
      if (listener.positionX) {
        listener.positionX.setTargetAtTime(position.x, at, .05); listener.positionY.setTargetAtTime(position.y, at, .05); listener.positionZ.setTargetAtTime(position.z, at, .05);
        listener.forwardX.setTargetAtTime(-e[8], at, .05); listener.forwardY.setTargetAtTime(-e[9], at, .05); listener.forwardZ.setTargetAtTime(-e[10], at, .05);
        listener.upX.setTargetAtTime(e[4], at, .05); listener.upY.setTargetAtTime(e[5], at, .05); listener.upZ.setTargetAtTime(e[6], at, .05);
      } else {
        listener.setPosition(position.x, position.y, position.z);
        listener.setOrientation(-e[8], -e[9], -e[10], e[4], e[5], e[6]);
      }
    },
    dispose() { clearInterval(scheduler); ctx?.close(); }
  };
}
