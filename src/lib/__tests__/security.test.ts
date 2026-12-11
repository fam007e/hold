import { describe, it, expect } from 'vitest';
import {
  canonicalizeRecord,
  deriveKey,
  deriveSigningKey,
  encryptValue,
  decryptValue,
  signRecord,
  verifyRecord,
  generateSalt,
  deriveWrappingKey,
  createWrappedMasterKeys,
  unwrapMasterKeys,
  rewrapMasterKeys,
  encryptVaultBackup,
  decryptVaultBackup,
} from '../security';

describe('security utilities', () => {
  it('canonicalizes nested objects deterministically without dropping nested keys', () => {
    const a = {
      z: 1,
      a: { d: 4, b: { y: 2, x: 1 } },
      arr: [{ b: 2, a: 1 }],
    };
    const b = {
      a: { b: { x: 1, y: 2 }, d: 4 },
      arr: [{ a: 1, b: 2 }],
      z: 1,
    };
    expect(canonicalizeRecord(a)).toBe(canonicalizeRecord(b));
    expect(canonicalizeRecord(a)).toContain('"x":1');
  });

  it('verifies HMAC signatures across nested key reorderings and rejects nested tampering', async () => {
    const signKey = await deriveSigningKey('pass-123', 'uid-1');
    const record = {
      userId: 'uid-1',
      title: { ciphertext: 'abc', iv: 'def' },
      resolution: { outcome: 'Approved', notes: { ciphertext: 'xyz', iv: 'uvw' } },
    };
    const reordered = {
      resolution: { notes: { iv: 'uvw', ciphertext: 'xyz' }, outcome: 'Approved' },
      title: { iv: 'def', ciphertext: 'abc' },
      userId: 'uid-1',
    };

    const sig = await signRecord(record, signKey);
    expect(await verifyRecord(reordered, sig, signKey)).toBe(true);

    const tampered = {
      ...record,
      resolution: { ...record.resolution, outcome: 'Denied' },
    };
    expect(await verifyRecord(tampered, sig, signKey)).toBe(false);
  });

  it('encrypts and decrypts strings with AES-GCM', async () => {
    const key = await deriveKey('pass-123', 'uid-1');
    const encrypted = await encryptValue('Sensitive note', key);
    expect(encrypted.ciphertext).not.toBe('Sensitive note');
    expect(await decryptValue(encrypted, key)).toBe('Sensitive note');
  });

  it('generates random salts, wraps/unwraps master keys, and rejects wrong passwords', async () => {
    const salt1 = generateSalt();
    const salt2 = generateSalt();
    expect(salt1).not.toBe(salt2);

    const kek = await deriveWrappingKey('correct-password', salt1);
    const { wrappedKeys, encryptionKey, signingKey } = await createWrappedMasterKeys(kek);

    const unwrapped = await unwrapMasterKeys(wrappedKeys, kek);
    const enc = await encryptValue('vault-secret', encryptionKey);
    expect(await decryptValue(enc, unwrapped.encryptionKey)).toBe('vault-secret');

    const sig = await signRecord({ test: 1 }, signingKey);
    expect(await verifyRecord({ test: 1 }, sig, unwrapped.signingKey)).toBe(true);

    const wrongKek = await deriveWrappingKey('wrong-password', salt1);
    await expect(unwrapMasterKeys(wrappedKeys, wrongKek)).rejects.toThrow();
  });

  it('rewraps master keys for password rotation and encrypts/decrypts vault backups', async () => {
    const oldSalt = generateSalt();
    const oldKek = await deriveWrappingKey('old-pw', oldSalt);
    const { wrappedKeys, encryptionKey } = await createWrappedMasterKeys(oldKek);
    const cipher = await encryptValue('secret-hold', encryptionKey);

    const newSalt = generateSalt();
    const newKek = await deriveWrappingKey('new-pw', newSalt);
    const rewrapped = await rewrapMasterKeys(wrappedKeys, oldKek, newKek);

    const unwrappedNew = await unwrapMasterKeys(rewrapped, newKek);
    expect(await decryptValue(cipher, unwrappedNew.encryptionKey)).toBe('secret-hold');

    const backupJson = await encryptVaultBackup([{ title: 'Tax', counterparty: 'IRS' }], 'backup-pass');
    await expect(decryptVaultBackup(backupJson)).rejects.toThrow('Passphrase required');
    await expect(decryptVaultBackup(backupJson, 'wrong-pass')).rejects.toThrow();
    const decrypted = await decryptVaultBackup(backupJson, 'backup-pass');
    expect(decrypted).toEqual([{ title: 'Tax', counterparty: 'IRS' }]);
  });
});
