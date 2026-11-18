import { describe, expect, it } from 'vitest';
import { checkAvailability, type Minutes } from './availability';
import {
  type ExplanationInput,
  MAX_EXPLANATION_LENGTH,
  MAX_EXPLANATION_SENTENCES,
  MockExplanationAdapter,
  isValidExplanationInput,
  isValidExplanationText,
} from './explainer';

const NOW: Minutes = 540;
const BOOKING_COUNT = 1;

function makeInput(status: 'available' | 'unavailable' | 'pending'): ExplanationInput {
  const verdict =
    status === 'available'
      ? checkAvailability(720, 780, NOW, false, [])
      : status === 'unavailable'
        ? checkAvailability(610, 650, NOW, false, [
            { start: 600, end: 660, label: 'CS-301' },
          ])
        : checkAvailability(NaN, NaN, NOW, false, []);
  return { verdict, start: 720, end: 780, now: NOW, bookingCount: BOOKING_COUNT };
}

const adapter = new MockExplanationAdapter({ latencyMs: 0 });

describe('isValidExplanationInput', () => {
  it('accepts a well-formed input built from a real verdict', () => {
    expect(isValidExplanationInput(makeInput('available'))).toBe(true);
  });

  it('rejects non-finite times', () => {
    const input = { ...makeInput('available'), start: NaN };
    expect(isValidExplanationInput(input)).toBe(false);
  });

  it('rejects negative booking counts', () => {
    const input = { ...makeInput('available'), bookingCount: -1 };
    expect(isValidExplanationInput(input)).toBe(false);
  });

  it('rejects an unknown verdict status', () => {
    const input = makeInput('available');
    (input.verdict as { status: string }).status = 'unknown';
    expect(isValidExplanationInput(input)).toBe(false);
  });

  it('rejects an empty verdict message', () => {
    const input = makeInput('available');
    (input.verdict as { message: string }).message = '';
    expect(isValidExplanationInput(input)).toBe(false);
  });
});

describe('MockExplanationAdapter', () => {
  it('explains an available verdict', async () => {
    const result = await adapter.explain(makeInput('available'));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.explanation).toContain('accepted');
      expect(result.explanation).toContain('60-minute');
    }
  });

  it('explains an unavailable verdict and references the rule', async () => {
    const result = await adapter.explain(makeInput('unavailable'));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.explanation).toContain('intersects an existing booking');
    }
  });

  it('explains a pending verdict', async () => {
    const result = await adapter.explain(makeInput('pending'));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.explanation).toContain('Enter both');
    }
  });

  it('returns ok:false and a non-throwing error for invalid input', async () => {
    const input = { ...makeInput('available'), bookingCount: -3 };
    const result = await adapter.explain(input);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain('Invalid request');
    }
  });

  it('returns ok:false when constructed with an out-of-range failRate', async () => {
    const flaky = new MockExplanationAdapter({ latencyMs: 0, failRate: 1.5 });
    const result = await flaky.explain(makeInput('available'));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain('misconfigured');
    }
  });

  it('fails gracefully with failRate 1 (no exception thrown)', async () => {
    const alwaysFail = new MockExplanationAdapter({ latencyMs: 0, failRate: 1 });
    const result = await alwaysFail.explain(makeInput('available'));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain('temporarily unavailable');
    }
  });

  it('succeeds with failRate 0', async () => {
    const neverFail = new MockExplanationAdapter({ latencyMs: 0, failRate: 0 });
    const result = await neverFail.explain(makeInput('available'));
    expect(result.ok).toBe(true);
  });

  it('caps explanation length at MAX_EXPLANATION_LENGTH', async () => {
    const result = await adapter.explain(makeInput('available'));
    if (result.ok) {
      expect(result.explanation.length).toBeLessThanOrEqual(MAX_EXPLANATION_LENGTH);
      expect(isValidExplanationText(result.explanation)).toBe(true);
    }
  });

  it('explains an unavailable verdict with a fallback within 250 chars and 2 sentences', async () => {
    const result = await adapter.explain(makeInput('unavailable'));
    if (result.ok) {
      expect(result.explanation.length).toBeLessThanOrEqual(MAX_EXPLANATION_LENGTH);
      expect(isValidExplanationText(result.explanation)).toBe(true);
      expect(result.explanation).toContain('intersects an existing booking');
    }
  });

  it('falls back to the leading sentence when the full draft is too long', async () => {
    const forced = new MockExplanationAdapter({ latencyMs: 0, failRate: 0 });
    const input = makeInput('available');
    input.bookingCount = 40; // pushes the draft past 250 chars
    const result = await forced.explain(input);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.explanation.length).toBeLessThanOrEqual(MAX_EXPLANATION_LENGTH);
      expect(isValidExplanationText(result.explanation)).toBe(true);
      expect(result.explanation).toContain('was accepted');
    }
  });

  // Note: 'both draft and fallback fail' is unreachable through explain() —
  // draft sentences are fixed constants that always pass the caps, and any
  // input that could make them fail is rejected by input validation first.
  // The 'unusable response' branch therefore has no public-API path; the
  // sentence/char caps it guards are covered directly by isValidExplanationText
  // tests below.
});

describe('isValidExplanationText', () => {
  it('accepts text within 250 chars and 2 sentences', () => {
    expect(isValidExplanationText('One sentence here. And a second.'))  .toBe(true);
  });

  it('rejects empty or whitespace-only text', () => {
    expect(isValidExplanationText('')).toBe(false);
    expect(isValidExplanationText('   ')).toBe(false);
  });

  it('rejects non-string values', () => {
    expect(isValidExplanationText(42)).toBe(false);
    expect(isValidExplanationText(null)).toBe(false);
  });

  it('rejects text over 250 characters', () => {
    const long = 'a'.repeat(251) + '.';
    expect(isValidExplanationText(long)).toBe(false);
  });

  it('rejects text with more than 2 sentences', () => {
    const three = 'First one. Second one. Third one.';
    expect(isValidExplanationText(three)).toBe(false);
  });

  it('counts abbreviations and decimal points as sentence breaks conservatively', () => {
    // 'e.g.' splits into fragments; validator treats fragments as sentences.
    expect(isValidExplanationText('Uses e.g. abbreviations. Second sentence.')).toBe(false);
  });
});

describe('checker stays authoritative (verdict unchanged by adapter)', () => {
  it('verdict computed before explanation is identical afterwards', async () => {
    const before = checkAvailability(720, 780, NOW, false, []);
    await adapter.explain(makeInput('available'));
    const after = checkAvailability(720, 780, NOW, false, []);
    expect(after).toEqual(before);
  });
});
