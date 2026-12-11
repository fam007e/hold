import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import React from 'react';
import { AuthProvider } from '../AuthProvider';
import { useAuth } from '../../hooks/useAuth';
import { createWrappedMasterKeys, deriveWrappingKey, generateSalt } from '../security';

const mockSignIn = vi.fn();
const mockSignUp = vi.fn();
const mockGetDoc = vi.fn();
const mockSetDoc = vi.fn();
const mockUpdateDoc = vi.fn();
const mockReauth = vi.fn();
const mockUpdatePassword = vi.fn();

vi.mock('../firebase', () => ({
  auth: {},
  db: {},
  storage: {},
}));

let authChangeCallback: ((u: any) => void) | null = null;

vi.mock('firebase/auth', () => ({
  createUserWithEmailAndPassword: (...args: unknown[]) => mockSignUp(...args),
  signInWithEmailAndPassword: (...args: unknown[]) => mockSignIn(...args),
  signOut: vi.fn(),
  onAuthStateChanged: (_auth: unknown, cb: (u: any) => void) => {
    authChangeCallback = cb;
    cb(null);
    return () => {};
  },
  updateProfile: vi.fn(),
  sendEmailVerification: vi.fn().mockResolvedValue(undefined),
  EmailAuthProvider: { credential: vi.fn((email, pw) => ({ email, pw })) },
  reauthenticateWithCredential: (...args: unknown[]) => mockReauth(...args),
  updatePassword: (...args: unknown[]) => mockUpdatePassword(...args),
}));

vi.mock('firebase/firestore', () => ({
  doc: vi.fn((_db, col, id) => ({ col, id })),
  getDoc: (...args: unknown[]) => mockGetDoc(...args),
  setDoc: (...args: unknown[]) => mockSetDoc(...args),
  updateDoc: (...args: unknown[]) => mockUpdateDoc(...args),
  serverTimestamp: vi.fn(() => 'SERVER_TS'),
}));

describe('AuthProvider key wrapping & unlock', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authChangeCallback = null;
  });

  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <AuthProvider>{children}</AuthProvider>
  );

  it('stores random keySalt and wrappedKeys on signup', async () => {
    mockSignUp.mockResolvedValue({ user: { uid: 'u-new', email: 'alice@gmail.com' } });
    mockSetDoc.mockResolvedValue(undefined);

    const { result } = renderHook(() => useAuth(), { wrapper });

    await act(async () => {
      await result.current.signup('alice@gmail.com', 'strong-pass-1', 'Alice');
    });

    expect(mockSetDoc).toHaveBeenCalledTimes(1);
    const savedDoc = mockSetDoc.mock.calls[0][1];
    expect(typeof savedDoc.keySalt).toBe('string');
    expect(savedDoc.wrappedKeys).toHaveProperty('ciphertext');
    expect(savedDoc.wrappedKeys).toHaveProperty('iv');
    expect(savedDoc.keyVersion).toBe(2);
    expect(result.current.encryptionKey).not.toBeNull();
    expect(result.current.signingKey).not.toBeNull();
  });

  it('unlocks vault locally via wrappedKeys without calling signInWithEmailAndPassword', async () => {
    const salt = generateSalt();
    const kek = await deriveWrappingKey('secret-pw', salt);
    const { wrappedKeys } = await createWrappedMasterKeys(kek);

    mockGetDoc.mockResolvedValue({
      exists: () => true,
      data: () => ({ keySalt: salt, wrappedKeys }),
    });

    const { result } = renderHook(() => useAuth(), { wrapper });

    act(() => {
      authChangeCallback?.({ uid: 'u-1', email: 'u1@example.com' });
    });

    expect(result.current.isLocked).toBe(true);

    await act(async () => {
      await expect(result.current.unlock('wrong-pw')).rejects.toThrow();
    });
    expect(result.current.isLocked).toBe(true);
    expect(mockSignIn).not.toHaveBeenCalled();

    await act(async () => {
      await result.current.unlock('secret-pw');
    });
    expect(result.current.isLocked).toBe(false);
    expect(mockSignIn).not.toHaveBeenCalled();

    act(() => {
      result.current.lockVault();
    });
    expect(result.current.isLocked).toBe(true);
    expect(result.current.encryptionKey).toBeNull();
  });

  it('rotates password by re-wrapping keys without re-encrypting records', async () => {
    const salt = generateSalt();
    const kek = await deriveWrappingKey('old-pass', salt);
    const { wrappedKeys } = await createWrappedMasterKeys(kek);

    mockGetDoc.mockResolvedValue({
      exists: () => true,
      data: () => ({ keySalt: salt, wrappedKeys }),
    });
    mockReauth.mockResolvedValue(undefined);
    mockUpdatePassword.mockResolvedValue(undefined);
    mockUpdateDoc.mockResolvedValue(undefined);

    const { result } = renderHook(() => useAuth(), { wrapper });
    act(() => {
      authChangeCallback?.({ uid: 'u-1', email: 'u1@example.com' });
    });

    await act(async () => {
      await result.current.changePassword('old-pass', 'new-pass-123');
    });

    expect(mockReauth).toHaveBeenCalledTimes(1);
    expect(mockUpdatePassword).toHaveBeenCalledWith(expect.objectContaining({ uid: 'u-1' }), 'new-pass-123');
    expect(mockUpdateDoc).toHaveBeenCalledTimes(1);
    const updated = mockUpdateDoc.mock.calls[0][1];
    expect(updated.keySalt).not.toBe(salt);
    expect(updated.wrappedKeys).toHaveProperty('ciphertext');
  });

  it('sanitizes email and displayName on signup, blocks temp-mail, and prevents user enumeration on login', async () => {
    mockSignUp.mockResolvedValue({ user: { uid: 'u-san', email: 'alice@proton.me' } });
    mockSetDoc.mockResolvedValue(undefined);
    mockSignIn.mockRejectedValue({ code: 'auth/user-not-found' });

    const { result } = renderHook(() => useAuth(), { wrapper });

    await act(async () => {
      await expect(
        result.current.signup('spam@mailinator.com', 'strong-pass-1', 'Alice')
      ).rejects.toThrow('Disposable or temporary email addresses are not allowed');
    });

    await act(async () => {
      await result.current.signup('  ALICE\u200B@Proton.ME ', 'strong-pass-1', '  <Alice>   Smith  ');
    });

    expect(mockSignUp).toHaveBeenCalledWith(expect.anything(), 'alice@proton.me', 'strong-pass-1');
    expect(mockSetDoc).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        email: 'alice@proton.me',
        displayName: 'Alice Smith',
      })
    );

    await act(async () => {
      await expect(result.current.login('unknown@gmail.com', 'pw')).rejects.toThrow(
        'Invalid email or password'
      );
    });
  });
});
