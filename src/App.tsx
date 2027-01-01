import React, { useEffect, useRef, useState } from 'react';
import { Flame, CheckSquare, BarChart3, CalendarDays, Scale, Unlock, Settings, Lock } from 'lucide-react';
import { createInitialVault } from './data/habits';
import { getUncheckedEveningItems } from './data/coachEngine';
import { getDayScoreSummary, getTodayISO } from './lib/scoring';
import { hasExistingVault, initVault, saveVault, unlockVault } from './lib/storage';
import { clearDriveToken } from './lib/googleDrive';
import { BodyPhotoMeta, BodyWeightEntry, DayLog, HabitDef, JapanDeposit, LiftPR, TimeSlot, VaultData } from './types';
import { LockScreen } from './components/LockScreen';
import { TodayTab } from './components/TodayTab';
import { MetersTab } from './components/MetersTab';
import { ScheduleTab } from './components/ScheduleTab';
import { BodyTab } from './components/BodyTab';
import { UnlocksTab } from './components/UnlocksTab';
import { SettingsTab } from './components/SettingsTab';
import { TimerModal } from './components/TimerModal';
import { EndDayModal } from './components/EndDayModal';
import { DayDetailDrawer } from './components/DayDetailDrawer';

type TabId = 'today' | 'meters' | 'schedule' | 'body' | 'unlocks' | 'settings';

const NAV_ITEMS: { id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'today', label: 'Today', icon: CheckSquare },
  { id: 'meters', label: 'Meters', icon: BarChart3 },
  { id: 'schedule', label: 'Schedule', icon: CalendarDays },
  { id: 'body', label: 'Body', icon: Scale },
  { id: 'unlocks', label: 'Unlocks', icon: Unlock },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function App() {
  const [booting, setBooting] = useState(true);
  const [hasVault, setHasVault] = useState(false);
  const [cryptoKey, setCryptoKey] = useState<CryptoKey | null>(null);
  const [vault, setVault] = useState<VaultData | null>(null);
  const [tab, setTab] = useState<TabId>('today');
  const [timerHabit, setTimerHabit] = useState<HabitDef | null>(null);
  const [endDayDate, setEndDayDate] = useState<string | null>(null);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const lastActivityRef = useRef<number>(Date.now());
  const firedNotifRef = useRef<string>('');

  const todayISO = getTodayISO();

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3200);
  };

  useEffect(() => {
    hasExistingVault().then((exists) => {
      setHasVault(exists);
      setBooting(false);
    });
  }, []);

  // Auto-persist encrypted vault on every change
  useEffect(() => {
    if (!vault || !cryptoKey) return;
    saveVault(vault, cryptoKey).catch(() => {});
  }, [vault, cryptoKey]);

  // Idle auto-lock
  useEffect(() => {
    if (!vault) return;
    const bump = () => (lastActivityRef.current = Date.now());
    window.addEventListener('mousemove', bump);
    window.addEventListener('keydown', bump);
    window.addEventListener('click', bump);
    const id = window.setInterval(() => {
      const limitMs = (vault.settings.autoLockMinutes || 15) * 60 * 1000;
      if (Date.now() - lastActivityRef.current > limitMs) {
        setCryptoKey(null);
        setVault(null);
      }
    }, 30000);
    return () => {
      window.removeEventListener('mousemove', bump);
      window.removeEventListener('keydown', bump);
      window.removeEventListener('click', bump);
      window.clearInterval(id);
    };
  }, [vault]);

  // OS desktop reminder loop while open
  useEffect(() => {
    if (!vault?.settings.reminders.browserEnabled || !('Notification' in window)) return;
    const id = window.setInterval(() => {
      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const stamp = `${todayISO}-${hhmm}`;
      if (firedNotifRef.current === stamp) return;
      if (hhmm === vault.settings.reminders.evening) {
        const missing = getUncheckedEveningItems(vault.logs[todayISO], todayISO, vault);
        if (missing.length > 0 && Notification.permission === 'granted') {
          new Notification('IRON 2027 · Evening Check-In', {
            body: `${missing.length} left tonight: ${missing.slice(0, 3).join(', ')}. Close the loop!`,
          });
          firedNotifRef.current = stamp;
        }
      } else if (hhmm === vault.settings.reminders.morning && Notification.permission === 'granted') {
        new Notification('IRON 2027 · Morning Ignition', {
          body: 'Day clock is running. Hit Speaking Skills & Sleep check-in.',
        });
        firedNotifRef.current = stamp;
      }
    }, 20000);
    return () => window.clearInterval(id);
  }, [vault, todayISO]);

  if (booting) {
    return (
      <div className="min-h-screen bg-obsidian-950 flex items-center justify-center text-amber-400 font-black tracking-widest text-sm">
        IRON YEAR 2027...
      </div>
    );
  }

  if (!vault || !cryptoKey) {
    return (
      <LockScreen
        hasVault={hasVault}
        onUnlock={async (pass) => {
          const res = await unlockVault(pass);
          setCryptoKey(res.key);
          setVault(res.data);
          lastActivityRef.current = Date.now();
        }}
        onCreate={async (pass) => {
          const fresh = createInitialVault();
          const key = await initVault(pass, fresh);
          setCryptoKey(key);
          setVault(fresh);
          setHasVault(true);
          lastActivityRef.current = Date.now();
        }}
        onRestored={(key, data) => {
          setCryptoKey(key);
          setVault(data);
          setHasVault(true);
          lastActivityRef.current = Date.now();
        }}
      />
    );
  }

  const updateLog = (dateISO: string, updater: (prev: DayLog) => DayLog) => {
    setVault((v) => {
      if (!v) return v;
      const prev: DayLog = v.logs[dateISO] || { date: dateISO, completed: {} };
      return { ...v, logs: { ...v.logs, [dateISO]: updater(prev) } };
    });
  };

  const handleSaveReflection = (dateISO: string, win: string, leak: string) => {
    updateLog(dateISO, (prev) => ({
      ...prev,
      lockedIn: true,
      reflection: { win, leak, lockedAt: new Date().toISOString() },
      completed: { ...prev.completed, reflection: Boolean(win || leak) },
    }));
    setEndDayDate(null);
    notify('Day locked in (+5 pts)! Solid honesty.');
  };

  const activeEndDate = endDayDate || todayISO;
  const endSummary = getDayScoreSummary(activeEndDate, vault);

  return (
    <div className="min-h-screen bg-obsidian-950 text-zinc-100 flex">
      {/* Desktop Sticky Sidebar */}
      <aside className="hidden lg:flex flex-col w-60 shrink-0 border-r border-white/[0.06] bg-obsidian-900/70 backdrop-blur-xl p-4 sticky top-0 h-screen">
        <div className="flex items-center gap-2.5 px-2 py-2 mb-6">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center shadow-ember">
            <Flame className="w-5 h-5 text-obsidian-950" strokeWidth={2.5} />
          </div>
          <div>
            <div className="text-sm font-black tracking-tight text-white">IRON YEAR 2027</div>
            <div className="text-[10px] font-mono text-zinc-400">Encrypted Cockpit</div>
          </div>
        </div>

        <nav className="space-y-1 flex-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-bold transition ${
                  active
                    ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                    : 'text-zinc-400 hover:text-white hover:bg-white/5 border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="mt-4 space-y-1.5">
          {vault.settings.googleDriveClientId && (
            <button
              onClick={() => setTab('settings')}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 text-[11px] font-bold border border-cyan-500/30 transition"
            >
              Sync with Drive
            </button>
          )}
          <button
            onClick={() => {
              clearDriveToken();
              setCryptoKey(null);
              setVault(null);
            }}
            className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-white/5 hover:bg-rose-500/15 text-zinc-400 hover:text-rose-300 text-xs font-bold border border-white/10 transition"
          >
            <Lock className="w-3.5 h-3.5" /> Lock Vault
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-10 max-w-[1440px] mx-auto w-full">
        {tab === 'today' && (
          <TodayTab
            todayISO={todayISO}
            vault={vault}
            onUpdateLog={updateLog}
            onTogglePinQuote={(idx) => {
              setVault((v) => {
                if (!v) return v;
                const has = v.settings.pinnedQuotes.includes(idx);
                return {
                  ...v,
                  settings: {
                    ...v.settings,
                    pinnedQuotes: has ? v.settings.pinnedQuotes.filter((x) => x !== idx) : [...v.settings.pinnedQuotes, idx],
                  },
                };
              });
            }}
            onStartTimer={(h) => setTimerHabit(h)}
            onOpenEndDay={(d) => setEndDayDate(d)}
          />
        )}
        {tab === 'meters' && <MetersTab todayISO={todayISO} vault={vault} onSelectDay={(d) => setSelectedDay(d)} />}
        {tab === 'schedule' && (
          <ScheduleTab
            todayISO={todayISO}
            vault={vault}
            onSetWeeklyGymDays={(weekKey, days) =>
              setVault((v) => (v ? { ...v, weeklyGymDays: { ...v.weeklyGymDays, [weekKey]: days } } : v))
            }
            onSetDefaultSlot={(mode, habitId, slot: TimeSlot) =>
              setVault((v) =>
                v
                  ? {
                      ...v,
                      defaultSlots: {
                        ...v.defaultSlots,
                        [mode]: { ...v.defaultSlots[mode], [habitId]: slot },
                      },
                    }
                  : v
              )
            }
          />
        )}
        {tab === 'body' && (
          <BodyTab
            todayISO={todayISO}
            vault={vault}
            cryptoKey={cryptoKey}
            onAddWeight={(entry: BodyWeightEntry) => {
              setVault((v) => (v ? { ...v, weights: [...v.weights, entry] } : v));
              notify(`Logged ${entry.weightKg} kg`);
            }}
            onDeleteWeight={(id) => setVault((v) => (v ? { ...v, weights: v.weights.filter((w) => w.id !== id) } : v))}
            onAddPR={(pr: LiftPR) => {
              setVault((v) => (v ? { ...v, prs: [pr, ...v.prs] } : v));
              notify(`PR logged: ${pr.exercise} ${pr.weightKg}kg`);
            }}
            onDeletePR={(id) => setVault((v) => (v ? { ...v, prs: v.prs.filter((p) => p.id !== id) } : v))}
            onAddPhoto={(meta: BodyPhotoMeta) => {
              setVault((v) => (v ? { ...v, photos: [meta, ...v.photos] } : v));
              notify('Photo encrypted and saved locally.');
            }}
            onDeletePhoto={(id) => setVault((v) => (v ? { ...v, photos: v.photos.filter((p) => p.id !== id) } : v))}
            onToggleBlur={() =>
              setVault((v) =>
                v ? { ...v, settings: { ...v.settings, privacyBlurPhotos: !v.settings.privacyBlurPhotos } } : v
              )
            }
          />
        )}
        {tab === 'unlocks' && (
          <UnlocksTab
            todayISO={todayISO}
            vault={vault}
            onToggleHabitLock={(habitId) => {
              setVault((v) => {
                if (!v) return v;
                const cur = v.habitStates[habitId]?.unlocked ?? true;
                const nextUnlocked = !cur;
                return {
                  ...v,
                  habitStates: {
                    ...v.habitStates,
                    [habitId]: {
                      unlocked: nextUnlocked,
                      unlockedSince: nextUnlocked ? todayISO : undefined,
                      lockedSince: !nextUnlocked ? todayISO : undefined,
                    },
                  },
                };
              });
              notify('Habit lock state updated.');
            }}
            onToggleSurfStage={(stage) =>
              setVault((v) =>
                v
                  ? {
                      ...v,
                      surfingUnlocked: {
                        ...v.surfingUnlocked,
                        [stage]: !v.surfingUnlocked[stage],
                        dates: { ...v.surfingUnlocked.dates, [stage]: todayISO },
                      },
                    }
                  : v
              )
            }
            onAddJapanDeposit={(dep: JapanDeposit) => {
              setVault((v) => (v ? { ...v, japanDeposits: [...v.japanDeposits, dep] } : v));
              notify('Japan savings deposit logged!');
            }}
            onDeleteJapanDeposit={(id) =>
              setVault((v) => (v ? { ...v, japanDeposits: v.japanDeposits.filter((d) => d.id !== id) } : v))
            }
            onUpdateJapanTarget={(target) =>
              setVault((v) => (v ? { ...v, settings: { ...v.settings, japanTarget: target } } : v))
            }
            onToggleJapanUnlock={() =>
              setVault((v) => (v ? { ...v, japanUnlocked: !v.japanUnlocked } : v))
            }
          />
        )}
        {tab === 'settings' && (
          <SettingsTab
            vault={vault}
            cryptoKey={cryptoKey}
            onUpdateSettings={(patch) =>
              setVault((v) => (v ? { ...v, settings: { ...v.settings, ...patch } } : v))
            }
            onLockNow={() => {
              clearDriveToken();
              setCryptoKey(null);
              setVault(null);
            }}
            onRestored={(key, data) => {
              setCryptoKey(key);
              setVault(data);
            }}
            onNewKey={(key) => setCryptoKey(key)}
            notify={notify}
          />
        )}
      </main>

      {/* Mobile Bottom Nav */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-obsidian-900/95 backdrop-blur-xl border-t border-white/10 px-2 py-2 flex justify-around">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-xl text-[10px] font-bold transition ${
                active ? 'text-amber-400' : 'text-zinc-500'
              }`}
            >
              <Icon className="w-5 h-5" />
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* Modals & Drawer */}
      {timerHabit && (
        <TimerModal
          habit={timerHabit}
          displayLabel={timerHabit.id === 'iron_rule' ? vault.settings.ironRuleCodeWord : timerHabit.label}
          onComplete={(minutes) => {
            updateLog(todayISO, (prev) => ({
              ...prev,
              completed: { ...prev.completed, [timerHabit.id]: true },
              timerMinutes: { ...(prev.timerMinutes || {}), [timerHabit.id]: minutes },
            }));
            setTimerHabit(null);
            notify(`${timerHabit.label} completed (+${timerHabit.points} pts)!`);
          }}
          onClose={() => setTimerHabit(null)}
        />
      )}

      {endDayDate && (
        <EndDayModal
          dateISO={endDayDate}
          initialWin={vault.logs[endDayDate]?.reflection?.win || ''}
          initialLeak={vault.logs[endDayDate]?.reflection?.leak || ''}
          score={endSummary.earned}
          maxPossible={endSummary.maxPossible}
          onSave={(w, l) => handleSaveReflection(endDayDate, w, l)}
          onClose={() => setEndDayDate(null)}
        />
      )}

      {selectedDay && (
        <DayDetailDrawer
          dateISO={selectedDay}
          vault={vault}
          onClose={() => setSelectedDay(null)}
          onSaveReflection={handleSaveReflection}
        />
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-20 lg:bottom-6 right-6 z-50 rounded-2xl bg-amber-500 text-obsidian-950 font-black text-xs px-4 py-3 shadow-ember animate-slide-up">
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
