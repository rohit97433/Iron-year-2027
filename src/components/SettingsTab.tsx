import React, { useState } from 'react';
import { Settings, Download, Upload, Bell, CalendarPlus, Shield, Plus, Trash2, Lock, Cloud, RefreshCw, ArrowUpFromLine, ArrowDownToLine } from 'lucide-react';
import { buildBackupFile, parseBackupFile } from '../lib/crypto';
import { exportAllPhotosRaw, importAllPhotosRaw, overwriteVaultWithSalt, reencryptAllWithNewPassphrase } from '../lib/storage';
import { downloadRemindersICS } from '../lib/ics';
import { downloadVaultFromDrive, findVaultFileOnDrive, getDriveAccessToken, uploadVaultToDrive } from '../lib/googleDrive';
import { VaultData } from '../types';

interface SettingsTabProps {
  vault: VaultData;
  cryptoKey: CryptoKey;
  onUpdateSettings: (patch: Partial<VaultData['settings']>) => void;
  onLockNow: () => void;
  onRestored: (key: CryptoKey, data: VaultData) => void;
  onNewKey: (key: CryptoKey) => void;
  notify: (msg: string) => void;
}

export const SettingsTab: React.FC<SettingsTabProps> = ({
  vault,
  cryptoKey,
  onUpdateSettings,
  onLockNow,
  onRestored,
  onNewKey,
  notify,
}) => {
  const [codeWord, setCodeWord] = useState(vault.settings.ironRuleCodeWord);
  const [exportPass, setExportPass] = useState('');
  const [skipPhotos, setSkipPhotos] = useState(false);
  const [importPass, setImportPass] = useState('');
  const [importText, setImportText] = useState('');
  const [newPass, setNewPass] = useState('');
  const [quoteText, setQuoteText] = useState('');
  const [driveClientId, setDriveClientId] = useState(vault.settings.googleDriveClientId || '');
  const [drivePass, setDrivePass] = useState('');
  const [driveBusy, setDriveBusy] = useState(false);
  const [driveIncludePhotos, setDriveIncludePhotos] = useState(vault.settings.driveIncludePhotos ?? true);

  const handleExport = async () => {
    if (exportPass.length < 4) return notify('Enter a passphrase (4+ chars) to encrypt the backup.');
    const photos = skipPhotos ? undefined : await exportAllPhotosRaw();
    const fileObj = await buildBackupFile(exportPass, vault, photos);
    const blob = new Blob([JSON.stringify(fileObj)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `iron-year-2027-${skipPhotos ? 'lite' : 'full'}.vault`;
    a.click();
    URL.revokeObjectURL(url);
    setExportPass('');
    notify(`Encrypted ${skipPhotos ? 'lite' : 'full'} .vault exported!`);
  };

  const handleImport = async () => {
    try {
      if (!importText || importPass.length < 4) return notify('Pick a .vault file and enter its passphrase.');
      const { salt, key, vault: restored, photos } = await parseBackupFile(importText, importPass);
      await overwriteVaultWithSalt(salt, key, restored as unknown as VaultData);
      if (Object.keys(photos).length > 0) await importAllPhotosRaw(photos);
      onRestored(key, restored as unknown as VaultData);
      notify('Vault restored and decrypted successfully!');
    } catch {
      notify('Failed to decrypt .vault file — check passphrase.');
    }
  };

  const handleChangePass = async () => {
    if (newPass.length < 4) return notify('New passphrase must be 4+ characters.');
    const nextKey = await reencryptAllWithNewPassphrase(cryptoKey, newPass, vault);
    onNewKey(nextKey);
    setNewPass('');
    notify('Passphrase updated — vault and photos re-encrypted!');
  };

  const enableBrowserNotifs = async () => {
    if (!('Notification' in window)) return notify('Browser does not support notifications.');
    const res = await Notification.requestPermission();
    onUpdateSettings({ reminders: { ...vault.settings.reminders, browserEnabled: res === 'granted' } });
    notify(res === 'granted' ? 'Desktop pop-up notifications enabled!' : 'Permission denied in browser settings.');
  };

  const handleDrivePush = async () => {
    const cid = driveClientId.trim();
    if (!cid) return notify('Paste your Google OAuth Client ID first.');
    if (drivePass.length < 4) return notify('Enter your vault passphrase to encrypt before uploading.');
    setDriveBusy(true);
    try {
      const token = await getDriveAccessToken(cid);
      const remote = await findVaultFileOnDrive(token, vault.settings.googleDriveFileId);
      if (remote && vault.settings.lastDriveSyncAt && remote.modifiedTime > vault.settings.lastDriveSyncAt) {
        const proceed = window.confirm(
          `Google Drive has a newer backup (${new Date(remote.modifiedTime).toLocaleString()}). Overwrite it with this device?`
        );
        if (!proceed) {
          setDriveBusy(false);
          return;
        }
      }
      const photos = driveIncludePhotos ? await exportAllPhotosRaw() : undefined;
      const nextVault: VaultData = {
        ...vault,
        lastModifiedAt: new Date().toISOString(),
        settings: { ...vault.settings, googleDriveClientId: cid, driveIncludePhotos },
      };
      const fileObj = await buildBackupFile(drivePass, nextVault, photos);
      const saved = await uploadVaultToDrive(token, JSON.stringify(fileObj), remote?.id);
      onUpdateSettings({
        googleDriveClientId: cid,
        googleDriveFileId: saved.id,
        lastDriveSyncAt: saved.modifiedTime,
        driveIncludePhotos,
      });
      setDrivePass('');
      notify(`Encrypted vault pushed to Google Drive! (${new Date(saved.modifiedTime).toLocaleTimeString()})`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Google Drive push failed.');
    } finally {
      setDriveBusy(false);
    }
  };

  const handleDrivePull = async () => {
    const cid = driveClientId.trim();
    if (!cid) return notify('Paste your Google OAuth Client ID first.');
    if (drivePass.length < 4) return notify('Enter your vault passphrase to decrypt the Drive backup.');
    setDriveBusy(true);
    try {
      const token = await getDriveAccessToken(cid);
      const remote = await findVaultFileOnDrive(token, vault.settings.googleDriveFileId);
      if (!remote) return notify('No iron-year-2027.vault file found in Google Drive yet.');
      const raw = await downloadVaultFromDrive(token, remote.id);
      const { salt, key, vault: restored, photos } = await parseBackupFile(raw, drivePass);
      const restoredData = restored as unknown as VaultData;
      restoredData.settings = {
        ...restoredData.settings,
        googleDriveClientId: cid,
        googleDriveFileId: remote.id,
        lastDriveSyncAt: remote.modifiedTime,
      };
      await overwriteVaultWithSalt(salt, key, restoredData);
      if (Object.keys(photos).length > 0) await importAllPhotosRaw(photos);
      onRestored(key, restoredData);
      setDrivePass('');
      notify(`Synced latest vault from Google Drive (${new Date(remote.modifiedTime).toLocaleString()})!`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Google Drive pull failed — check passphrase.');
    } finally {
      setDriveBusy(false);
    }
  };

  const addCustomQuote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quoteText.trim()) return;
    onUpdateSettings({
      customQuotes: [{ id: `cq_${Date.now()}`, text: quoteText.trim(), tag: 'Personal' }, ...vault.settings.customQuotes],
    });
    setQuoteText('');
    notify('Added personal fire line.');
  };

  return (
    <div className="space-y-6 animate-slide-up">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-black tracking-tight text-white flex items-center gap-2">
            <Settings className="w-6 h-6 text-amber-400" /> Settings, Backup &amp; Security
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">Encrypted `.vault` sync between laptop &amp; phone, reminders, code words &amp; custom lines.</p>
        </div>
        <button
          onClick={onLockNow}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 font-bold text-xs hover:bg-rose-500/25 transition"
        >
          <Lock className="w-4 h-4" /> Lock Vault Now
        </button>
      </div>

      {/* Google Drive End-to-End Encrypted Sync */}
      <div className="glass-card rounded-3xl p-5 border border-cyan-500/25 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Cloud className="w-5 h-5 text-cyan-400" />
            <div>
              <h3 className="text-sm font-black text-white">Google Drive Encrypted Sync (drive.file)</h3>
              <p className="text-[11px] text-zinc-400">
                App only touches its own single <code className="text-cyan-300">iron-year-2027.vault</code> ciphertext file. Zero other Drive access.
              </p>
            </div>
          </div>
          {vault.settings.lastDriveSyncAt && (
            <span className="px-2.5 py-1 rounded-full bg-cyan-500/15 border border-cyan-500/30 text-[10px] font-mono font-bold text-cyan-200">
              Last synced: {new Date(vault.settings.lastDriveSyncAt).toLocaleString()}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          <div>
            <label className="block text-[10px] font-bold uppercase text-zinc-400 mb-1">Google OAuth Client ID (public-safe)</label>
            <div className="flex gap-2">
              <input
                value={driveClientId}
                onChange={(e) => setDriveClientId(e.target.value)}
                placeholder="123456789-abc.apps.googleusercontent.com"
                className="flex-1 rounded-xl bg-obsidian-950 border border-white/10 px-3 py-2 text-xs text-white font-mono"
              />
              <button
                onClick={() => {
                  onUpdateSettings({ googleDriveClientId: driveClientId.trim(), driveIncludePhotos });
                  notify('Drive Client ID saved inside encrypted vault.');
                }}
                className="px-3 py-2 rounded-xl bg-white/10 text-white font-bold text-xs hover:bg-white/20"
              >
                Save ID
              </button>
            </div>
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase text-zinc-400 mb-1">Vault Passphrase (for encrypting/decrypting)</label>
            <input
              type="password"
              value={drivePass}
              onChange={(e) => setDrivePass(e.target.value)}
              placeholder="Enter passphrase to Push or Pull..."
              className="w-full rounded-xl bg-obsidian-950 border border-white/10 px-3 py-2 text-xs text-white"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={driveIncludePhotos}
              onChange={(e) => {
                setDriveIncludePhotos(e.target.checked);
                onUpdateSettings({ driveIncludePhotos: e.target.checked });
              }}
              className="accent-cyan-400"
            />
            Include encrypted progress photos in Drive sync
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              disabled={driveBusy}
              onClick={handleDrivePush}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-obsidian-950 font-black text-xs disabled:opacity-50"
            >
              {driveBusy ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <ArrowUpFromLine className="w-3.5 h-3.5" />}
              Push to Drive
            </button>
            <button
              disabled={driveBusy}
              onClick={handleDrivePull}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-200 hover:bg-emerald-500/30 font-bold text-xs disabled:opacity-50"
            >
              <ArrowDownToLine className="w-3.5 h-3.5" /> Pull Latest from Drive
            </button>
          </div>
        </div>
      </div>

      {/* Encrypted Backup & Restore */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="glass-card rounded-3xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Download className="w-5 h-5 text-amber-400" />
            <h3 className="text-sm font-black text-white">Export Encrypted `.vault` Backup</h3>
          </div>
          <p className="text-xs text-zinc-400">Save to Google Drive or self-chat to move cleanly between laptop and phone.</p>
          <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
            <input type="checkbox" checked={skipPhotos} onChange={(e) => setSkipPhotos(e.target.checked)} className="accent-amber-500" />
            Skip progress photos (tiny daily sync file, &lt;50 KB)
          </label>
          <div className="flex gap-2">
            <input
              type="password"
              value={exportPass}
              onChange={(e) => setExportPass(e.target.value)}
              placeholder="Backup passphrase..."
              className="flex-1 rounded-xl bg-obsidian-950 border border-white/10 px-3 py-2 text-xs text-white"
            />
            <button onClick={handleExport} className="px-4 py-2 rounded-xl bg-amber-500 text-obsidian-950 font-black text-xs">
              Export
            </button>
          </div>
        </div>

        <div className="glass-card rounded-3xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Upload className="w-5 h-5 text-emerald-400" />
            <h3 className="text-sm font-black text-white">Import `.vault` Backup</h3>
          </div>
          <input
            type="file"
            accept=".vault,.json"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              const r = new FileReader();
              r.onload = () => setImportText(String(r.result || ''));
              r.readAsText(f);
            }}
            className="block w-full text-xs text-zinc-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-obsidian-850 file:text-zinc-200 file:font-bold"
          />
          <div className="flex gap-2">
            <input
              type="password"
              value={importPass}
              onChange={(e) => setImportPass(e.target.value)}
              placeholder="Backup passphrase..."
              className="flex-1 rounded-xl bg-obsidian-950 border border-white/10 px-3 py-2 text-xs text-white"
            />
            <button onClick={handleImport} className="px-4 py-2 rounded-xl bg-emerald-500 text-obsidian-950 font-black text-xs">
              Restore
            </button>
          </div>
        </div>
      </div>

      {/* Privacy & Code Word */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="glass-card rounded-3xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-amber-400" />
            <h3 className="text-sm font-black text-white">Privacy &amp; Code Word</h3>
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase text-zinc-400 mb-1">Discreet Code Word (replaces private rule label)</label>
            <div className="flex gap-2">
              <input
                value={codeWord}
                onChange={(e) => setCodeWord(e.target.value)}
                className="flex-1 rounded-xl bg-obsidian-950 border border-white/10 px-3 py-2 text-xs text-white"
              />
              <button
                onClick={() => {
                  onUpdateSettings({ ironRuleCodeWord: codeWord.trim() || 'Iron Rule' });
                  notify('Code word updated.');
                }}
                className="px-4 py-2 rounded-xl bg-amber-500 text-obsidian-950 font-black text-xs"
              >
                Save
              </button>
            </div>
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase text-zinc-400 mb-1">Change Master Passphrase</label>
            <div className="flex gap-2">
              <input
                type="password"
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
                placeholder="New passphrase..."
                className="flex-1 rounded-xl bg-obsidian-950 border border-white/10 px-3 py-2 text-xs text-white"
              />
              <button onClick={handleChangePass} className="px-4 py-2 rounded-xl bg-white/10 text-white font-bold text-xs hover:bg-white/20">
                Re-encrypt
              </button>
            </div>
          </div>
        </div>

        {/* Notifications & .ics Export */}
        <div className="glass-card rounded-3xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-amber-400" />
            <h3 className="text-sm font-black text-white">Reminder Times &amp; Alarms</h3>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(['morning', 'midday', 'evening'] as const).map((k) => (
              <div key={k}>
                <label className="block text-[10px] font-bold uppercase text-zinc-400 mb-1">{k}</label>
                <input
                  type="time"
                  value={vault.settings.reminders[k]}
                  onChange={(e) => onUpdateSettings({ reminders: { ...vault.settings.reminders, [k]: e.target.value } })}
                  className="w-full rounded-xl bg-obsidian-950 border border-white/10 px-2 py-2 text-xs text-white"
                />
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            <button onClick={enableBrowserNotifs} className="px-3.5 py-2 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-300 font-bold text-xs">
              {vault.settings.reminders.browserEnabled ? 'OS Pop-ups Active' : 'Enable OS Pop-ups'}
            </button>
            <button
              onClick={() => {
                downloadRemindersICS(vault.settings.reminders.morning, vault.settings.reminders.midday, vault.settings.reminders.evening);
                notify('.ics calendar alarm file downloaded!');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 font-bold text-xs"
            >
              <CalendarPlus className="w-3.5 h-3.5" /> Export `.ics` Alarms
            </button>
          </div>
        </div>
      </div>

      {/* Personal Fire Lines */}
      <div className="glass-card rounded-3xl p-5 space-y-3">
        <h3 className="text-sm font-black text-white">Add Your Own Fire Lines</h3>
        <form onSubmit={addCustomQuote} className="flex gap-2">
          <input
            value={quoteText}
            onChange={(e) => setQuoteText(e.target.value)}
            placeholder="Write a line that hits you straight in the chest..."
            className="flex-1 rounded-xl bg-obsidian-950 border border-white/10 px-3 py-2 text-xs text-white"
          />
          <button type="submit" className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-amber-500 text-obsidian-950 font-black text-xs">
            <Plus className="w-4 h-4" /> Add
          </button>
        </form>
        <div className="space-y-1.5">
          {vault.settings.customQuotes.map((q) => (
            <div key={q.id} className="flex items-center justify-between gap-2 rounded-xl bg-obsidian-850 border border-white/5 px-3 py-2 text-xs text-zinc-200">
              <span>“{q.text}”</span>
              <button
                onClick={() =>
                  onUpdateSettings({ customQuotes: vault.settings.customQuotes.filter((x) => x.id !== q.id) })
                }
                className="text-zinc-500 hover:text-rose-400"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
