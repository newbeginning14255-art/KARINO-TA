
import { useEffect, useState } from "react";
import {
  getGoals,
  saveGoal,
  deleteGoal,
  type StoredGoal,
} from "../../core/storage";

type Language = "fa" | "ar" | "en";

type Props = {
  language: Language;
};

const translations = {
  fa: {
    title: "مدیریت اهداف",
    subtitle: "برنامه‌ریزی، پیگیری و رسیدن به اهداف",
    add: "افزودن هدف جدید",
    edit: "ویرایش هدف",
    name: "عنوان هدف",
    description: "توضیحات",
    date: "مهلت دستیابی",
    progress: "درصد پیشرفت",
    save: "ذخیره هدف",
    cancel: "انصراف",
    delete: "حذف",
    editButton: "ویرایش",
    all: "همه اهداف",
    active: "در حال انجام",
    completed: "تکمیل‌شده",
    overdue: "عقب‌افتاده",
    noGoals: "هنوز هدفی ثبت نشده است.",
    loading: "در حال دریافت اطلاعات...",
    error: "خطا در دریافت اطلاعات.",
    required: "عنوان هدف را وارد کنید.",
    success: "هدف ذخیره شد.",
    deleteConfirm: "آیا از حذف این هدف مطمئن هستید؟",
    noDate: "بدون مهلت",
    remaining: "باقی‌مانده",
  },
  ar: {
    title: "إدارة الأهداف",
    subtitle: "خطط لأهدافك وتابع تقدمك",
    add: "إضافة هدف جديد",
    edit: "تعديل الهدف",
    name: "عنوان الهدف",
    description: "الوصف",
    date: "الموعد النهائي",
    progress: "نسبة الإنجاز",
    save: "حفظ الهدف",
    cancel: "إلغاء",
    delete: "حذف",
    editButton: "تعديل",
    all: "جميع الأهداف",
    active: "قيد التنفيذ",
    completed: "مكتملة",
    overdue: "متأخرة",
    noGoals: "لم تتم إضافة أهداف بعد.",
    loading: "جارٍ تحميل البيانات...",
    error: "حدث خطأ أثناء تحميل البيانات.",
    required: "يرجى إدخال عنوان الهدف.",
    success: "تم حفظ الهدف.",
    deleteConfirm: "هل أنت متأكد من حذف هذا الهدف؟",
    noDate: "بدون موعد",
    remaining: "متبقي",
  },
  en: {
    title: "Goals Management",
    subtitle: "Plan, track and achieve your goals",
    add: "Add New Goal",
    edit: "Edit Goal",
    name: "Goal Title",
    description: "Description",
    date: "Target Date",
    progress: "Progress",
    save: "Save Goal",
    cancel: "Cancel",
    delete: "Delete",
    editButton: "Edit",
    all: "All Goals",
    active: "In Progress",
    completed: "Completed",
    overdue: "Overdue",
    noGoals: "No goals have been added yet.",
    loading: "Loading information...",
    error: "Could not load information.",
    required: "Please enter a goal title.",
    success: "Goal saved.",
    deleteConfirm: "Are you sure you want to delete this goal?",
    noDate: "No deadline",
    remaining: "Remaining",
  },
};

function todayISO(): string {
  const date = new Date();

  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function formatDate(value: string, language: Language): string {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);

  const locale =
    language === "fa"
      ? "fa-IR-u-ca-gregory"
      : language === "ar"
        ? "ar-u-ca-gregory"
        : "en-US";

  return new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(date);
}

function GoalsPage({ language }: Props) {
  const text = translations[language];

  const [goals, setGoals] = useState<StoredGoal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [editingId, setEditingId] = useState<number | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [progress, setProgress] = useState(0);

  const [filter, setFilter] = useState<
    "all" | "active" | "completed" | "overdue"
  >("all");

  async function loadGoals() {
    try {
      setLoading(true);
      setError("");

      const result = await getGoals();
      setGoals(result);
    } catch {
      setError(text.error);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;

    async function loadInitialGoals() {
      try {
        const result = await getGoals();

        if (active) {
          setGoals(result);
        }
      } catch {
        if (active) {
          setError(text.error);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadInitialGoals();

    return () => {
      active = false;
    };
  }, [text.error]);

  function resetForm() {
    setTitle("");
    setDescription("");
    setTargetDate("");
    setProgress(0);
    setEditingId(null);
    setShowForm(false);
  }

  function startEdit(goal: StoredGoal) {
    setEditingId(goal.id);
    setTitle(goal.title);
    setDescription(goal.description);
    setTargetDate(goal.targetDate ?? "");
    setProgress(goal.progress);
    setShowForm(true);
    setError("");
    setNotice("");
  }

  async function handleSubmit(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!title.trim()) {
      setError(text.required);
      return;
    }

    try {
      setError("");
      setNotice("");

      const goal: StoredGoal = {
        id: editingId ?? Date.now(),
        title: title.trim(),
        description: description.trim(),
        targetDate: targetDate || undefined,
        progress,
      };

      await saveGoal(goal);
      await loadGoals();

      resetForm();
      setNotice(text.success);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : text.error
      );
    }
  }

  async function handleDelete(id: number) {
    if (!window.confirm(text.deleteConfirm)) return;

    try {
      setError("");
      await deleteGoal(id);

      setGoals(current =>
        current.filter(goal => goal.id !== id)
      );

      if (editingId === id) {
        resetForm();
      }
    } catch {
      setError(text.error);
    }
  }

  function isOverdue(goal: StoredGoal): boolean {
    return (
      goal.progress < 100 &&
      Boolean(goal.targetDate) &&
      goal.targetDate! < todayISO()
    );
  }

  const filteredGoals = goals.filter(goal => {
    if (filter === "completed") {
      return goal.progress === 100;
    }

    if (filter === "active") {
      return goal.progress < 100 && !isOverdue(goal);
    }

    if (filter === "overdue") {
      return isOverdue(goal);
    }

    return true;
  });

  const completedCount = goals.filter(
    goal => goal.progress === 100
  ).length;

  const activeCount = goals.filter(
    goal => goal.progress < 100 && !isOverdue(goal)
  ).length;

  const overdueCount = goals.filter(isOverdue).length;

  const averageProgress =
    goals.length === 0
      ? 0
      : Math.round(
          goals.reduce(
            (sum, goal) => sum + goal.progress,
            0
          ) / goals.length
        );

  const styles = `
    .goals-page { color: #eee; }
    .goals-intro {
      display:flex; justify-content:space-between;
      align-items:center; gap:16px; flex-wrap:wrap;
      margin-bottom:22px;
    }
    .goals-intro h2 { color:#d8b65c; margin:0 0 8px; }
    .goals-intro p { color:#aaa; margin:0; }
    .goals-button {
      background:linear-gradient(135deg,#d9b85d,#98762e);
      color:#171717; border:0; border-radius:9px;
      padding:11px 18px; font-weight:bold; cursor:pointer;
    }
    .goals-button.secondary {
      background:#303030; color:#eee;
      border:1px solid #555;
    }
    .goals-stats {
      display:grid; grid-template-columns:repeat(auto-fit,minmax(140px,1fr));
      gap:13px; margin-bottom:22px;
    }
    .goals-stat {
      background:#1c1c1c; border:1px solid #353535;
      border-radius:12px; padding:17px;
    }
    .goals-stat span { display:block; color:#aaa; font-size:13px; }
    .goals-stat strong { display:block; color:#d9b85d; font-size:26px; margin-top:9px; }
    .goals-form {
      background:#1c1c1c; border:1px solid #987b3e;
      border-radius:13px; padding:20px; margin-bottom:22px;
    }
    .goals-form h3 { margin-top:0; color:#d9b85d; }
    .goals-form label { display:block; color:#ccc; margin:12px 0 7px; }
    .goals-form input,.goals-form textarea {
      box-sizing:border-box; width:100%; padding:11px;
      border-radius:8px; border:1px solid #444;
      background:#111; color:#fff; font:inherit;
    }
    .goals-form textarea { min-height:85px; resize:vertical; }
    .goals-form input:focus,.goals-form textarea:focus {
      outline:1px solid #d9b85d;
    }
    .goals-progress-row {
      display:flex; justify-content:space-between;
      color:#bbb; font-size:13px; margin-top:15px;
    }
    .goals-progress {
      height:9px; background:#333; border-radius:20px;
      overflow:hidden; margin-top:9px;
    }
    .goals-progress > div {
      height:100%; background:linear-gradient(90deg,#9a7934,#e6c66e);
      border-radius:20px; transition:width .2s;
    }
    .goals-filters {
      display:flex; flex-wrap:wrap; gap:8px; margin-bottom:18px;
    }
    .goals-filter {
      background:#242424; color:#ccc; border:1px solid #444;
      padding:9px 13px; border-radius:8px; cursor:pointer;
    }
    .goals-filter.active {
      background:#d0ad55; color:#171717; border-color:#d0ad55;
    }
    .goals-list {
      display:grid; grid-template-columns:repeat(auto-fit,minmax(260px,1fr));
      gap:15px;
    }
    .goal-card {
      background:#1c1c1c; border:1px solid #353535;
      border-radius:12px; padding:17px; min-width:0;
    }
    .goal-card h3 { color:#e5c66f; margin:0 0 9px; overflow-wrap:anywhere; }
    .goal-description { color:#aaa; font-size:13px; white-space:pre-wrap; overflow-wrap:anywhere; }
    .goal-meta { color:#aaa; font-size:12px; margin-top:14px; }
    .goal-status { color:#d8b65c; font-size:12px; margin-top:12px; }
    .goal-status.overdue { color:#ff8585; }
    .goal-status.completed { color:#8ed6a2; }
    .goal-actions { display:flex; gap:8px; margin-top:15px; }
    .goal-actions button {
      background:#303030; color:#eee; border:1px solid #494949;
      border-radius:7px; padding:8px 12px; cursor:pointer;
    }
    .goal-actions button.delete { color:#ff9999; }
    .goals-message {
      padding:12px; border-radius:8px; margin:12px 0;
      background:#292929; color:#e5c66f;
    }
    .goals-empty {
      background:#1c1c1c; border:1px dashed #555;
      border-radius:12px; padding:30px; text-align:center; color:#aaa;
    }
    @media(max-width:600px) {
      .goals-intro { align-items:stretch; }
      .goals-intro .goals-button { width:100%; }
    }
  `;

  return (
    <div className="goals-page">
      <style>{styles}</style>

      <div className="goals-intro">
        <div>
          <h2>{text.title}</h2>
          <p>{text.subtitle}</p>
        </div>

        <button
          className="goals-button"
          type="button"
          onClick={() => {
            resetForm();
            setShowForm(true);
            setError("");
            setNotice("");
          }}
        >
          + {text.add}
        </button>
      </div>

      {error && (
        <div className="goals-message" role="alert">
          {error}
        </div>
      )}

      {notice && (
        <div className="goals-message" role="status">
          {notice}
        </div>
      )}

      <div className="goals-stats">
        <div className="goals-stat">
          <span>{text.all}</span>
          <strong>{goals.length}</strong>
        </div>

        <div className="goals-stat">
          <span>{text.active}</span>
          <strong>{activeCount}</strong>
        </div>

        <div className="goals-stat">
          <span>{text.completed}</span>
          <strong>{completedCount}</strong>
        </div>

        <div className="goals-stat">
          <span>{text.overdue}</span>
          <strong>{overdueCount}</strong>
        </div>

        <div className="goals-stat">
          <span>{text.progress}</span>
          <strong>{averageProgress}%</strong>
        </div>
      </div>

      {showForm && (
        <form className="goals-form" onSubmit={handleSubmit}>
          <h3>{editingId === null ? text.add : text.edit}</h3>

          <label htmlFor="goal-title">{text.name}</label>
          <input
            id="goal-title"
            value={title}
            onChange={event => setTitle(event.target.value)}
            maxLength={200}
            required
          />

          <label htmlFor="goal-description">
            {text.description}
          </label>
          <textarea
            id="goal-description"
            value={description}
            onChange={event => setDescription(event.target.value)}
            maxLength={2000}
          />

          <label htmlFor="goal-date">{text.date}</label>
          <input
            id="goal-date"
            type="date"
            value={targetDate}
            onChange={event => setTargetDate(event.target.value)}
          />

          <div className="goals-progress-row">
            <label htmlFor="goal-progress">
              {text.progress}
            </label>
            <strong>{progress}%</strong>
          </div>

          <input
            id="goal-progress"
            type="range"
            min="0"
            max="100"
            step="1"
            value={progress}
            onChange={event =>
              setProgress(Number(event.target.value))
            }
          />

          <div
            className="goals-actions"
            style={{
              display: "flex",
              gap: 9,
              marginTop: 18,
            }}
          >
            <button className="goals-button" type="submit">
              {text.save}
            </button>

            <button
              className="goals-button secondary"
              type="button"
              onClick={resetForm}
            >
              {text.cancel}
            </button>
          </div>
        </form>
      )}

      <div className="goals-filters">
        {(["all", "active", "completed", "overdue"] as const).map(
          item => (
            <button
              key={item}
              type="button"
              className={
                filter === item
                  ? "goals-filter active"
                  : "goals-filter"
              }
              onClick={() => setFilter(item)}
            >
              {text[item]}
            </button>
          )
        )}
      </div>

      {loading ? (
        <div className="goals-empty">{text.loading}</div>
      ) : filteredGoals.length === 0 ? (
        <div className="goals-empty">{text.noGoals}</div>
      ) : (
        <div className="goals-list">
          {filteredGoals.map(goal => {
            const overdue = isOverdue(goal);
            const completed = goal.progress === 100;

            return (
              <article className="goal-card" key={goal.id}>
                <h3>{goal.title}</h3>

                {goal.description && (
                  <p className="goal-description">
                    {goal.description}
                  </p>
                )}

                <div className="goals-progress-row">
                  <span>{text.progress}</span>
                  <strong>{goal.progress}%</strong>
                </div>

                <div
                  className="goals-progress"
                  role="progressbar"
                  aria-valuenow={goal.progress}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    style={{ width: `${goal.progress}%` }}
                  />
                </div>

                <div className="goal-meta">
                  {text.date}:{" "}
                  {goal.targetDate
                    ? formatDate(goal.targetDate, language)
                    : text.noDate}
                </div>

                <div
                  className={
                    completed
                      ? "goal-status completed"
                      : overdue
                        ? "goal-status overdue"
                        : "goal-status"
                  }
                >
                  {completed
                    ? text.completed
                    : overdue
                      ? text.overdue
                      : text.active}
                </div>

                <div className="goal-actions">
                  <button
                    type="button"
                    onClick={() => startEdit(goal)}
                  >
                    {text.editButton}
                  </button>

                  <button
                    type="button"
                    className="delete"
                    onClick={() => void handleDelete(goal.id)}
                  >
                    {text.delete}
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

export default GoalsPage;
