
import { useEffect, useMemo, useState } from "react";
import {
  getCalendarEvents,
  saveCalendarEvent,
  deleteCalendarEvent,
  getTasks,
  saveTask,
  type CalendarEvent,
  type StoredTask,
} from "../../core/storage";

type Language = "fa" | "ar" | "en";

const messages = {
  fa: {
    title: "تقویم",
    subtitle: "برنامه‌ریزی و مدیریت رویدادها و وظایف",
    today: "امروز",
    previous: "ماه قبل",
    next: "ماه بعد",
    add: "افزودن رویداد",
    edit: "ویرایش رویداد",
    eventTitle: "عنوان رویداد",
    description: "توضیحات",
    date: "تاریخ",
    save: "ذخیره",
    cancel: "انصراف",
    delete: "حذف",
    empty: "برای این روز رویدادی ثبت نشده است.",
    loading: "در حال بارگذاری...",
    error: "خطا در انجام عملیات.",
    saved: "رویداد ذخیره شد.",
    weekdays: ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"],
    required: "عنوان رویداد را وارد کنید.",
    confirmDelete: "این رویداد حذف شود؟",
    persian: "شمسی",
    gregorian: "میلادی",
    hijri: "قمری",
    events: "رویدادهای این روز",
    tasks: "وظایف این روز",
    taskPlaceholder: "وظیفه جدید را بنویسید...",
    addTask: "افزودن وظیفه",
    taskEmpty: "برای این روز وظیفه‌ای ثبت نشده است.",
    taskSaved: "وظیفه با موفقیت ثبت شد.",
    taskDone: "انجام‌شده",
    taskPending: "در انتظار انجام",
    taskError: "ذخیره وظیفه انجام نشد.",
  },
  ar: {
    title: "التقويم",
    subtitle: "التخطيط وإدارة الأحداث والمهام",
    today: "اليوم",
    previous: "الشهر السابق",
    next: "الشهر التالي",
    add: "إضافة حدث",
    edit: "تعديل الحدث",
    eventTitle: "عنوان الحدث",
    description: "الوصف",
    date: "التاريخ",
    save: "حفظ",
    cancel: "إلغاء",
    delete: "حذف",
    empty: "لا توجد أحداث لهذا اليوم.",
    loading: "جار التحميل...",
    error: "حدث خطأ أثناء العملية.",
    saved: "تم حفظ الحدث.",
    weekdays: ["السبت", "الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة"],
    required: "يرجى إدخال عنوان الحدث.",
    confirmDelete: "هل تريد حذف هذا الحدث؟",
    persian: "هجري شمسي",
    gregorian: "ميلادي",
    hijri: "هجري قمري",
    events: "أحداث هذا اليوم",
    tasks: "مهام هذا اليوم",
    taskPlaceholder: "اكتب مهمة جديدة...",
    addTask: "إضافة مهمة",
    taskEmpty: "لا توجد مهام لهذا اليوم.",
    taskSaved: "تم حفظ المهمة بنجاح.",
    taskDone: "مكتملة",
    taskPending: "قيد الانتظار",
    taskError: "تعذر حفظ المهمة.",
  },
  en: {
    title: "Calendar",
    subtitle: "Plan and manage your events and tasks",
    today: "Today",
    previous: "Previous month",
    next: "Next month",
    add: "Add event",
    edit: "Edit event",
    eventTitle: "Event title",
    description: "Description",
    date: "Date",
    save: "Save",
    cancel: "Cancel",
    delete: "Delete",
    empty: "No events for this day.",
    loading: "Loading...",
    error: "Something went wrong.",
    saved: "Event saved.",
    weekdays: ["Saturday", "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
    required: "Please enter an event title.",
    confirmDelete: "Delete this event?",
    persian: "Persian",
    gregorian: "Gregorian",
    hijri: "Hijri",
    events: "Events for this day",
    tasks: "Tasks for this day",
    taskPlaceholder: "Enter a new task...",
    addTask: "Add task",
    taskEmpty: "No tasks for this day.",
    taskSaved: "Task saved successfully.",
    taskDone: "Completed",
    taskPending: "Pending",
    taskError: "Could not save task.",
  },
};

function dateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function fromDateKey(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day, 12);
}

function calendarParts(date: Date, locale: string, calendar: string) {
  const formatter = new Intl.DateTimeFormat(
    `${locale}-u-ca-${calendar}-nu-latn`,
    { year: "numeric", month: "numeric" }
  );

  const parts = formatter.formatToParts(date);

  return {
    year: parts.find(part => part.type === "year")?.value ?? "",
    month: parts.find(part => part.type === "month")?.value ?? "",
  };
}

function formatDate(
  date: Date,
  locale: string,
  calendar: string,
  options: Intl.DateTimeFormatOptions = {}
) {
  return new Intl.DateTimeFormat(
    `${locale}-u-ca-${calendar}`,
    options
  ).format(date);
}

function getPersianMonthDays(anchor: Date): Date[] {
  const target = calendarParts(anchor, "fa-IR", "persian");

  // Start from the selected date and walk backward
  // until the first day of the Persian month.
  const start = new Date(anchor);
  start.setHours(12, 0, 0, 0);

  for (let i = 0; i < 31; i++) {
    const previous = new Date(start);
    previous.setDate(previous.getDate() - 1);

    const parts = calendarParts(previous, "fa-IR", "persian");

    if (parts.year !== target.year || parts.month !== target.month) {
      break;
    }

    start.setTime(previous.getTime());
  }

  const days: Date[] = [];
  const current = new Date(start);

  for (let i = 0; i < 32; i++) {
    const parts = calendarParts(current, "fa-IR", "persian");

    if (parts.year !== target.year || parts.month !== target.month) {
      break;
    }

    days.push(new Date(current));
    current.setDate(current.getDate() + 1);
  }

  return days;
}

function getMonthTitle(date: Date, language: Language): string {
  const locale = language === "fa" ? "fa-IR" : language === "ar" ? "ar" : "en";

  return formatDate(date, locale, "persian", {
    month: "long",
    year: "numeric",
  });
}

function getNextMonthDate(date: Date, amount: number): Date {
  const next = new Date(date);
  next.setDate(15);
  next.setMonth(next.getMonth() + amount);
  return next;
}

function CalendarPage({ language = "fa" }: { language?: Language }) {
  const t = messages[language];
  const locale = language === "fa" ? "fa-IR" : language === "ar" ? "ar" : "en";

  const [anchor, setAnchor] = useState(() => new Date());
  const [selectedDate, setSelectedDate] = useState(() => dateKey(new Date()));

  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [tasks, setTasks] = useState<StoredTask[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [editing, setEditing] = useState<CalendarEvent | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [eventTitle, setEventTitle] = useState("");
  const [description, setDescription] = useState("");
  const [eventDate, setEventDate] = useState(selectedDate);

  const [newTask, setNewTask] = useState("");
  const [saving, setSaving] = useState(false);
  const [taskSaving, setTaskSaving] = useState(false);

  const monthDays = useMemo(
    () => getPersianMonthDays(anchor),
    [anchor]
  );

  const calendarCells = useMemo(() => {
    if (!monthDays.length) return [];

    const firstDayOffset = (monthDays[0].getDay() + 1) % 7;
    const cells: (Date | null)[] = Array(firstDayOffset).fill(null);

    monthDays.forEach(day => cells.push(day));

    while (cells.length < 42) cells.push(null);

    return cells;
  }, [monthDays]);

  const selectedEvents = events
    .filter(event => event.date === selectedDate)
    .sort((a, b) => a.title.localeCompare(b.title));

  const selectedTasks = tasks
    .filter(task => task.dueDate === selectedDate)
    .sort((a, b) => a.title.localeCompare(b.title));

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        setLoading(true);

        const [savedEvents, savedTasks] = await Promise.all([
          getCalendarEvents(),
          getTasks(),
        ]);

        if (active) {
          setEvents(savedEvents);
          setTasks(savedTasks);
          setError("");
        }
      } catch {
        if (active) setError(t.error);
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();

    return () => {
      active = false;
    };
  }, [t.error]);

  function openNewEvent() {
    setEditing(null);
    setEventTitle("");
    setDescription("");
    setEventDate(selectedDate);
    setError("");
    setFormOpen(true);
  }

  function openEditEvent(event: CalendarEvent) {
    setEditing(event);
    setEventTitle(event.title);
    setDescription(event.description);
    setEventDate(event.date);
    setError("");
    setFormOpen(true);
  }

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!eventTitle.trim()) {
      setError(t.required);
      return;
    }

    try {
      setSaving(true);
      setError("");

      const record: CalendarEvent = {
        id: editing?.id ?? Date.now(),
        date: eventDate,
        title: eventTitle.trim(),
        description: description.trim(),
      };

      await saveCalendarEvent(record);

      setEvents(current => {
        const index = current.findIndex(item => item.id === record.id);

        if (index === -1) return [...current, record];

        const updated = [...current];
        updated[index] = record;
        return updated;
      });

      setSelectedDate(eventDate);
      setAnchor(fromDateKey(eventDate));
      setFormOpen(false);
      setNotice(t.saved);
    } catch {
      setError(t.error);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number) {
    if (!window.confirm(t.confirmDelete)) return;

    try {
      await deleteCalendarEvent(id);

      setEvents(current =>
        current.filter(event => event.id !== id)
      );

      setNotice(t.delete);
    } catch {
      setError(t.error);
    }
  }

  async function handleAddTask() {
    const title = newTask.trim();

    if (!title || title.length > 200 || taskSaving) return;

    const task: StoredTask = {
      id: Date.now(),
      title,
      completed: false,
      dueDate: selectedDate,
    };

    try {
      setTaskSaving(true);
      setError("");

      await saveTask(task);

      setTasks(current => [...current, task]);
      setNewTask("");
      setNotice(t.taskSaved);
    } catch {
      setError(t.taskError);
    } finally {
      setTaskSaving(false);
    }
  }

  async function handleToggleTask(task: StoredTask) {
    if (taskSaving) return;

    const updatedTask: StoredTask = {
      ...task,
      completed: !task.completed,
    };

    try {
      setTaskSaving(true);
      setError("");

      await saveTask(updatedTask);

      setTasks(current =>
        current.map(item =>
          item.id === task.id ? updatedTask : item
        )
      );
    } catch {
      setError(t.taskError);
    } finally {
      setTaskSaving(false);
    }
  }

  function goToToday() {
    const today = new Date();

    setAnchor(today);
    setSelectedDate(dateKey(today));
  }

  function dayHasItems(date: Date): boolean {
    const key = dateKey(date);

    return (
      events.some(event => event.date === key) ||
      tasks.some(task => task.dueDate === key)
    );
  }

  const panelStyle: React.CSSProperties = {
    background: "#171717",
    border: "1px solid #34302a",
    borderRadius: 14,
    padding: 18,
  };

  const buttonStyle: React.CSSProperties = {
    background: "#26231c",
    color: "#d7b75b",
    border: "1px solid #66552b",
    borderRadius: 9,
    padding: "9px 14px",
    cursor: "pointer",
  };

  const inputStyle: React.CSSProperties = {
    width: "100%",
    boxSizing: "border-box",
    padding: 12,
    marginTop: 7,
    marginBottom: 14,
    background: "#101010",
    color: "#f4f0e5",
    border: "1px solid #51452a",
    borderRadius: 8,
    font: "inherit",
  };

  return (
    <div style={{ display: "grid", gap: 18, color: "#f3efe5" }}>
      <div style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        flexWrap: "wrap",
        gap: 12,
      }}>
        <div>
          <h2 style={{ margin: 0, color: "#d7b75b" }}>{t.title}</h2>
          <p style={{ margin: "7px 0 0", color: "#aaa" }}>{t.subtitle}</p>
        </div>

        <button style={buttonStyle} onClick={openNewEvent}>
          + {t.add}
        </button>
      </div>

      <section style={panelStyle}>
        <div style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 10,
          marginBottom: 18,
        }}>
          <button
            style={buttonStyle}
            onClick={() => setAnchor(getNextMonthDate(anchor, -1))}
          >
            {t.previous}
          </button>

          <div style={{ textAlign: "center" }}>
            <h3 style={{ color: "#d7b75b", margin: 0 }}>
              {getMonthTitle(anchor, language)}
            </h3>

            <button
              style={{ ...buttonStyle, marginTop: 8, padding: "5px 12px" }}
              onClick={goToToday}
            >
              {t.today}
            </button>
          </div>

          <button
            style={buttonStyle}
            onClick={() => setAnchor(getNextMonthDate(anchor, 1))}
          >
            {t.next}
          </button>
        </div>

        <div style={{
          display: "grid",
          gridTemplateColumns: "repeat(7, minmax(0, 1fr))",
          gap: 5,
        }}>
          {t.weekdays.map(day => (
            <div key={day} style={{
              textAlign: "center",
              padding: "9px 2px",
              color: "#d7b75b",
              fontSize: 12,
              fontWeight: 700,
            }}>
              {day}
            </div>
          ))}

          {calendarCells.map((day, index) => {
            if (!day) {
              return <div key={`empty-${index}`} />;
            }

            const key = dateKey(day);
            const selected = key === selectedDate;
            const today = key === dateKey(new Date());
            const hasItems = dayHasItems(day);

            return (
              <button
                key={key}
                onClick={() => setSelectedDate(key)}
                title={formatDate(day, locale, "gregory", {
                  dateStyle: "full",
                })}
                style={{
                  minHeight: 67,
                  padding: "7px 2px",
                  borderRadius: 9,
                  border: selected
                    ? "2px solid #d7b75b"
                    : today
                      ? "1px solid #a78b42"
                      : "1px solid #34302a",
                  background: selected ? "#3a301b" : "#101010",
                  color: selected ? "#f5d77d" : "#eee",
                  cursor: "pointer",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "center",
                  alignItems: "center",
                  gap: 4,
                }}
              >
                <strong>
                  {formatDate(day, locale, "persian", { day: "numeric" })}
                </strong>

                <small style={{ color: "#999", fontSize: 10 }}>
                  {formatDate(day, locale, "gregory", { day: "numeric" })}
                </small>

                {hasItems && (
                  <span style={{
                    width: 6,
                    height: 6,
                    borderRadius: "50%",
                    background: "#d7b75b",
                  }} />
                )}
              </button>
            );
          })}
        </div>
      </section>

      <section style={panelStyle}>
        <h3 style={{ color: "#d7b75b", marginTop: 0 }}>
          {t.events}
        </h3>

        <div style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 14,
          color: "#aaa",
          fontSize: 13,
        }}>
          <span>
            {t.persian}: {formatDate(
              fromDateKey(selectedDate),
              locale,
              "persian",
              { dateStyle: "full" }
            )}
          </span>

          <span>
            {t.gregorian}: {formatDate(
              fromDateKey(selectedDate),
              locale,
              "gregory",
              { dateStyle: "long" }
            )}
          </span>

          <span>
            {t.hijri}: {formatDate(
              fromDateKey(selectedDate),
              locale,
              "islamic-umalqura",
              { dateStyle: "long" }
            )}
          </span>
        </div>

        {loading ? (
          <p>{t.loading}</p>
        ) : selectedEvents.length === 0 ? (
          <p style={{ color: "#999" }}>{t.empty}</p>
        ) : (
          <div style={{ display: "grid", gap: 10, marginTop: 15 }}>
            {selectedEvents.map(event => (
              <article
                key={event.id}
                style={{
                  padding: 14,
                  background: "#101010",
                  border: "1px solid #51452a",
                  borderRadius: 10,
                }}
              >
                <div style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 10,
                }}>
                  <strong style={{ color: "#e3c56d" }}>
                    {event.title}
                  </strong>

                  <div style={{ display: "flex", gap: 8 }}>
                    <button
                      style={buttonStyle}
                      onClick={() => openEditEvent(event)}
                    >
                      {t.edit}
                    </button>

                    <button
                      style={{
                        ...buttonStyle,
                        color: "#e58d82",
                        borderColor: "#75413c",
                      }}
                      onClick={() => void handleDelete(event.id)}
                    >
                      {t.delete}
                    </button>
                  </div>
                </div>

                {event.description && (
                  <p style={{ color: "#bbb", marginBottom: 0 }}>
                    {event.description}
                  </p>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      <section style={panelStyle}>
        <h3 style={{ color: "#d7b75b", marginTop: 0 }}>
          {t.tasks}
        </h3>

        <div style={{
          display: "flex",
          gap: 9,
          flexWrap: "wrap",
          marginBottom: 16,
        }}>
          <input
            type="text"
            value={newTask}
            maxLength={200}
            placeholder={t.taskPlaceholder}
            onChange={event => setNewTask(event.target.value)}
            onKeyDown={event => {
              if (event.key === "Enter") void handleAddTask();
            }}
            disabled={loading || taskSaving}
            style={{
              ...inputStyle,
              flex: "1 1 220px",
              margin: 0,
            }}
          />

          <button
            type="button"
            style={buttonStyle}
            onClick={() => void handleAddTask()}
            disabled={loading || taskSaving || !newTask.trim()}
          >
            {taskSaving ? t.loading : `+ ${t.addTask}`}
          </button>
        </div>

        {loading ? (
          <p>{t.loading}</p>
        ) : selectedTasks.length === 0 ? (
          <p style={{ color: "#999" }}>{t.taskEmpty}</p>
        ) : (
          <div style={{ display: "grid", gap: 9 }}>
            {selectedTasks.map(task => (
              <article
                key={task.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  padding: 12,
                  background: "#101010",
                  border: "1px solid #51452a",
                  borderRadius: 9,
                }}
              >
                <button
                  type="button"
                  style={{
                    ...buttonStyle,
                    minWidth: 38,
                    padding: "6px 10px",
                    fontSize: 17,
                  }}
                  onClick={() => void handleToggleTask(task)}
                  disabled={taskSaving}
                  aria-label={task.completed ? t.taskDone : t.taskPending}
                >
                  {task.completed ? "✓" : "○"}
                </button>

                <div style={{ flex: 1 }}>
                  <div style={{
                    color: task.completed ? "#888" : "#e3c56d",
                    textDecoration: task.completed ? "line-through" : "none",
                  }}>
                    {task.title}
                  </div>

                  <small style={{ color: "#999" }}>
                    {task.completed ? t.taskDone : t.taskPending}
                  </small>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {notice && (
        <p role="status" style={{ color: "#d7b75b" }}>
          {notice}

          <button
            onClick={() => setNotice("")}
            style={{
              ...buttonStyle,
              marginInlineStart: 10,
              padding: "3px 8px",
            }}
          >
            ×
          </button>
        </p>
      )}

      {error && (
        <p role="alert" style={{ color: "#ef8e82" }}>
          {error}
        </p>
      )}

      {formOpen && (
        <div style={{
          ...panelStyle,
          borderColor: "#a78b42",
        }}>
          <h3 style={{ color: "#d7b75b", marginTop: 0 }}>
            {editing ? t.edit : t.add}
          </h3>

          <form onSubmit={handleSave}>
            <label>
              {t.eventTitle}

              <input
                style={inputStyle}
                value={eventTitle}
                onChange={event => setEventTitle(event.target.value)}
                maxLength={200}
                required
                autoFocus
              />
            </label>

            <label>
              {t.date}

              <input
                style={inputStyle}
                type="date"
                value={eventDate}
                onChange={event => setEventDate(event.target.value)}
                required
              />
            </label>

            <label>
              {t.description}

              <textarea
                style={{
                  ...inputStyle,
                  minHeight: 90,
                  resize: "vertical",
                }}
                value={description}
                onChange={event => setDescription(event.target.value)}
                maxLength={2000}
              />
            </label>

            <div style={{ display: "flex", gap: 9, flexWrap: "wrap" }}>
              <button
                type="submit"
                style={buttonStyle}
                disabled={saving}
              >
                {saving ? t.loading : t.save}
              </button>

              <button
                type="button"
                style={buttonStyle}
                onClick={() => setFormOpen(false)}
              >
                {t.cancel}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default CalendarPage;
