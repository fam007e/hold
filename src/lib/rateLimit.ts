interface RateLimitEntry {
  failures: number;
  blockedUntil: number;
}

const DEFAULT_MAX_ATTEMPTS = 5;
const BASE_COOLDOWN_MS = 30_000; // 30s, doubles on repeated blocks up to 5m
const MAX_COOLDOWN_MS = 300_000;
const STORAGE_PREFIX = 'hold_rl_';

const memoryAttempts = new Map<string, RateLimitEntry>();

function readEntry(key: string): RateLimitEntry | undefined {
  try {
    if (typeof sessionStorage !== 'undefined') {
      const raw = sessionStorage.getItem(`${STORAGE_PREFIX}${key}`);
      if (raw) {
        return JSON.parse(raw) as RateLimitEntry;
      }
    }
  } catch {
    // Fallback to memory map
  }
  return memoryAttempts.get(key);
}

function writeEntry(key: string, entry: RateLimitEntry): void {
  memoryAttempts.set(key, entry);
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(`${STORAGE_PREFIX}${key}`, JSON.stringify(entry));
    }
  } catch {
    // Ignore storage quota/security errors
  }
}

function deleteEntry(key: string): void {
  memoryAttempts.delete(key);
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(`${STORAGE_PREFIX}${key}`);
    }
  } catch {
    // Ignore
  }
}

/**
 * Check if an action key is currently rate-limited.
 */
export function checkRateLimit(key: string, now = Date.now()): { allowed: boolean; retryAfterSec: number } {
  const entry = readEntry(key);
  if (!entry || entry.blockedUntil <= now) {
    return { allowed: true, retryAfterSec: 0 };
  }
  return {
    allowed: false,
    retryAfterSec: Math.ceil((entry.blockedUntil - now) / 1000),
  };
}

/**
 * Record a failed attempt and apply exponential backoff after threshold.
 */
export function recordFailure(key: string, now = Date.now(), maxAttempts = DEFAULT_MAX_ATTEMPTS): void {
  const current = readEntry(key) ?? { failures: 0, blockedUntil: 0 };
  const failures = current.failures + 1;
  let blockedUntil = current.blockedUntil;

  if (failures >= maxAttempts) {
    const exponent = Math.min(4, failures - maxAttempts);
    const cooldown = Math.min(MAX_COOLDOWN_MS, BASE_COOLDOWN_MS * Math.pow(2, exponent));
    blockedUntil = now + cooldown;
  }

  writeEntry(key, { failures, blockedUntil });
}

/**
 * Clear rate limit state after a successful attempt.
 */
export function resetRateLimit(key: string): void {
  deleteEntry(key);
}
