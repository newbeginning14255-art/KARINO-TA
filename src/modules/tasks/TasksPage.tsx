
import { useEffect, useMemo, useState } from "react";
import { useLanguage } from "../../i18n/LanguageContext";
import {
  getTasks,
  saveTask,
  deleteTask as removeStoredTask,
  type StoredTask,
} from "../../core/storage";

type Filter = "all" | "pending" | "completed";
type DueStatus = "overdue" | "today" | "upcoming" | "completed" | "none";

export default function TasksPage() {
  const { language } = useLanguage();

  const [tasks, setTasks] = useState<StoredTask[]>([]);
  const [newTask, setNewTask] = useState("");
  const [newTaskDueDate, setNewTaskDueDate] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const [editingDueDate, setEditingDueDate] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const text = {
    fa: {
      title: "مدیریت وظایف",
      placeholder: "وظیفه جدید را بنویسید...",
      add: "افزودن وظیفه",
      empty: "هنوز وظیفه‌ای ثبت نشده است.",
      done: "انجام شده",
      pending: "در انتظار انجام",
      delete: "حذف",
      edit: "ویرایش",
      save: "ذخیره",
      cancel: "انصراف",
      search: "جست‌وجوی وظایف...",
      all: "همه",
      completed: "انجام‌شده",
      pendingFilter: "در انتظار",
      loadError: "بارگذاری وظایف با خطا مواجه شد.",
      saveError: "ذخیره اطلاعات انجام نشد.",
      noResults: "وظیفه‌ای با این جست‌وجو پیدا نشد.",
      total: "کل وظایف",
      completedCount: "انجام‌شده",
      pendingCount: "باقی‌مانده",
      editPlaceholder: "عنوان جدید وظیفه",
      dueDate: "تاریخ سررسید",
      noDueDate: "بدون تاریخ سررسید",
      overdue: "سررسید گذشته",
      today: "موعد امروز",
      upcoming: "پیش رو",
    },
    ar: {
      title: "إدارة المهام",
      placeholder: "اكتب مهمة جديدة...",
      add: "إضافة مهمة",
      empty: "لا توجد مهام مسجلة بعد.",
      done: "مكتملة",
      pending: "قيد الانتظار",
      delete: "حذف",
      edit: "تعديل",
      save: "حفظ",
      cancel: "إلغاء",
      search: "البحث عن المهام...",
      all: "الكل",
      completed: "مكتملة",
      pendingFilter: "قيد الانتظار",
      loadError: "تعذر تحميل المهام.",
      saveError: "تعذر حفظ البيانات.",
      noResults: "لم يتم العثور على مهام.",
      total: "إجمالي المهام",
      completedCount: "مكتملة",
      pendingCount: "متبقية",
      editPlaceholder: "عنوان المهمة الجديد",
      dueDate: "تاريخ الاستحقاق",
      noDueDate: "بدون تاريخ استحقاق",
      overdue: "متأخرة",
      today: "موعدها اليوم",
      upcoming: "قادمة",
    },
    en: {
      title: "Task Management",
      placeholder: "Enter a new task...",
      add: "Add Task",
      empty: "No tasks have been added yet.",
      done: "Completed",
      pending: "Pending",
      delete: "Delete",
      edit: "Edit",
      save: "Save",
      cancel: "Cancel",
      search: "Search tasks...",
      all: "All",
      completed: "Completed",
      pendingFilter: "Pending",
      loadError: "Could not load tasks.",
      saveError: "Could not save data.",
      noResults: "No matching tasks found.",
      total: "Total tasks",
      completedCount: "Completed",
      pendingCount: "Pending",
      editPlaceholder: "New task title",
      dueDate: "Due date",
      noDueDate: "No due date",
      overdue: "Overdue",
      today: "Due today",
      upcoming: "Upcoming",
    },
  };

  const t = text[language];

  function getTodayISO() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
  }

  function getDueStatus(task: StoredTask): DueStatus {
    if (task.completed) return "completed";
    if (!task.dueDate) return "none";

    const today = getTodayISO();

    if (task.dueDate < today) return "overdue";
    if (task.dueDate === today) return "today";

    return "upcoming";
  }

  function getDueStatusLabel(status: DueStatus) {
    switch (status) {
      case "overdue":
        return t.overdue;
      case "today":
        return t.today;
      case "upcoming":
        return t.upcoming;
      case "completed":
        return t.done;
      default:
        return t.noDueDate;
    }
  }

  function getDueStatusStyle(status: DueStatus): React.CSSProperties {
    switch (status) {
      case "overdue":
        return {
          color: "#ff7777",
          border: "1px solid #a94444",
          background: "rgba(169, 68, 68, 0.12)",
        };
      case "today":
        return {
          color: "#ffc75e",
          border: "1px solid #a98235",
          background: "rgba(169, 130, 53, 0.12)",
        };
      case "upcoming":
        return {
          color: "#75c9a0",
          border: "1px solid #39835f",
          background: "rgba(57, 131, 95, 0.12)",
        };
      case "completed":
        return {
          color: "#75c9a0",
          border: "1px solid #39835f",
          background: "rgba(57, 131, 95, 0.12)",
        };
      default:
        return {
          color: "inherit",
          border: "1px solid transparent",
        };
    }
  }

  function formatDueDate(value: string) {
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

  useEffect(() => {
    let active = true;

    async function loadTasks() {
      try {
        const savedTasks = await getTasks();

        if (active) {
          setTasks(savedTasks);
          setError("");
        }
      } catch {
        if (active) setError(t.loadError);
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadTasks();

    return () => {
      active = false;
    };
  }, [t.loadError]);

  const completedCount = tasks.filter(task => task.completed).length;
  const pendingCount = tasks.length - completedCount;

  const filteredTasks = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();

    return tasks.filter(task => {
      const matchesSearch = task.title
        .toLocaleLowerCase()
        .includes(query);

      const matchesFilter =
        filter === "all" ||
        (filter === "completed" && task.completed) ||
        (filter === "pending" && !task.completed);

      return matchesSearch && matchesFilter;
    });
  }, [tasks, search, filter]);

  async function addTask() {
    const title = newTask.trim();

    if (!title || title.length > 200 || saving) return;

    const task: StoredTask = {
      id: Date.now(),
      title,
      completed: false,
      ...(newTaskDueDate ? { dueDate: newTaskDueDate } : {}),
    };

    try {
      setSaving(true);
      setError("");

      await saveTask(task);

      setTasks(previous => [...previous, task]);
      setNewTask("");
      setNewTaskDueDate("");
    } catch {
      setError(t.saveError);
    } finally {
      setSaving(false);
    }
  }

  async function toggleTask(task: StoredTask) {
    if (saving) return;

    const updatedTask = {
      ...task,
      completed: !task.completed,
    };

    try {
      setSaving(true);
      setError("");

      await saveTask(updatedTask);

      setTasks(previous =>
        previous.map(item =>
          item.id === task.id ? updatedTask : item
        )
      );
    } catch {
      setError(t.saveError);
    } finally {
      setSaving(false);
    }
  }

  async function updateTask(id: number) {
    const title = editingTitle.trim();

    if (!title || title.length > 200 || saving) return;

    const task = tasks.find(item => item.id === id);
    if (!task) return;

    const updatedTask: StoredTask = {
      ...task,
      title,
    };

    if (editingDueDate) {
      updatedTask.dueDate = editingDueDate;
    } else {
      delete updatedTask.dueDate;
    }

    try {
      setSaving(true);
      setError("");

      await saveTask(updatedTask);

      setTasks(previous =>
        previous.map(item =>
          item.id === id ? updatedTask : item
        )
      );

      setEditingId(null);
      setEditingTitle("");
      setEditingDueDate("");
    } catch {
      setError(t.saveError);
    } finally {
      setSaving(false);
    }
  }

  async function deleteTask(id: number) {
    if (saving) return;

    try {
      setSaving(true);
      setError("");

      await removeStoredTask(id);

      setTasks(previous =>
        previous.filter(task => task.id !== id)
      );

      if (editingId === id) {
        setEditingId(null);
        setEditingTitle("");
        setEditingDueDate("");
      }
    } catch {
      setError(t.saveError);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="tasks-page">
      <h2>{t.title}</h2>

      <div className="task-stats">
        <div className="stat-card">
          <span>{t.total}</span>
          <strong>{tasks.length}</strong>
        </div>

        <div className="stat-card">
          <span>{t.completedCount}</span>
          <strong>{completedCount}</strong>
        </div>

        <div className="stat-card">
          <span>{t.pendingCount}</span>
          <strong>{pendingCount}</strong>
        </div>
      </div>

      <div className="task-form">
        <input
          type="text"
          maxLength={200}
          value={newTask}
          placeholder={t.placeholder}
          onChange={event => setNewTask(event.target.value)}
          onKeyDown={event => {
            if (event.key === "Enter") void addTask();
          }}
          disabled={loading || saving}
        />

        <input
          type="date"
          value={newTaskDueDate}
          aria-label={t.dueDate}
          title={t.dueDate}
          onChange={event => setNewTaskDueDate(event.target.value)}
          disabled={loading || saving}
        />

        <button
          type="button"
          onClick={() => void addTask()}
          disabled={loading || saving || !newTask.trim()}
        >
          {t.add}
        </button>
      </div>

      <div className="task-toolbar">
        <input
          type="search"
          value={search}
          placeholder={t.search}
          onChange={event => setSearch(event.target.value)}
        />

        <div className="task-filters">
          <button
            type="button"
            className={filter === "all" ? "active" : ""}
            onClick={() => setFilter("all")}
          >
            {t.all}
          </button>

          <button
            type="button"
            className={filter === "pending" ? "active" : ""}
            onClick={() => setFilter("pending")}
          >
            {t.pendingFilter}
          </button>

          <button
            type="button"
            className={filter === "completed" ? "active" : ""}
            onClick={() => setFilter("completed")}
          >
            {t.completed}
          </button>
        </div>
      </div>

      {error && (
        <p className="auth-error" role="alert">
          {error}
        </p>
      )}

      {loading ? (
        <p>...</p>
      ) : filteredTasks.length === 0 ? (
        <p>{tasks.length === 0 ? t.empty : t.noResults}</p>
      ) : (
        <div className="task-list">
          {filteredTasks.map(task => {
            const dueStatus = getDueStatus(task);

            return (
              <div className="task-item" key={task.id}>
                {editingId === task.id ? (
                  <>
                    <input
                      type="text"
                      maxLength={200}
                      value={editingTitle}
                      placeholder={t.editPlaceholder}
                      onChange={event =>
                        setEditingTitle(event.target.value)
                      }
                      onKeyDown={event => {
                        if (event.key === "Enter") {
                          void updateTask(task.id);
                        }
                      }}
                    />

                    <input
                      type="date"
                      value={editingDueDate}
                      aria-label={t.dueDate}
                      title={t.dueDate}
                      onChange={event =>
                        setEditingDueDate(event.target.value)
                      }
                    />

                    <button
                      type="button"
                      onClick={() => void updateTask(task.id)}
                      disabled={saving}
                    >
                      {t.save}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(null);
                        setEditingTitle("");
                        setEditingDueDate("");
                      }}
                    >
                      {t.cancel}
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      className="task-toggle"
                      onClick={() => void toggleTask(task)}
                      disabled={saving}
                      aria-label={
                        task.completed ? t.done : t.pending
                      }
                    >
                      {task.completed ? "✓" : "○"}
                    </button>

                    <span
                      className={
                        task.completed ? "task-completed" : ""
                      }
                    >
                      {task.title}
                    </span>

                    <span>
                      {task.completed ? t.done : t.pending}
                    </span>

                    <span className="task-due-date">
                      {task.dueDate
                        ? `${t.dueDate}: ${formatDueDate(task.dueDate)}`
                        : t.noDueDate}
                    </span>

                    <span
                      className={`task-due-status task-due-status-${dueStatus}`}
                      style={{
                        ...getDueStatusStyle(dueStatus),
                        padding: "4px 9px",
                        borderRadius: "8px",
                        fontSize: "0.85em",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {getDueStatusLabel(dueStatus)}
                    </span>

                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(task.id);
                        setEditingTitle(task.title);
                        setEditingDueDate(task.dueDate ?? "");
                      }}
                    >
                      {t.edit}
                    </button>

                    <button
                      type="button"
                      onClick={() => void deleteTask(task.id)}
                      disabled={saving}
                    >
                      {t.delete}
                    </button>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
