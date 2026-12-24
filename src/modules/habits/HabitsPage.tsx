
import { useEffect, useMemo, useState } from "react";
import type { CSSProperties, FormEvent } from "react";
import {
  getHabits,
  saveHabit,
  deleteHabit,
  toggleHabitCompletion,
  type StoredHabit,
} from "../../core/storage";

type Language = "fa" | "ar" | "en";

type Props = {
  language: Language;
};

const translations = {
  fa: {
    title: "مدیریت عادت‌ها",
    subtitle: "عادت‌های خوب بساز و پیشرفتت را دنبال کن.",
    add: "افزودن عادت جدید",
    edit: "ویرایش عادت",
    newHabit: "عادت جدید",
    habitName: "نام عادت",
    namePlaceholder: "مثلاً مطالعه روزانه",
    description: "توضیحات",
    descriptionPlaceholder: "توضیح کوتاهی درباره این عادت...",
    frequency: "برنامه تکرار",
    daily: "هر روز",
    weekly: "روزهای مشخص هفته",
    weekdays: "روزهای هفته",
    save: "ذخیره عادت",
    update: "ذخیره تغییرات",
    cancel: "انصراف",
    today: "امروز",
    completed: "انجام شده",
    notCompleted: "انجام نشده",
    markDone: "ثبت انجام امروز",
    undo: "لغو انجام امروز",
    streak: "روز استمرار",
    progress: "پیشرفت امروز",
    total: "کل عادت‌ها",
    doneToday: "انجام‌شده امروز",
    empty: "هنوز عادتی ثبت نکرده‌ای.",
    emptyHint: "اولین عادت خوبت را اضافه کن.",
    delete: "حذف",
    editAction: "ویرایش",
    confirmDelete: "از حذف این عادت مطمئنی؟",
    loadError: "بارگذاری عادت‌ها انجام نشد.",
    saveError: "ذخیره عادت انجام نشد.",
    deleteError: "حذف عادت انجام نشد.",
    required: "نام عادت را وارد کن.",
    selectDay: "حداقل یک روز را انتخاب کن.",
    weeklyProgress: "پیشرفت این هفته",
    scheduled: "برنامه امروز",
    noScheduled: "امروز برای این عادت برنامه‌ای نداری.",
    loading: "در حال بارگذاری...",
    days: ["یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه", "شنبه"],
    shortDays: ["ی", "د", "س", "چ", "پ", "ج", "ش"],
  },
  ar: {
    title: "إدارة العادات",
    subtitle: "أنشئ عادات جيدة وتابع تقدمك.",
    add: "إضافة عادة جديدة",
    edit: "تعديل العادة",
    newHabit: "عادة جديدة",
    habitName: "اسم العادة",
    namePlaceholder: "مثلاً القراءة اليومية",
    description: "الوصف",
    descriptionPlaceholder: "اكتب وصفاً قصيراً لهذه العادة...",
    frequency: "التكرار",
    daily: "يومياً",
    weekly: "أيام محددة من الأسبوع",
    weekdays: "أيام الأسبوع",
    save: "حفظ العادة",
    update: "حفظ التعديلات",
    cancel: "إلغاء",
    today: "اليوم",
    completed: "تم الإنجاز",
    notCompleted: "لم يتم الإنجاز",
    markDone: "تسجيل إنجاز اليوم",
    undo: "إلغاء إنجاز اليوم",
    streak: "أيام الاستمرار",
    progress: "إنجاز اليوم",
    total: "إجمالي العادات",
    doneToday: "المنجزة اليوم",
    empty: "لم تضف أي عادة بعد.",
    emptyHint: "أضف عادتك الجيدة الأولى.",
    delete: "حذف",
    editAction: "تعديل",
    confirmDelete: "هل أنت متأكد من حذف هذه العادة؟",
    loadError: "تعذر تحميل العادات.",
    saveError: "تعذر حفظ العادة.",
    deleteError: "تعذر حذف العادة.",
    required: "يرجى إدخال اسم العادة.",
    selectDay: "اختر يوماً واحداً على الأقل.",
    weeklyProgress: "تقدم هذا الأسبوع",
    scheduled: "جدول اليوم",
    noScheduled: "لا توجد خطة لهذه العادة اليوم.",
    loading: "جارٍ التحميل...",
    days: ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"],
    shortDays: ["ح", "ن", "ث", "ر", "خ", "ج", "س"],
  },
  en: {
    title: "Habit Tracker",
    subtitle: "Build good habits and track your progress.",
    add: "Add New Habit",
    edit: "Edit Habit",
    newHabit: "New Habit",
    habitName: "Habit name",
    namePlaceholder: "e.g. Daily reading",
    description: "Description",
    descriptionPlaceholder: "A short description of this habit...",
    frequency: "Frequency",
    daily: "Every day",
    weekly: "Selected weekdays",
    weekdays: "Weekdays",
    save: "Save Habit",
    update: "Save Changes",
    cancel: "Cancel",
    today: "Today",
    completed: "Completed",
    notCompleted: "Not completed",
    markDone: "Mark today complete",
    undo: "Undo today's completion",
    streak: "Day streak",
    progress: "Today's progress",
    total: "Total habits",
    doneToday: "Completed today",
    empty: "You haven't added any habits yet.",
    emptyHint: "Add your first good habit.",
    delete: "Delete",
    editAction: "Edit",
    confirmDelete: "Are you sure you want to delete this habit?",
    loadError: "Could not load habits.",
    saveError: "Could not save the habit.",
    deleteError: "Could not delete the habit.",
    required: "Please enter a habit name.",
    selectDay: "Select at least one weekday.",
    weeklyProgress: "This week's progress",
    scheduled: "Scheduled today",
    noScheduled: "This habit is not scheduled for today.",
    loading: "Loading...",
    days: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
    shortDays: ["S", "M", "T", "W", "T", "F", "S"],
  },
} as const;

function getLocalDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseLocalDate(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day, 12);
}

function addDays(value: string, amount: number): string {
  const date = parseLocalDate(value);
  date.setDate(date.getDate() + amount);

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function isScheduled(habit: StoredHabit, date: string): boolean {
  if (date < habit.createdAt) return false;

  if (habit.frequency === "daily") return true;

  return habit.weekdays.includes(parseLocalDate(date).getDay());
}

function getStreak(habit: StoredHabit, today: string): number {
  const completed = new Set(habit.completions);
  let cursor = today;

  // اگر امروز روز برنامه‌ریزی‌شده نیست، از آخرین روز برنامه‌ریزی‌شده استفاده کن.
  if (!isScheduled(habit, cursor)) {
    for (let i = 0; i < 7; i++) {
      cursor = addDays(cursor, -1);
      if (isScheduled(habit, cursor)) break;
    }
  }

  if (!isScheduled(habit, cursor) || !completed.has(cursor)) {
    return 0;
  }

  let streak = 0;

  // فقط روزهای برنامه‌ریزی‌شده در استمرار محاسبه می‌شوند.
  for (let i = 0; i < 3660; i++) {
    if (cursor < habit.createdAt) break;

    if (isScheduled(habit, cursor)) {
      if (!completed.has(cursor)) break;
      streak++;
    }

    cursor = addDays(cursor, -1);
  }

  return streak;
}

function getWeeklyProgress(habit: StoredHabit, today: string): {
  done: number;
  total: number;
} {
  const date = parseLocalDate(today);
  const dayOfWeek = date.getDay();
  const weekStart = addDays(today, -dayOfWeek);

  let total = 0;
  let done = 0;

  for (let i = 0; i <= dayOfWeek; i++) {
    const dateString = addDays(weekStart, i);

    if (isScheduled(habit, dateString)) {
      total++;
      if (habit.completions.includes(dateString)) done++;
    }
  }

  return { done, total };
}

const styles: Record<string, CSSProperties> = {
  page: {
    width: "100%",
    color: "#f5f5f5",
    padding: "8px 0 30px",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 16,
    flexWrap: "wrap",
    marginBottom: 22,
  },
  title: {
    fontSize: 25,
    fontWeight: 800,
    margin: 0,
    color: "#f3c969",
  },
  subtitle: {
    color: "#a7a7a7",
    margin: "8px 0 0",
    fontSize: 13,
  },
  button: {
    border: "1px solid #d5ad50",
    background: "linear-gradient(135deg,#e9c66e,#b88b31)",
    color: "#171717",
    borderRadius: 10,
    padding: "11px 17px",
    fontWeight: 800,
    cursor: "pointer",
    fontSize: 13,
  },
  secondaryButton: {
    border: "1px solid #49433a",
    background: "#242321",
    color: "#e9c66e",
    borderRadius: 9,
    padding: "8px 12px",
    cursor: "pointer",
    fontSize: 12,
  },
  dangerButton: {
    border: "1px solid #713c3c",
    background: "#321f1f",
    color: "#ffaaaa",
    borderRadius: 9,
    padding: "8px 12px",
    cursor: "pointer",
    fontSize: 12,
  },
  stats: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit,minmax(145px,1fr))",
    gap: 12,
    marginBottom: 22,
  },
  stat: {
    background: "#1c1c1c",
    border: "1px solid #34312a",
    borderRadius: 13,
    padding: 16,
  },
  statValue: {
    color: "#edc66d",
    fontSize: 25,
    fontWeight: 800,
    marginTop: 7,
  },
  statLabel: {
    color: "#a8a8a8",
    fontSize: 12,
  },
  form: {
    background: "#1c1c1c",
    border: "1px solid #66532e",
    borderRadius: 14,
    padding: 18,
    marginBottom: 22,
  },
  formTitle: {
    color: "#edc66d",
    fontSize: 17,
    fontWeight: 800,
    margin: "0 0 16px",
  },
  field: {
    display: "flex",
    flexDirection: "column",
    gap: 7,
    marginBottom: 14,
  },
  label: {
    color: "#c7c7c7",
    fontSize: 12,
    fontWeight: 700,
  },
  input: {
    width: "100%",
    boxSizing: "border-box",
    border: "1px solid #414141",
    background: "#111",
    color: "#f5f5f5",
    borderRadius: 9,
    padding: "11px 12px",
    outline: "none",
    fontSize: 13,
  },
  select: {
    width: "100%",
    boxSizing: "border-box",
    border: "1px solid #414141",
    background: "#111",
    color: "#f5f5f5",
    borderRadius: 9,
    padding: "11px 12px",
    fontSize: 13,
  },
  days: {
    display: "flex",
    flexWrap: "wrap",
    gap: 8,
  },
  day: {
    width: 39,
    height: 39,
    borderRadius: 10,
    border: "1px solid #48433a",
    background: "#111",
    color: "#ddd",
    cursor: "pointer",
    fontWeight: 700,
  },
  dayActive: {
    background: "#d8b45b",
    border: "1px solid #e8c86f",
    color: "#171717",
  },
  formActions: {
    display: "flex",
    gap: 9,
    flexWrap: "wrap",
    marginTop: 8,
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,290px),1fr))",
    gap: 14,
  },
  card: {
    background: "#1c1c1c",
    border: "1px solid #34312a",
    borderRadius: 14,
    padding: 17,
    minWidth: 0,
  },
  cardTop: {
    display: "flex",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 10,
  },
  habitTitle: {
    fontSize: 16,
    fontWeight: 800,
    color: "#f1d28c",
    margin: 0,
    overflowWrap: "anywhere",
  },
  description: {
    color: "#999",
    fontSize: 12,
    lineHeight: 1.8,
    margin: "8px 0 12px",
    overflowWrap: "anywhere",
  },
  tag: {
    display: "inline-block",
    fontSize: 10,
    color: "#e9c66e",
    background: "#332c1e",
    border: "1px solid #514329",
    padding: "5px 8px",
    borderRadius: 20,
    marginTop: 8,
  },
  cardStats: {
    display: "flex",
    gap: 10,
    margin: "14px 0",
  },
  miniStat: {
    flex: 1,
    background: "#141414",
    borderRadius: 9,
    padding: 10,
    minWidth: 0,
  },
  miniValue: {
    color: "#edc66d",
    fontSize: 18,
    fontWeight: 800,
  },
  miniLabel: {
    color: "#999",
    fontSize: 10,
    marginTop: 4,
  },
  progressTrack: {
    height: 7,
    borderRadius: 10,
    background: "#373737",
    overflow: "hidden",
    marginTop: 9,
  },
  progressFill: {
    height: "100%",
    borderRadius: 10,
    background: "linear-gradient(90deg,#a77b2b,#f0d17b)",
    transition: "width .25s ease",
  },
  cardActions: {
    display: "flex",
    gap: 8,
    flexWrap: "wrap",
    marginTop: 15,
  },
  empty: {
    textAlign: "center",
    background: "#1c1c1c",
    border: "1px dashed #514329",
    borderRadius: 14,
    padding: "38px 16px",
    color: "#aaa",
  },
  error: {
    background: "#351e1e",
    border: "1px solid #713c3c",
    color: "#ffb5b5",
    padding: 12,
    borderRadius: 9,
    fontSize: 12,
    marginBottom: 14,
  },
  muted: {
    color: "#999",
    fontSize: 11,
  },
};

export default function HabitsPage({ language }: Props) {
  const t = translations[language] ?? translations.fa;
  const isRtl = language !== "en";

  const [habits, setHabits] = useState<StoredHabit[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [frequency, setFrequency] = useState<"daily" | "weekly">("daily");
  const [weekdays, setWeekdays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);

  const today = getLocalDate();

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const result = await getHabits();
        if (active) setHabits(result);
      } catch {
        if (active) setError(t.loadError);
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();

    return () => {
      active = false;
    };
  }, [t.loadError]);

  const scheduledToday = useMemo(
    () => habits.filter(habit => isScheduled(habit, today)),
    [habits, today]
  );

  const completedToday = useMemo(
    () => scheduledToday.filter(habit => habit.completions.includes(today)),
    [scheduledToday, today]
  );

  const todayPercent = scheduledToday.length
    ? Math.round((completedToday.length / scheduledToday.length) * 100)
    : 0;

  function resetForm() {
    setTitle("");
    setDescription("");
    setFrequency("daily");
    setWeekdays([0, 1, 2, 3, 4, 5, 6]);
    setEditingId(null);
    setShowForm(false);
    setError("");
  }

  function startAdd() {
    resetForm();
    setShowForm(true);
  }

  function startEdit(habit: StoredHabit) {
    setEditingId(habit.id);
    setTitle(habit.title);
    setDescription(habit.description);
    setFrequency(habit.frequency);
    setWeekdays([...habit.weekdays]);
    setShowForm(true);
    setError("");
  }

  function toggleWeekday(day: number) {
    setWeekdays(current =>
      current.includes(day)
        ? current.filter(item => item !== day)
        : [...current, day].sort((a, b) => a - b)
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const normalizedTitle = title.trim();

    if (!normalizedTitle) {
      setError(t.required);
      return;
    }

    if (frequency === "weekly" && weekdays.length === 0) {
      setError(t.selectDay);
      return;
    }

    setSaving(true);

    const previous = habits.find(item => item.id === editingId);

    const habit: StoredHabit = {
      id: editingId ?? Date.now(),
      title: normalizedTitle,
      description: description.trim(),
      frequency,
      weekdays: frequency === "daily" ? [] : [...weekdays],
      createdAt: previous?.createdAt ?? today,
      completions: previous?.completions ?? [],
    };

    try {
      await saveHabit(habit);

      setHabits(current => {
        const index = current.findIndex(item => item.id === habit.id);

        if (index >= 0) {
          const updated = [...current];
          updated[index] = habit;
          return updated;
        }

        return [...current, habit].sort((a, b) => a.id - b.id);
      });

      resetForm();
    } catch {
      setError(t.saveError);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number) {
    if (!window.confirm(t.confirmDelete)) return;

    setError("");

    try {
      await deleteHabit(id);
      setHabits(current => current.filter(habit => habit.id !== id));

      if (editingId === id) resetForm();
    } catch {
      setError(t.deleteError);
    }
  }

  async function handleToggle(habit: StoredHabit) {
    setError("");

    try {
      const updated = await toggleHabitCompletion(habit.id, today);
      setHabits(updated);
    } catch {
      setError(t.saveError);
    }
  }

  function formatDate(value: string) {
    return new Intl.DateTimeFormat(
      language === "fa" ? "fa-IR" : language === "ar" ? "ar" : "en",
      { year: "numeric", month: "short", day: "numeric" }
    ).format(parseLocalDate(value));
  }

  return (
    <div style={{ ...styles.page, direction: isRtl ? "rtl" : "ltr" }}>
      <div style={styles.header}>
        <div>
          <h1 style={styles.title}>{t.title}</h1>
          <p style={styles.subtitle}>{t.subtitle}</p>
        </div>

        <button type="button" style={styles.button} onClick={startAdd}>
          + {t.add}
        </button>
      </div>

      {error && <div role="alert" style={styles.error}>{error}</div>}

      <div style={styles.stats}>
        <div style={styles.stat}>
          <div style={styles.statLabel}>{t.total}</div>
          <div style={styles.statValue}>{habits.length}</div>
        </div>

        <div style={styles.stat}>
          <div style={styles.statLabel}>{t.doneToday}</div>
          <div style={styles.statValue}>
            {completedToday.length} / {scheduledToday.length}
          </div>
        </div>

        <div style={styles.stat}>
          <div style={styles.statLabel}>{t.progress}</div>
          <div style={styles.statValue}>{todayPercent}%</div>
          <div style={styles.progressTrack}>
            <div style={{ ...styles.progressFill, width: `${todayPercent}%` }} />
          </div>
        </div>
      </div>

      {showForm && (
        <form style={styles.form} onSubmit={handleSubmit}>
          <h2 style={styles.formTitle}>
            {editingId === null ? t.newHabit : t.edit}
          </h2>

          <div style={styles.field}>
            <label style={styles.label} htmlFor="habit-title">
              {t.habitName}
            </label>
            <input
              id="habit-title"
              style={styles.input}
              value={title}
              onChange={event => setTitle(event.target.value)}
              placeholder={t.namePlaceholder}
              maxLength={200}
              required
            />
          </div>

          <div style={styles.field}>
            <label style={styles.label} htmlFor="habit-description">
              {t.description}
            </label>
            <textarea
              id="habit-description"
              style={{ ...styles.input, minHeight: 75, resize: "vertical" }}
              value={description}
              onChange={event => setDescription(event.target.value)}
              placeholder={t.descriptionPlaceholder}
              maxLength={1000}
            />
          </div>

          <div style={styles.field}>
            <label style={styles.label} htmlFor="habit-frequency">
              {t.frequency}
            </label>
            <select
              id="habit-frequency"
              style={styles.select}
              value={frequency}
              onChange={event =>
                setFrequency(event.target.value as "daily" | "weekly")
              }
            >
              <option value="daily">{t.daily}</option>
              <option value="weekly">{t.weekly}</option>
            </select>
          </div>

          {frequency === "weekly" && (
            <div style={styles.field}>
              <span style={styles.label}>{t.weekdays}</span>
              <div style={styles.days}>
                {t.days.map((day, index) => (
                  <button
                    key={index}
                    type="button"
                    title={day}
                    aria-pressed={weekdays.includes(index)}
                    onClick={() => toggleWeekday(index)}
                    style={{
                      ...styles.day,
                      ...(weekdays.includes(index) ? styles.dayActive : {}),
                    }}
                  >
                    {t.shortDays[index]}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div style={styles.formActions}>
            <button type="submit" style={styles.button} disabled={saving}>
              {saving
                ? t.loading
                : editingId === null
                  ? t.save
                  : t.update}
            </button>

            <button
              type="button"
              style={styles.secondaryButton}
              onClick={resetForm}
              disabled={saving}
            >
              {t.cancel}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div style={styles.empty}>{t.loading}</div>
      ) : habits.length === 0 ? (
        <div style={styles.empty}>
          <div style={{ fontSize: 35, marginBottom: 10 }}>✦</div>
          <div style={{ color: "#edc66d", fontWeight: 800 }}>{t.empty}</div>
          <p style={styles.muted}>{t.emptyHint}</p>
        </div>
      ) : (
        <div style={styles.grid}>
          {habits.map(habit => {
            const doneToday = habit.completions.includes(today);
            const scheduled = isScheduled(habit, today);
            const streak = getStreak(habit, today);
            const weekly = getWeeklyProgress(habit, today);
            const weeklyPercent = weekly.total
              ? Math.round((weekly.done / weekly.total) * 100)
              : 0;

            return (
              <article key={habit.id} style={styles.card}>
                <div style={styles.cardTop}>
                  <div style={{ minWidth: 0 }}>
                    <h3 style={styles.habitTitle}>{habit.title}</h3>
                    <span style={styles.tag}>
                      {habit.frequency === "daily" ? t.daily : t.weekly}
                    </span>
                  </div>

                  <span
                    title={doneToday ? t.completed : t.notCompleted}
                    style={{
                      color: doneToday ? "#9dd9a0" : "#aaa",
                      fontSize: 22,
                      flexShrink: 0,
                    }}
                  >
                    {doneToday ? "✓" : "○"}
                  </span>
                </div>

                {habit.description && (
                  <p style={styles.description}>{habit.description}</p>
                )}

                {habit.frequency === "weekly" && (
                  <div style={{ marginTop: 10 }}>
                    <div style={styles.muted}>{t.weekdays}</div>
                    <div style={{ ...styles.days, marginTop: 7 }}>
                      {t.shortDays.map((day, index) => (
                        <span
                          key={index}
                          title={t.days[index]}
                          style={{
                            ...styles.day,
                            display: "grid",
                            placeItems: "center",
                            opacity: habit.weekdays.includes(index) ? 1 : 0.35,
                            ...(habit.weekdays.includes(index)
                              ? styles.dayActive
                              : {}),
                          }}
                        >
                          {day}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div style={styles.cardStats}>
                  <div style={styles.miniStat}>
                    <div style={styles.miniValue}>{streak}</div>
                    <div style={styles.miniLabel}>{t.streak}</div>
                  </div>

                  <div style={styles.miniStat}>
                    <div style={styles.miniValue}>
                      {weekly.done}/{weekly.total}
                    </div>
                    <div style={styles.miniLabel}>{t.weeklyProgress}</div>
                  </div>
                </div>

                <div style={styles.progressTrack}>
                  <div
                    style={{
                      ...styles.progressFill,
                      width: `${weeklyPercent}%`,
                    }}
                  />
                </div>

                <div style={{ ...styles.muted, marginTop: 8 }}>
                  {t.today}: {formatDate(today)}
                </div>

                {scheduled ? (
                  <button
                    type="button"
                    onClick={() => void handleToggle(habit)}
                    style={{
                      ...styles.button,
                      width: "100%",
                      marginTop: 14,
                      background: doneToday ? "#25251f" : styles.button.background,
                      color: doneToday ? "#e9c66e" : "#171717",
                      border: doneToday
                        ? "1px solid #8e7136"
                        : styles.button.border,
                    }}
                  >
                    {doneToday ? `✓ ${t.undo}` : t.markDone}
                  </button>
                ) : (
                  <div style={{ ...styles.muted, marginTop: 14 }}>
                    {t.noScheduled}
                  </div>
                )}

                <div style={styles.cardActions}>
                  <button
                    type="button"
                    style={styles.secondaryButton}
                    onClick={() => startEdit(habit)}
                  >
                    {t.editAction}
                  </button>

                  <button
                    type="button"
                    style={styles.dangerButton}
                    onClick={() => void handleDelete(habit.id)}
                  >
                    {t.delete}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
