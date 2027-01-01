// Real client-side PBKDF2 + AES-256-GCM encryption via Web Crypto API

const PBKDF2_ITERATIONS = 180000;

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function fromBase64(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function deriveKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey('raw', enc.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export function randomSalt(len = 16): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(len));
}

export interface EncryptedPayload {
  iv: string;
  ct: string;
}

export async function encryptJSON(data: unknown, key: CryptoKey): Promise<EncryptedPayload> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(JSON.stringify(data));
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);
  return { iv: toBase64(iv), ct: toBase64(new Uint8Array(cipher)) };
}

export async function decryptJSON<T>(payload: EncryptedPayload, key: CryptoKey): Promise<T> {
  const iv = fromBase64(payload.iv);
  const ct = fromBase64(payload.ct);
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    ct as BufferSource
  );
  return JSON.parse(new TextDecoder().decode(plain)) as T;
}

export async function encryptText(text: string, key: CryptoKey): Promise<EncryptedPayload> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(text);
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);
  return { iv: toBase64(iv), ct: toBase64(new Uint8Array(cipher)) };
}

export async function decryptText(payload: EncryptedPayload, key: CryptoKey): Promise<string> {
  const iv = fromBase64(payload.iv);
  const ct = fromBase64(payload.ct);
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    ct as BufferSource
  );
  return new TextDecoder().decode(plain);
}

export interface VaultBackupFile {
  magic: 'IRON_YEAR_2027_VAULT';
  version: 1;
  salt: string;
  exportedAt: string;
  includesPhotos: boolean;
  data: EncryptedPayload;
  photos?: Record<string, EncryptedPayload>;
}

export async function buildBackupFile(
  passphrase: string,
  vaultJson: unknown,
  encryptedPhotos?: Record<string, EncryptedPayload>
): Promise<VaultBackupFile> {
  const salt = randomSalt();
  const key = await deriveKey(passphrase, salt);
  const data = await encryptJSON(vaultJson, key);
  return {
    magic: 'IRON_YEAR_2027_VAULT',
    version: 1,
    salt: toBase64(salt),
    exportedAt: new Date().toISOString(),
    includesPhotos: Boolean(encryptedPhotos && Object.keys(encryptedPhotos).length > 0),
    data,
    photos: encryptedPhotos,
  };
}

export async function parseBackupFile(fileText: string, passphrase: string) {
  const parsed = JSON.parse(fileText) as VaultBackupFile;
  if (parsed.magic !== 'IRON_YEAR_2027_VAULT') throw new Error('Invalid vault file');
  const salt = fromBase64(parsed.salt);
  const key = await deriveKey(passphrase, salt);
  const vault = await decryptJSON<Record<string, unknown>>(parsed.data, key);
  return { salt, key, vault, photos: parsed.photos || {} };
}

export { toBase64, fromBase64 };
