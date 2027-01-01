import React, { useState } from 'react';
import { X, CheckCircle2, XCircle, Sparkles, AlertTriangle, Edit3, Save } from 'lucide-react';
import { HABITS } from '../data/habits';
import { getDayScoreSummary, getHabitLabel, getHabitPointsForDay, getScreenTimePoints, isHabitActiveOnDate } from '../lib/scoring';
import { VaultData } from '../types';

interface DayDetailDrawerProps {
  dateISO: string;
  vault: VaultData;
  onClose: () => void;
  onSaveReflection: (dateISO: string, win: string, leak: string) => void;
}

export const DayDetailDrawer: React.FC<DayDetailDrawerProps> = ({ dateISO, vault, onClose, onSaveReflection }) => {
  const log = vault.logs[dateISO];
  const summary = getDayScoreSummary(dateISO, vault);
  const [editing, setEditing] = useState(false);
  const [win, setWin] = useState(log?.reflection?.win || '');
  const [leak, setLeak] = useState(log?.reflection?.leak || '');

  const activeHabits = HABITS.filter((h) => isHabitActiveOnDate(h, dateISO, vault));
  const st = getScreenTimePoints(log?.screenTimeMin);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm" onClick={onClose}>
      <div
        className="w-full max-w-md h-full bg-obsidian-900 border-l border-white/10 p-6 overflow-y-auto animate-slide-up shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between mb-5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-amber-400">Day Scorecard</p>
            <h3 className="text-xl font-black text-white">{dateISO}</h3>
            <p className="text-xs text-zinc-400 mt-0.5 tabular-nums">
              {summary.earned} / {summary.maxPossible} pts · {summary.pct}% completion
              {summary.mvd ? ' · MVD' : ''}
              {summary.lockedIn ? ' · Reviewed' : ' · Auto-saved'}
            </p>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl text-zinc-400 hover:text-white hover:bg-white/5">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="glass-card rounded-2xl p-4 mb-5 flex items-center justify-between">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-zinc-400 font-semibold">Day Score</div>
            <div className="text-3xl font-black tabular-nums text-white mt-0.5">
              {summary.earned}
              <span className="text-base text-zinc-500 font-semibold"> / {summary.maxPossible}</span>
            </div>
          </div>
          <div
            className={`px-3.5 py-1.5 rounded-xl text-sm font-black tabular-nums ${
              summary.pct >= 90
                ? 'bg-emerald-500/20 text-emerald-300'
                : summary.pct >= 75
                ? 'bg-amber-500/20 text-amber-300'
                : summary.pct >= 50
                ? 'bg-orange-500/20 text-orange-300'
                : 'bg-rose-500/20 text-rose-300'
            }`}
          >
            {summary.pct}%
          </div>
        </div>

        {/* Reflection Block */}
        <div className="glass-card rounded-2xl p-4 mb-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-zinc-300">Night Reflection</span>
            {!editing ? (
              <button
                onClick={() => setEditing(true)}
                className="flex items-center gap-1 text-[11px] font-bold text-amber-400 hover:text-amber-300"
              >
                <Edit3 className="w-3.5 h-3.5" /> {log?.reflection ? 'Edit' : 'Add (+5 pts)'}
              </button>
            ) : (
              <button
                onClick={() => {
                  onSaveReflection(dateISO, win.trim(), leak.trim());
                  setEditing(false);
                }}
                className="flex items-center gap-1 text-[11px] font-bold text-emerald-400 hover:text-emerald-300"
              >
                <Save className="w-3.5 h-3.5" /> Save
              </button>
            )}
          </div>

          {editing ? (
            <div className="space-y-2.5">
              <input
                value={win}
                onChange={(e) => setWin(e.target.value)}
                placeholder="1 Win..."
                className="w-full rounded-xl bg-obsidian-950 border border-white/10 px-3 py-2 text-xs text-white"
              />
              <input
                value={leak}
                onChange={(e) => setLeak(e.target.value)}
                placeholder="1 Mistake / Leak..."
                className="w-full rounded-xl bg-obsidian-950 border border-white/10 px-3 py-2 text-xs text-white"
              />
            </div>
          ) : (
            <div className="space-y-2 text-xs">
              <div className="flex items-start gap-2">
                <Sparkles className="w-3.5 h-3.5 text-emerald-400 mt-0.5 shrink-0" />
                <span className="text-zinc-200">{log?.reflection?.win || <span className="text-zinc-500">No win logged yet.</span>}</span>
              </div>
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-3.5 h-3.5 text-rose-400 mt-0.5 shrink-0" />
                <span className="text-zinc-200">{log?.reflection?.leak || <span className="text-zinc-500">No leak logged yet.</span>}</span>
              </div>
            </div>
          )}
        </div>

        {/* Habit Breakdown */}
        <div className="space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2">Habit Breakdown</div>
          {activeHabits.map((h) => {
            const pts = getHabitPointsForDay(h, log);
            const ok = h.kind === 'screenTime' ? log?.screenTimeMin !== undefined && log.screenTimeMin <= 120 : pts > 0;
            return (
              <div
                key={h.id}
                className="flex items-center justify-between rounded-xl bg-obsidian-850 border border-white/5 px-3.5 py-2.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {ok ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <XCircle className="w-4 h-4 text-zinc-600 shrink-0" />
                  )}
                  <div className="truncate">
                    <div className="text-xs font-semibold text-zinc-100 truncate">{getHabitLabel(h, vault)}</div>
                    {h.kind === 'screenTime' && log?.screenTimeMin !== undefined && (
                      <div className="text-[10px] text-zinc-400">{log.screenTimeMin} min · {st.label}</div>
                    )}
                    {h.kind === 'shower' && (
                      <div className="text-[10px] text-zinc-400 capitalize">{log?.shower || 'none'}</div>
                    )}
                    {h.kind === 'hydration' && (
                      <div className="text-[10px] text-zinc-400">{log?.waterGlasses ?? 0} / {log?.mvd ? 8 : 12} glasses{log?.mvd ? ' (MVD)' : ''}</div>
                    )}
                  </div>
                </div>
                <span className={`text-xs font-mono font-bold tabular-nums ${ok ? 'text-emerald-300' : 'text-zinc-500'}`}>
                  +{pts}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
