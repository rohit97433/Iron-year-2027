import React, { useState } from 'react';
import { Moon, Sparkles, AlertTriangle, X, Check } from 'lucide-react';

interface EndDayModalProps {
  dateISO: string;
  initialWin: string;
  initialLeak: string;
  score: number;
  maxPossible: number;
  onSave: (win: string, leak: string) => void;
  onClose: () => void;
}

export const EndDayModal: React.FC<EndDayModalProps> = ({
  dateISO,
  initialWin,
  initialLeak,
  score,
  maxPossible,
  onSave,
  onClose,
}) => {
  const [win, setWin] = useState(initialWin);
  const [leak, setLeak] = useState(initialLeak);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(win.trim(), leak.trim());
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-slide-up">
      <div className="w-full max-w-lg glass-card rounded-3xl p-6 sm:p-7 border border-white/10 shadow-2xl">
        <div className="flex items-start justify-between mb-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center">
              <Moon className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <h3 className="text-lg font-black text-white">Lock In Day · {dateISO}</h3>
              <p className="text-xs text-zinc-400 tabular-nums">
                Current score: <strong className="text-amber-400">{score}</strong> / {maxPossible} pts · Reflection adds +5 pts
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl text-zinc-400 hover:text-white hover:bg-white/5">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-400 mb-1.5">
              <Sparkles className="w-3.5 h-3.5" /> 1 Win Today
            </label>
            <input
              type="text"
              value={win}
              onChange={(e) => setWin(e.target.value)}
              placeholder="e.g., Cleared 4hr deep work without touching my phone."
              className="w-full rounded-xl bg-obsidian-900 border border-white/10 px-4 py-3 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500/60"
            />
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-rose-400 mb-1.5">
              <AlertTriangle className="w-3.5 h-3.5" /> 1 Mistake / Leak Today
            </label>
            <input
              type="text"
              value={leak}
              onChange={(e) => setLeak(e.target.value)}
              placeholder="e.g., Scrolled reels after dinner — screen time crossed 2h."
              className="w-full rounded-xl bg-obsidian-900 border border-white/10 px-4 py-3 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-rose-500/60"
            />
          </div>

          <p className="text-[11px] text-zinc-500 leading-relaxed">
            Both lines attach permanently to {dateISO} in your Heatmap history and feed your Sunday Weekly Audit so repeating leaks get exposed fast.
          </p>

          <div className="flex items-center gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-3 rounded-xl bg-obsidian-850 text-zinc-300 text-xs font-bold border border-white/10 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-obsidian-950 font-black py-3 text-sm shadow-emeraldGlow transition active:scale-[0.98]"
            >
              <Check className="w-4 h-4" /> Save &amp; Lock In Day
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
