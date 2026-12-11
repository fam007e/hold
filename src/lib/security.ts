/**
 * Security Utilities using Web Crypto API
 * Implements Client-Side Encryption (AES-GCM) and Signing (HMAC)
 */

// Configuration
const PBKDF2_ITERATIONS = 600000;
const SALT_FIXED_PREFIX = "HOLD_APP_SECURE_SALT_v1_"; // Combined with UID for per-user salt

export interface EncryptedData {
  ciphertext: string; // Base64
  iv: string; // Base64
}

export interface SignedRecord<T> {
  data: T;
  signature: string; // Base64 HMAC
}

// Convert string to ArrayBuffer
function str2ab(str: string): Uint8Array {
  return new TextEncoder().encode(str);
}

// Convert ArrayBuffer to string
function ab2str(buf: ArrayBuffer): string {
  return new TextDecoder().decode(buf);
}

// Cross-platform crypto compatibility
const crypto = globalThis.crypto;

// Helper for Base64 (works in Browser and Node 20+)
function toBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return globalThis.btoa(binary);
}

function fromBase64(base64: string): Uint8Array {
  const binary_string = globalThis.atob(base64);
  const len = binary_string.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary_string.charCodeAt(i);
  }
  return bytes;
}

// Convert ArrayBuffer to Base64
function ab2base64(buf: ArrayBuffer): string {
  return toBase64(buf);
}

// Convert Base64 to ArrayBuffer
function base642ab(base64: string): Uint8Array {
  return fromBase64(base64);
}

/**
 * Derive a master key from the user's password and UID (used as salt)
 */
export async function deriveKey(password: string, uid: string): Promise<CryptoKey> {
  const salt = str2ab(`${SALT_FIXED_PREFIX}${uid}`);
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    str2ab(password) as any,
    { name: "PBKDF2" },
    false,
    ["deriveKey"]
  );

  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: salt as any,
      iterations: PBKDF2_ITERATIONS,
      hash: "SHA-256",
    },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    false, // Key not exportable
    ["encrypt", "decrypt"]
  );
}

/**
 * Derive a signing key from the master AES key (conceptually, or just derive from password again with different info)
 * To keep it simple, we'll derive a separate keyset from password.
 */
export async function deriveSigningKey(password: string, uid: string): Promise<CryptoKey> {
  const salt = str2ab(`${SALT_FIXED_PREFIX}${uid}_SIGNING`);
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    str2ab(password) as any,
    { name: "PBKDF2" },
    false,
    ["deriveKey"]
  );

  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: salt as any,
      iterations: PBKDF2_ITERATIONS,
      hash: "SHA-256",
    },
    keyMaterial,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

/**
 * Generate a random 128-bit salt (Base64) for per-user key wrapping.
 */
export function generateSalt(): string {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return ab2base64(salt.buffer);
}

/**
 * Derive an AES-GCM key-wrapping key (KEK) from a password and random salt.
 */
export async function deriveWrappingKey(password: string, saltBase64: string): Promise<CryptoKey> {
  const salt = base642ab(saltBase64);
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    str2ab(password) as any,
    { name: "PBKDF2" },
    false,
    ["deriveKey"]
  );

  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: salt as any,
      iterations: PBKDF2_ITERATIONS,
      hash: "SHA-256",
    },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

async function importRawMasterKeys(
  rawEnc: Uint8Array,
  rawSign: Uint8Array
): Promise<{ encryptionKey: CryptoKey; signingKey: CryptoKey }> {
  const encryptionKey = await crypto.subtle.importKey(
    "raw",
    rawEnc as any,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
  const signingKey = await crypto.subtle.importKey(
    "raw",
    rawSign as any,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
  return { encryptionKey, signingKey };
}

/**
 * Generate random 256-bit master keys and wrap them with the password-derived KEK.
 */
export async function createWrappedMasterKeys(wrappingKey: CryptoKey): Promise<{
  wrappedKeys: EncryptedData;
  encryptionKey: CryptoKey;
  signingKey: CryptoKey;
}> {
  const rawEnc = crypto.getRandomValues(new Uint8Array(32));
  const rawSign = crypto.getRandomValues(new Uint8Array(32));
  const payload = JSON.stringify({
    enc: ab2base64(rawEnc.buffer),
    sign: ab2base64(rawSign.buffer),
  });
  const wrappedKeys = await encryptValue(payload, wrappingKey);
  const { encryptionKey, signingKey } = await importRawMasterKeys(rawEnc, rawSign);
  return { wrappedKeys, encryptionKey, signingKey };
}

/**
 * Unwrap and import master keys using the password-derived KEK.
 * Throws if the password is incorrect (AES-GCM authentication fails).
 */
export async function unwrapMasterKeys(
  wrappedKeys: EncryptedData,
  wrappingKey: CryptoKey
): Promise<{ encryptionKey: CryptoKey; signingKey: CryptoKey }> {
  const decrypted = await decryptValue(wrappedKeys, wrappingKey);
  const parsed = JSON.parse(decrypted) as { enc: string; sign: string };
  if (!parsed?.enc || !parsed?.sign) {
    throw new Error("Invalid wrapped key payload");
  }
  return importRawMasterKeys(base642ab(parsed.enc), base642ab(parsed.sign));
}

/**
 * Re-wrap existing master keys with a new KEK without exposing raw keys in app state.
 */
export async function rewrapMasterKeys(
  wrappedKeys: EncryptedData,
  oldWrappingKey: CryptoKey,
  newWrappingKey: CryptoKey
): Promise<EncryptedData> {
  const decrypted = await decryptValue(wrappedKeys, oldWrappingKey);
  const parsed = JSON.parse(decrypted) as { enc?: string; sign?: string };
  if (!parsed?.enc || !parsed?.sign) {
    throw new Error("Invalid wrapped key payload");
  }
  return encryptValue(decrypted, newWrappingKey);
}

export interface EncryptedVaultBackup {
  format: 'hold-encrypted-backup';
  version: 1;
  salt: string;
  payload: EncryptedData;
}

/**
 * Encrypt an exported vault array with a user-supplied backup passphrase.
 */
export async function encryptVaultBackup(records: unknown[], passphrase: string): Promise<string> {
  if (!passphrase) {
    throw new Error("Backup passphrase is required");
  }
  const salt = generateSalt();
  const key = await deriveWrappingKey(passphrase, salt);
  const payload = await encryptValue(JSON.stringify(records), key);
  const backup: EncryptedVaultBackup = {
    format: 'hold-encrypted-backup',
    version: 1,
    salt,
    payload,
  };
  return JSON.stringify(backup, null, 2);
}

/**
 * Parse a plaintext or passphrase-encrypted vault backup.
 */
export async function decryptVaultBackup(rawJson: string, passphrase?: string): Promise<unknown[]> {
  const parsed = JSON.parse(rawJson) as unknown;
  if (Array.isArray(parsed)) {
    return parsed;
  }
  if (
    parsed &&
    typeof parsed === 'object' &&
    (parsed as EncryptedVaultBackup).format === 'hold-encrypted-backup'
  ) {
    if (!passphrase) {
      throw new Error("Passphrase required to decrypt this backup");
    }
    const backup = parsed as EncryptedVaultBackup;
    const key = await deriveWrappingKey(passphrase, backup.salt);
    const plaintext = await decryptValue(backup.payload, key);
    const records = JSON.parse(plaintext) as unknown;
    if (!Array.isArray(records)) {
      throw new Error("Decrypted backup does not contain a hold array");
    }
    return records;
  }
  throw new Error("Unrecognized backup file format");
}

/**
 * Encrypt a string value
 */
export async function encryptValue(text: string, key: CryptoKey): Promise<EncryptedData> {
  const encoded = str2ab(text);
  return encryptBuffer(encoded, key);
}

/**
 * Encrypt a buffer (binary data)
 */
export async function encryptBuffer(data: any, key: CryptoKey): Promise<EncryptedData> {
  const iv = crypto.getRandomValues(new Uint8Array(12)); // 96-bit IV for GCM

  const ciphertext = await crypto.subtle.encrypt(
    {
      name: "AES-GCM",
      iv: iv as any,
    },
    key,
    data as any
  );

  return {
    ciphertext: ab2base64(ciphertext),
    iv: ab2base64(iv.buffer),
  };
}

/**
 * Decrypt a string value
 */
export async function decryptValue(data: EncryptedData, key: CryptoKey): Promise<string> {
  const decrypted = await decryptBuffer(data, key);
  return ab2str(decrypted);
}

/**
 * Decrypt a buffer (binary data)
 */
export async function decryptBuffer(data: EncryptedData, key: CryptoKey): Promise<ArrayBuffer> {
  try {
    const ciphertext = base642ab(data.ciphertext);
    const iv = base642ab(data.iv);

    const decrypted = await crypto.subtle.decrypt(
      {
        name: "AES-GCM",
        iv: iv as any,
      },
      key,
      ciphertext as any
    );

    return decrypted;
  } catch (e) {
    console.error("Decryption failed:", e);
    throw new Error("Failed to decrypt data", { cause: e });
  }
}

/**
 * Recursively sort object keys for deterministic JSON canonicalization.
 * Avoids JSON.stringify's array-replacer pitfall, which drops nested keys.
 */
export function canonicalizeRecord(value: unknown): string {
  const sortDeep = (val: unknown): unknown => {
    if (val === null || typeof val !== 'object') {
      return val;
    }
    if (Array.isArray(val)) {
      return val.map(sortDeep);
    }
    if (val instanceof Date) {
      return val.toISOString();
    }
    const obj = val as Record<string, unknown>;
    if (typeof obj.toJSON === 'function') {
      return sortDeep((obj.toJSON as () => unknown)());
    }
    const sorted: Record<string, unknown> = {};
    for (const k of Object.keys(obj).sort()) {
      if (obj[k] !== undefined) {
        sorted[k] = sortDeep(obj[k]);
      }
    }
    return sorted;
  };

  return JSON.stringify(sortDeep(value));
}

/**
 * Sign a record (data object)
 */
export async function signRecord(data: unknown, key: CryptoKey): Promise<string> {
  const canonicalString = canonicalizeRecord(data);
  const encoded = str2ab(canonicalString);

  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoded as any
  );

  return ab2base64(signature);
}

/**
 * Verify a record's signature
 */
export async function verifyRecord(data: unknown, signature: string, key: CryptoKey): Promise<boolean> {
  const canonicalString = canonicalizeRecord(data);
  const encoded = str2ab(canonicalString);
  const signatureBytes = base642ab(signature);

  return crypto.subtle.verify(
    "HMAC",
    key,
    signatureBytes as any,
    encoded as any
  );
}
