import { t } from '../i18n/index.js';
// Raw GBA EEPROM, SRAM and flash. A .sav file carries no reliable ROM identity.
// mGBA can append 16 bytes of clock data to a 128 KiB flash save.
// Compare the flash capacity, but keep every byte for import and rollback.
const capacity = (size) => (size === 131072 + 16 ? 131072 : size);

export function validateBattery(size, expected = 0) {
  if (![512, 8192, 32768, 65536, 131072].includes(capacity(size)))
    throw new Error(t('battery.invalid'));
  if (expected && capacity(expected) !== capacity(size))
    throw new Error(t('battery.expected', expected));
}

function read(fs, path) {
  return fs.analyzePath(path).exists ? fs.readFile(path) : null;
}

export function batteryInfo(fs, path, id) {
  return { id, size: read(fs, path)?.length || 0, backup: read(fs, path + '.bak') };
}

// Run only after unloading the cartridge. The core flushes its final writes on quit.
// Persist a recovery point before replacing the live file. A restore also backs up
// the replaced version, so one more restore can undo it.
export async function replaceBattery(core, path, id, replacement) {
  if (replacement.id !== id) throw new Error(t('battery.changed'));
  const fs = core.FS,
    previous = read(fs, path);
  validateBattery(replacement.bytes.length, previous?.length);
  try {
    if (previous?.length) {
      fs.writeFile(path + '.bak', previous);
      await core.FSSync();
    }
    fs.writeFile(path, replacement.bytes);
    await core.FSSync();
  } catch (error) {
    if (previous) fs.writeFile(path, previous);
    else if (fs.analyzePath(path).exists) fs.unlink(path);
    try {
      await core.FSSync();
    } catch {
      throw new Error(t('battery.storage'), { cause: error });
    }
    throw new Error(t('battery.reverted'), { cause: error });
  }
}
