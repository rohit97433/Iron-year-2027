import React, { useEffect, useState } from 'react';
import { Play, Pause, RotateCcw, CheckCircle2, X } from 'lucide-react';
import { HabitDef } from '../types';

interface TimerModalProps {
  habit: HabitDef;
  displayLabel: string;
  onComplete: (minutes: number) => void;
  onClose: () => void;
}

export const TimerModal: React.FC<TimerModalProps> = ({ habit, displayLabel, onComplete, onClose }) => {
  const presets = habit.timerPresetsMin || [10, 15, 20, 30];
  const [selectedMin, setSelectedMin] = useState(habit.defaultTimerMin || presets[0]);
  const [remainingSec, setRemainingSec] = useState((habit.defaultTimerMin || presets[0]) * 60);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          setRunning(false);
          window.clearInterval(id);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  const totalSec = selectedMin * 60;
  const pct = totalSec > 0 ? ((totalSec - remainingSec) / totalSec) * 100 : 0;
  const mins = Math.floor(remainingSec / 60);
  const secs = remainingSec % 60;
  const radius = 94;
  const circ = 2 * Math.PI * radius;
  const strokeDashoffset = circ - (pct / 100) * circ;

  const choosePreset = (m: number) => {
    setRunning(false);
    setSelectedMin(m);
    setRemainingSec(m * 60);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-slide-up">
      <div className="w-full max-w-md glass-card rounded-3xl p-6 border border-white/10 shadow-2xl">
        <div className="flex items-start justify-between mb-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-amber-400">Focus Timer</p>
            <h3 className="text-xl font-black text-white mt-0.5">{displayLabel}</h3>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl text-zinc-400 hover:text-white hover:bg-white/5">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-wrap gap-2 justify-center mb-6">
          {presets.map((m) => (
            <button
              key={m}
              onClick={() => choosePreset(m)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
                selectedMin === m
                  ? 'bg-amber-500 text-obsidian-950 shadow-ember'
                  : 'bg-obsidian-850 text-zinc-300 border border-white/10 hover:border-amber-500/40'
              }`}
            >
              {m >= 60 ? `${m / 60}h` : `${m}m`}
            </button>
          ))}
        </div>

        <div className="relative flex items-center justify-center my-4">
          <svg className="w-56 h-56 -rotate-90" viewBox="0 0 220 220">
            <circle cx="110" cy="110" r={radius} stroke="rgba(255,255,255,0.06)" strokeWidth="12" fill="none" />
            <circle
              cx="110"
              cy="110"
              r={radius}
              stroke={remainingSec === 0 ? '#10B981' : '#F59E0B'}
              strokeWidth="12"
              strokeLinecap="round"
              fill="none"
              strokeDasharray={circ}
              strokeDashoffset={strokeDashoffset}
              className="transition-all duration-300"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-mono text-4xl font-bold tabular-nums text-white">
              {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
            </span>
            <span className="text-xs text-zinc-400 mt-1">
              {remainingSec === 0 ? 'Session Complete!' : running ? 'Stay locked in...' : 'Ready to execute'}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-center gap-3 mt-6">
          <button
            onClick={() => {
              setRunning(false);
              setRemainingSec(selectedMin * 60);
            }}
            className="p-3.5 rounded-2xl bg-obsidian-850 border border-white/10 text-zinc-300 hover:text-white transition"
            title="Reset"
          >
            <RotateCcw className="w-5 h-5" />
          </button>

          <button
            onClick={() => setRunning((r) => !r)}
            className="flex-1 flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-obsidian-950 font-black py-3.5 text-sm shadow-ember transition active:scale-[0.98]"
          >
            {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            {running ? 'Pause' : remainingSec === 0 ? 'Restart' : 'Start Timer'}
          </button>

          <button
            onClick={() => onComplete(selectedMin)}
            className="flex items-center gap-1.5 px-4 py-3.5 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/30 font-bold text-xs transition"
          >
            <CheckCircle2 className="w-4 h-4" /> Mark Done
          </button>
        </div>
      </div>
    </div>
  );
};
