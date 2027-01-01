// Generates a single .ics file with daily repeating alarms for Morning, Midday WFH, and Evening Check-in

function pad(n: number) {
  return String(n).padStart(2, '0');
}

function makeEvent(uid: string, title: string, desc: string, timeHHMM: string, byDay?: string) {
  const [hh, mm] = timeHHMM.split(':').map(Number);
  const start = `20270101T${pad(hh)}${pad(mm)}00`;
  const end = `20270101T${pad(hh)}${pad(Math.min(59, mm + 15))}00`;
  const rrule = byDay ? `FREQ=WEEKLY;BYDAY=${byDay};UNTIL=20271231T235959Z` : `FREQ=DAILY;UNTIL=20271231T235959Z`;
  return [
    'BEGIN:VEVENT',
    `UID:${uid}@ironyear2027`,
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `RRULE:${rrule}`,
    `SUMMARY:${title}`,
    `DESCRIPTION:${desc}`,
    'BEGIN:VALARM',
    'TRIGGER:PT0M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${title}`,
    'END:VALARM',
    'END:VEVENT',
  ].join('\r\n');
}

export function downloadRemindersICS(morning: string, midday: string, evening: string) {
  const content = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//IRON YEAR 2027//Discipline Cockpit//EN',
    'CALSCALE:GREGORIAN',
    makeEvent(
      'morning-ignition',
      'IRON 2027 — Morning Ignition',
      'Open Iron Year 2027, read your daily fire line, hit Speaking Skills & Sleep check-in.',
      morning
    ),
    makeEvent(
      'midday-wfh',
      'IRON 2027 — Midday WFH Check',
      '4hr deep work + Guitar & Flute midday slot + water count check.',
      midday,
      'MO,FR,SA,SU'
    ),
    makeEvent(
      'evening-lockin',
      'IRON 2027 — Evening Lock-In (9 PM Check)',
      'Clear unfinished habits, log Screen Time & add your 1 Win + 1 Leak (+5 pts).',
      evening
    ),
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'iron-year-2027-reminders.ics';
  a.click();
  URL.revokeObjectURL(url);
}
