import { COLLECTION, COLLECTION_BY_ID } from './library/collection.js';

export const GAME_IDS = COLLECTION.filter(entry => entry.playableId != null).map(entry => entry.id);
const insertable = (entry, imported) => entry?.playableId != null || (Boolean(entry?.gameCode) && imported === true);

export function transition(state, action) {
  switch (action.type) {
    case 'RESTORE': return state.phase==='room' && insertable(COLLECTION_BY_ID[action.id],action.imported) ? {phase:'parked',id:action.id}:state;
    case 'REBOOT': return state.phase==='paused'?{phase:'booting',id:state.id}:state;
    case 'POWER': return state.phase==='parked'?{phase:'booting',id:state.id}:state;
    case 'PICK': return state.phase === 'room' && Object.hasOwn(COLLECTION_BY_ID, action.id) ? { phase: 'holding', id: action.id } : state;
    case 'RETURN': return state.phase === 'holding' ? { phase: 'returning', id: state.id } : state;
    // A box with a cartridge code goes in only once the visitor's own dump is imported.
    case 'INSERT': return state.phase === 'holding' && insertable(COLLECTION_BY_ID[state.id], action.imported) ? { phase: 'inserting', id: state.id } : state;
    case 'INSERTED': return state.phase === 'inserting' ? { phase: 'booting', id: state.id } : state;
    case 'BOOTED': return state.phase === 'booting' ? { phase: 'ready', id: state.id } : state;
    case 'BOOT_FAILED': return state.phase === 'booting' ? { phase: 'ejecting', id: state.id } : state;
    case 'START': return ['ready', 'paused'].includes(state.phase) ? { phase: 'playing', id: state.id } : state;
    case 'PAUSE': return state.phase === 'playing' ? { phase: 'paused', id: state.id } : state;
    case 'EJECT': return ['parked','ready', 'playing', 'paused'].includes(state.phase) ? { phase: 'ejecting', id: state.id } : state;
    case 'HOME': return ['returning', 'ejecting'].includes(state.phase) ? { phase: 'room', id: null } : state;
    default: return state;
  }
}
