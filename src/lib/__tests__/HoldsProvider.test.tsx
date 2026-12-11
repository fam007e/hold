import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import React from 'react';
import { HoldsProvider } from '../HoldsProvider';
import { useHolds } from '../../hooks/useHolds';
import { deriveKey, deriveSigningKey, encryptValue, signRecord } from '../security';

const mockAddDoc = vi.fn();
const mockUpdateDoc = vi.fn();
const mockDeleteDoc = vi.fn();
const mockOnSnapshot = vi.fn();
const mockDeleteAttachment = vi.fn();

vi.mock('../firebase', () => ({
  db: {},
  auth: {},
  storage: {},
}));

vi.mock('../storage', () => ({
  deleteAttachment: (...args: unknown[]) => mockDeleteAttachment(...args),
}));

vi.mock('firebase/firestore', () => ({
  collection: vi.fn((_db, name) => ({ name })),
  query: vi.fn((col) => col),
  where: vi.fn(),
  limit: vi.fn(),
  getDocs: vi.fn(),
  onSnapshot: (...args: unknown[]) => mockOnSnapshot(...args),
  addDoc: (...args: unknown[]) => mockAddDoc(...args),
  updateDoc: (...args: unknown[]) => mockUpdateDoc(...args),
  deleteDoc: (...args: unknown[]) => mockDeleteDoc(...args),
  doc: vi.fn((_db, col, id) => ({ col, id })),
  serverTimestamp: vi.fn(() => 'SERVER_TS'),
  Timestamp: class MockTimestamp {
    private ms: number;
    constructor(ms = Date.now()) {
      this.ms = ms;
    }
    toDate() {
      return new Date(this.ms);
    }
    static fromMillis(ms: number) {
      return new MockTimestamp(ms);
    }
  },
}));

const mockAuthState: any = {
  user: { uid: 'u1', email: 'test@example.com' },
  encryptionKey: null,
  signingKey: null,
  isLocked: false,
};

vi.mock('../../hooks/useAuth', () => ({
  useAuth: () => mockAuthState,
}));

describe('HoldsProvider', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    mockAuthState.encryptionKey = await deriveKey('pw', 'u1');
    mockAuthState.signingKey = await deriveSigningKey('pw', 'u1');
    mockAddDoc.mockResolvedValue({ id: 'new-hold-id' });
    mockOnSnapshot.mockImplementation((_q, onNext) => {
      onNext({ docs: [] });
      return () => {};
    });
  });

  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <HoldsProvider>{children}</HoldsProvider>
  );

  it('returns provided attachments from addHold instead of an empty array', async () => {
    const { result } = renderHook(() => useHolds(), { wrapper });
    const attachment = {
      id: 'att-1',
      name: 'receipt.pdf',
      originalName: 'receipt.pdf',
      type: 'application/pdf',
      size: 123,
      uploadedAt: new Date('2026-01-01T00:00:00Z'),
      storagePath: 'users/u1/attachments/h1/att-1.enc',
      iv: 'iv-1',
    };

    let created: any;
    await act(async () => {
      created = await result.current.addHold({
        title: 'Refund',
        category: 'finance',
        counterparty: 'Bank',
        startDate: new Date('2026-01-01T00:00:00Z'),
        expectedResolutionDays: 14,
        status: 'pending',
        notes: 'Note',
        attachments: [attachment],
      });
    });

    expect(created.attachments).toEqual([attachment]);
    expect(mockAddDoc).toHaveBeenCalledTimes(1);
  });

  it('does not mutate raw Firestore attachment data during decryption', async () => {
    const encName = await encryptValue('doc.pdf', mockAuthState.encryptionKey);
    const encOrig = await encryptValue('doc.pdf', mockAuthState.encryptionKey);
    const encType = await encryptValue('application/pdf', mockAuthState.encryptionKey);

    const rawDocData: any = {
      userId: 'u1',
      title: await encryptValue('Claim', mockAuthState.encryptionKey),
      counterparty: await encryptValue('Insurer', mockAuthState.encryptionKey),
      notes: null,
      category: await encryptValue('healthcare', mockAuthState.encryptionKey),
      status: await encryptValue('pending', mockAuthState.encryptionKey),
      startDate: await encryptValue('2026-01-01T00:00:00.000Z', mockAuthState.encryptionKey),
      expectedResolutionDays: await encryptValue('30', mockAuthState.encryptionKey),
      createdAt: await encryptValue('2026-01-01T00:00:00.000Z', mockAuthState.encryptionKey),
      attachments: [
        { id: 'a1', name: encName, originalName: encOrig, type: encType, size: 10, uploadedAt: '2026-01-01', storagePath: 'p', iv: 'iv' },
      ],
      followUps: [],
      resolution: null,
      isRecurring: false,
      recurrenceInterval: null,
    };
    rawDocData._signature = await signRecord(
      {
        userId: rawDocData.userId,
        category: rawDocData.category,
        startDate: rawDocData.startDate,
        expectedResolutionDays: rawDocData.expectedResolutionDays,
        status: rawDocData.status,
        attachments: rawDocData.attachments,
        followUps: rawDocData.followUps,
        resolution: rawDocData.resolution,
        title: rawDocData.title,
        counterparty: rawDocData.counterparty,
        notes: rawDocData.notes,
        createdAt: rawDocData.createdAt,
        isRecurring: rawDocData.isRecurring,
        recurrenceInterval: rawDocData.recurrenceInterval,
      },
      mockAuthState.signingKey
    );

    mockOnSnapshot.mockImplementation((_q, onNext) => {
      onNext({ docs: [{ id: 'h1', data: () => rawDocData }] });
      return () => {};
    });

    const { result } = renderHook(() => useHolds(), { wrapper });

    await waitFor(() => {
      expect(result.current.holds).toHaveLength(1);
    });

    expect(result.current.holds[0].attachments[0].name).toBe('doc.pdf');
    expect(rawDocData.attachments[0].name).toEqual(encName);
  });

  it('imports valid records and skips invalid or tampered items', async () => {
    const { result } = renderHook(() => useHolds(), { wrapper });

    let summary: { imported: number; skipped: number } | undefined;
    await act(async () => {
      summary = await result.current.importHolds([
        {
          title: 'Tax Refund',
          counterparty: 'IRS',
          category: 'government',
          status: 'pending',
          startDate: '2026-02-01T00:00:00.000Z',
          expectedResolutionDays: 45,
          notes: 'Filed online',
        },
        { title: '', counterparty: 'Bad' },
        { title: 'Tampered', counterparty: 'X', _isTampered: true },
        null,
      ]);
    });

    expect(summary).toEqual({ imported: 1, skipped: 3 });
    expect(mockAddDoc).toHaveBeenCalledTimes(1);
  });

  it('deletes storage attachments when deleteHold is called and spawns next hold on recurring resolve', async () => {
    const rawDocData: any = {
      userId: 'u1',
      title: await encryptValue('Monthly Rent', mockAuthState.encryptionKey),
      counterparty: await encryptValue('Landlord', mockAuthState.encryptionKey),
      notes: null,
      category: await encryptValue('finance', mockAuthState.encryptionKey),
      status: await encryptValue('pending', mockAuthState.encryptionKey),
      startDate: await encryptValue('2026-01-01T00:00:00.000Z', mockAuthState.encryptionKey),
      expectedResolutionDays: await encryptValue('14', mockAuthState.encryptionKey),
      createdAt: await encryptValue('2026-01-01T00:00:00.000Z', mockAuthState.encryptionKey),
      attachments: [
        {
          id: 'a1',
          name: await encryptValue('lease.pdf', mockAuthState.encryptionKey),
          originalName: await encryptValue('lease.pdf', mockAuthState.encryptionKey),
          type: await encryptValue('application/pdf', mockAuthState.encryptionKey),
          size: 10,
          uploadedAt: '2026-01-01',
          storagePath: 'users/u1/attachments/h1/a1.enc',
          iv: 'iv',
        },
      ],
      followUps: [],
      resolution: null,
      isRecurring: true,
      recurrenceInterval: 'monthly',
    };

    mockOnSnapshot.mockImplementation((_q, onNext) => {
      onNext({ docs: [{ id: 'h-rec', data: () => rawDocData }] });
      return () => {};
    });

    const { result } = renderHook(() => useHolds(), { wrapper });
    await waitFor(() => expect(result.current.holds).toHaveLength(1));

    await act(async () => {
      await result.current.resolveHold('h-rec', 'Paid');
    });
    expect(mockUpdateDoc).toHaveBeenCalledTimes(1);
    expect(mockAddDoc).toHaveBeenCalledTimes(1); // Next recurring hold spawned

    await act(async () => {
      await result.current.deleteHold('h-rec');
    });
    expect(mockDeleteAttachment).toHaveBeenCalledWith('users/u1/attachments/h1/a1.enc');
    expect(mockDeleteDoc).toHaveBeenCalledTimes(1);
  });
});
