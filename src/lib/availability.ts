export type Minutes = number;

export interface Booking {
  start: Minutes;
  end: Minutes;
  label: string;
}

export const MAX_BOOKING_DURATION: Minutes = 120;

export type Verdict =
  | { status: 'available'; message: string; details: string[] }
  | {
      status: 'unavailable';
      message: string;
      reason: string;
      details: string[];
    }
  | { status: 'pending'; message: string; details: string[] };

export const fmt = (m: Minutes): string => {
  const h = Math.floor(m / 60);
  const min = m % 60;
  const period = h < 12 ? 'AM' : 'PM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12.toString().padStart(2, '0')}:${min
    .toString()
    .padStart(2, '0')} ${period}`;
};

export const minutesToInputValue = (m: Minutes): string => {
  const h = Math.floor(m / 60);
  const min = m % 60;
  return `${h.toString().padStart(2, '0')}:${min.toString().padStart(2, '0')}`;
};

export const inputValueToMinutes = (v: string): Minutes | null => {
  if (!v) return null;
  const [h, m] = v.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
};

export function checkAvailability(
  start: Minutes,
  end: Minutes,
  now: Minutes,
  blocked: boolean,
  bookings: Booking[]
): Verdict {
  if (Number.isNaN(start) || Number.isNaN(end)) {
    return {
      status: 'pending',
      message: 'Enter a start and end time to check availability.',
      details: [],
    };
  }

  if (start >= end) {
    return {
      status: 'unavailable',
      message: 'End time must be after start time.',
      reason: 'AC1 — Invalid time range',
      details: ['The end time you chose is not later than the start time.'],
    };
  }

  if (start <= now) {
    return {
      status: 'unavailable',
      message: `Start time must be after the current time (${fmt(now)}).`,
      reason: 'AC2 — Start time in the past',
      details: [
        `Requested start: ${fmt(start)}`,
        `Current time: ${fmt(now)}`,
        'Pick a start time that is strictly later than now.',
      ],
    };
  }

  const duration = end - start;
  if (duration > MAX_BOOKING_DURATION) {
    return {
      status: 'unavailable',
      message: `Booking length is ${duration} min. Maximum allowed is ${MAX_BOOKING_DURATION} min.`,
      reason: 'AC3 — Exceeds maximum duration',
      details: [
        `Requested: ${fmt(start)} → ${fmt(end)} (${duration} min)`,
        'Split a longer session into multiple back-to-back bookings.',
      ],
    };
  }

  if (blocked) {
    return {
      status: 'unavailable',
      message: 'This room is currently blocked by the facilities office.',
      reason: 'AC4 — Room blocked',
      details: [
        'Maintenance or an official event has reserved the room for the day.',
        'Contact the campus facilities desk for more information.',
      ],
    };
  }

  const overlap = bookings.find((b) => start < b.end && end > b.start);
  if (overlap) {
    return {
      status: 'unavailable',
      message: `Overlaps with "${overlap.label}" (${fmt(overlap.start)} – ${fmt(
        overlap.end
      )}).`,
      reason: 'AC5 — Time conflict with existing booking',
      details: [
        `Your request: ${fmt(start)} – ${fmt(end)}`,
        `Conflict:     ${fmt(overlap.start)} – ${fmt(overlap.end)}`,
        'Touching boundaries are allowed (e.g. starting at 11:00).',
      ],
    };
  }

  const touches = bookings.find(
    (b) => start === b.end || end === b.start
  );
  const touchNote = touches
    ? ` Adjacent to "${touches.label}" — boundary touch is allowed.`
    : '';

  return {
    status: 'available',
    message: `Room is available ${fmt(start)} – ${fmt(end)} (${duration} min).`,
    details: [
      `Current time: ${fmt(now)}`,
      `Duration: ${duration} min (within ${MAX_BOOKING_DURATION} min limit)`,
      `Room blocked: ${blocked ? 'Yes' : 'No'}`,
      `Existing bookings checked: ${bookings.length}`,
      touchNote.trim(),
    ].filter(Boolean),
  };
}
