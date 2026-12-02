import { describe, expect, it } from 'vitest';
import {
  type Booking,
  type Minutes,
  MAX_BOOKING_DURATION,
  checkAvailability,
  fmt,
  inputValueToMinutes,
  minutesToInputValue,
} from './availability';

const NOW: Minutes = 540; // 09:00
const BASE_BOOKINGS: Booking[] = [
  { start: 600, end: 660, label: 'CS-301 Data Structures Lecture' }, // 10:00 - 11:00
];

const cloneBookings = (b: Booking[]): Booking[] =>
  b.map((x) => ({ ...x }));

describe('checkAvailability — AC1: reject invalid time range (start >= end)', () => {
  it('rejects start === end', () => {
    const v = checkAvailability(660, 660, NOW, false, BASE_BOOKINGS);
    expect(v.status).toBe('unavailable');
    if (v.status === 'unavailable') {
      expect(v.reason).toContain('AC1');
      expect(v.message).toBe('End time must be after start time.');
    }
  });

  it('rejects start > end', () => {
    const v = checkAvailability(700, 660, NOW, false, BASE_BOOKINGS);
    expect(v.status).toBe('unavailable');
    if (v.status === 'unavailable') {
      expect(v.reason).toContain('AC1');
    }
  });

  it('returns pending for NaN start or end', () => {
    const v = checkAvailability(NaN, 660, NOW, false, BASE_BOOKINGS);
    expect(v.status).toBe('pending');
  });
});

describe('checkAvailability — AC2: reject past start time', () => {
  it('rejects start equal to now', () => {
    const v = checkAvailability(NOW, 600, NOW, false, BASE_BOOKINGS);
    expect(v.status).toBe('unavailable');
    if (v.status === 'unavailable') {
      expect(v.reason).toContain('AC2');
    }
  });

  it('rejects start before now', () => {
    const v = checkAvailability(480, 540, NOW, false, BASE_BOOKINGS);
    expect(v.status).toBe('unavailable');
    if (v.status === 'unavailable') {
      expect(v.reason).toContain('AC2');
    }
  });

  it('accepts start strictly after now (no other violations)', () => {
    const v = checkAvailability(720, 780, NOW, false, BASE_BOOKINGS);
    expect(v.status).toBe('available');
  });
});

describe('checkAvailability — AC3: reject duration > 120 minutes', () => {
  it('rejects duration of 121 min with actionable guidance and preserves bookings', () => {
    const bookings = cloneBookings(BASE_BOOKINGS);
    const snapshot = cloneBookings(BASE_BOOKINGS);

    const v = checkAvailability(700, 821, NOW, false, bookings);
    expect(v.status).toBe('unavailable');
    if (v.status === 'unavailable') {
      expect(v.reason).toContain('AC3');
      expect(v.message).toContain('121 min');
      expect(v.message).toContain('1 min over the 120-minute limit');
      expect(v.message).toContain('01:40 PM');
      expect(v.details.some((d) => d.includes('Allowed range: 1 to 120 min'))).toBe(true);
    }

    expect(bookings).toEqual(snapshot);
  });

  it('accepts duration of exactly 120 min', () => {
    const v = checkAvailability(720, 720 + MAX_BOOKING_DURATION, NOW, false, BASE_BOOKINGS);
    expect(v.status).toBe('available');
  });
});

describe('checkAvailability — AC4: reject blocked room', () => {
  it('rejects when blocked is true (even with valid times)', () => {
    const v = checkAvailability(720, 780, NOW, true, BASE_BOOKINGS);
    expect(v.status).toBe('unavailable');
    if (v.status === 'unavailable') {
      expect(v.reason).toContain('AC4');
      expect(v.message).toContain('blocked');
    }
  });

  it('passes when blocked is false', () => {
    const v = checkAvailability(720, 780, NOW, false, BASE_BOOKINGS);
    expect(v.status).toBe('available');
  });
});

describe('checkAvailability — AC5: reject strict overlaps', () => {
  it('rejects request fully inside existing booking', () => {
    const v = checkAvailability(610, 650, NOW, false, BASE_BOOKINGS);
    expect(v.status).toBe('unavailable');
    if (v.status === 'unavailable') {
      expect(v.reason).toContain('AC5');
      expect(v.message).toContain('CS-301');
    }
  });

  it('rejects partial overlap at the start', () => {
    const v = checkAvailability(570, 610, NOW, false, BASE_BOOKINGS);
    expect(v.status).toBe('unavailable');
    if (v.status === 'unavailable') {
      expect(v.reason).toContain('AC5');
    }
  });

  it('rejects partial overlap at the end', () => {
    const v = checkAvailability(650, 700, NOW, false, BASE_BOOKINGS);
    expect(v.status).toBe('unavailable');
    if (v.status === 'unavailable') {
      expect(v.reason).toContain('AC5');
    }
  });
});

describe('checkAvailability — AC6: allow touching endpoints (boundary touch)', () => {
  it('allows request ending exactly where a booking starts', () => {
    const v = checkAvailability(570, 600, NOW, false, BASE_BOOKINGS);
    expect(v.status).toBe('available');
    if (v.status === 'available') {
      expect(v.details.some((d) => d.includes('Adjacent'))).toBe(true);
    }
  });

  it('allows request starting exactly where a booking ends', () => {
    const v = checkAvailability(660, 720, NOW, false, BASE_BOOKINGS);
    expect(v.status).toBe('available');
    if (v.status === 'available') {
      expect(v.details.some((d) => d.includes('Adjacent'))).toBe(true);
    }
  });

  it('returns available for a free slot with no adjacency', () => {
    const v = checkAvailability(720, 780, NOW, false, BASE_BOOKINGS);
    expect(v.status).toBe('available');
    if (v.status === 'available') {
      expect(v.details.some((d) => d.includes('Adjacent'))).toBe(false);
      expect(v.message).toContain('available');
    }
  });
});

describe('checkAvailability — fixture immutability (AC5/AC6 guard)', () => {
  it('does not mutate the bookings array passed in', () => {
    const bookings = cloneBookings(BASE_BOOKINGS);
    const snapshot = cloneBookings(BASE_BOOKINGS);
    checkAvailability(610, 650, NOW, false, bookings);
    expect(bookings).toEqual(snapshot);
    expect(bookings.length).toBe(snapshot.length);
  });

  it('does not mutate bookings on an available verdict', () => {
    const bookings = cloneBookings(BASE_BOOKINGS);
    const snapshot = cloneBookings(BASE_BOOKINGS);
    checkAvailability(720, 780, NOW, false, bookings);
    expect(bookings).toEqual(snapshot);
  });
});

describe('checkAvailability — UI feedback retained', () => {
  it('available verdict includes current time, duration, blocked flag, booking count', () => {
    const v = checkAvailability(720, 780, NOW, false, BASE_BOOKINGS);
    expect(v.status).toBe('available');
    if (v.status === 'available') {
      expect(v.details.some((d) => d.includes('Current time:'))).toBe(true);
      expect(v.details.some((d) => d.includes('Duration: 60 min'))).toBe(true);
      expect(v.details.some((d) => d.includes('Room blocked: No'))).toBe(true);
      expect(v.details.some((d) => d.includes('Existing bookings checked: 1'))).toBe(true);
    }
  });

  it('unavailable verdict includes a reason tag and details', () => {
    const v = checkAvailability(610, 650, NOW, false, BASE_BOOKINGS);
    expect(v.status).toBe('unavailable');
    if (v.status === 'unavailable') {
      expect(v.reason).toBeTruthy();
      expect(v.details.length).toBeGreaterThan(0);
    }
  });

  it('pending verdict has empty details and a guiding message', () => {
    const v = checkAvailability(NaN, NaN, NOW, false, BASE_BOOKINGS);
    expect(v.status).toBe('pending');
    if (v.status === 'pending') {
      expect(v.details).toEqual([]);
      expect(v.message).toContain('Enter');
    }
  });
});

describe('fmt', () => {
  it('formats midnight as 12:00 AM', () => {
    expect(fmt(0)).toBe('12:00 AM');
  });

  it('formats noon as 12:00 PM', () => {
    expect(fmt(720)).toBe('12:00 PM');
  });

  it('formats 09:30 as 09:30 AM', () => {
    expect(fmt(570)).toBe('09:30 AM');
  });
});

describe('input value converters', () => {
  it('round-trips minutes through input value and back', () => {
    const m: Minutes = 660;
    expect(inputValueToMinutes(minutesToInputValue(m))).toBe(m);
  });

  it('returns null for empty input', () => {
    expect(inputValueToMinutes('')).toBeNull();
  });

  it('returns null for malformed input', () => {
    expect(inputValueToMinutes('ab:cd')).toBeNull();
  });
});

describe('inputValueToMinutes — hardened rejection', () => {
  it('rejects an hour above 23', () => {
    expect(inputValueToMinutes('25:00')).toBeNull();
    expect(inputValueToMinutes('24:30')).toBeNull();
  });

  it('rejects minutes above 59', () => {
    expect(inputValueToMinutes('10:60')).toBeNull();
    expect(inputValueToMinutes('10:99')).toBeNull();
  });

  it('rejects negative time strings', () => {
    expect(inputValueToMinutes('-01:00')).toBeNull();
  });

  it('rejects extra colons and wrong segment counts', () => {
    expect(inputValueToMinutes('10:30:45')).toBeNull();
    expect(inputValueToMinutes('1030')).toBeNull();
    expect(inputValueToMinutes('10:3')).toBeNull();
  });

  it('rejects non-numeric segments', () => {
    expect(inputValueToMinutes('1a:30')).toBeNull();
    expect(inputValueToMinutes('10:3b')).toBeNull();
  });

  it('accepts boundary values 00:00 and 23:59', () => {
    expect(inputValueToMinutes('00:00')).toBe(0);
    expect(inputValueToMinutes('23:59')).toBe(23 * 60 + 59);
  });
});

describe('checkAvailability — non-finite and negative minute inputs', () => {
  it('returns pending for Infinity start', () => {
    expect(checkAvailability(Infinity, 780, NOW, false, BASE_BOOKINGS).status).toBe('pending');
  });

  it('returns pending for -Infinity end', () => {
    expect(checkAvailability(720, -Infinity, NOW, false, BASE_BOOKINGS).status).toBe('pending');
  });

  it('returns pending for negative start minutes', () => {
    expect(checkAvailability(-60, 780, NOW, false, BASE_BOOKINGS).status).toBe('pending');
  });

  it('returns pending for negative end minutes', () => {
    expect(checkAvailability(720, -30, NOW, false, BASE_BOOKINGS).status).toBe('pending');
  });

  it('returns pending for NaN inputs (previous behavior preserved)', () => {
    expect(checkAvailability(NaN, 780, NOW, false, BASE_BOOKINGS).status).toBe('pending');
  });

  it('pending verdict for non-finite inputs has empty details and guiding message', () => {
    const v = checkAvailability(Infinity, Infinity, NOW, false, BASE_BOOKINGS);
    expect(v.status).toBe('pending');
    if (v.status === 'pending') {
      expect(v.details).toEqual([]);
      expect(v.message).toContain('Enter');
    }
  });
});
