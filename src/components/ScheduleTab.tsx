import React from 'react';
import { CalendarDays, Dumbbell, Building2, Home } from 'lucide-react';
import { HABITS } from '../data/habits';
import { getHabitLabel, getWeekKey } from '../lib/scoring';
import { TimeSlot, VaultData } from '../types';

interface ScheduleTabProps {
  todayISO: string;
  vault: VaultData;
  onSetWeeklyGymDays: (weekKey: string, days: number[]) => void;
  onSetDefaultSlot: (mode: 'office' | 'wfh', habitId: string, slot: TimeSlot) => void;
}

const WEEKDAYS = [
  { idx: 1, label: 'Mon' },
  { idx: 2, label: 'Tue' },
  { idx: 3, label: 'Wed' },
  { idx: 4, label: 'Thu' },
  { idx: 5, label: 'Fri' },
  { idx: 6, label: 'Sat' },
  { idx: 0, label: 'Sun' },
];

export const ScheduleTab: React.FC<ScheduleTabProps> = ({
  todayISO,
  vault,
  onSetWeeklyGymDays,
  onSetDefaultSlot,
}) => {
  const weekKey = getWeekKey(todayISO);
  const gymDays = vault.weeklyGymDays[weekKey] || [1, 2, 4, 5, 6];

  const toggleGymDay = (dow: number) => {
    const exists = gymDays.includes(dow);
    let next: number[];
    if (exists) {
      if (gymDays.length <= 1) return;
      next = gymDays.filter((d) => d !== dow);
    } else {
      if (gymDays.length >= 6) return; // Max 6 days/week
      next = [...gymDays, dow];
    }
    onSetWeeklyGymDays(weekKey, next);
  };

  return (
    <div className="space-y-6 animate-slide-up">
      <div>
        <h2 className="text-2xl font-black tracking-tight text-white flex items-center gap-2">
          <CalendarDays className="w-6 h-6 text-amber-400" /> Schedule &amp; Weekly Gym Picker
        </h2>
        <p className="text-xs text-zinc-400 mt-0.5">Pick your 5–6 Gym days every week and tune default slots for Office (Tue–Thu) vs. WFH days.</p>
      </div>

      {/* Weekly Gym Picker */}
      <div className="glass-card rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center">
              <Dumbbell className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <h3 className="text-base font-black text-white">This Week&apos;s Gym Days ({weekKey})</h3>
              <p className="text-xs text-zinc-400">
                Selected: <strong className={gymDays.length >= 5 ? 'text-emerald-400' : 'text-rose-400'}>{gymDays.length} days</strong> (Target: 5–6 days · Unselected = Scheduled Rest, 0 penalty)
              </p>
            </div>
          </div>
          {gymDays.length < 5 && (
            <span className="px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-500/35 text-[11px] font-bold text-rose-300">
              Minimum 5 days recommended
            </span>
          )}
        </div>

        <div className="grid grid-cols-7 gap-2">
          {WEEKDAYS.map((d) => {
            const on = gymDays.includes(d.idx);
            const isOffice = d.idx >= 2 && d.idx <= 4;
            return (
              <button
                key={d.idx}
                onClick={() => toggleGymDay(d.idx)}
                className={`rounded-2xl py-3.5 px-2 border text-center transition active:scale-[0.96] ${
                  on
                    ? 'bg-gradient-to-b from-amber-500/25 to-orange-500/15 border-amber-400/60 text-white shadow-ember'
                    : 'bg-obsidian-850 border-white/10 text-zinc-400 hover:border-white/25'
                }`}
              >
                <div className="text-sm font-black">{d.label}</div>
                <div className="text-[10px] font-semibold mt-1 uppercase tracking-wide">
                  {on ? 'Gym' : 'Rest'}
                </div>
                {isOffice && <div className="text-[9px] text-indigo-300 mt-1">Office</div>}
              </button>
            );
          })}
        </div>
      </div>

      {/* Office vs WFH Default Slot Templates */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {(['office', 'wfh'] as const).map((m) => (
          <div key={m} className="glass-card rounded-3xl p-5">
            <div className="flex items-center gap-2 mb-4 pb-3 border-b border-white/5">
              {m === 'office' ? <Building2 className="w-5 h-5 text-indigo-400" /> : <Home className="w-5 h-5 text-emerald-400" />}
              <div>
                <h3 className="text-sm font-black text-white">
                  {m === 'office' ? 'Office Default Slots (Tue–Thu)' : 'WFH Default Slots (Mon, Fri–Sun)'}
                </h3>
                <p className="text-[11px] text-zinc-400">
                  {m === 'office' ? 'Streamlined for commute days.' : 'Flexible — slot Guitar & Flute midday!'}
                </p>
              </div>
            </div>
            <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
              {HABITS.map((h) => {
                const cur = vault.defaultSlots[m][h.id] || h.defaultSlotWfh;
                return (
                  <div key={h.id} className="flex items-center justify-between gap-2 rounded-xl bg-obsidian-850 border border-white/5 px-3 py-2">
                    <span className="text-xs font-semibold text-zinc-200 truncate">{getHabitLabel(h, vault)}</span>
                    <div className="flex gap-1 shrink-0">
                      {(['morning', 'midday', 'evening'] as TimeSlot[]).map((s) => (
                        <button
                          key={s}
                          onClick={() => onSetDefaultSlot(m, h.id, s)}
                          className={`px-2 py-1 rounded-lg text-[10px] font-bold capitalize transition ${
                            cur === s ? 'bg-amber-500 text-obsidian-950' : 'bg-obsidian-950 text-zinc-400 hover:text-white'
                          }`}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
