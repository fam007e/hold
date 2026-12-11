import React, { useState, useEffect, useCallback } from 'react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile,
  sendEmailVerification,
  reauthenticateWithCredential,
  EmailAuthProvider,
  updatePassword,
  User,
} from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from './firebase';
import { AuthContext } from './contexts';
import { validateEmail, validateDisplayName } from './validation';
import { checkRateLimit, recordFailure, resetRateLimit } from './rateLimit';
import {
  deriveKey,
  deriveSigningKey,
  generateSalt,
  deriveWrappingKey,
  createWrappedMasterKeys,
  unwrapMasterKeys,
  rewrapMasterKeys,
  type EncryptedData,
} from './security';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [encryptionKey, setEncryptionKey] = useState<CryptoKey | null>(null);
  const [signingKey, setSigningKey] = useState<CryptoKey | null>(null);

  // If user is present but keys are missing, the vault is locked
  const isLocked = !!user && !encryptionKey;

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setUser(user);
      // If user logs out or session changes, keys are processed here
      // But since keys are memory-only, they persist until reload or explicit clear
      if (!user) {
        setEncryptionKey(null);
        setSigningKey(null);
      }
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  const lockVault = useCallback(() => {
    setEncryptionKey(null);
    setSigningKey(null);
  }, []);

  // Auto-lock vault after 15 minutes of inactivity
  useEffect(() => {
    if (!user || isLocked) return;
    const IDLE_TIMEOUT_MS = 15 * 60 * 1000;
    let timer = window.setTimeout(lockVault, IDLE_TIMEOUT_MS);

    const resetTimer = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(lockVault, IDLE_TIMEOUT_MS);
    };

    const events: Array<keyof WindowEventMap> = ['pointerdown', 'keydown', 'scroll'];
    events.forEach(ev => window.addEventListener(ev, resetTimer, { passive: true }));

    return () => {
      window.clearTimeout(timer);
      events.forEach(ev => window.removeEventListener(ev, resetTimer));
    };
  }, [user, isLocked, lockVault]);

  const resendVerificationEmail = async () => {
    if (!user) throw new Error('Must be logged in');
    await sendEmailVerification(user);
  };

  const deriveLegacyKeys = async (password: string, uid: string) => {
    const encKey = await deriveKey(password, uid);
    const signKey = await deriveSigningKey(password, uid);
    setEncryptionKey(encKey);
    setSigningKey(signKey);
  };

  const resolveKeysForUser = async (password: string, uid: string): Promise<boolean> => {
    const userSnap = await getDoc(doc(db, 'users', uid));
    const userData = userSnap.exists() ? userSnap.data() : null;
    if (userData?.keySalt && userData?.wrappedKeys) {
      const wrappingKey = await deriveWrappingKey(password, userData.keySalt as string);
      const { encryptionKey: encKey, signingKey: signKey } = await unwrapMasterKeys(
        userData.wrappedKeys as EncryptedData,
        wrappingKey
      );
      setEncryptionKey(encKey);
      setSigningKey(signKey);
      return true;
    }
    return false;
  };

  const login = async (email: string, password: string) => {
    const rateKey = 'auth:login';
    try {
      setError(null);
      const limit = checkRateLimit(rateKey);
      if (!limit.allowed) {
        const message = `Too many failed attempts. Try again in ${limit.retryAfterSec}s`;
        setError(message);
        throw new Error(message);
      }

      const emailCheck = validateEmail(email);
      if (!emailCheck.valid) {
        const message = emailCheck.error || 'Invalid email address';
        setError(message);
        throw new Error(message);
      }
      const { user } = await signInWithEmailAndPassword(auth, emailCheck.value, password);
      const unwrapped = await resolveKeysForUser(password, user.uid);
      if (!unwrapped) {
        await deriveLegacyKeys(password, user.uid);
      }
      resetRateLimit(rateKey);
    } catch (err: any) {
      recordFailure(rateKey);
      const message = err?.code ? getErrorMessage(err.code) : (err?.message || 'An error occurred. Please try again');
      setError(message);
      throw new Error(message, { cause: err });
    }
  };

  const signup = async (email: string, password: string, displayName: string) => {
    const rateKey = 'auth:signup';
    try {
      setError(null);
      const limit = checkRateLimit(rateKey);
      if (!limit.allowed) {
        const message = `Too many signup attempts. Try again in ${limit.retryAfterSec}s`;
        setError(message);
        throw new Error(message);
      }

      const emailCheck = validateEmail(email, { requireTrustedProvider: true });
      if (!emailCheck.valid) {
        const message = emailCheck.error || 'Invalid email address';
        setError(message);
        throw new Error(message);
      }
      const nameCheck = validateDisplayName(displayName);
      if (!nameCheck.valid) {
        const message = nameCheck.error || 'Invalid display name';
        setError(message);
        throw new Error(message);
      }

      const { user } = await createUserWithEmailAndPassword(auth, emailCheck.value, password);

      const keySalt = generateSalt();
      const wrappingKey = await deriveWrappingKey(password, keySalt);
      const { wrappedKeys, encryptionKey: encKey, signingKey: signKey } =
        await createWrappedMasterKeys(wrappingKey);
      setEncryptionKey(encKey);
      setSigningKey(signKey);

      // Update profile with sanitized display name
      await updateProfile(user, { displayName: nameCheck.value });

      // Send verification email (non-blocking if provider rate-limits or offline)
      await sendEmailVerification(user).catch(() => {});

      // Create user document in Firestore with wrapped master keys
      await setDoc(doc(db, 'users', user.uid), {
        email: emailCheck.value,
        displayName: nameCheck.value,
        keySalt,
        wrappedKeys,
        keyVersion: 2,
        createdAt: serverTimestamp(),
      });
      resetRateLimit(rateKey);
    } catch (err: any) {
      recordFailure(rateKey);
      const message = err?.code ? getErrorMessage(err.code) : (err?.message || 'An error occurred. Please try again');
      setError(message);
      throw new Error(message, { cause: err });
    }
  };

  const unlock = async (password: string) => {
    if (!user) throw new Error('No user to unlock');
    const rateKey = `auth:unlock:${user.uid}`;
    const limit = checkRateLimit(rateKey);
    if (!limit.allowed) {
      const message = `Too many unlock attempts. Try again in ${limit.retryAfterSec}s`;
      setError(message);
      throw new Error(message);
    }
    try {
      setError(null);
      const unwrapped = await resolveKeysForUser(password, user.uid);
      if (!unwrapped) {
        // Legacy fallback: verify password with Firebase Auth before deriving deterministic keys
        if (!user.email) throw new Error('User email missing');
        await signInWithEmailAndPassword(auth, user.email, password);
        await deriveLegacyKeys(password, user.uid);
      }
      resetRateLimit(rateKey);
    } catch (err: any) {
      recordFailure(rateKey);
      setError('Incorrect password');
      throw err;
    }
  };

  const logout = async () => {
    try {
      setError(null);
      await signOut(auth);
      setEncryptionKey(null);
      setSigningKey(null);
    } catch (err: any) {
      setError('Failed to log out');
      throw err;
    }
  };

  const changePassword = async (currentPassword: string, newPassword: string) => {
    if (!user || !user.email) throw new Error('Must be logged in');
    if (newPassword.length < 6) throw new Error('New password must be at least 6 characters');

    const userRef = doc(db, 'users', user.uid);
    const userSnap = await getDoc(userRef);
    const userData = userSnap.exists() ? userSnap.data() : null;

    if (!userData?.keySalt || !userData?.wrappedKeys) {
      throw new Error('Legacy accounts cannot rotate passwords without re-encrypting records. Export and re-import into a new account.');
    }

    const oldWrappingKey = await deriveWrappingKey(currentPassword, userData.keySalt as string);
    const newSalt = generateSalt();
    const newWrappingKey = await deriveWrappingKey(newPassword, newSalt);
    const newWrappedKeys = await rewrapMasterKeys(
      userData.wrappedKeys as EncryptedData,
      oldWrappingKey,
      newWrappingKey
    );

    const credential = EmailAuthProvider.credential(user.email, currentPassword);
    await reauthenticateWithCredential(user, credential);
    await updatePassword(user, newPassword);
    await updateDoc(userRef, {
      keySalt: newSalt,
      wrappedKeys: newWrappedKeys,
      keyVersion: 2,
    });
  };

  const clearError = () => setError(null);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        error,
        encryptionKey,
        signingKey,
        isLocked,
        login,
        signup,
        logout,
        unlock,
        lockVault,
        resendVerificationEmail,
        changePassword,
        clearError
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

function getErrorMessage(code: string): string {
  switch (code) {
    case 'auth/email-already-in-use':
      return 'This email is already registered';
    case 'auth/invalid-email':
      return 'Invalid email address';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Invalid email or password';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please try again later';
    default:
      return 'An error occurred. Please try again';
  }
}
