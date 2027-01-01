import React, { useEffect, useState } from 'react';
import { Scale, Camera, Eye, EyeOff, Plus, Trash2, Dumbbell, SlidersHorizontal } from 'lucide-react';
import { compressImageFile, deleteEncryptedPhoto, loadEncryptedPhoto, saveEncryptedPhoto } from '../lib/storage';
import { BodyPhotoMeta, BodyWeightEntry, LiftPR, VaultData } from '../types';

interface BodyTabProps {
  todayISO: string;
  vault: VaultData;
  cryptoKey: CryptoKey;
  onAddWeight: (entry: BodyWeightEntry) => void;
  onDeleteWeight: (id: string) => void;
  onAddPR: (pr: LiftPR) => void;
  onDeletePR: (id: string) => void;
  onAddPhoto: (meta: BodyPhotoMeta) => void;
  onDeletePhoto: (id: string) => void;
  onToggleBlur: () => void;
}

export const BodyTab: React.FC<BodyTabProps> = ({
  todayISO,
  vault,
  cryptoKey,
  onAddWeight,
  onDeleteWeight,
  onAddPR,
  onDeletePR,
  onAddPhoto,
  onDeletePhoto,
  onToggleBlur,
}) => {
  const [weightKg, setWeightKg] = useState('');
  const [waistCm, setWaistCm] = useState('');
  const [wNote, setWNote] = useState('');

  const [exercise, setExercise] = useState('');
  const [prWeight, setPrWeight] = useState('');
  const [prReps, setPrReps] = useState('5');

  const [photoAngle, setPhotoAngle] = useState<'front' | 'side' | 'back'>('front');
  const [photoUrls, setPhotoUrls] = useState<Record<string, string>>({});
  const [uploading, setUploading] = useState(false);

  const [leftId, setLeftId] = useState<string>('');
  const [rightId, setRightId] = useState<string>('');
  const [sliderPos, setSliderPos] = useState(50);

  useEffect(() => {
    let alive = true;
    (async () => {
      const next: Record<string, string> = {};
      for (const p of vault.photos) {
        if (!photoUrls[p.id]) {
          const url = await loadEncryptedPhoto(p.id, cryptoKey);
          if (url) next[p.id] = url;
        }
      }
      if (alive && Object.keys(next).length > 0) {
        setPhotoUrls((prev) => ({ ...prev, ...next }));
      }
    })();
    if (vault.photos.length >= 2 && !leftId && !rightId) {
      setLeftId(vault.photos[vault.photos.length - 1].id);
      setRightId(vault.photos[0].id);
    }
    return () => {
      alive = false;
    };
  }, [vault.photos, cryptoKey]);

  const sortedWeights = [...vault.weights].sort((a, b) => a.date.localeCompare(b.date));
  const latestWeight = sortedWeights[sortedWeights.length - 1];
  const firstWeight = sortedWeights[0];
  const weightChange = latestWeight && firstWeight ? Number((latestWeight.weightKg - firstWeight.weightKg).toFixed(1)) : null;

  const submitWeight = (e: React.FormEvent) => {
    e.preventDefault();
    const w = parseFloat(weightKg);
    if (!w || w <= 0) return;
    onAddWeight({
      id: `w_${Date.now()}`,
      date: todayISO,
      weightKg: w,
      waistCm: waistCm ? parseFloat(waistCm) : undefined,
      note: wNote.trim() || undefined,
    });
    setWeightKg('');
    setWaistCm('');
    setWNote('');
  };

  const submitPR = (e: React.FormEvent) => {
    e.preventDefault();
    if (!exercise.trim() || !prWeight) return;
    onAddPR({
      id: `pr_${Date.now()}`,
      date: todayISO,
      exercise: exercise.trim(),
      weightKg: parseFloat(prWeight),
      reps: parseInt(prReps || '1', 10),
    });
    setExercise('');
    setPrWeight('');
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const { dataUrl, sizeBytes } = await compressImageFile(file);
      const id = `ph_${Date.now()}`;
      await saveEncryptedPhoto(id, dataUrl, cryptoKey);
      setPhotoUrls((prev) => ({ ...prev, [id]: dataUrl }));
      onAddPhoto({ id, date: todayISO, angle: photoAngle, sizeBytes });
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleDeletePhoto = async (id: string) => {
    await deleteEncryptedPhoto(id);
    onDeletePhoto(id);
  };

  // Build SVG Weight Chart
  const chartW = 560;
  const chartH = 180;
  const pad = 28;
  const vals = sortedWeights.map((w) => w.weightKg);
  const minV = vals.length ? Math.floor(Math.min(...vals) - 1) : 60;
  const maxV = vals.length ? Math.ceil(Math.max(...vals) + 1) : 80;
  const spanV = Math.max(1, maxV - minV);
  const points = sortedWeights.map((w, i) => {
    const x = sortedWeights.length === 1 ? chartW / 2 : pad + (i / (sortedWeights.length - 1)) * (chartW - pad * 2);
    const y = chartH - pad - ((w.weightKg - minV) / spanV) * (chartH - pad * 2);
    return { x, y, w };
  });
  const pathD = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');

  const leftUrl = leftId ? photoUrls[leftId] : '';
  const rightUrl = rightId ? photoUrls[rightId] : '';
  const blur = vault.settings.privacyBlurPhotos;

  return (
    <div className="space-y-6 animate-slide-up">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-black tracking-tight text-white flex items-center gap-2">
            <Scale className="w-6 h-6 text-amber-400" /> Body Tracker &amp; Encrypted Vault
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">Weight trend chart, measurements, gym PRs, and AES-256 encrypted progress photos.</p>
        </div>
        <button
          onClick={onToggleBlur}
          className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition ${
            blur ? 'bg-amber-500/15 border-amber-500/40 text-amber-300' : 'bg-white/5 border-white/10 text-zinc-300'
          }`}
        >
          {blur ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          {blur ? 'Privacy Blur ON' : 'Photos Visible'}
        </button>
      </div>

      {/* Weight Logger + Chart */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-5 glass-card rounded-3xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-black text-white">Log Body Weight</h3>
              <p className="text-[11px] text-zinc-400">
                {latestWeight ? `Latest: ${latestWeight.weightKg} kg` : 'No entries yet'}
                {weightChange !== null && (
                  <span className="ml-2 font-bold text-amber-400">
                    ({weightChange > 0 ? `+${weightChange}` : weightChange} kg vs Day 1)
                  </span>
                )}
              </p>
            </div>
          </div>

          <form onSubmit={submitWeight} className="space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[10px] font-bold uppercase text-zinc-400 mb-1">Weight (kg) *</label>
                <input
                  type="number"
                  step="0.1"
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  placeholder="72.5"
                  className="w-full rounded-xl bg-obsidian-950 border border-white/10 px-3 py-2.5 text-sm text-white tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-zinc-400 mb-1">Waist (cm)</label>
                <input
                  type="number"
                  step="0.5"
                  value={waistCm}
                  onChange={(e) => setWaistCm(e.target.value)}
                  placeholder="82"
                  className="w-full rounded-xl bg-obsidian-950 border border-white/10 px-3 py-2.5 text-sm text-white tabular-nums"
                />
              </div>
            </div>
            <input
              type="text"
              value={wNote}
              onChange={(e) => setWNote(e.target.value)}
              placeholder="Optional note (morning fasted, post-gym...)"
              className="w-full rounded-xl bg-obsidian-950 border border-white/10 px-3 py-2.5 text-xs text-white"
            />
            <button
              type="submit"
              className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-obsidian-950 font-black text-xs transition"
            >
              <Plus className="w-4 h-4" /> Log Weight
            </button>
          </form>

          {/* Weight History */}
          <div className="mt-4 max-h-44 overflow-y-auto space-y-1.5 pr-1">
            {[...sortedWeights].reverse().map((w) => (
              <div key={w.id} className="flex items-center justify-between text-xs rounded-xl bg-obsidian-850 px-3 py-2 border border-white/5">
                <div>
                  <span className="font-mono text-zinc-400 mr-2">{w.date}</span>
                  <span className="font-black text-white tabular-nums">{w.weightKg} kg</span>
                  {w.waistCm && <span className="text-zinc-400 ml-2">{w.waistCm} cm</span>}
                </div>
                <button onClick={() => onDeleteWeight(w.id)} className="text-zinc-500 hover:text-rose-400">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="xl:col-span-7 glass-card rounded-3xl p-5 flex flex-col">
          <h3 className="text-sm font-black text-white mb-2">Weight Trend Chart</h3>
          {points.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-xs text-zinc-500 border border-dashed border-white/10 rounded-2xl p-8">
              Log your first weight entry to render the trend graph.
            </div>
          ) : (
            <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-48">
              <line x1={pad} y1={chartH - pad} x2={chartW - pad} y2={chartH - pad} stroke="rgba(255,255,255,0.08)" />
              <line x1={pad} y1={pad} x2={chartW - pad} y2={pad} stroke="rgba(255,255,255,0.08)" strokeDasharray="4 4" />
              <text x={6} y={pad + 4} fill="#71717a" fontSize="10">{maxV}</text>
              <text x={6} y={chartH - pad + 4} fill="#71717a" fontSize="10">{minV}</text>
              {points.length >= 2 && (
                <path d={pathD} fill="none" stroke="#F59E0B" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              )}
              {points.map((p) => (
                <g key={p.w.id}>
                  <circle cx={p.x} cy={p.y} r="5" fill="#F59E0B" stroke="#0C0E13" strokeWidth="2" />
                  <title>{`${p.w.date}: ${p.w.weightKg} kg`}</title>
                </g>
              ))}
            </svg>
          )}
        </div>
      </div>

      {/* Encrypted Progress Photos + Before/After Slider */}
      <div className="glass-card rounded-3xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <Camera className="w-5 h-5 text-amber-400" />
            <div>
              <h3 className="text-sm font-black text-white">Private Encrypted Progress Photos</h3>
              <p className="text-[11px] text-zinc-400">Auto-compressed to ~150–250 KB, encrypted with AES-256 in IndexedDB.</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={photoAngle}
              onChange={(e) => setPhotoAngle(e.target.value as 'front' | 'side' | 'back')}
              className="rounded-xl bg-obsidian-950 border border-white/10 px-2.5 py-2 text-xs text-zinc-200"
            >
              <option value="front">Front</option>
              <option value="side">Side</option>
              <option value="back">Back</option>
            </select>
            <label className="cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-obsidian-950 font-black text-xs transition">
              <Plus className="w-4 h-4" /> {uploading ? 'Encrypting...' : 'Upload Photo'}
              <input type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} />
            </label>
          </div>
        </div>

        {/* Side-by-Side Comparison Slider */}
        {vault.photos.length >= 2 && leftUrl && rightUrl && (
          <div className="mb-5 rounded-2xl bg-obsidian-950 border border-white/10 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <span className="text-xs font-bold text-white flex items-center gap-1.5">
                <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" /> Before / After Comparison
              </span>
              <div className="flex gap-2 text-xs">
                <select value={leftId} onChange={(e) => setLeftId(e.target.value)} className="bg-obsidian-850 border border-white/10 rounded-lg px-2 py-1 text-zinc-200">
                  {vault.photos.map((p) => <option key={p.id} value={p.id}>{p.date} ({p.angle})</option>)}
                </select>
                <span className="text-zinc-500 self-center">vs</span>
                <select value={rightId} onChange={(e) => setRightId(e.target.value)} className="bg-obsidian-850 border border-white/10 rounded-lg px-2 py-1 text-zinc-200">
                  {vault.photos.map((p) => <option key={p.id} value={p.id}>{p.date} ({p.angle})</option>)}
                </select>
              </div>
            </div>
            <div className="relative w-full max-w-md mx-auto aspect-[3/4] rounded-2xl overflow-hidden bg-black">
              <img src={rightUrl} alt="After" className={`w-full h-full object-cover ${blur ? 'blur-xl' : ''}`} />
              <div
                className="absolute inset-0 overflow-hidden"
                style={{ clipPath: `inset(0 ${100 - sliderPos}% 0 0)` }}
              >
                <img src={leftUrl} alt="Before" className={`w-full h-full object-cover ${blur ? 'blur-xl' : ''}`} />
              </div>
              <div className="absolute top-0 bottom-0 w-0.5 bg-amber-400" style={{ left: `${sliderPos}%` }} />
              <input
                type="range"
                min={0}
                max={100}
                value={sliderPos}
                onChange={(e) => setSliderPos(Number(e.target.value))}
                className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize"
              />
            </div>
          </div>
        )}

        {/* Photo Grid */}
        {vault.photos.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/10 p-8 text-center text-xs text-zinc-500">
            No encrypted photos yet. Upload your Day 1 baseline photo above — stays 100% on this device.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3">
            {vault.photos.map((p) => (
              <div key={p.id} className="group relative rounded-2xl overflow-hidden bg-obsidian-950 border border-white/10">
                {photoUrls[p.id] ? (
                  <img
                    src={photoUrls[p.id]}
                    alt={`${p.date} ${p.angle}`}
                    className={`w-full aspect-[3/4] object-cover transition ${blur ? 'blur-lg' : ''}`}
                  />
                ) : (
                  <div className="w-full aspect-[3/4] flex items-center justify-center text-[10px] text-zinc-500">Decrypting...</div>
                )}
                <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/90 to-transparent p-2.5 flex items-end justify-between">
                  <div>
                    <div className="text-[11px] font-bold text-white font-mono">{p.date}</div>
                    <div className="text-[10px] text-zinc-300 capitalize">{p.angle} · {Math.round(p.sizeBytes / 1024)} KB</div>
                  </div>
                  <button
                    onClick={() => handleDeletePhoto(p.id)}
                    className="p-1.5 rounded-lg bg-black/60 text-zinc-300 hover:text-rose-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Gym Lift PRs */}
      <div className="glass-card rounded-3xl p-5">
        <h3 className="text-sm font-black text-white flex items-center gap-2 mb-3">
          <Dumbbell className="w-4 h-4 text-amber-400" /> Gym Lift PR Log
        </h3>
        <form onSubmit={submitPR} className="flex flex-wrap gap-2 mb-4">
          <input
            value={exercise}
            onChange={(e) => setExercise(e.target.value)}
            placeholder="Exercise (e.g., Bench Press)"
            className="flex-1 min-w-[160px] rounded-xl bg-obsidian-950 border border-white/10 px-3 py-2 text-xs text-white"
          />
          <input
            type="number"
            step="0.5"
            value={prWeight}
            onChange={(e) => setPrWeight(e.target.value)}
            placeholder="kg"
            className="w-24 rounded-xl bg-obsidian-950 border border-white/10 px-3 py-2 text-xs text-white"
          />
          <input
            type="number"
            value={prReps}
            onChange={(e) => setPrReps(e.target.value)}
            placeholder="reps"
            className="w-20 rounded-xl bg-obsidian-950 border border-white/10 px-3 py-2 text-xs text-white"
          />
          <button type="submit" className="px-4 py-2 rounded-xl bg-amber-500 text-obsidian-950 font-black text-xs">
            Add PR
          </button>
        </form>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {vault.prs.map((pr) => (
            <div key={pr.id} className="flex items-center justify-between rounded-xl bg-obsidian-850 border border-white/5 px-3.5 py-2.5 text-xs">
              <div>
                <div className="font-bold text-white">{pr.exercise}</div>
                <div className="text-[10px] text-zinc-400 font-mono">{pr.date}</div>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono font-black text-amber-300">{pr.weightKg}kg × {pr.reps}</span>
                <button onClick={() => onDeletePR(pr.id)} className="text-zinc-500 hover:text-rose-400">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
