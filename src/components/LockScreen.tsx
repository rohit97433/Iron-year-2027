import React, { useState } from 'react';
import { Lock, ShieldCheck, Upload, Eye, EyeOff, Flame, AlertCircle } from 'lucide-react';
import { parseBackupFile } from '../lib/crypto';
import { importAllPhotosRaw, overwriteVaultWithSalt } from '../lib/storage';
import { VaultData } from '../types';

interface LockScreenProps {
  hasVault: boolean;
  onUnlock: (passphrase: string) => Promise<void>;
  onCreate: (passphrase: string) => Promise<void>;
  onRestored: (key: CryptoKey, data: VaultData) => void;
}

export const LockScreen: React.FC<LockScreenProps> = ({ hasVault, onUnlock, onCreate, onRestored }) => {
  const [pass, setPass] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [mode, setMode] = useState<'auth' | 'restore'>('auth');
  const [restoreText, setRestoreText] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (pass.length < 4) {
      setError('Use at least 4 characters (longer is stronger).');
      return;
    }
    if (!hasVault && mode === 'auth' && pass !== confirm) {
      setError('Passphrases do not match.');
      return;
    }
    setBusy(true);
    try {
      if (mode === 'restore') {
        if (!restoreText) throw new Error('Pick a .vault backup file first.');
        const { salt, key, vault, photos } = await parseBackupFile(restoreText, pass);
        await overwriteVaultWithSalt(salt, key, vault as unknown as VaultData);
        if (Object.keys(photos).length > 0) await importAllPhotosRaw(photos);
        onRestored(key, vault as unknown as VaultData);
      } else if (hasVault) {
        await onUnlock(pass);
      } else {
        await onCreate(pass);
      }
    } catch {
      setError(
        mode === 'restore'
          ? 'Could not decrypt backup. Check passphrase or file.'
          : hasVault
          ? 'Wrong passphrase. Access denied.'
          : 'Failed to initialize encrypted vault.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => setRestoreText(String(reader.result || ''));
    reader.readAsText(f);
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-obsidian-950 relative overflow-hidden">
      <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[560px] h-[360px] rounded-full bg-amber-500/10 blur-[110px] pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-[340px] h-[280px] rounded-full bg-orange-600/10 blur-[100px] pointer-events-none" />

      <div className="w-full max-w-md glass-card rounded-3xl p-7 sm:p-8 shadow-2xl border border-white/10 relative z-10 animate-slide-up">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center shadow-ember">
            <Flame className="w-6 h-6 text-obsidian-950" strokeWidth={2.5} />
          </div>
          <div>
            <h1 className="text-xl font-black tracking-tight text-white">IRON YEAR 2027</h1>
            <p className="text-xs text-zinc-400 font-medium">AES-256 Encrypted Local Vault · Zero Servers</p>
          </div>
        </div>

        <div className="mb-6">
          <h2 className="text-lg font-bold text-white">
            {mode === 'restore'
              ? 'Restore Encrypted .vault'
              : hasVault
              ? 'Unlock Your Cockpit'
              : 'Seal Your Private Vault'}
          </h2>
          <p className="text-sm text-zinc-400 mt-1 leading-relaxed">
            {mode === 'restore'
              ? 'Import your backup file and enter the passphrase used when exporting it.'
              : hasVault
              ? 'Your habits, logs, savings, and photos stay encrypted on this device.'
              : 'Create a master passphrase to encrypt everything inside your browser (IndexedDB). There is no recovery server—memorize it.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'restore' && (
            <label className="flex flex-col items-center justify-center gap-2 border border-dashed border-amber-500/40 rounded-2xl p-4 cursor-pointer hover:bg-amber-500/5 transition">
              <Upload className="w-5 h-5 text-amber-400" />
              <span className="text-xs font-semibold text-zinc-300">
                {restoreText ? 'Backup file loaded — ready to decrypt' : 'Choose .vault backup file'}
              </span>
              <input type="file" accept=".vault,.json" className="hidden" onChange={handleFile} />
            </label>
          )}

          <div className="relative">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
              Master Passphrase
            </label>
            <div className="relative">
              <input
                type={show ? 'text' : 'password'}
                value={pass}
                onChange={(e) => setPass(e.target.value)}
                autoFocus
                placeholder="Enter passphrase..."
                className="w-full rounded-xl bg-obsidian-900 border border-white/10 px-4 py-3 pr-11 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-amber-500/70 focus:ring-2 focus:ring-amber-500/20 transition"
              />
              <button
                type="button"
                onClick={() => setShow((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white"
              >
                {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {!hasVault && mode === 'auth' && (
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
                Confirm Passphrase
              </label>
              <input
                type={show ? 'text' : 'password'}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                placeholder="Repeat passphrase..."
                className="w-full rounded-xl bg-obsidian-900 border border-white/10 px-4 py-3 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-amber-500/70 focus:ring-2 focus:ring-amber-500/20 transition"
              />
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-xl bg-rose-500/10 border border-rose-500/30 px-3.5 py-2.5 text-xs text-rose-200">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-obsidian-950 font-bold text-sm py-3.5 shadow-ember transition active:scale-[0.98] disabled:opacity-50"
          >
            {busy ? (
              <span className="animate-pulse">Decrypting Vault...</span>
            ) : mode === 'restore' ? (
              <>
                <ShieldCheck className="w-4 h-4" /> Restore &amp; Unlock
              </>
            ) : hasVault ? (
              <>
                <Lock className="w-4 h-4" /> Unlock Cockpit
              </>
            ) : (
              <>
                <ShieldCheck className="w-4 h-4" /> Create Encrypted Vault
              </>
            )}
          </button>
        </form>

        <div className="mt-5 pt-5 border-t border-white/5 flex items-center justify-between text-xs">
          <button
            type="button"
            onClick={() => {
              setMode(mode === 'auth' ? 'restore' : 'auth');
              setError('');
            }}
            className="text-zinc-400 hover:text-amber-400 font-medium transition"
          >
            {mode === 'auth' ? 'Have a .vault backup? Restore →' : '← Back to passphrase'}
          </button>
          <span className="text-zinc-500 font-mono">PBKDF2 · 256-bit</span>
        </div>
      </div>
    </div>
  );
};
