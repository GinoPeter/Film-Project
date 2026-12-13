import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildShareUrl,
  buildTimeline,
  createEmptySheet,
  decodeSheetFromToken,
  encodeSheetToToken,
  formatDate,
  formatTime,
  getSortedCast,
  getSortedScenes,
  readTokenFromHash,
  timeToMinutes,
} from '../src/sheet.js';

test('timeToMinutes and formatTime handle valid, edge, and missing times', () => {
  assert.equal(timeToMinutes('00:00'), 0);
  assert.equal(timeToMinutes('13:45'), 825);
  assert.equal(timeToMinutes(''), Number.POSITIVE_INFINITY);
  assert.equal(timeToMinutes('25:99'), Number.POSITIVE_INFINITY);

  assert.equal(formatTime('00:05'), '12:05 AM');
  assert.equal(formatTime('06:30'), '6:30 AM');
  assert.equal(formatTime('12:00'), '12:00 PM');
  assert.equal(formatTime('18:05'), '6:05 PM');
  assert.equal(formatTime(''), 'TBD');
});

test('formatDate formats ISO dates cleanly in UTC', () => {
  assert.equal(formatDate('2026-12-18'), 'Fri, Dec 18, 2026');
  assert.equal(formatDate(''), 'Date TBD');
});

test('getSortedScenes sorts chronologically with natural scene tie-breaking', () => {
  const sorted = getSortedScenes([
    { id: '1', number: '12A', description: 'Late', time: '14:00' },
    { id: '2', number: '10', description: 'Morning B', time: '08:00' },
    { id: '3', number: '2', description: 'Morning A', time: '08:00' },
    { id: '4', number: '99', description: 'Unscheduled', time: '' },
  ]);

  assert.deepEqual(
    sorted.map((s) => s.number),
    ['2', '10', '12A', '99'],
  );
});

test('getSortedCast sorts chronologically by call time', () => {
  const sorted = getSortedCast([
    { id: '1', name: 'Marcus', character: 'Cole', callTime: '09:00' },
    { id: '2', name: 'Elena', character: 'Maya', callTime: '06:45' },
    { id: '3', name: 'Zoe', character: 'Extra', callTime: '' },
  ]);

  assert.deepEqual(
    sorted.map((c) => c.name),
    ['Elena', 'Marcus', 'Zoe'],
  );
});

test('buildTimeline merges general call, cast calls, and scenes in time order', () => {
  const timeline = buildTimeline({
    title: 'Night Shoot',
    date: '2026-12-18',
    location: 'Stage 2',
    generalCall: '07:00',
    scenes: [
      { id: 's1', number: '4', description: 'Opening', time: '07:00' },
      { id: 's2', number: '1', description: 'Early prep', time: '06:30' },
    ],
    cast: [
      { id: 'c1', name: 'Alex', character: 'Lead', callTime: '07:00' },
    ],
  });

  assert.deepEqual(
    timeline.map((item) => [item.kind, item.time]),
    [
      ['scene', '06:30'],
      ['general', '07:00'],
      ['cast', '07:00'],
      ['scene', '07:00'],
    ],
  );
});

test('share URL encoding round-trips Unicode text and rejects invalid tokens', () => {
  const sheet = {
    ...createEmptySheet(),
    title: 'Café Noir — Day 1',
    date: '2026-12-18',
    location: 'Rue Saint-Honoré',
    generalCall: '06:30',
    scenes: [{ id: 's1', number: '1A', description: 'INT. CAFÉ — Rain', time: '07:30' }],
    cast: [{ id: 'c1', name: 'Chloé', character: 'Det. Moreau', callTime: '06:45' }],
  };

  const url = buildShareUrl(sheet, 'https://example.com/call-sheet/');
  const hash = new URL(url).hash;
  const token = readTokenFromHash(hash);
  const decoded = decodeSheetFromToken(token);

  assert.equal(decoded.title, sheet.title);
  assert.equal(decoded.location, sheet.location);
  assert.equal(decoded.scenes[0].description, sheet.scenes[0].description);
  assert.equal(decoded.cast[0].name, sheet.cast[0].name);

  assert.equal(decodeSheetFromToken('not-valid-base64!@#'), null);
  assert.equal(decodeSheetFromToken(''), null);
});
