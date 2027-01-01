import React, { useState } from 'react';
import { Lock, Unlock, Waves, Plane, Trophy, Plus, Trash2, CheckCircle2 } from 'lucide-react';
import { HABITS, STREAK_MILESTONES } from '../data/habits';
import { getHabitLabel, getOverallActiveStreak } from '../lib/scoring';
import { JapanDeposit, VaultData } from '../types';

interface UnlocksTabProps {
  todayISO: string;
  vault: VaultData;
  onToggleHabitLock: (habitId: string) => void;
  onToggleSurfStage: (stage: 'surf' | 'jetSurf' | 'kiteSurf') => void;
  onAddJapanDeposit: (dep: JapanDeposit) => void;
  onDeleteJapanDeposit: (id: string) => void;
  onUpdateJapanTarget: (target: number) => void;
  onToggleJapanUnlock: () => void;
}

export const UnlocksTab: React.FC<UnlocksTabProps> = ({
  todayISO,
  vault,
  onToggleHabitLock,
  onToggleSurfStage,
  onAddJapanDeposit,
  onDeleteJapanDeposit,
  onUpdateJapanTarget,
  onToggleJapanUnlock,
}) => {
  const [depAmount, setDepAmount] = useState('');
  const [depNote, setDepNote] = useState('');
  const [editingTarget, setEditingTarget] = useState(false);
  const [targetInput, setTargetInput] = useState(String(vault.settings.japanTarget));

  const streak = getOverallActiveStreak(todayISO, vault);
  const japanSaved = vault.japanDeposits.reduce((acc, d) => acc + d.amount, 0);
  const japanPct = vault.settings.japanTarget > 0 ? Math.min(100, Math.round((japanSaved / vault.settings.japanTarget) * 100)) : 0;
  const cur = vault.settings.currencySymbol || '₹';

  const handleDeposit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(depAmount);
    if (!amt || amt <= 0) return;
    onAddJapanDeposit({
      id: `jp_${Date.now()}`,
      date: todayISO,
      amount: amt,
      note: depNote.trim() || 'Japan fund deposit',
    });
    setDepAmount('');
    setDepNote('');
  };

  const surfStages: { id: 'surf' | 'jetSurf' | 'kiteSurf'; title: string; step: string; desc: string }[] = [
    { id: 'surf', title: '1. Surf', step: 'Stage 01', desc: 'Build swimming stamina first, then catch your first real wave.' },
    { id: 'jetSurf', title: '2. Jet Surf', step: 'Stage 02', desc: 'Unlock after normal surfing — high-speed balance & control.' },
    { id: 'kiteSurf', title: '3. Kite Surf', step: 'Stage 03', desc: 'Ultimate water aspiration — wind, board, total mastery.' },
  ];

  return (
    <div className="space-y-6 animate-slide-up">
      <div>
        <h2 className="text-2xl font-black tracking-tight text-white flex items-center gap-2">
          <Unlock className="w-6 h-6 text-amber-400" /> Unlocks, Surfing Ladder &amp; Japan Fund
        </h2>
        <p className="text-xs text-zinc-400 mt-0.5">Manually lock or unlock ANY habit anytime. Locked habits never hurt your Max Possible score.</p>
      </div>

      {/* Japan Trip Savings (Locked until October 2027) */}
      <div className="glass-card rounded-3xl p-5 sm:p-6 border border-rose-400/20 relative overflow-hidden">
        <div className="absolute -right-10 -top-10 w-48 h-48 rounded-full bg-rose-500/10 blur-[70px] pointer-events-none" />
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4 relative z-10">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-rose-500/15 border border-rose-400/30 flex items-center justify-center">
              <Plane className="w-5 h-5 text-rose-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-black text-white">Japan Trip Savings</h3>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                    vault.japanUnlocked
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : 'bg-rose-500/20 text-rose-200 border border-rose-500/40'
                  }`}
                >
                  {vault.japanUnlocked ? 'Unlocked!' : 'Locked until Oct 2027'}
                </span>
              </div>
              <p className="text-xs text-zinc-400 mt-0.5">Track every deposit privately all year — unlock the trip gate in October.</p>
            </div>
          </div>

          <button
            onClick={onToggleJapanUnlock}
            className="px-3.5 py-2 rounded-xl bg-white/5 border border-white/10 hover:border-amber-400 text-xs font-bold text-zinc-200 transition"
          >
            {vault.japanUnlocked ? 'Re-lock Gate' : 'Unlock Trip'}
          </button>
        </div>

        <div className="mb-4 relative z-10">
          <div className="flex items-end justify-between mb-1.5">
            <div>
              <span className="text-3xl font-black tabular-nums text-white">{cur}{japanSaved.toLocaleString()}</span>
              <span className="text-sm text-zinc-400 ml-2 tabular-nums">
                / {cur}{vault.settings.japanTarget.toLocaleString()}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-black text-amber-400 tabular-nums">{japanPct}%</span>
              {!editingTarget ? (
                <button
                  onClick={() => {
                    setTargetInput(String(vault.settings.japanTarget));
                    setEditingTarget(true);
                  }}
                  className="text-[11px] text-zinc-400 hover:text-white underline"
                >
                  Edit target
                </button>
              ) : (
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    value={targetInput}
                    onChange={(e) => setTargetInput(e.target.value)}
                    className="w-28 rounded-lg bg-obsidian-950 border border-white/15 px-2 py-1 text-xs text-white"
                  />
                  <button
                    onClick={() => {
                      const val = parseFloat(targetInput);
                      if (val > 0) onUpdateJapanTarget(val);
                      setEditingTarget(false);
                    }}
                    className="px-2 py-1 rounded-lg bg-amber-500 text-obsidian-950 text-[10px] font-bold"
                  >
                    Save
                  </button>
                </div>
              )}
            </div>
          </div>
          <div className="w-full h-3 rounded-full bg-obsidian-950 border border-white/10 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-rose-500 via-amber-400 to-emerald-400 transition-all duration-700"
              style={{ width: `${japanPct}%` }}
            />
          </div>
        </div>

        <form onSubmit={handleDeposit} className="flex flex-wrap gap-2 mb-3 relative z-10">
          <input
            type="number"
            value={depAmount}
            onChange={(e) => setDepAmount(e.target.value)}
            placeholder={`Amount (${cur})`}
            className="w-36 rounded-xl bg-obsidian-950 border border-white/10 px-3 py-2 text-xs text-white tabular-nums"
          />
          <input
            type="text"
            value={depNote}
            onChange={(e) => setDepNote(e.target.value)}
            placeholder="Source / note (salary transfer, saved from junk food...)"
            className="flex-1 min-w-[180px] rounded-xl bg-obsidian-950 border border-white/10 px-3 py-2 text-xs text-white"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 text-obsidian-950 font-black text-xs"
          >
            <Plus className="w-4 h-4" /> Log Savings
          </button>
        </form>

        <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1 relative z-10">
          {[...vault.japanDeposits].reverse().map((d) => (
            <div key={d.id} className="flex items-center justify-between rounded-xl bg-obsidian-850 border border-white/5 px-3 py-2 text-xs">
              <div>
                <span className="font-mono text-zinc-400 mr-2">{d.date}</span>
                <span className="font-bold text-white">{cur}{d.amount.toLocaleString()}</span>
                <span className="text-zinc-400 ml-2">{d.note}</span>
              </div>
              <button onClick={() => onDeleteJapanDeposit(d.id)} className="text-zinc-500 hover:text-rose-400">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Surfing Aspiration Ladder */}
      <div className="glass-card rounded-3xl p-5">
        <h3 className="text-sm font-black text-white flex items-center gap-2 mb-3">
          <Waves className="w-4 h-4 text-cyan-400" /> Surfing Aspiration Ladder
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {surfStages.map((s) => {
            const on = vault.surfingUnlocked[s.id];
            return (
              <div
                key={s.id}
                className={`rounded-2xl p-4 border transition ${
                  on ? 'bg-cyan-500/15 border-cyan-400/50' : 'bg-obsidian-850 border-white/5'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-black uppercase tracking-widest text-cyan-300">{s.step}</span>
                  <button
                    onClick={() => onToggleSurfStage(s.id)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition ${
                      on ? 'bg-cyan-400 text-obsidian-950' : 'bg-obsidian-950 border border-white/10 text-zinc-300 hover:border-cyan-400'
                    }`}
                  >
                    {on ? 'Unlocked' : 'Unlock'}
                  </button>
                </div>
                <div className="text-base font-black text-white">{s.title}</div>
                <p className="text-xs text-zinc-400 mt-1">{s.desc}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Universal Habit Lock/Unlock Board */}
      <div className="glass-card rounded-3xl p-5">
        <h3 className="text-sm font-black text-white mb-1">Universal Habit Lock / Unlock Board</h3>
        <p className="text-[11px] text-zinc-400 mb-4">Pause any habit for injury/travel or unlock future phased habits early (Gym Jan 5, Swimming, Gymnastics Mar, Skating Mar, Martial Arts May).</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {HABITS.map((h) => {
            const unlocked = vault.habitStates[h.id]?.unlocked ?? !h.defaultLocked;
            return (
              <div
                key={h.id}
                className={`flex items-center justify-between gap-2 rounded-2xl p-3.5 border ${
                  unlocked ? 'bg-obsidian-850 border-emerald-500/25' : 'bg-obsidian-950/70 border-white/5'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white truncate">{getHabitLabel(h, vault)}</div>
                  <div className="text-[10px] text-zinc-400">
                    {h.tentativeUnlock ? `Tentative: ${h.tentativeUnlock} · ` : ''}{h.isCore ? (h.usesWeeklySchedule ? 'Core pillar (5–6d/wk)' : h.tier === 'pillar' ? 'Core pillar' : 'Main') : 'Bonus'} · {h.points}p
                  </div>
                </div>
                <button
                  onClick={() => onToggleHabitLock(h.id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[10px] font-bold shrink-0 transition ${
                    unlocked
                      ? 'bg-emerald-500/20 border border-emerald-500/40 text-emerald-300'
                      : 'bg-white/5 border border-white/10 text-zinc-400 hover:text-white'
                  }`}
                >
                  {unlocked ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                  {unlocked ? 'Active' : 'Locked'}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Streak Milestones */}
      <div className="glass-card rounded-3xl p-5">
        <h3 className="text-sm font-black text-white flex items-center gap-2 mb-3">
          <Trophy className="w-4 h-4 text-amber-400" /> Streak Milestones (Best Streak: {streak.best}d)
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {STREAK_MILESTONES.map((m) => {
            const hit = streak.best >= m.day;
            return (
              <div
                key={m.day}
                className={`rounded-2xl p-3.5 border ${
                  hit ? 'bg-amber-500/15 border-amber-400/50' : 'bg-obsidian-850 border-white/5 opacity-60'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-black text-amber-400">Day {m.day}</span>
                  {hit && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                </div>
                <div className="text-xs font-black text-white mt-1">{m.title}</div>
                <div className="text-[10px] text-zinc-400 mt-0.5">{m.desc}</div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
