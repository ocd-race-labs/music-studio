// The bridge to the DJ booth (cabina/, a page of its own on the same site). A song exported here lands in the booth's
// library, with its tempo and key already set, so it can be loaded on a deck and played in a set. The booth keeps its
// library in this browser: the track list in localStorage and the audio in IndexedDB, under its own names.

import { NATURAL_PC } from '../theory';

const LIB_KEY = 'consola-dj-lib-v1';
const DB_NAME = 'consola-dj';
const DB_VERSION = 2;

const CAM_MAJOR = [8, 3, 10, 5, 12, 7, 2, 9, 4, 11, 6, 1];
const CAM_MINOR = [5, 12, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10];
const MINOR_LIKE = new Set(['minor', 'harmonic-minor', 'dorian', 'minor-pentatonic', 'blues']);

/** The song's key on the Camelot wheel DJs mix by: 8A is A minor, 8B is C major. */
export function camelotOf(tonic: string, mode: string): string {
  const letter = tonic[0]?.toUpperCase() as keyof typeof NATURAL_PC;
  if (!(letter in NATURAL_PC)) return '';
  let pc = NATURAL_PC[letter];
  for (const ch of tonic.slice(1)) pc += ch === '#' ? 1 : ch === 'b' ? -1 : 0;
  pc = ((pc % 12) + 12) % 12;
  return MINOR_LIKE.has(mode) ? `${CAM_MINOR[pc]}A` : `${CAM_MAJOR[pc]}B`;
}

export interface CabinaTrack { title: string; artist: string; bpm: number; cam: string; dur: number }

interface LibEntry { id: string; file: string; artist: string; title: string; status: string; bpm: number; cam: string; conf: number; energy: number; dur: number; tags: string; added: number; grid?: { fb: number } }

/** Adds (or replaces) the track in the booth's list. Pure on the stored text, so it is tested without a browser. */
export function withTrack(stored: string | null, id: string, fileName: string, t: CabinaTrack, now: number): string {
  let data: { lib: LibEntry[]; sets: unknown[]; cs: number } = { lib: [], sets: [], cs: 0 };
  try { const d = stored ? JSON.parse(stored) : null; if (d && Array.isArray(d.lib)) data = { lib: d.lib, sets: Array.isArray(d.sets) ? d.sets : [], cs: d.cs ?? 0 }; } catch { /* start a fresh list */ }
  data.lib = data.lib.filter((e) => e.id !== id);
  data.lib.push({ id, file: fileName, artist: t.artist, title: t.title, status: 'ok', bpm: t.bpm, cam: t.cam, conf: 100, energy: 6, dur: t.dur, tags: 'music studio', added: now, grid: { fb: 0 } });
  return JSON.stringify(data);
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, DB_VERSION);
    r.onupgradeneeded = () => { const d = r.result; for (const n of ['pads', 'audio']) if (!d.objectStoreNames.contains(n)) d.createObjectStore(n); };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
    r.onblocked = () => rej(new Error('blocked'));
  });
}

/** Saves the audio and the track so the booth finds them the next time it opens. */
export async function sendToCabina(wav: Blob, fileName: string, t: CabinaTrack): Promise<void> {
  const file = new File([wav], fileName, { type: 'audio/wav' });
  const id = `${file.name}|${file.size}`;
  const db = await openDb();
  await new Promise<void>((res, rej) => {
    const tx = db.transaction('audio', 'readwrite');
    tx.objectStore('audio').put(file, id);
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });
  db.close();
  localStorage.setItem(LIB_KEY, withTrack(localStorage.getItem(LIB_KEY), id, file.name, t, Date.now()));
}
