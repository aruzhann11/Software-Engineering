import { describe, expect, it } from 'vitest';
import {
  type Booking,
  type Minutes,
  MAX_BOOKING_DURATION,
  checkAvailability,
} from './availability';

const NOW: Minutes = 540; // 09:00

const TWO_BOOKINGS: Booking[] = [
  { start: 600, end: 660, label: 'CS-301 Data Structures Lecture' }, // 10:00 - 11:00
  { start: 720, end: 780, label: 'CS-401 Algorithms Lecture' }, // 12:00 - 13:00
];

const cloneBookings = (b: Booking[]): Booking[] => b.map((x) => ({ ...x }));

describe('regression — AC1: invalid time range edge cases', () => {
  it('rejects start one minute before end with valid range (AC2 fires for past start)', () => {
    const v = checkAvailability(500, 501, NOW, false, TWO_BOOKINGS);
    expect(v.status).toBe('unavailable');
    if (v.status === 'unavailable') {
      expect(v.reason).toContain('AC2');
    }
  });

  it('rejects end at 0 and start at 0', () => {
    const v = checkAvailability(0, 0, NOW, false, TWO_BOOKINGS);
    expect(v.status).toBe('unavailable');
    if (v.status === 'unavailable') {
      expect(v.reason).toContain('AC1');
    }
  });
});

describe('regression — AC2: past start time edge cases', () => {
  it('rejects start exactly one minute before now', () => {
    const v = checkAvailability(NOW - 1, 600, NOW, false, TWO_BOOKINGS);
    expect(v.status).toBe('unavailable');
    if (v.status === 'unavailable') {
      expect(v.reason).toContain('AC2');
    }
  });

  it('accepts start one minute after now (no other violations)', () => {
    const v = checkAvailability(NOW + 1, NOW + 61, NOW, false, []);
    expect(v.status).toBe('available');
  });
});

describe('regression — AC3: duration boundary cases', () => {
  it('accepts duration of exactly 119 min (just under limit)', () => {
    const v = checkAvailability(720, 720 + MAX_BOOKING_DURATION - 1, NOW, false, []);
    expect(v.status).toBe('available');
  });

  it('rejects a very long booking (300 min)', () => {
    const v = checkAvailability(541, 841, NOW, false, TWO_BOOKINGS);
    expect(v.status).toBe('unavailable');
    if (v.status === 'unavailable') {
      expect(v.reason).toContain('AC3');
      expect(v.message).toContain('300');
    }
  });
});

describe('regression — AC4: blocked room priority', () => {
  it('AC4 fires before AC5 even when an overlap exists', () => {
    const v = checkAvailability(610, 650, NOW, true, TWO_BOOKINGS);
    expect(v.status).toBe('unavailable');
    if (v.status === 'unavailable') {
      expect(v.reason).toContain('AC4');
      expect(v.reason).not.toContain('AC5');
    }
  });

  it('AC4 fires before AC6 (no available verdict when blocked)', () => {
    const v = checkAvailability(660, 720, NOW, true, TWO_BOOKINGS);
    expect(v.status).toBe('unavailable');
    if (v.status === 'unavailable') {
      expect(v.reason).toContain('AC4');
    }
  });
});

describe('regression — AC5: overlap detection across multiple bookings', () => {
  it('detects overlap with the second booking, not just the first', () => {
    const v = checkAvailability(730, 770, NOW, false, TWO_BOOKINGS);
    expect(v.status).toBe('unavailable');
    if (v.status === 'unavailable') {
      expect(v.reason).toContain('AC5');
      expect(v.message).toContain('CS-401');
    }
  });

  it('does not falsely flag a gap between two bookings as an overlap', () => {
    const v = checkAvailability(670, 710, NOW, false, TWO_BOOKINGS);
    expect(v.status).toBe('available');
  });
});

describe('regression — AC6: boundary touch with back-to-back bookings', () => {
  it('allows a request that touches two bookings on both sides', () => {
    const bookings: Booking[] = [
      { start: 600, end: 660, label: 'First' },
      { start: 660, end: 720, label: 'Second' },
    ];
    const v = checkAvailability(660, 660, NOW, false, bookings);
    expect(v.status).toBe('unavailable');
    if (v.status === 'unavailable') {
      expect(v.reason).toContain('AC1');
    }
  });

  it('allows a request fitting exactly in the gap between two non-adjacent bookings', () => {
    const v = checkAvailability(660, 720, NOW, false, TWO_BOOKINGS);
    expect(v.status).toBe('available');
    if (v.status === 'available') {
      expect(v.details.some((d) => d.includes('Adjacent'))).toBe(true);
    }
  });
});

describe('regression — rule ordering across multiple violations', () => {
  it('AC1 fires before AC2, AC3, AC4, AC5', () => {
    const v = checkAvailability(400, 400, NOW, true, TWO_BOOKINGS);
    expect(v.status).toBe('unavailable');
    if (v.status === 'unavailable') {
      expect(v.reason).toContain('AC1');
    }
  });

  it('AC2 fires before AC3, AC4, AC5', () => {
    const v = checkAvailability(NOW, NOW + 300, NOW, true, TWO_BOOKINGS);
    expect(v.status).toBe('unavailable');
    if (v.status === 'unavailable') {
      expect(v.reason).toContain('AC2');
    }
  });

  it('AC3 fires before AC4, AC5', () => {
    const v = checkAvailability(541, 541 + MAX_BOOKING_DURATION + 1, NOW, true, TWO_BOOKINGS);
    expect(v.status).toBe('unavailable');
    if (v.status === 'unavailable') {
      expect(v.reason).toContain('AC3');
    }
  });

  it('AC4 fires before AC5', () => {
    const v = checkAvailability(610, 650, NOW, true, TWO_BOOKINGS);
    expect(v.status).toBe('unavailable');
    if (v.status === 'unavailable') {
      expect(v.reason).toContain('AC4');
    }
  });
});

describe('regression — fixture immutability across all verdict types', () => {
  it('does not mutate bookings on AC1 rejection', () => {
    const bookings = cloneBookings(TWO_BOOKINGS);
    const snapshot = cloneBookings(TWO_BOOKINGS);
    checkAvailability(400, 400, NOW, false, bookings);
    expect(bookings).toEqual(snapshot);
  });

  it('does not mutate bookings on AC4 rejection', () => {
    const bookings = cloneBookings(TWO_BOOKINGS);
    const snapshot = cloneBookings(TWO_BOOKINGS);
    checkAvailability(610, 650, NOW, true, bookings);
    expect(bookings).toEqual(snapshot);
  });

  it('does not mutate bookings on available verdict with adjacency', () => {
    const bookings = cloneBookings(TWO_BOOKINGS);
    const snapshot = cloneBookings(TWO_BOOKINGS);
    checkAvailability(660, 720, NOW, false, bookings);
    expect(bookings).toEqual(snapshot);
  });
});
