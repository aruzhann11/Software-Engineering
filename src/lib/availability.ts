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

const TIME_INPUT_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

export const inputValueToMinutes = (v: string): Minutes | null => {
  if (!TIME_INPUT_RE.test(v)) return null;
  const [h, m] = v.split(':').map(Number);
  return h * 60 + m;
};

const isValidMinutes = (m: Minutes): boolean =>
  Number.isFinite(m) && m >= 0;

export interface RuleContext {
  start: Minutes;
  end: Minutes;
  now: Minutes;
  blocked: boolean;
  bookings: Booking[];
}

export interface AvailabilityRule {
  id: string;
  validate(ctx: RuleContext): Verdict | null;
}

const pendingIfMissingTimes: AvailabilityRule = {
  id: 'pending-missing-times',
  validate: ({ start, end }) => {
    if (isValidMinutes(start) && isValidMinutes(end)) return null;
    return {
      status: 'pending',
      message: 'Enter a start and end time to check availability.',
      details: [],
    };
  },
};

const rejectInvalidRange: AvailabilityRule = {
  id: 'AC1',
  validate: ({ start, end }) => {
    if (start < end) return null;
    return {
      status: 'unavailable',
      message: 'End time must be after start time.',
      reason: 'AC1 — Invalid time range',
      details: ['The end time you chose is not later than the start time.'],
    };
  },
};

const rejectPastStart: AvailabilityRule = {
  id: 'AC2',
  validate: ({ start, now }) => {
    if (start > now) return null;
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
  },
};
const rejectOverDuration: AvailabilityRule = {
  id: 'AC3',
  validate: ({ start, end }) => {
    const duration = end - start;
    if (duration <= MAX_BOOKING_DURATION) return null;
    const overBy = duration - MAX_BOOKING_DURATION;
    return {
      status: 'unavailable',
      message: `Requested duration is ${duration} min (${overBy} min over the ${MAX_BOOKING_DURATION}-minute limit). Please shorten the booking to ${MAX_BOOKING_DURATION} min or less (e.g., end by ${fmt(start + MAX_BOOKING_DURATION)}).`,
      reason: 'AC3 — Exceeds maximum duration',
      details: [
        `Requested: ${fmt(start)} → ${fmt(end)} (${duration} min)`,
        `Allowed range: 1 to ${MAX_BOOKING_DURATION} min (latest end time: ${fmt(start + MAX_BOOKING_DURATION)}).`,
        'Split a longer session into multiple back-to-back bookings.',
      ],
    };
  },
};

const rejectBlockedRoom: AvailabilityRule = {
  id: 'AC4',
  validate: ({ blocked }) => {
    if (!blocked) return null;
    return {
      status: 'unavailable',
      message: 'This room is currently blocked by the facilities office.',
      reason: 'AC4 — Room blocked',
      details: [
        'Maintenance or an official event has reserved the room for the day.',
        'Contact the campus facilities desk for more information.',
      ],
    };
  },
};

const rejectConflict: AvailabilityRule = {
  id: 'AC5',
  validate: ({ start, end, bookings }) => {
    const overlap = bookings.find((b) => start < b.end && end > b.start);
    if (!overlap) return null;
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
  },
};

export const AVAILABILITY_RULES: readonly AvailabilityRule[] = [
  pendingIfMissingTimes,
  rejectInvalidRange,
  rejectPastStart,
  rejectOverDuration,
  rejectBlockedRoom,
  rejectConflict,
];

export function checkAvailability(
  start: Minutes,
  end: Minutes,
  now: Minutes,
  blocked: boolean,
  bookings: Booking[]
): Verdict {
  const ctx: RuleContext = { start, end, now, blocked, bookings };
  for (const rule of AVAILABILITY_RULES) {
    const verdict = rule.validate(ctx);
    if (verdict) return verdict;
  }

  const duration = end - start;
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
