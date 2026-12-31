import { useCallback, useEffect, useState } from "react";
import {
  getReminders,
  saveReminder,
  deleteReminder,
  type StoredReminder,
} from "../../core/storage";
import {
  cancelReminderNotification,
  syncReminderNotifications,
} from "../../core/notifications";
import "./RemindersPage.css";

type Props = {
  language?: string;
};

const translations: Record<string, Record<string, string>> = {
  fa: {
    title: "یادآورها و زنگ هشدار",
    subtitle: "مدیریت زمان و برنامه‌های روزانه",
    add: "یادآور جدید",
    edit: "ویرایش یادآور",
    name: "عنوان",
    description: "توضیحات",
    date: "تاریخ",
    time: "ساعت",
    reminder: "یادآور",
    alarm: "زنگ هشدار",
    repeat: "تکرار",
    none: "بدون تکرار",
    daily: "هر روز",
    weekly: "هر هفته",
    snooze: "مدت تعویق زنگ",
    minutes: "دقیقه",
    save: "ذخیره",
    cancel: "انصراف",
    delete: "حذف",
    empty: "هنوز یادآوری ثبت نشده است.",
    enabled: "فعال",
    disabled: "غیرفعال",
    loading: "در حال بارگذاری...",
    error: "خطا در انجام عملیات",
    notificationError: "یادآور ذخیره شد، اما تنظیم اعلان انجام نشد. مجوز اعلان گوشی را بررسی کن.",
    confirmDelete: "آیا از حذف این یادآور مطمئن هستید؟",
    success: "یادآور ذخیره شد.",
  },

  en: {
    title: "Reminders & Alarms",
    subtitle: "Manage your time and daily plans",
    add: "New Reminder",
    edit: "Edit Reminder",
    name: "Title",
    description: "Description",
    date: "Date",
    time: "Time",
    reminder: "Reminder",
    alarm: "Alarm",
    repeat: "Repeat",
    none: "No repeat",
    daily: "Daily",
    weekly: "Weekly",
    snooze: "Snooze duration",
    minutes: "minutes",
    save: "Save",
    cancel: "Cancel",
    delete: "Delete",
    empty: "No reminders yet.",
    enabled: "Enabled",
    disabled: "Disabled",
    loading: "Loading...",
    error: "Operation failed",
    notificationError: "Reminder saved, but notification could not be scheduled. Check notification permissions.",
    confirmDelete: "Are you sure you want to delete this reminder?",
    success: "Reminder saved.",
  },

  ar: {
    title: "التذكيرات والمنبهات",
    subtitle: "إدارة الوقت والخطط اليومية",
    add: "تذكير جديد",
    edit: "تعديل التذكير",
    name: "العنوان",
    description: "الوصف",
    date: "التاريخ",
    time: "الوقت",
    reminder: "تذكير",
    alarm: "منبه",
    repeat: "التكرار",
    none: "بدون تكرار",
    daily: "يومياً",
    weekly: "أسبوعياً",
    snooze: "مدة التأجيل",
    minutes: "دقيقة",
    save: "حفظ",
    cancel: "إلغاء",
    delete: "حذف",
    empty: "لا توجد تذكيرات بعد.",
    enabled: "مفعل",
    disabled: "معطل",
    loading: "جار التحميل...",
    error: "فشلت العملية",
    notificationError: "تم حفظ التذكير، لكن تعذر إعداد الإشعار. تحقق من الأذونات.",
    confirmDelete: "هل أنت متأكد من حذف هذا التذكير؟",
    success: "تم حفظ التذكير.",
  },
};

function createEmptyReminder(): StoredReminder {
  const now = new Date();

  return {
    id: Date.now(),
    title: "",
    description: "",
    date: [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, "0"),
      String(now.getDate()).padStart(2, "0"),
    ].join("-"),
    time: [
      String(now.getHours()).padStart(2, "0"),
      String(now.getMinutes()).padStart(2, "0"),
    ].join(":"),
    kind: "reminder",
    repeat: "none",
    enabled: true,
    snoozeMinutes: 5,
    createdAt: now.toISOString(),
  };
}

export default function RemindersPage({
  language = "fa",
}: Props) {
  const lang = translations[language] ? language : "fa";
  const t = translations[lang];
  const rtl = lang !== "en";

  const [reminders, setReminders] = useState<StoredReminder[]>([]);
  const [form, setForm] = useState<StoredReminder | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadReminders = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const data = await getReminders();

      const sorted = [...data].sort((a, b) =>
        `${a.date}T${a.time}`.localeCompare(
          `${b.date}T${b.time}`,
        ),
      );

      setReminders(sorted);

      try {
        await syncReminderNotifications(sorted);
      } catch {
        setError(t.notificationError);
      }
    } catch {
      setError(t.error);
    } finally {
      setLoading(false);
    }
  }, [t.error, t.notificationError]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadReminders();
    }, 0);

    return () => {
      window.clearTimeout(timer);
    };
  }, [loadReminders]);

  function updateForm<K extends keyof StoredReminder>(
    key: K,
    value: StoredReminder[K],
  ) {
    setForm((current) =>
      current ? { ...current, [key]: value } : current,
    );
  }

  async function handleSave() {
    if (!form || !form.title.trim() || saving) {
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");

    try {
      await saveReminder({
        ...form,
        title: form.title.trim(),
        description: form.description.trim(),
      });

      setForm(null);
      setNotice(t.success);

      await loadReminders();
    } catch {
      setError(t.error);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number) {
    if (!window.confirm(t.confirmDelete)) {
      return;
    }

    setError("");
    setNotice("");

    try {
      await cancelReminderNotification(id);
      await deleteReminder(id);
      await loadReminders();
    } catch {
      setError(t.error);
    }
  }

  async function toggleReminder(reminder: StoredReminder) {
    setError("");
    setNotice("");

    try {
      await saveReminder({
        ...reminder,
        enabled: !reminder.enabled,
      });

      await loadReminders();
    } catch {
      setError(t.error);
    }
  }

  function openNewForm() {
    setError("");
    setNotice("");
    setForm(createEmptyReminder());
  }

  function openEditForm(reminder: StoredReminder) {
    setError("");
    setNotice("");
    setForm({ ...reminder });
  }

  return (
    <div className="reminders-page" dir={rtl ? "rtl" : "ltr"}>
      <div className="reminders-header">
        <div>
          <h1>{t.title}</h1>
          <p>{t.subtitle}</p>
        </div>

        <button
          type="button"
          className="reminders-add"
          onClick={openNewForm}
        >
          + {t.add}
        </button>
      </div>

      {error && (
        <div className="reminders-error">
          {error}
        </div>
      )}

      {notice && (
        <div className="reminders-notice">
          {notice}
        </div>
      )}

      {form && (
        <div className="reminders-form">
          <h2>
            {reminders.some((item) => item.id === form.id)
              ? t.edit
              : t.add}
          </h2>

          <label>{t.name}</label>

          <input
            type="text"
            maxLength={200}
            value={form.title}
            onChange={(event) =>
              updateForm("title", event.target.value)
            }
            placeholder={t.name}
          />

          <label>{t.description}</label>

          <textarea
            maxLength={1000}
            value={form.description}
            onChange={(event) =>
              updateForm("description", event.target.value)
            }
            placeholder={t.description}
          />

          <div className="reminders-fields">
            <div>
              <label>{t.date}</label>

              <input
                type="date"
                value={form.date}
                onChange={(event) =>
                  updateForm("date", event.target.value)
                }
              />
            </div>

            <div>
              <label>{t.time}</label>

              <input
                type="time"
                value={form.time}
                onChange={(event) =>
                  updateForm("time", event.target.value)
                }
              />
            </div>
          </div>

          <label>
            {t.reminder} / {t.alarm}
          </label>

          <select
            value={form.kind}
            onChange={(event) =>
              updateForm(
                "kind",
                event.target.value as StoredReminder["kind"],
              )
            }
          >
            <option value="reminder">{t.reminder}</option>
            <option value="alarm">{t.alarm}</option>
          </select>

          <label>{t.repeat}</label>

          <select
            value={form.repeat}
            onChange={(event) =>
              updateForm(
                "repeat",
                event.target.value as StoredReminder["repeat"],
              )
            }
          >
            <option value="none">{t.none}</option>
            <option value="daily">{t.daily}</option>
            <option value="weekly">{t.weekly}</option>
          </select>

          <label>{t.snooze}</label>

          <select
            value={form.snoozeMinutes}
            onChange={(event) =>
              updateForm(
                "snoozeMinutes",
                Number(event.target.value),
              )
            }
          >
            {[5, 10, 15, 30].map((value) => (
              <option key={value} value={value}>
                {value} {t.minutes}
              </option>
            ))}
          </select>

          <div className="reminders-form-actions">
            <button
              type="button"
              className="reminders-save"
              disabled={!form.title.trim() || saving}
              onClick={() => void handleSave()}
            >
              {saving ? t.loading : t.save}
            </button>

            <button
              type="button"
              className="reminders-cancel"
              onClick={() => setForm(null)}
            >
              {t.cancel}
            </button>
          </div>
        </div>
      )}

      <div className="reminders-list">
        {loading ? (
          <p className="reminders-empty">{t.loading}</p>
        ) : reminders.length === 0 ? (
          <p className="reminders-empty">{t.empty}</p>
        ) : (
          reminders.map((reminder) => (
            <article
              className="reminder-card"
              key={reminder.id}
            >
              <div className="reminder-card-top">
                <div>
                  <h3>{reminder.title}</h3>

                  {reminder.description && (
                    <p>{reminder.description}</p>
                  )}
                </div>

                <span
                  className={
                    reminder.enabled ? "status-on" : "status-off"
                  }
                >
                  {reminder.enabled ? t.enabled : t.disabled}
                </span>
              </div>

              <div className="reminder-meta">
                <span>📅 {reminder.date}</span>
                <span>⏰ {reminder.time}</span>

                <span>
                  {reminder.kind === "alarm"
                    ? t.alarm
                    : t.reminder}
                </span>

                <span>
                  {reminder.repeat === "daily"
                    ? t.daily
                    : reminder.repeat === "weekly"
                      ? t.weekly
                      : t.none}
                </span>
              </div>

              <div className="reminder-actions">
                <button
                  type="button"
                  onClick={() => void toggleReminder(reminder)}
                >
                  {reminder.enabled ? t.disabled : t.enabled}
                </button>

                <button
                  type="button"
                  onClick={() => openEditForm(reminder)}
                >
                  {t.edit}
                </button>

                <button
                  type="button"
                  className="reminder-delete"
                  onClick={() => void handleDelete(reminder.id)}
                >
                  {t.delete}
                </button>
              </div>
            </article>
          ))
        )}
      </div>
    </div>
  );
}