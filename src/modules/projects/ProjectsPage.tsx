
import { useEffect, useMemo, useState } from "react";
import {
  deleteProject,
  getProjects,
  saveProject,
  type StoredProject,
} from "../../core/storage";
import "./ProjectsPage.css";

type Language = "fa" | "ar" | "en";

type Props = {
  language: Language;
};

type ProjectStatus = StoredProject["status"];
type ProjectPriority = StoredProject["priority"];

type ProjectForm = {
  title: string;
  description: string;
  status: ProjectStatus;
  priority: ProjectPriority;
  startDate: string;
  endDate: string;
  progress: number;
};

const todayISO = (): string => {
  const date = new Date();

  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
};

const initialForm = (): ProjectForm => ({
  title: "",
  description: "",
  status: "not_started",
  priority: "medium",
  startDate: todayISO(),
  endDate: "",
  progress: 0,
});

const translations = {
  fa: {
    title: "مدیریت پروژه‌ها",
    subtitle: "پروژه‌های شخصی و کاری خود را مدیریت و پیگیری کنید.",
    add: "پروژه جدید",
    edit: "ویرایش پروژه",
    create: "ایجاد پروژه",
    save: "ذخیره تغییرات",
    cancel: "انصراف",
    name: "نام پروژه",
    description: "توضیحات",
    status: "وضعیت",
    priority: "اولویت",
    start: "تاریخ شروع",
    end: "تاریخ پایان",
    progress: "درصد پیشرفت",
    search: "جست‌وجوی پروژه...",
    all: "همه پروژه‌ها",
    not_started: "شروع‌نشده",
    in_progress: "در حال انجام",
    paused: "متوقف‌شده",
    completed: "تکمیل‌شده",
    low: "کم",
    medium: "متوسط",
    high: "زیاد",
    empty: "هنوز پروژه‌ای ثبت نکرده‌اید.",
    noResults: "پروژه‌ای با این مشخصات پیدا نشد.",
    total: "کل پروژه‌ها",
    active: "پروژه‌های فعال",
    finished: "پروژه‌های تکمیل‌شده",
    delete: "حذف",
    confirmDelete: "آیا از حذف این پروژه مطمئن هستید؟",
    success: "پروژه با موفقیت ذخیره شد.",
    deleted: "پروژه حذف شد.",
    error: "عملیات با خطا مواجه شد.",
    required: "نام پروژه را وارد کنید.",
    invalidDates: "تاریخ پایان نمی‌تواند قبل از تاریخ شروع باشد.",
    invalidProgress: "درصد پیشرفت باید عددی بین صفر تا صد باشد.",
    loading: "در حال دریافت پروژه‌ها...",
    saving: "در حال ذخیره...",
    retry: "تلاش مجدد",
    created: "تاریخ ایجاد",
    details: "جزئیات پروژه",
    allStatus: "همه وضعیت‌ها",
    close: "بستن",
  },
  ar: {
    title: "إدارة المشاريع",
    subtitle: "قم بإدارة ومتابعة مشاريعك الشخصية والعملية.",
    add: "مشروع جديد",
    edit: "تعديل المشروع",
    create: "إنشاء المشروع",
    save: "حفظ التغييرات",
    cancel: "إلغاء",
    name: "اسم المشروع",
    description: "الوصف",
    status: "الحالة",
    priority: "الأولوية",
    start: "تاريخ البداية",
    end: "تاريخ النهاية",
    progress: "نسبة الإنجاز",
    search: "البحث عن مشروع...",
    all: "جميع المشاريع",
    not_started: "لم يبدأ",
    in_progress: "قيد التنفيذ",
    paused: "متوقف",
    completed: "مكتمل",
    low: "منخفضة",
    medium: "متوسطة",
    high: "عالية",
    empty: "لم تتم إضافة أي مشروع بعد.",
    noResults: "لم يتم العثور على مشروع.",
    total: "إجمالي المشاريع",
    active: "المشاريع النشطة",
    finished: "المشاريع المكتملة",
    delete: "حذف",
    confirmDelete: "هل أنت متأكد من حذف هذا المشروع؟",
    success: "تم حفظ المشروع بنجاح.",
    deleted: "تم حذف المشروع.",
    error: "حدث خطأ أثناء تنفيذ العملية.",
    required: "يرجى إدخال اسم المشروع.",
    invalidDates: "لا يمكن أن يكون تاريخ النهاية قبل تاريخ البداية.",
    invalidProgress: "يجب أن تكون نسبة الإنجاز بين صفر ومئة.",
    loading: "جارٍ تحميل المشاريع...",
    saving: "جارٍ الحفظ...",
    retry: "إعادة المحاولة",
    created: "تاريخ الإنشاء",
    details: "تفاصيل المشروع",
    allStatus: "جميع الحالات",
    close: "إغلاق",
  },
  en: {
    title: "Project Management",
    subtitle: "Manage and track your personal and business projects.",
    add: "New Project",
    edit: "Edit Project",
    create: "Create Project",
    save: "Save Changes",
    cancel: "Cancel",
    name: "Project Name",
    description: "Description",
    status: "Status",
    priority: "Priority",
    start: "Start Date",
    end: "End Date",
    progress: "Progress",
    search: "Search projects...",
    all: "All Projects",
    not_started: "Not Started",
    in_progress: "In Progress",
    paused: "Paused",
    completed: "Completed",
    low: "Low",
    medium: "Medium",
    high: "High",
    empty: "No projects have been created yet.",
    noResults: "No matching projects found.",
    total: "Total Projects",
    active: "Active Projects",
    finished: "Completed Projects",
    delete: "Delete",
    confirmDelete: "Are you sure you want to delete this project?",
    success: "Project saved successfully.",
    deleted: "Project deleted.",
    error: "An error occurred.",
    required: "Please enter a project name.",
    invalidDates: "End date cannot be before start date.",
    invalidProgress: "Progress must be between zero and one hundred.",
    loading: "Loading projects...",
    saving: "Saving...",
    retry: "Retry",
    created: "Created",
    details: "Project Details",
    allStatus: "All Statuses",
    close: "Close",
  },
};

type Translation = (typeof translations)["fa"];

function formatDate(value: string, language: Language): string {
  if (!value) return "—";

  const date = new Date(`${value}T12:00:00`);

  if (Number.isNaN(date.getTime())) return value;

  const locales: Record<Language, string> = {
    fa: "fa-IR-u-ca-persian",
    ar: "ar",
    en: "en-US",
  };

  return new Intl.DateTimeFormat(locales[language], {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);
}

function createProjectId(projects: StoredProject[]): number {
  let id = Date.now();

  while (projects.some(project => project.id === id)) {
    id += 1;
  }

  if (!Number.isSafeInteger(id)) {
    throw new Error("Unable to generate project ID.");
  }

  return id;
}

export default function ProjectsPage({ language }: Props) {
  const t = translations[language] as Translation;
  const direction = language === "en" ? "ltr" : "rtl";

  const [projects, setProjects] = useState<StoredProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<
    "all" | ProjectStatus
  >("all");

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<ProjectForm>(initialForm);

  async function loadProjects() {
    try {
      setLoading(true);
      setError("");

      const result = await getProjects();
      setProjects(result);
    } catch {
      setError(t.error);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;

    async function loadInitialProjects() {
      try {
        const result = await getProjects();

        if (active) {
          setProjects(result);
        }
      } catch {
        if (active) {
          setError(t.error);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadInitialProjects();

    return () => {
      active = false;
    };
  }, [t.error]);

  const filteredProjects = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();

    return [...projects]
      .filter(project => {
        const matchesSearch =
          !query ||
          project.title.toLocaleLowerCase().includes(query) ||
          project.description.toLocaleLowerCase().includes(query);

        const matchesFilter =
          filter === "all" || project.status === filter;

        return matchesSearch && matchesFilter;
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [projects, search, filter]);

  const activeCount = projects.filter(
    project => project.status === "in_progress"
  ).length;

  const completedCount = projects.filter(
    project => project.status === "completed"
  ).length;

  function openCreateForm() {
    setEditingId(null);
    setForm(initialForm());
    setError("");
    setNotice("");
    setShowForm(true);
  }

  function openEditForm(project: StoredProject) {
    setEditingId(project.id);

    setForm({
      title: project.title,
      description: project.description,
      status: project.status,
      priority: project.priority,
      startDate: project.startDate ?? "",
      endDate: project.endDate ?? "",
      progress: project.progress,
    });

    setError("");
    setNotice("");
    setShowForm(true);
  }

  function closeForm() {
    if (saving) return;

    setShowForm(false);
    setEditingId(null);
    setForm(initialForm());
  }

  function updateForm<K extends keyof ProjectForm>(
    key: K,
    value: ProjectForm[K]
  ) {
    setForm(current => ({
      ...current,
      [key]: value,
    }));
  }

  async function handleSubmit(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setError("");
    setNotice("");

    const title = form.title.trim();
    const description = form.description.trim();

    if (!title) {
      setError(t.required);
      return;
    }

    if (
      form.startDate &&
      form.endDate &&
      form.endDate < form.startDate
    ) {
      setError(t.invalidDates);
      return;
    }

    if (
      !Number.isInteger(form.progress) ||
      form.progress < 0 ||
      form.progress > 100
    ) {
      setError(t.invalidProgress);
      return;
    }

    if (description.length > 3000 || title.length > 200) {
      setError(t.error);
      return;
    }

    try {
      setSaving(true);

      const now = todayISO();

      const existing = projects.find(
        project => project.id === editingId
      );

      const project: StoredProject = {
        id: editingId ?? createProjectId(projects),
        title,
        description,
        status: form.status,
        priority: form.priority,
        startDate: form.startDate || undefined,
        endDate: form.endDate || undefined,
        progress:
          form.status === "completed" ? 100 : form.progress,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };

      await saveProject(project);

      setProjects(current => {
        const index = current.findIndex(
          item => item.id === project.id
        );

        if (index >= 0) {
          const updated = [...current];
          updated[index] = project;
          return updated;
        }

        return [...current, project];
      });

      setShowForm(false);
      setEditingId(null);
      setForm(initialForm());
      setNotice(t.success);
    } catch {
      setError(t.error);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number) {
    if (deletingId !== null) return;

    if (!window.confirm(t.confirmDelete)) return;

    try {
      setError("");
      setNotice("");
      setDeletingId(id);

      await deleteProject(id);

      setProjects(current =>
        current.filter(project => project.id !== id)
      );

      if (editingId === id) {
        setShowForm(false);
        setEditingId(null);
        setForm(initialForm());
      }

      setNotice(t.deleted);
    } catch {
      setError(t.error);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="projects-page" dir={direction}>
      <div className="projects-heading">
        <div>
          <span className="projects-eyebrow">
            KARINO WORKSPACE
          </span>

          <h2>{t.title}</h2>
          <p>{t.subtitle}</p>
        </div>

        <button
          type="button"
          className="projects-primary-button"
          onClick={openCreateForm}
          disabled={saving}
        >
          + {t.add}
        </button>
      </div>

      <div className="projects-stats">
        <div className="projects-stat-card">
          <span>{t.total}</span>
          <strong>{projects.length}</strong>
        </div>

        <div className="projects-stat-card">
          <span>{t.active}</span>
          <strong>{activeCount}</strong>
        </div>

        <div className="projects-stat-card">
          <span>{t.finished}</span>
          <strong>{completedCount}</strong>
        </div>
      </div>

      {notice && (
        <div className="projects-notice" role="status">
          {notice}
        </div>
      )}

      {error && (
        <div className="projects-error" role="alert">
          {error}

          {!showForm && (
            <button
              type="button"
              onClick={() => void loadProjects()}
              disabled={loading}
            >
              {t.retry}
            </button>
          )}
        </div>
      )}

      {showForm && (
        <section className="projects-form-panel">
          <h3>
            {editingId === null ? t.add : t.edit}
          </h3>

          <form onSubmit={handleSubmit}>
            <div className="projects-form-grid">
              <label>
                {t.name}

                <input
                  value={form.title}
                  onChange={event =>
                    updateForm("title", event.target.value)
                  }
                  maxLength={200}
                  required
                />
              </label>

              <label>
                {t.status}

                <select
                  value={form.status}
                  onChange={event =>
                    updateForm(
                      "status",
                      event.target.value as ProjectStatus
                    )
                  }
                >
                  <option value="not_started">
                    {t.not_started}
                  </option>

                  <option value="in_progress">
                    {t.in_progress}
                  </option>

                  <option value="paused">
                    {t.paused}
                  </option>

                  <option value="completed">
                    {t.completed}
                  </option>
                </select>
              </label>

              <label>
                {t.priority}

                <select
                  value={form.priority}
                  onChange={event =>
                    updateForm(
                      "priority",
                      event.target.value as ProjectPriority
                    )
                  }
                >
                  <option value="low">{t.low}</option>
                  <option value="medium">{t.medium}</option>
                  <option value="high">{t.high}</option>
                </select>
              </label>

              <label>
                {t.start}

                <input
                  type="date"
                  value={form.startDate}
                  onChange={event =>
                    updateForm("startDate", event.target.value)
                  }
                />
              </label>

              <label>
                {t.end}

                <input
                  type="date"
                  value={form.endDate}
                  min={form.startDate || undefined}
                  onChange={event =>
                    updateForm("endDate", event.target.value)
                  }
                />
              </label>

              <label>
                {t.progress} (
                {form.status === "completed"
                  ? 100
                  : form.progress}
                %)

                <input
                  type="range"
                  min="0"
                  max="100"
                  step="1"
                  value={
                    form.status === "completed"
                      ? 100
                      : form.progress
                  }
                  disabled={form.status === "completed"}
                  onChange={event =>
                    updateForm(
                      "progress",
                      Number(event.target.value)
                    )
                  }
                />
              </label>
            </div>

            <label className="projects-description-field">
              {t.description}

              <textarea
                value={form.description}
                onChange={event =>
                  updateForm("description", event.target.value)
                }
                maxLength={3000}
                rows={4}
              />
            </label>

            <div className="projects-form-actions">
              <button
                type="button"
                className="projects-secondary-button"
                onClick={closeForm}
                disabled={saving}
              >
                {t.cancel}
              </button>

              <button
                type="submit"
                className="projects-primary-button"
                disabled={saving}
              >
                {saving
                  ? t.saving
                  : editingId === null
                    ? t.create
                    : t.save}
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="projects-toolbar">
        <input
          type="search"
          placeholder={t.search}
          value={search}
          onChange={event => setSearch(event.target.value)}
        />

        <select
          value={filter}
          onChange={event =>
            setFilter(event.target.value as "all" | ProjectStatus)
          }
        >
          <option value="all">{t.allStatus}</option>
          <option value="not_started">{t.not_started}</option>
          <option value="in_progress">{t.in_progress}</option>
          <option value="paused">{t.paused}</option>
          <option value="completed">{t.completed}</option>
        </select>
      </section>

      {loading ? (
        <div className="projects-empty">
          {t.loading}
        </div>
      ) : filteredProjects.length === 0 ? (
        <div className="projects-empty">
          {projects.length === 0 ? t.empty : t.noResults}
        </div>
      ) : (
        <div className="projects-grid">
          {filteredProjects.map(project => (
            <article
              className="project-card"
              key={project.id}
            >
              <div className="project-card-top">
                <span
                  className={`project-status status-${project.status}`}
                >
                  {t[project.status]}
                </span>

                <span
                  className={`project-priority priority-${project.priority}`}
                >
                  {t[project.priority]}
                </span>
              </div>

              <h3>{project.title}</h3>

              <p className="project-description">
                {project.description || "—"}
              </p>

              <div className="project-progress-heading">
                <span>{t.progress}</span>
                <strong>{project.progress}%</strong>
              </div>

              <div
                className="project-progress-track"
                role="progressbar"
                aria-label={t.progress}
                aria-valuenow={project.progress}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className="project-progress-fill"
                  style={{
                    width: `${project.progress}%`,
                  }}
                />
              </div>

              <div className="project-dates">
                {project.startDate && (
                  <span>
                    {t.start}:{" "}
                    {formatDate(project.startDate, language)}
                  </span>
                )}

                {project.endDate && (
                  <span>
                    {t.end}:{" "}
                    {formatDate(project.endDate, language)}
                  </span>
                )}

                <span>
                  {t.created}:{" "}
                  {formatDate(project.createdAt, language)}
                </span>
              </div>

              <div className="project-card-actions">
                <button
                  type="button"
                  onClick={() => openEditForm(project)}
                  disabled={deletingId !== null}
                >
                  {t.edit}
                </button>

                <button
                  type="button"
                  className="project-delete-button"
                  onClick={() => void handleDelete(project.id)}
                  disabled={deletingId !== null}
                >
                  {deletingId === project.id
                    ? t.loading
                    : t.delete}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
