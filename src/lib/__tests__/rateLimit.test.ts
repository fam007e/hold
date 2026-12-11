import { describe, it, expect } from 'vitest';
import { checkRateLimit, recordFailure, resetRateLimit } from '../rateLimit';

describe('rateLimit', () => {
  it('blocks after max failed attempts and resets on success', () => {
    const key = 'test:login';
    resetRateLimit(key);
    const now = 1_000_000;

    for (let i = 0; i < 4; i++) {
      recordFailure(key, now);
      expect(checkRateLimit(key, now).allowed).toBe(true);
    }

    recordFailure(key, now);
    const blocked = checkRateLimit(key, now);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBe(30);

    // Allowed after cooldown expires
    expect(checkRateLimit(key, now + 31_000).allowed).toBe(true);

    // Reset clears failure counter
    resetRateLimit(key);
    recordFailure(key, now);
    expect(checkRateLimit(key, now).allowed).toBe(true);
  });
});
