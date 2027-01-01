import { EncryptedPayload, deriveKey, encryptJSON, decryptJSON, encryptText, decryptText, randomSalt, toBase64, fromBase64 } from './crypto';
import { VaultData } from '../types';

const DB_NAME = 'iron_year_2027_db';
const DB_VERSION = 1;
const STORE_META = 'meta';
const STORE_PHOTOS = 'photos';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_META)) db.createObjectStore(STORE_META);
      if (!db.objectStoreNames.contains(STORE_PHOTOS)) db.createObjectStore(STORE_PHOTOS);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet<T>(store: string, key: string): Promise<T | undefined> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readonly');
    const req = tx.objectStore(store).get(key);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error);
  });
}

async function idbPut<T>(store: string, key: string, value: T): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readwrite');
    tx.objectStore(store).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function idbDelete(store: string, key: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readwrite');
    tx.objectStore(store).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function idbAllKeys(store: string): Promise<string[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readonly');
    const req = tx.objectStore(store).getAllKeys();
    req.onsuccess = () => resolve(req.result as string[]);
    req.onerror = () => reject(req.error);
  });
}

export async function requestPersistentStorage(): Promise<boolean> {
  if (navigator.storage && navigator.storage.persist) {
    try {
      return await navigator.storage.persist();
    } catch {
      return false;
    }
  }
  return false;
}

export async function hasExistingVault(): Promise<boolean> {
  const salt = await idbGet<string>(STORE_META, 'salt');
  const payload = await idbGet<EncryptedPayload>(STORE_META, 'vault');
  return Boolean(salt && payload);
}

export async function initVault(passphrase: string, initialData: VaultData): Promise<CryptoKey> {
  const salt = randomSalt();
  const key = await deriveKey(passphrase, salt);
  const encrypted = await encryptJSON(initialData, key);
  await idbPut(STORE_META, 'salt', toBase64(salt));
  await idbPut(STORE_META, 'vault', encrypted);
  await requestPersistentStorage();
  return key;
}

export async function unlockVault(passphrase: string): Promise<{ key: CryptoKey; data: VaultData }> {
  const saltB64 = await idbGet<string>(STORE_META, 'salt');
  const payload = await idbGet<EncryptedPayload>(STORE_META, 'vault');
  if (!saltB64 || !payload) throw new Error('No vault found');
  const key = await deriveKey(passphrase, fromBase64(saltB64));
  const data = await decryptJSON<VaultData>(payload, key);
  return { key, data };
}

export async function saveVault(data: VaultData, key: CryptoKey): Promise<void> {
  const encrypted = await encryptJSON(data, key);
  await idbPut(STORE_META, 'vault', encrypted);
}

export async function overwriteVaultWithSalt(salt: Uint8Array, key: CryptoKey, data: VaultData): Promise<void> {
  const encrypted = await encryptJSON(data, key);
  await idbPut(STORE_META, 'salt', toBase64(salt));
  await idbPut(STORE_META, 'vault', encrypted);
}

// Compress uploaded body photo on hidden canvas (~1080px max, JPEG 0.78 ~150-240 KB)
export async function compressImageFile(file: File, maxDim = 1080, quality = 0.78): Promise<{ dataUrl: string; sizeBytes: number }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas unavailable'));
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve({ dataUrl, sizeBytes: Math.round((dataUrl.length * 3) / 4) });
      };
      img.onerror = reject;
      img.src = reader.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export async function saveEncryptedPhoto(id: string, dataUrl: string, key: CryptoKey): Promise<void> {
  const encrypted = await encryptText(dataUrl, key);
  await idbPut(STORE_PHOTOS, id, encrypted);
}

export async function loadEncryptedPhoto(id: string, key: CryptoKey): Promise<string | null> {
  const payload = await idbGet<EncryptedPayload>(STORE_PHOTOS, id);
  if (!payload) return null;
  return decryptText(payload, key);
}

export async function deleteEncryptedPhoto(id: string): Promise<void> {
  await idbDelete(STORE_PHOTOS, id);
}

export async function exportAllPhotosRaw(): Promise<Record<string, EncryptedPayload>> {
  const keys = await idbAllKeys(STORE_PHOTOS);
  const map: Record<string, EncryptedPayload> = {};
  for (const k of keys) {
    const p = await idbGet<EncryptedPayload>(STORE_PHOTOS, k);
    if (p) map[k] = p;
  }
  return map;
}

export async function importAllPhotosRaw(photos: Record<string, EncryptedPayload>): Promise<void> {
  for (const [k, p] of Object.entries(photos)) {
    await idbPut(STORE_PHOTOS, k, p);
  }
}

export async function reencryptAllWithNewPassphrase(
  oldKey: CryptoKey,
  newPassphrase: string,
  data: VaultData
): Promise<CryptoKey> {
  const newSalt = randomSalt();
  const newKey = await deriveKey(newPassphrase, newSalt);
  // Re-encrypt photos
  const keys = await idbAllKeys(STORE_PHOTOS);
  for (const id of keys) {
    const enc = await idbGet<EncryptedPayload>(STORE_PHOTOS, id);
    if (enc) {
      const plain = await decryptText(enc, oldKey);
      const next = await encryptText(plain, newKey);
      await idbPut(STORE_PHOTOS, id, next);
    }
  }
  const encVault = await encryptJSON(data, newKey);
  await idbPut(STORE_META, 'salt', toBase64(newSalt));
  await idbPut(STORE_META, 'vault', encVault);
  return newKey;
}
