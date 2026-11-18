import { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Clock,
  DoorClosed,
  CalendarClock,
  Info,
  AlertTriangle,
  Sparkles,
  MessageSquareText,
  Loader2,
} from 'lucide-react';
import {
  type Booking,
  type Minutes,
  type Verdict,
  checkAvailability,
  fmt,
  inputValueToMinutes,
  MAX_BOOKING_DURATION,
} from '@/lib/availability';
import {
  MockExplanationAdapter,
  type ExplanationResult,
} from '@/lib/explainer';

const ROOM_NAME = 'Engineering Block · Room 204';
const ROOM_CAPACITY = 40;

const MOCK_NOW: Minutes = 540; // 09:00
const MOCK_BLOCKED = false;
const MOCK_BOOKINGS: Booking[] = [
  { start: 600, end: 660, label: 'CS-301 Data Structures Lecture' }, // 10:00 - 11:00
];

const explainer = new MockExplanationAdapter({ latencyMs: 400 });

type ExplanationState =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'done'; result: ExplanationResult }
  | { kind: 'unexpected'; message: string };

function App() {
  const [startInput, setStartInput] = useState('10:30');
  const [endInput, setEndInput] = useState('11:30');
  const [now] = useState<Minutes>(MOCK_NOW);
  const [blocked] = useState<boolean>(MOCK_BLOCKED);
  const [bookings] = useState<Booking[]>(MOCK_BOOKINGS);
  const [explanation, setExplanation] = useState<ExplanationState>({ kind: 'idle' });
  const requestSeq = useRef(0);

  const start = inputValueToMinutes(startInput) ?? NaN;
  const end = inputValueToMinutes(endInput) ?? NaN;

  const verdict = useMemo(
    () => checkAvailability(start, end, now, blocked, bookings),
    [start, end, now, blocked, bookings]
  );

  // A stale explanation must never sit under a verdict it wasn't built from.
  const verdictKey = `${start}|${end}|${now}|${blocked}|${bookings.length}`;
  const prevVerdictKey = useRef(verdictKey);
  if (prevVerdictKey.current !== verdictKey) {
    prevVerdictKey.current = verdictKey;
    if (explanation.kind !== 'idle') setExplanation({ kind: 'idle' });
  }

  const dayTimeline = useMemo(() => {
    const dayStart = 8 * 60; // 08:00
    const dayEnd = 20 * 60; // 20:00
    const span = dayEnd - dayStart;
    const segments: {
      label: string;
      left: number;
      width: number;
      kind: 'booking' | 'now';
    }[] = [];

    for (const b of bookings) {
      const clampedStart = Math.max(b.start, dayStart);
      const clampedEnd = Math.min(b.end, dayEnd);
      if (clampedEnd <= clampedStart) continue;
      segments.push({
        label: `${fmt(b.start)} – ${fmt(b.end)}`,
        left: ((clampedStart - dayStart) / span) * 100,
        width: ((clampedEnd - clampedStart) / span) * 100,
        kind: 'booking',
      });
    }

    const nowLeft = ((now - dayStart) / span) * 100;
    const requestStart = Math.max(start, dayStart);
    const requestEnd = Math.min(end, dayEnd);
    let requestLeft = 0;
    let requestWidth = 0;
    if (!Number.isNaN(start) && !Number.isNaN(end) && requestEnd > requestStart) {
      requestLeft = ((requestStart - dayStart) / span) * 100;
      requestWidth = ((requestEnd - requestStart) / span) * 100;
    }

    const ticks: { label: string; left: number }[] = [];
    for (let h = 8; h <= 20; h += 2) {
      ticks.push({
        label: fmt(h * 60).replace(':00', ''),
        left: ((h * 60 - dayStart) / span) * 100,
      });
    }

    return { segments, nowLeft, requestLeft, requestWidth, ticks, dayStart, dayEnd };
  }, [bookings, now, start, end]);

  const handleExplain = async () => {
    const seq = ++requestSeq.current;
    setExplanation({ kind: 'loading' });
    try {
      const result = await explainer.explain({
        verdict,
        start,
        end,
        now,
        bookingCount: bookings.length,
      });
      if (requestSeq.current === seq) {
        setExplanation({ kind: 'done', result });
      }
    } catch {
      if (requestSeq.current === seq) {
        setExplanation({ kind: 'unexpected', message: 'Something went wrong. Please try again.' });
      }
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-slate-100 text-slate-800">
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
        {/* Header */}
        <header className="mb-8 flex items-start justify-between gap-4">
          <div>
            <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-emerald-700 ring-1 ring-emerald-200">
              <Sparkles className="h-3.5 w-3.5" />
              Smart Campus
            </div>
            <h1 className="text-2xl font-bold leading-tight text-slate-900 sm:text-3xl">
              Room Availability Checker
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Check whether a campus room is free for your requested time slot.
            </p>
          </div>
        </header>

        {/* Room card */}
        <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-900 text-white">
                <DoorClosed className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  {ROOM_NAME}
                </h2>
                <p className="text-xs text-slate-500">
                  Capacity {ROOM_CAPACITY} · Lecture hall
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700 ring-1 ring-slate-200">
              <Clock className="h-4 w-4 text-slate-500" />
              Current time: {fmt(now)}
            </div>
          </div>

          {/* Status chips */}
          <div className="mt-4 flex flex-wrap gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                blocked
                  ? 'bg-red-50 text-red-700 ring-1 ring-red-200'
                  : 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  blocked ? 'bg-red-500' : 'bg-emerald-500'
                }`}
              />
              {blocked ? 'Blocked' : 'Not blocked'}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700 ring-1 ring-slate-200">
              <CalendarClock className="h-3.5 w-3.5" />
              {bookings.length} existing booking{bookings.length !== 1 ? 's' : ''}
            </span>
          </div>
        </section>

        {/* Day timeline */}
        <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              Today's schedule
            </h3>
            <div className="flex items-center gap-3 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-slate-300" /> Booked
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-indigo-400" /> Your
                request
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Now
              </span>
            </div>
          </div>

          <div className="relative h-12 w-full overflow-hidden rounded-lg bg-slate-100">
            {dayTimeline.segments.map((s, i) => (
              <div
                key={i}
                className="absolute top-1 bottom-1 rounded-md bg-slate-300"
                style={{ left: `${s.left}%`, width: `${s.width}%` }}
                title={s.label}
              />
            ))}
            {dayTimeline.requestWidth > 0 && (
              <div
                className="absolute top-1 bottom-1 rounded-md border border-indigo-500 bg-indigo-400/40"
                style={{
                  left: `${dayTimeline.requestLeft}%`,
                  width: `${dayTimeline.requestWidth}%`,
                }}
              />
            )}
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-rose-500"
              style={{ left: `${dayTimeline.nowLeft}%` }}
            />
          </div>
          <div className="relative mt-1 h-4 text-[10px] text-slate-400">
            {dayTimeline.ticks.map((t) => (
              <span
                key={t.label}
                className="absolute -translate-x-1/2"
                style={{ left: `${t.left}%` }}
              >
                {t.label}
              </span>
            ))}
          </div>
        </section>

        {/* Input form */}
        <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <h3 className="mb-4 text-sm font-semibold text-slate-900">
            Request a time slot
          </h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-slate-600">
                Start time
              </span>
              <input
                type="time"
                value={startInput}
                onChange={(e) => setStartInput(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 shadow-sm outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-slate-600">
                End time
              </span>
              <input
                type="time"
                value={endInput}
                onChange={(e) => setEndInput(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 shadow-sm outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
              />
            </label>
          </div>
          <p className="mt-3 flex items-start gap-1.5 text-xs text-slate-400">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            Max booking length is {MAX_BOOKING_DURATION} minutes. Start time must be after the
            current time ({fmt(now)}). Touching an existing booking's boundary
            (e.g. starting at 11:00) is allowed.
          </p>
        </section>

        {/* Verdict */}
        <section
          className={`rounded-2xl border p-5 shadow-sm transition sm:p-6 ${
            verdict.status === 'available'
              ? 'border-emerald-200 bg-emerald-50'
              : verdict.status === 'unavailable'
              ? 'border-red-200 bg-red-50'
              : 'border-slate-200 bg-white'
          }`}
        >
          <div className="flex items-start gap-3">
            {verdict.status === 'available' && (
              <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" />
            )}
            {verdict.status === 'unavailable' && (
              <XCircle className="mt-0.5 h-6 w-6 shrink-0 text-red-600" />
            )}
            {verdict.status === 'pending' && (
              <Info className="mt-0.5 h-6 w-6 shrink-0 text-slate-400" />
            )}
            <div className="min-w-0 flex-1">
              <h3
                className={`text-base font-semibold sm:text-lg ${
                  verdict.status === 'available'
                    ? 'text-emerald-900'
                    : verdict.status === 'unavailable'
                    ? 'text-red-900'
                    : 'text-slate-700'
                }`}
              >
                {verdict.status === 'available'
                  ? 'Available'
                  : verdict.status === 'unavailable'
                  ? 'Unavailable'
                  : 'Awaiting input'}
              </h3>
              <p
                className={`mt-0.5 text-sm ${
                  verdict.status === 'available'
                    ? 'text-emerald-800'
                    : verdict.status === 'unavailable'
                    ? 'text-red-800'
                    : 'text-slate-500'
                }`}
              >
                {verdict.message}
              </p>

              {verdict.status === 'unavailable' && (
                <div className="mt-3 inline-flex items-center gap-1.5 rounded-md bg-red-100 px-2.5 py-1 text-xs font-semibold text-red-800 ring-1 ring-red-200">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  {verdict.reason}
                </div>
              )}

              {verdict.details.length > 0 && (
                <ul className="mt-3 space-y-1 text-xs text-slate-600">
                  {verdict.details.map((d, i) => (
                    <li key={i} className="flex items-start gap-1.5">
                      <span
                        className={`mt-1.5 h-1 w-1 shrink-0 rounded-full ${
                          verdict.status === 'available'
                            ? 'bg-emerald-500'
                            : 'bg-slate-400'
                        }`}
                      />
                      <span className="font-mono leading-relaxed">{d}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>

        {/* Optional explanation (mock adapter) */}
        <section className="mt-6">
          {explanation.kind === 'idle' && (
            <button
              type="button"
              onClick={handleExplain}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:border-slate-400 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
            >
              <MessageSquareText className="h-4 w-4" />
              Explain this result
            </button>
          )}

          {explanation.kind === 'loading' && (
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-slate-500 shadow-sm">
              <Loader2 className="h-4 w-4 animate-spin" />
              Generating explanation…
            </div>
          )}

          {explanation.kind === 'done' && !explanation.result.ok && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="flex-1">
                <p>Explanation unavailable: {(explanation.result as { error: string }).error}</p>
                <button
                  type="button"
                  onClick={handleExplain}
                  className="mt-1 font-semibold underline underline-offset-2 hover:text-amber-900"
                >
                  Try again
                </button>
              </div>
            </div>
          )}

          {explanation.kind === 'done' && explanation.result.ok && (
            <div
              role="status"
              className="rounded-lg border border-dashed border-indigo-300 border-solid bg-indigo-50/60 px-4 py-3 shadow-sm ring-1 ring-indigo-100"
            >
              <div className="mb-1.5 flex items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-700 ring-1 ring-indigo-200">
                  <Sparkles className="h-3 w-3" />
                  AI-generated explanation
                </span>
                <span className="text-[10px] text-slate-400">
                  Draft only — the status above is authoritative
                </span>
              </div>
              <p className="text-sm leading-relaxed text-slate-600">
                {explanation.result.explanation}
              </p>
              <button
                type="button"
                onClick={handleExplain}
                className="mt-2 text-xs font-medium text-slate-500 underline underline-offset-2 hover:text-slate-700"
              >
                Regenerate
              </button>
            </div>
          )}

          {explanation.kind === 'unexpected' && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="flex-1">
                <p>{explanation.message}</p>
                <button
                  type="button"
                  onClick={handleExplain}
                  className="mt-1 font-semibold underline underline-offset-2 hover:text-amber-900"
                >
                  Try again
                </button>
              </div>
            </div>
          )}
        </section>

        <footer className="mt-8 text-center text-xs text-slate-400">
          Fictional mock data · No live booking is created.
        </footer>
      </div>
    </div>
  );
}

export default App;
