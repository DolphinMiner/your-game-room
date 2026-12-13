import { t } from '../i18n/index.js';
import {batteryInfo,replaceBattery} from './battery.js'

const GBA_BUTTONS = new Set(['A', 'B', 'L', 'R', 'START', 'SELECT', 'UP', 'DOWN', 'LEFT', 'RIGHT'])

export async function createGbaRuntime({ onError = () => {}, onSaveStatus = () => {}, soundEnabled = false, gameVolume = 0.7 } = {}) {
  if (!globalThis.crossOriginIsolated || typeof SharedArrayBuffer === 'undefined') {
    throw new Error(t('gba-runtime.isolation'))
  }

  let status = 'empty'
  let canvas = null, host = null, core = null

  // This build of mGBA can crash when loadGame reuses an unloaded core.
  // Each power cycle owns a fresh same-origin document with its own workers.
  // Its framebuffer stays in the main document for both CRT and direct play.
  async function powerUp() {
    const frame = document.createElement('iframe')
    frame.tabIndex = -1
    frame.setAttribute('aria-hidden', 'true')
    frame.style.cssText = 'position:fixed;inset:0;width:1px;height:1px;opacity:0;pointer-events:none;border:0'
    host = frame
    const createCore = await new Promise((resolve, reject) => {
      const fail = () => reject(new Error(t('gba-runtime.load')))
      const timeout = setTimeout(fail, 15000)
      frame.onload = () => {
        clearTimeout(timeout)
        const init = frame.contentWindow?.createCore
        if (init) resolve(init)
        else fail()
      }
      frame.src = '/emulator/host.html'
      document.body.append(frame)
    })
    canvas = document.createElement('canvas')
    canvas.width = 240
    canvas.height = 160
    const getContext = canvas.getContext.bind(canvas)
    canvas.getContext = (kind, attributes) => getContext(kind, kind.startsWith('webgl')
      ? { ...attributes, preserveDrawingBuffer: true } : attributes)
    core = await createCore({ canvas, onAbort: reason => {
      if (host !== frame) return
      status = 'error'
      const error = new Error(t('gba-runtime.abort', reason))
      error.fatal = true
      onError(error)
    } })
    await core.FSInit()
    core.toggleInput(false)
    core.setCoreSettings({ rewindEnable: false, autoSaveStateEnable: false, restoreAutoSaveStateOnLoad: false })
  }

  function powerDown() {
    const frame = host
    host = core = canvas = null
    frame?.remove()
  }

  let romPath = null
  let savePath = null
  let romId = null
  let loaded = false
  let saveTimer = null
  let lifecycle = Promise.resolve()
  let saving = Promise.resolve()
  const held = new Map()

  function serialize(operation) {
    const result = lifecycle.catch(() => {}).then(operation)
    lifecycle = result
    return result
  }

  function releaseAll() {
    for (const [button, press] of held) {
      clearTimeout(press.timer)
      core.buttonUnpress(button)
    }
    held.clear()
  }

  function applySound() {
    if (!loaded) return
    core.setVolume(soundEnabled ? gameVolume : 0)
    if (soundEnabled) {
      core.SDL2?.audioContext?.resume().catch(error => onError(new Error(t('gba-runtime.audio', error.message))))
    }
    if (soundEnabled && status === 'running') {
      core.resumeAudio()
    } else {
      core.pauseAudio()
    }
  }

  function exportSave() {
    if (!savePath || !core.FS.analyzePath(savePath).exists) throw new Error(t('gba-runtime.none'))
    const bytes = core.FS.readFile(savePath)
    if (!bytes.length) throw new Error(t('gba-runtime.empty'))
    return bytes.slice()
  }

  function flushSave() {
    clearTimeout(saveTimer)
    saveTimer = null
    const result = saving.catch(() => {}).then(async () => {
      if (!savePath || !core.FS.analyzePath(savePath).exists) return false
      if (!core.FS.readFile(savePath).length) return false
      try {
        await core.FSSync()
      } catch (cause) {
        const error = new Error(t('gba-runtime.write'), { cause })
        onSaveStatus({ status: 'error', error, romId })
        throw error
      }
      onSaveStatus({ status: 'saved', romId })
      return true
    })
    saving = result
    return result
  }

  function scheduleSave() {
    clearTimeout(saveTimer)
    saveTimer = setTimeout(() => { flushSave().catch(() => {}) }, 400)
  }

  function pauseCore() {
    releaseAll()
    if (loaded) core.pauseGame()
    core?.pauseAudio()
    if (loaded && status !== 'error') status = 'paused'
  }

  async function stopCore() {
    pauseCore()
    if (loaded) {
      core.addCoreCallbacks({ saveDataUpdatedCallback: null, coreCrashedCallback: null })
      // Unloading flushes the core's remaining battery writes into its virtual file.
      core.quitGame()
      loaded = false
    }
    status = 'stopped'
    if (romPath && core.FS.analyzePath(romPath).exists) core.FS.unlink(romPath)
    romPath = null
    await flushSave()
    // A later load must not flush this file under the next cartridge's name.
    savePath = null
    romId = null
    powerDown()
  }

  async function initializeFirstFrame(previousAudio) {
    // mGBA creates its CPU thread/audio inside the first run-loop iteration.
    // Pausing before it runs leaves no thread for quitGame() to clean up.
    core.setMainLoopTiming(0, 16)
    core.resumeGame()
    await new Promise((resolve, reject) => {
      let poll
      const timeout = setTimeout(() => {
        clearTimeout(poll)
        reject(new Error(t('gba-runtime.timeout')))
      }, 10000)
      const check = () => {
        if (core.SDL2?.audio && core.SDL2.audio !== previousAudio) {
          clearTimeout(timeout)
          resolve()
        } else {
          poll = setTimeout(check, 16)
        }
      }
      poll = setTimeout(check, 16)
    })
  }

  return {
    get canvas() { return canvas },
    get status() { return status },
    get romId() { return romId },
    battery() { return savePath && loaded ? batteryInfo(core.FS,savePath,romId) : null },
    loadROM(bytes, replacement) {
      if (!(bytes instanceof Uint8Array) || bytes.length < 0xc0 || bytes.length > 32 * 1024 * 1024 || bytes[0xb2] !== 0x96) {
        return Promise.reject(new Error(t('gba-runtime.file')))
      }
      const rom = bytes.slice()
      return serialize(async () => {
        await stopCore()
        status = 'loading'
        try { await powerUp() }
        catch (error) { powerDown(); status = 'error'; throw error }
        const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', rom))
        romId = Array.from(hash, byte => byte.toString(16).padStart(2, '0')).join('')
        romPath = `/tmp/after-school-${romId}.gba`
        savePath = `/data/saves/after-school-${romId}.sav`
        core.FS.writeFile(romPath, rom)
        try {
          if (replacement) await replaceBattery(core,savePath,romId,replacement)
          const previousAudio = core.SDL2?.audio
          if (!core.loadGame(romPath, savePath)) throw new Error(t('gba-runtime.read'))
          loaded = true
          core.setVolume(0)
          core.toggleInput(false)
          await initializeFirstFrame(previousAudio)
          pauseCore()
          core.setMainLoopTiming(1, 1)
          const currentHost = host
          core.addCoreCallbacks({
            saveDataUpdatedCallback: scheduleSave,
            coreCrashedCallback: () => {
              status = 'error'
              // This callback is proxied synchronously from the CPU thread.
              setTimeout(() => {
                if (currentHost !== host) return
                pauseCore()
                status = 'error'
                const error = new Error(t('gba-runtime.stopped'))
                error.fatal = true
                onError(error)
              }, 0)
            },
          })
          applySound()
          return { romId, hasSave: core.FS.analyzePath(savePath).exists && core.FS.readFile(savePath).length > 0 }
        } catch (error) {
          await stopCore().catch(() => {})
          status = 'error'
          throw error
        }
      })
    },
    press(button) {
      if (!GBA_BUTTONS.has(button)) throw new Error(t('gba-runtime.button', button))
      if (status !== 'running') return
      const previous = held.get(button)
      if (previous) {
        if (previous.timer) { clearTimeout(previous.timer); previous.timer = null; previous.at = performance.now() }
        return
      }
      held.set(button, {at:performance.now(),timer:null})
      core.buttonPress(button)
    },
    release(button) {
      if (!GBA_BUTTONS.has(button)) throw new Error(t('gba-runtime.button', button))
      const press = held.get(button)
      if (!press || press.timer) return
      // A tap can start and end between two emulator polls. Hold it across a frame.
      const release = () => { held.delete(button); core.buttonUnpress(button) }
      const remaining = 48 - (performance.now() - press.at)
      if (remaining > 0) press.timer = setTimeout(release, remaining)
      else release()
    },
    pause() {
      pauseCore()
      flushSave().catch(() => {})
    },
    resume() {
      if (status === 'running') return true
      if (!loaded || status !== 'paused') return false
      status = 'running'
      core.resumeGame()
      applySound()
      return true
    },
    stop() {
      pauseCore()
      status = 'stopping'
      return serialize(stopCore)
    },
    setSoundEnabled(enabled, volume = gameVolume) {
      gameVolume = volume
      soundEnabled = Boolean(enabled)
      applySound()
    },
    flushSave,
    exportSave,
  }
}
