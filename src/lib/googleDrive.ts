// Zero-backend Google Drive Sync using Google Identity Services + drive.file scope
// Only ever accesses the single encrypted 'iron-year-2027.vault' file it creates.

const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
const VAULT_FILENAME = 'iron-year-2027.vault';

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (resp: { access_token?: string; error?: string }) => void;
            error_callback?: (err: { type?: string; message?: string }) => void;
          }) => { requestAccessToken: (opts?: { prompt?: string }) => void };
        };
      };
    };
  }
}

let gisLoadPromise: Promise<void> | null = null;
let cachedToken: { token: string; expiresAt: number } | null = null;

function loadGIS(): Promise<void> {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  if (gisLoadPromise) return gisLoadPromise;
  gisLoadPromise = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.defer = true;
    s.onload = () => resolve();
    s.onerror = () => {
      gisLoadPromise = null;
      reject(new Error('Could not load Google Sign-In script. Check internet connection.'));
    };
    document.head.appendChild(s);
  });
  return gisLoadPromise;
}

export async function getDriveAccessToken(clientId: string, forcePrompt = false): Promise<string> {
  if (!clientId.trim()) throw new Error('Enter your Google OAuth Client ID first.');
  if (!forcePrompt && cachedToken && Date.now() < cachedToken.expiresAt - 60_000) {
    return cachedToken.token;
  }
  await loadGIS();
  return new Promise((resolve, reject) => {
    const oauth2 = window.google?.accounts?.oauth2;
    if (!oauth2) return reject(new Error('Google OAuth client unavailable.'));
    const tokenClient = oauth2.initTokenClient({
      client_id: clientId.trim(),
      scope: DRIVE_SCOPE,
      callback: (resp) => {
        if (resp.error || !resp.access_token) {
          reject(new Error(resp.error || 'Google sign-in was cancelled.'));
          return;
        }
        // GIS access tokens last ~1 hour; held strictly in memory (never persisted)
        cachedToken = { token: resp.access_token, expiresAt: Date.now() + 55 * 60_000 };
        resolve(resp.access_token);
      },
      error_callback: (err) => {
        reject(new Error(err?.message || 'Google authentication popup closed.'));
      },
    });
    tokenClient.requestAccessToken({ prompt: forcePrompt ? 'consent' : '' });
  });
}

export function clearDriveToken() {
  cachedToken = null;
}

export interface DriveVaultMeta {
  id: string;
  name: string;
  modifiedTime: string;
  size?: string;
}

export async function findVaultFileOnDrive(token: string, knownFileId?: string): Promise<DriveVaultMeta | null> {
  if (knownFileId) {
    const r = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(knownFileId)}?fields=id,name,modifiedTime,size,trashed`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (r.ok) {
      const meta = await r.json();
      if (!meta.trashed) return meta as DriveVaultMeta;
    }
  }
  const q = encodeURIComponent(`name='${VAULT_FILENAME}' and trashed=false`);
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&orderBy=modifiedTime desc&pageSize=1&fields=files(id,name,modifiedTime,size)`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!res.ok) throw new Error('Failed to search Google Drive.');
  const data = await res.json();
  return (data.files && data.files[0]) || null;
}

export async function uploadVaultToDrive(token: string, jsonContent: string, existingFileId?: string): Promise<DriveVaultMeta> {
  const boundary = 'iron_year_2027_boundary_' + Date.now();
  const metadata = existingFileId
    ? { name: VAULT_FILENAME }
    : { name: VAULT_FILENAME, mimeType: 'application/json' };

  const body =
    `--${boundary}
` +
    `Content-Type: application/json; charset=UTF-8

` +
    `${JSON.stringify(metadata)}
` +
    `--${boundary}
` +
    `Content-Type: application/json

` +
    `${jsonContent}
` +
    `--${boundary}--`;

  const url = existingFileId
    ? `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(existingFileId)}?uploadType=multipart&fields=id,name,modifiedTime,size`
    : `https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,modifiedTime,size`;

  const res = await fetch(url, {
    method: existingFileId ? 'PATCH' : 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Drive upload failed (${res.status}): ${errText.slice(0, 120)}`);
  }
  return (await res.json()) as DriveVaultMeta;
}

export async function downloadVaultFromDrive(token: string, fileId: string): Promise<string> {
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(`Drive download failed (${res.status}).`);
  return res.text();
}
