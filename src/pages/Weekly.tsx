import { useMemo, useRef, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAppointments } from "../hooks/useBaby";
import { useTasks } from "../hooks/useTasks";
import Icon from "../components/Icon";
import AppCalendar from "../components/AppCalendar";
import Fab from "../components/Fab";
import ReminderPicker from "../components/ReminderPicker";
import { reminderColumns, reminderFromRow, type ReminderValue } from "../lib/reminders";
import { usePreferencesStore } from "../state/stores/preferencesStore";
import {
  formatInTimeZone,
  getNowInTimeZoneInput,
  getTodayInTimeZone,
  utcIsoToDateTimeInput,
  zonedDateTimeToUtcIso,
} from "../lib/datetime";

type Row = Record<string, any>;

function startOfWeek(dateIso: string) {
  const d = new Date(dateIso + "T12:00:00");
  const diffToSunday = d.getDay();
  d.setDate(d.getDate() - diffToSunday);
  return d.toISOString().slice(0, 10);
}

function addDays(dateIso: string, days: number) {
  const d = new Date(dateIso + "T12:00:00");
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

/** "מחר", "2 ימים", "4.9", etc. */
function daysUntilLabel(isoDatetime: string, today: string, timeZone: string): { text: string; color: string } {
  const eventDate = isoDatetime.slice(0, 10);
  const diff = Math.round((new Date(eventDate + "T12:00:00").getTime() - new Date(today + "T12:00:00").getTime()) / 86400000);
  if (diff < 0) return { text: `איחור ${Math.abs(diff)} יום`, color: "text-red-400" };
  if (diff === 0) return { text: "היום", color: "text-accent-400" };
  if (diff === 1) return { text: "מחר", color: "text-emerald-400" };
  if (diff <= 7) return { text: `בעוד ${diff} ימים`, color: "text-amber-400" };
  return { text: formatInTimeZone(isoDatetime, timeZone, { day: "numeric", month: "numeric" }), color: "text-theme-muted" };
}

/* ─── Add Event Modal ─── */
function AddEventModal({ onClose, onSave, timeZone, defaultDate }: {
  onClose: () => void; onSave: (a: Row) => void; timeZone: string; defaultDate?: string;
}) {
  const [title, setTitle] = useState("");
  const defaultStart = defaultDate
    ? defaultDate + "T09:00"
    : getNowInTimeZoneInput(timeZone);
  const [startsAt, setStartsAt] = useState(defaultStart);
  const [allDayDate, setAllDayDate] = useState(defaultStart.slice(0, 10));
  const [isAllDay, setIsAllDay] = useState(false);
  const [provider, setProvider] = useState("");
  const [loc, setLoc] = useState("");
  const [notes, setNotes] = useState("");
  const [reminder, setReminder] = useState<ReminderValue>({ preset: "none", custom: "" });
  const localStart = isAllDay ? (allDayDate ? `${allDayDate}T12:00` : "") : startsAt;
  const itemIso = localStart ? zonedDateTimeToUtcIso(localStart, timeZone) : null;

  return (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSave({ title, starts_at: itemIso, is_all_day: isAllDay, provider_name: provider || null, location: loc || null, notes: notes || null, status: "scheduled", ...reminderColumns(reminder, itemIso, timeZone) });
          onClose();
        }}
        className="modal-panel bg-slate-900 border-slate-700 sm:max-w-sm space-y-4"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-theme">אירוע חדש</h3>
          <button type="button" onClick={onClose} className="-m-2 p-2 rounded-lg text-theme-muted hover:text-theme" aria-label="סגור"><Icon name="x" className="w-5 h-5" /></button>
        </div>
        <div>
          <label className="text-xs text-theme-muted block mb-1">כותרת *</label>
          <input autoFocus required value={title} onChange={(e) => setTitle(e.target.value)} className="input-base w-full" placeholder="רופא / יציאה / גן / תור / סידור" />
        </div>
        <div className="rounded-xl border border-slate-800 p-2.5 bg-slate-950/30">
          <label className="flex items-center justify-between gap-2 text-sm text-theme">
            <span>אירוע של יום שלם</span>
            <input
              type="checkbox"
              checked={isAllDay}
              onChange={(e) => {
                const checked = e.target.checked;
                setIsAllDay(checked);
                if (checked) setAllDayDate(startsAt.slice(0, 10));
                if (!checked && allDayDate) setStartsAt(`${allDayDate}T09:00`);
              }}
              className="h-4 w-4"
            />
          </label>
        </div>
        <AppCalendar
          mode={isAllDay ? "date" : "datetime"}
          value={isAllDay ? allDayDate : startsAt}
          onChange={isAllDay ? setAllDayDate : setStartsAt}
          label={isAllDay ? "תאריך *" : "תאריך ושעה *"}
          inline
        />
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs text-theme-muted block mb-1">איש קשר / רופא</label>
            <input value={provider} onChange={(e) => setProvider(e.target.value)} className="input-base w-full" placeholder='ד"ר כהן' />
          </div>
          <div>
            <label className="text-xs text-theme-muted block mb-1">מיקום</label>
            <input value={loc} onChange={(e) => setLoc(e.target.value)} className="input-base w-full" placeholder="כתובת / זום" />
          </div>
        </div>
        <div>
          <label className="text-xs text-theme-muted block mb-1">הערות</label>
          <input value={notes} onChange={(e) => setNotes(e.target.value)} className="input-base w-full" placeholder="פרטים נוספים..." />
        </div>
        <ReminderPicker value={reminder} onChange={setReminder} itemIso={itemIso} timeZone={timeZone} />
        <button type="submit" disabled={!title || (isAllDay ? !allDayDate : !startsAt)} className="w-full bg-accent-600 hover:bg-accent-500 disabled:opacity-50 text-white font-medium py-3 sm:py-2.5 rounded-xl sm:rounded-lg text-sm transition-colors">
          שמור אירוע
        </button>
      </form>
    </div>
  );
}

/* ─── Edit Event Modal ─── */
function EditEventModal({ event, onClose, onSave, timeZone }: {
  event: Row; onClose: () => void; onSave: (a: Row) => void; timeZone: string;
}) {
  const initialStart = event.starts_at ? utcIsoToDateTimeInput(event.starts_at, timeZone) : getNowInTimeZoneInput(timeZone);
  const [title, setTitle] = useState(event.title ?? "");
  const [startsAt, setStartsAt] = useState(initialStart);
  const [allDayDate, setAllDayDate] = useState(initialStart.slice(0, 10));
  const [isAllDay, setIsAllDay] = useState(Boolean(event.is_all_day));
  const [provider, setProvider] = useState(event.provider_name ?? "");
  const [loc, setLoc] = useState(event.location ?? "");
  const [notes, setNotes] = useState(event.notes ?? "");
  const [reminder, setReminder] = useState<ReminderValue>(() => reminderFromRow(event, timeZone));
  const localStart = isAllDay ? (allDayDate ? `${allDayDate}T12:00` : "") : startsAt;
  const itemIso = localStart ? zonedDateTimeToUtcIso(localStart, timeZone) : null;

  return (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSave({ id: event.id, title, starts_at: itemIso, is_all_day: isAllDay, provider_name: provider || null, location: loc || null, notes: notes || null, ...reminderColumns(reminder, itemIso, timeZone, event.whatsapp_remind_at) });
          onClose();
        }}
        className="modal-panel bg-slate-900 border-slate-700 sm:max-w-sm space-y-4"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-theme">עריכת אירוע</h3>
          <button type="button" onClick={onClose} className="-m-2 p-2 rounded-lg text-theme-muted hover:text-theme" aria-label="סגור"><Icon name="x" className="w-5 h-5" /></button>
        </div>
        <div>
          <label className="text-xs text-theme-muted block mb-1">כותרת *</label>
          <input required value={title} onChange={(e) => setTitle(e.target.value)} className="input-base w-full" />
        </div>
        <div className="rounded-xl border border-slate-800 p-2.5 bg-slate-950/30">
          <label className="flex items-center justify-between gap-2 text-sm text-theme">
            <span>אירוע של יום שלם</span>
            <input
              type="checkbox"
              checked={isAllDay}
              onChange={(e) => {
                const checked = e.target.checked;
                setIsAllDay(checked);
                if (checked) setAllDayDate(startsAt.slice(0, 10));
                if (!checked && allDayDate) setStartsAt(`${allDayDate}T09:00`);
              }}
              className="h-4 w-4"
            />
          </label>
        </div>
        <AppCalendar
          mode={isAllDay ? "date" : "datetime"}
          value={isAllDay ? allDayDate : startsAt}
          onChange={isAllDay ? setAllDayDate : setStartsAt}
          label={isAllDay ? "תאריך" : "תאריך ושעה"}
          inline
        />
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs text-theme-muted block mb-1">איש קשר / רופא</label>
            <input value={provider} onChange={(e) => setProvider(e.target.value)} className="input-base w-full" />
          </div>
          <div>
            <label className="text-xs text-theme-muted block mb-1">מיקום</label>
            <input value={loc} onChange={(e) => setLoc(e.target.value)} className="input-base w-full" />
          </div>
        </div>
        <div>
          <label className="text-xs text-theme-muted block mb-1">הערות</label>
          <input value={notes} onChange={(e) => setNotes(e.target.value)} className="input-base w-full" />
        </div>
        <ReminderPicker value={reminder} onChange={setReminder} itemIso={itemIso} timeZone={timeZone} />
        <button type="submit" disabled={!title || (isAllDay ? !allDayDate : !startsAt)} className="w-full bg-accent-600 hover:bg-accent-500 disabled:opacity-50 text-white font-medium py-3 sm:py-2.5 rounded-xl sm:rounded-lg text-sm transition-colors">שמור</button>
      </form>
    </div>
  );
}

/* ─── Delete Confirm ─── */
function DeleteConfirm({ onConfirm, onCancel }: { onConfirm: () => void; onCancel: () => void }) {
  return (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onCancel(); }}>
      <div className="modal-panel sm:max-w-sm border-slate-700 bg-slate-900">
        <div className="flex items-center gap-2 mb-1">
          <Icon name="warning" className="w-5 h-5 text-red-400" />
          <h3 className="text-base font-semibold text-theme">למחוק אירוע זה?</h3>
        </div>
        <p className="text-sm text-theme-muted mt-1">הפעולה אינה ניתנת לביטול.</p>
        <div className="grid grid-cols-2 gap-2 mt-5 sm:flex sm:justify-end sm:mt-4">
          <button onClick={onCancel} className="px-4 py-2.5 sm:py-2 rounded-xl sm:rounded-lg text-sm font-medium bg-slate-800 text-theme-muted hover:bg-slate-700">ביטול</button>
          <button onClick={onConfirm} className="px-4 py-2.5 sm:py-2 rounded-xl sm:rounded-lg text-sm font-medium bg-red-600 text-white hover:bg-red-500">מחיקה</button>
        </div>
      </div>
    </div>
  );
}

/* ─── Main Weekly Page ─── */
export default function Weekly() {
  const navigate = useNavigate();
  const timeZone = usePreferencesStore((s) => s.timeZone);
  const { data: appointments = [], upsertAppointment, deleteAppointment } = useAppointments();
  const { data: tasks = [] } = useTasks();

  const today = getTodayInTimeZone(timeZone);
  const [weekAnchor, setWeekAnchor] = useState(today);
  const [addModal, setAddModal] = useState(false);
  const [addDefaultDate, setAddDefaultDate] = useState<string | undefined>();
  const [editingEvent, setEditingEvent] = useState<Row | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const weekStart = startOfWeek(weekAnchor);
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const weekEnd = addDays(weekStart, 7);

  const DAY_NAMES_FULL = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"];

  // Week label
  const weekLabel = (() => {
    const s = formatInTimeZone(weekDays[0] + "T12:00:00", timeZone, { day: "numeric", month: "numeric" });
    const e = formatInTimeZone(weekDays[6] + "T12:00:00", timeZone, { day: "numeric", month: "numeric", year: "numeric" });
    return `${s} – ${e}`;
  })();

  const weeklyItems = useMemo(() => {
    const inWeek = (iso: string | null | undefined) => !!iso && iso >= weekStart && iso < weekEnd;
    const eventRows = appointments.filter((a) => inWeek(a.starts_at)).map((a) => ({
      id: `event-${a.id}`, kind: "event" as const, at: a.starts_at as string,
      isAllDay: Boolean(a.is_all_day),
      title: a.title as string,
      meta: [a.provider_name, a.location].filter(Boolean).join(" · "),
      raw: a,
    }));
    const taskRows = tasks
      .filter((t) => t.status !== "done" && t.status !== "cancelled")
      .filter((t) => inWeek(t.scheduled_start_at ?? t.due_at))
      .map((t) => ({
        id: `task-${t.id}`, kind: "task" as const,
        at: (t.scheduled_start_at ?? t.due_at) as string,
        isAllDay: false,
        title: t.title as string,
        meta: t.is_recurring ? "חזרתי" : "",
        raw: t,
      }));
    return [...eventRows, ...taskRows].sort((a, b) => {
      const byDay = a.at.slice(0, 10).localeCompare(b.at.slice(0, 10));
      if (byDay !== 0) return byDay;
      if (a.isAllDay !== b.isAllDay) return a.isAllDay ? -1 : 1;
      return a.at.localeCompare(b.at);
    });
  }, [appointments, tasks, weekStart, weekEnd]);

  const upcomingEvents = useMemo(
    () => appointments
      .filter((a) => {
        const startsAt = String(a.starts_at ?? "");
        if (!startsAt) return false;
        return a.is_all_day ? startsAt.slice(0, 10) >= today : startsAt >= new Date().toISOString();
      })
      .sort((a, b) => {
        const byDay = (a.starts_at ?? "").slice(0, 10).localeCompare((b.starts_at ?? "").slice(0, 10));
        if (byDay !== 0) return byDay;
        if (Boolean(a.is_all_day) !== Boolean(b.is_all_day)) return a.is_all_day ? -1 : 1;
        return (a.starts_at ?? "").localeCompare(b.starts_at ?? "");
      }),
    [appointments, today]
  );

  // Scroll today into view in horizontal grid
  const gridRef = useRef<HTMLDivElement>(null);
  const todayRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (todayRef.current && gridRef.current && window.matchMedia("(min-width: 640px)").matches) {
      const container = gridRef.current;
      const el = todayRef.current;
      const containerLeft = container.getBoundingClientRect().left;
      const elLeft = el.getBoundingClientRect().left;
      container.scrollLeft += elLeft - containerLeft - 8;
    }
  }, [weekStart]);

  const openAddForDay = (day: string) => {
    setAddDefaultDate(day);
    setAddModal(true);
  };

  return (
    <div>
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h2 className="text-2xl font-bold text-theme">תכנון שבועי</h2>
          <p className="hidden sm:block text-theme-muted text-sm mt-0.5">אירועים, יציאות, תורים ומשימות — הכול במקום אחד.</p>
        </div>
        <button
          onClick={() => { setAddDefaultDate(undefined); setAddModal(true); }}
          className="hidden md:flex bg-accent-600 hover:bg-accent-500 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors items-center gap-1.5"
        >
          <Icon name="plus" className="w-3.5 h-3.5" /> אירוע חדש
        </button>
      </div>

      {/* Week navigation */}
      <div className="flex items-center gap-2 mb-4">
        <button onClick={() => setWeekAnchor(addDays(weekAnchor, -7))} aria-label="שבוע קודם"
          className="p-3 sm:p-2 rounded-lg bg-slate-900 border border-slate-800 text-theme-muted hover:text-theme active:bg-slate-800 transition-colors">
          <Icon name="chevron-right" className="w-4 h-4" />
        </button>
        <span className="flex-1 text-sm font-medium text-theme text-center">{weekLabel}</span>
        <button onClick={() => setWeekAnchor(addDays(weekAnchor, 7))} aria-label="שבוע הבא"
          className="p-3 sm:p-2 rounded-lg bg-slate-900 border border-slate-800 text-theme-muted hover:text-theme active:bg-slate-800 transition-colors">
          <Icon name="chevron-left" className="w-4 h-4" />
        </button>
        {weekStart !== startOfWeek(today) && (
          <button onClick={() => setWeekAnchor(today)}
            className="px-3 py-2.5 sm:py-1.5 rounded-lg bg-accent-900/40 border border-accent-700 text-xs text-accent-300 hover:text-accent-200 font-medium transition-colors">
            השבוע
          </button>
        )}
      </div>

      {/* Horizontal scrollable week grid */}
      <div ref={gridRef} className="sm:overflow-x-auto no-scrollbar pb-2 mb-6 sm:-mx-4 sm:px-4 md:mx-0 md:px-0 scroll-smooth sm:snap-x snap-proximity">
        {/* Phones: vertical agenda. Larger screens: horizontal week strip. */}
        <div className="flex flex-col sm:flex-row gap-2 sm:min-w-max">
          {weekDays.map((day, idx) => {
            const dayItems = weeklyItems.filter((item) => item.at.slice(0, 10) === day);
            const isToday = day === today;
            const isPast = day < today;

            return (
              <div
                key={day}
                ref={isToday ? todayRef : undefined}
                className={
                  "flex-col rounded-xl border p-3 transition-colors snap-start w-full flex-shrink-0 " +
                  (isPast && dayItems.length === 0 ? "hidden sm:flex " : "flex ") +
                  (isToday
                    ? "border-accent-600 bg-accent-950/30 sm:w-44"
                    : isPast
                    ? "border-slate-800 bg-slate-950/20 opacity-60 sm:w-36"
                    : "border-slate-800 bg-slate-950/40 sm:w-36")
                }
              >
                {/* Day header */}
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-baseline gap-2 sm:block">
                    <div className={"text-sm sm:text-xs font-bold " + (isToday ? "text-accent-300" : isPast ? "text-slate-500" : "text-theme-muted")}>
                      {DAY_NAMES_FULL[idx]}
                    </div>
                    <div className={"text-lg font-bold leading-none mt-0.5 " + (isToday ? "text-accent-400" : isPast ? "text-slate-500" : "text-theme")}>
                      {formatInTimeZone(day + "T12:00:00", timeZone, { day: "numeric" })}
                    </div>
                    <div className={"text-xs sm:text-[10px] " + (isToday ? "text-accent-400/70" : "text-theme-muted opacity-60")}>
                      {formatInTimeZone(day + "T12:00:00", timeZone, { month: "long" })}
                    </div>
                  </div>
                  {!isPast && (
                    <button
                      onClick={() => openAddForDay(day)}
                      className="-m-1 p-2 rounded-lg text-slate-500 hover:text-accent-400 hover:bg-slate-800 transition-colors"
                      title="הוסף אירוע" aria-label="הוסף אירוע"
                    >
                      <Icon name="plus" className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* Items */}
                <div className="flex flex-col gap-1.5 flex-1">
                  {dayItems.length === 0 && (
                    <div className={"text-[11px] mt-1 " + (isPast ? "text-slate-700" : "text-slate-600")}>
                      {isPast ? "—" : "פנוי"}
                    </div>
                  )}
                  {dayItems.map((item) => (
                    <div
                      key={item.id}
                      className={
                        "rounded-lg border px-3 py-2 sm:px-2 sm:py-1.5 " +
                        (item.kind === "event"
                          ? "border-accent-800/60 bg-accent-950/40"
                          : "border-slate-700/60 bg-slate-900/60")
                      }
                    >
                      <div className="flex items-start justify-between gap-1">
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] sm:text-[10px] text-accent-400/80 font-medium mb-0.5">
                            {item.isAllDay ? "כל היום" : formatInTimeZone(item.at, timeZone, { hour: "2-digit", minute: "2-digit" })}
                          </div>
                          <div className="text-sm sm:text-xs text-theme font-medium leading-snug line-clamp-2">{item.title}</div>
                          {item.meta && <div className="text-[11px] sm:text-[10px] text-theme-muted opacity-60 truncate">{item.meta}</div>}
                        </div>
                        {item.kind === "event" && (
                          <div className="flex sm:flex-col gap-1 sm:gap-0.5 shrink-0">
                            <button onClick={() => setEditingEvent(item.raw)} className="p-1.5 -m-0.5 text-slate-500 hover:text-accent-400 transition-colors" aria-label="עריכה">
                              <Icon name="edit" className="w-3.5 h-3.5" />
                            </button>
                            <button onClick={() => setDeletingId(item.raw.id)} className="p-1.5 -m-0.5 text-slate-500 hover:text-red-400 transition-colors" aria-label="מחיקה">
                              <Icon name="trash" className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                        {item.kind === "task" && (
                          <button onClick={() => navigate("/tasks")} className="p-1.5 -m-0.5 text-slate-500 hover:text-accent-400 transition-colors" title="עבור למשימות" aria-label="עבור למשימות">
                            <Icon name="chevron-left" className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Upcoming events list */}
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-base font-semibold text-theme flex items-center gap-2">
          <Icon name="calendar" className="w-4 h-4 text-accent-400" /> אירועים קרובים
          {upcomingEvents.length > 0 && (
            <span className="text-xs bg-accent-900 text-accent-300 rounded-full px-2 py-0.5">{upcomingEvents.length}</span>
          )}
        </h3>
      </div>

      {upcomingEvents.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-700 py-10 text-center">
          <Icon name="calendar" className="w-10 h-10 mx-auto text-slate-600 mb-3" />
          <p className="text-sm text-slate-500 mb-3">אין אירועים קרובים מתוכננים</p>
          <button
            onClick={() => { setAddDefaultDate(undefined); setAddModal(true); }}
            className="px-4 py-2 bg-accent-600 hover:bg-accent-500 text-white text-sm rounded-lg transition-colors"
          >
            הוסף אירוע ראשון
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          {upcomingEvents.map((appt) => {
            const { text: dueText, color: dueColor } = daysUntilLabel(appt.starts_at, today, timeZone);
            return (
              <div key={appt.id} className="flex items-start gap-3 bg-slate-900 border border-slate-800 rounded-xl ps-3 sm:ps-4 pe-1 sm:pe-4 py-3">
                {/* Date block */}
                <div className="shrink-0 w-11 text-center bg-slate-800 rounded-xl py-1.5 px-1">
                  <div className="text-base font-bold text-theme leading-none">
                    {formatInTimeZone(appt.starts_at, timeZone, { day: "numeric" })}
                  </div>
                  <div className="text-[10px] text-theme-muted mt-0.5">
                    {formatInTimeZone(appt.starts_at, timeZone, { month: "short" })}
                  </div>
                </div>
                {/* Details */}
                <button type="button" onClick={() => setEditingEvent(appt)} className="flex-1 min-w-0 text-right">
                  <div className="text-sm font-semibold text-theme truncate">{appt.title}</div>
                  <div className="flex items-center gap-3 mt-1 flex-wrap">
                    <span className="text-xs text-theme-muted">
                      {appt.is_all_day ? "כל היום" : formatInTimeZone(appt.starts_at, timeZone, { hour: "2-digit", minute: "2-digit" })}
                    </span>
                    {appt.provider_name && <span className="text-xs text-theme-muted">· {appt.provider_name}</span>}
                    {appt.location && <span className="text-xs text-theme-muted opacity-70">· {appt.location}</span>}
                  </div>
                  {appt.notes && <div className="text-xs text-theme-muted opacity-60 mt-0.5 truncate">{appt.notes}</div>}
                  <div className={"text-[11px] font-medium mt-1 " + dueColor}>{dueText}</div>
                </button>
                {/* Actions - always visible */}
                <div className="flex gap-1 shrink-0">
                  <button onClick={() => setEditingEvent(appt)} className="hidden sm:block p-1.5 rounded-lg text-slate-600 hover:text-accent-400 hover:bg-slate-800 transition-colors" aria-label="עריכה">
                    <Icon name="edit" className="w-4 h-4" />
                  </button>
                  <button onClick={() => setDeletingId(appt.id)} className="p-2.5 sm:p-1.5 -my-1.5 sm:my-0 rounded-lg text-slate-600 hover:text-red-400 hover:bg-slate-800 transition-colors" aria-label="מחיקה">
                    <Icon name="trash" className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="h-20 md:hidden" aria-hidden="true" />
      <Fab label="אירוע" onClick={() => { setAddDefaultDate(undefined); setAddModal(true); }} />

      {/* Modals */}
      {addModal && (
        <AddEventModal onClose={() => { setAddModal(false); setAddDefaultDate(undefined); }} onSave={(data) => upsertAppointment.mutate(data)} timeZone={timeZone} defaultDate={addDefaultDate} />
      )}
      {editingEvent && (
        <EditEventModal event={editingEvent} onClose={() => setEditingEvent(null)} onSave={(data) => upsertAppointment.mutate(data)} timeZone={timeZone} />
      )}
      {deletingId && (
        <DeleteConfirm onConfirm={() => { deleteAppointment.mutate(deletingId); setDeletingId(null); }} onCancel={() => setDeletingId(null)} />
      )}
    </div>
  );
}

