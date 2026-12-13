export const STORAGE_KEY = 'tiny-call-sheet:v1';
export const SHARE_HASH_PREFIX = '#s=';

/**
 * Create a fresh, empty call sheet object.
 */
export function createEmptySheet() {
  return {
    title: '',
    date: '',
    location: '',
    generalCall: '',
    scenes: [],
    cast: [],
  };
}

/**
 * Create a realistic sample call sheet so first-time visitors see how it works immediately.
 */
export function createSampleSheet() {
  return {
    title: 'Pauly Jr. Productions — Kochi Schedule (Day 1)',
    date: '2026-12-18',
    location: 'Fort Kochi Jetty & Mattancherry Spice Market, Kochi',
    generalCall: '06:00',
    scenes: [
      { id: 'sc-1', number: '4A', description: 'EXT. FORT KOCHI JETTY - Arjun waits at the ferry terminal', time: '07:00' },
      { id: 'sc-2', number: '7', description: 'INT. MATTANCHERRY TEA STALL - Arjun & Raghu review the old ledger', time: '09:30' },
      { id: 'sc-3', number: '11B', description: 'EXT. JEW TOWN LANE - Walk-and-talk with Meera before the rain', time: '12:15' },
      { id: 'sc-4', number: '15', description: 'INT. HARBOUR GODOWN - Tense confrontation over the cargo manifest', time: '15:30' },
    ],
    cast: [
      { id: 'ca-1', name: 'Nivin Pauly', character: 'Arjun Menon', callTime: '06:30' },
      { id: 'ca-2', name: 'Grace Antony', character: 'Meera Nair', callTime: '11:15' },
      { id: 'ca-3', name: 'Soubin Shahir', character: 'Raghu', callTime: '08:30' },
    ],
  };
}

export function generateId(prefix = 'item') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Convert "HH:MM" into minutes since midnight for reliable chronological sorting.
 * Missing or invalid times sort to the end (Infinity).
 */
export function timeToMinutes(timeStr) {
  if (typeof timeStr !== 'string') return Number.POSITIVE_INFINITY;
  const match = /^(\d{1,2}):(\d{2})$/.exec(timeStr.trim());
  if (!match) return Number.POSITIVE_INFINITY;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    return Number.POSITIVE_INFINITY;
  }
  return hours * 60 + minutes;
}

/**
 * Format "HH:MM" into a compact 12-hour label like "7:30 AM".
 */
export function formatTime(timeStr) {
  const total = timeToMinutes(timeStr);
  if (!Number.isFinite(total)) return 'TBD';
  const hours24 = Math.floor(total / 60);
  const mins = String(total % 60).padStart(2, '0');
  const period = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 || 12;
  return `${hours12}:${mins} ${period}`;
}

/**
 * Format "YYYY-MM-DD" into a readable production date like "Fri, Dec 18, 2026".
 */
export function formatDate(dateStr) {
  if (typeof dateStr !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr.trim())) {
    return dateStr ? String(dateStr) : 'Date TBD';
  }
  const [year, month, day] = dateStr.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

/**
 * Normalize raw/untrusted input into a safe call sheet shape.
 */
export function normalizeSheet(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const scenes = Array.isArray(source.scenes)
    ? source.scenes.map((scene, idx) => ({
        id: typeof scene?.id === 'string' && scene.id ? scene.id : `sc-${idx + 1}`,
        number: String(scene?.number ?? '').trim(),
        description: String(scene?.description ?? '').trim(),
        time: String(scene?.time ?? '').trim(),
      }))
    : [];

  const cast = Array.isArray(source.cast)
    ? source.cast.map((member, idx) => ({
        id: typeof member?.id === 'string' && member.id ? member.id : `ca-${idx + 1}`,
        name: String(member?.name ?? '').trim(),
        character: String(member?.character ?? '').trim(),
        callTime: String(member?.callTime ?? '').trim(),
      }))
    : [];

  return {
    title: String(source.title ?? '').trim(),
    date: String(source.date ?? '').trim(),
    location: String(source.location ?? '').trim(),
    generalCall: String(source.generalCall ?? '').trim(),
    scenes,
    cast,
  };
}

/**
 * Return scenes sorted chronologically by time, then naturally by scene number.
 */
export function getSortedScenes(scenes) {
  return [...scenes].sort((a, b) => {
    const diff = timeToMinutes(a.time) - timeToMinutes(b.time);
    if (diff !== 0) return diff;
    return a.number.localeCompare(b.number, undefined, { numeric: true, sensitivity: 'base' });
  });
}

/**
 * Return cast sorted chronologically by call time, then alphabetically by name.
 */
export function getSortedCast(cast) {
  return [...cast].sort((a, b) => {
    const diff = timeToMinutes(a.callTime) - timeToMinutes(b.callTime);
    if (diff !== 0) return diff;
    return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
  });
}

/**
 * Build a unified chronological timeline combining General Call, Cast Calls, and Scenes.
 * Ties at the same minute order as: General Call -> Cast Call -> Scene.
 */
export function buildTimeline(sheet) {
  const events = [];

  if (sheet.generalCall) {
    events.push({
      id: 'general-call',
      kind: 'general',
      time: sheet.generalCall,
      minutes: timeToMinutes(sheet.generalCall),
      badge: 'General Call',
      title: 'Crew & Basecamp Call',
      subtitle: sheet.location || 'Location TBD',
      orderRank: 0,
    });
  }

  for (const member of sheet.cast) {
    if (!member.name && !member.character && !member.callTime) continue;
    events.push({
      id: member.id,
      kind: 'cast',
      time: member.callTime,
      minutes: timeToMinutes(member.callTime),
      badge: 'Cast Call',
      title: member.name || 'Unnamed Cast',
      subtitle: member.character ? `as ${member.character}` : 'Role TBD',
      orderRank: 1,
    });
  }

  for (const scene of sheet.scenes) {
    if (!scene.number && !scene.description && !scene.time) continue;
    events.push({
      id: scene.id,
      kind: 'scene',
      time: scene.time,
      minutes: timeToMinutes(scene.time),
      badge: scene.number ? `Scene ${scene.number}` : 'Scene',
      title: scene.description || 'Scene description TBD',
      subtitle: '',
      orderRank: 2,
    });
  }

  return events.sort((a, b) => {
    if (a.minutes !== b.minutes) return a.minutes - b.minutes;
    if (a.orderRank !== b.orderRank) return a.orderRank - b.orderRank;
    return a.title.localeCompare(b.title, undefined, { numeric: true, sensitivity: 'base' });
  });
}

function bytesToBase64Url(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64 =
    typeof btoa === 'function'
      ? btoa(binary)
      : Buffer.from(bytes).toString('base64');
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(token) {
  const padded = token.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((token.length + 3) % 4);
  if (typeof atob === 'function') {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }
  return new Uint8Array(Buffer.from(padded, 'base64'));
}

/**
 * Encode a call sheet into a compact URL-safe token (using short keys to keep share links short).
 */
export function encodeSheetToToken(sheet) {
  const normalized = normalizeSheet(sheet);
  const compact = {
    t: normalized.title,
    d: normalized.date,
    l: normalized.location,
    g: normalized.generalCall,
    s: normalized.scenes.map((sc) => [sc.number, sc.description, sc.time]),
    c: normalized.cast.map((ca) => [ca.name, ca.character, ca.callTime]),
  };
  const json = JSON.stringify(compact);
  const bytes = new TextEncoder().encode(json);
  return bytesToBase64Url(bytes);
}

/**
 * Decode a URL-safe token back into a normalized call sheet, or return null if invalid.
 */
export function decodeSheetFromToken(token) {
  if (typeof token !== 'string' || !token.trim()) return null;
  try {
    const bytes = base64UrlToBytes(token.trim());
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json);
    if (!parsed || typeof parsed !== 'object') return null;

    // Support both compact array format and plain object format
    if ('t' in parsed || 's' in parsed || 'c' in parsed) {
      return normalizeSheet({
        title: parsed.t ?? '',
        date: parsed.d ?? '',
        location: parsed.l ?? '',
        generalCall: parsed.g ?? '',
        scenes: Array.isArray(parsed.s)
          ? parsed.s.map((row, idx) => ({
              id: `sc-${idx + 1}`,
              number: row?.[0] ?? '',
              description: row?.[1] ?? '',
              time: row?.[2] ?? '',
            }))
          : [],
        cast: Array.isArray(parsed.c)
          ? parsed.c.map((row, idx) => ({
              id: `ca-${idx + 1}`,
              name: row?.[0] ?? '',
              character: row?.[1] ?? '',
              callTime: row?.[2] ?? '',
            }))
          : [],
      });
    }

    return normalizeSheet(parsed);
  } catch {
    return null;
  }
}

export function buildShareUrl(sheet, baseHref) {
  const url = new URL(baseHref);
  url.hash = `${SHARE_HASH_PREFIX}${encodeSheetToToken(sheet)}`;
  return url.toString();
}

export function readTokenFromHash(hash) {
  if (typeof hash !== 'string' || !hash.startsWith(SHARE_HASH_PREFIX)) return null;
  return hash.slice(SHARE_HASH_PREFIX.length) || null;
}
