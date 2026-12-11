import { describe, it, expect } from 'vitest';
import { generateBatchICal, generateCSV, parseEmailContent } from '../integrations';
import type { Hold } from '../types';

const sampleHold: Hold = {
  id: 'h-1',
  userId: 'u-1',
  title: '=SUM(A1:A2)',
  category: 'finance',
  counterparty: 'Acme Bank',
  startDate: new Date('2026-01-10T00:00:00Z'),
  expectedResolutionDays: 14,
  status: 'pending',
  notes: 'Line 1',
  attachments: [],
  followUps: [],
  createdAt: new Date('2026-01-10T00:00:00Z'),
  updatedAt: new Date('2026-01-10T00:00:00Z'),
  isRecurring: true,
  recurrenceInterval: 'monthly',
};

describe('integrations', () => {
  it('generates batch iCal with multiple VEVENTs', () => {
    const ics = generateBatchICal([sampleHold, { ...sampleHold, id: 'h-2' }]);
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('UID:h-1@hold.app');
    expect(ics).toContain('UID:h-2@hold.app');
    expect(ics).toContain('END:VCALENDAR');
  });

  it('generates CSV with formula-injection neutralization', () => {
    const csv = generateCSV([sampleHold]);
    expect(csv).toContain('"\'=SUM(A1:A2)"');
    expect(csv).toContain('"monthly"');
  });

  it('parses counterparty, subject, and category from confirmation emails', () => {
    const parsed = parseEmailContent(
      'Subject: Insurance Claim #123\nThank you for contacting HealthCare Plus.\nSubmitted on 01/15/2026.'
    );
    expect(parsed.title).toBe('Insurance Claim #123');
    expect(parsed.counterparty).toBe('HealthCare Plus');
    expect(parsed.category).toBe('healthcare');
  });
});
