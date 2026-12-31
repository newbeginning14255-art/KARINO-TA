
import { useEffect, useMemo, useState } from "react";
import type { Language } from "../../i18n/translations";
import {
  getNotes,
  saveNote,
  deleteNote,
  type StoredNote,
} from "../../core/storage";
import "./NotesPage.css";

type Props = {
  language: Language;
};

type Category = StoredNote["category"];

const text = {
  fa: {
    title: "یادداشت‌ها",
    subtitle: "ایده‌ها، نوشته‌ها و اطلاعات مهم خود را مدیریت کنید.",
    newNote: "یادداشت جدید",
    search: "جست‌وجو در یادداشت‌ها...",
    all: "همه",
    general: "عمومی",
    work: "کاری",
    personal: "شخصی",
    ideas: "ایده‌ها",
    noteTitle: "عنوان یادداشت",
    content: "متن یادداشت را اینجا بنویسید...",
    category: "دسته‌بندی",
    save: "ذخیره یادداشت",
    update: "ذخیره تغییرات",
    cancel: "انصراف",
    edit: "ویرایش",
    delete: "حذف",
    empty: "هنوز یادداشتی ثبت نشده است.",
    noResults: "یادداشتی با این مشخصات پیدا نشد.",
    created: "ایجاد:",
    updated: "آخرین ویرایش:",
    confirmDelete: "آیا از حذف این یادداشت مطمئن هستید؟",
    required: "لطفاً عنوان یادداشت را وارد کنید.",
    loading: "در حال بارگذاری یادداشت‌ها...",
    error: "خطا در انجام عملیات. دوباره تلاش کنید.",
    count: "یادداشت",
  },
  ar: {
    title: "الملاحظات",
    subtitle: "نظّم أفكارك وكتاباتك ومعلوماتك المهمة.",
    newNote: "ملاحظة جديدة",
    search: "ابحث في الملاحظات...",
    all: "الكل",
    general: "عام",
    work: "عمل",
    personal: "شخصي",
    ideas: "أفكار",
    noteTitle: "عنوان الملاحظة",
    content: "اكتب الملاحظة هنا...",
    category: "التصنيف",
    save: "حفظ الملاحظة",
    update: "حفظ التعديلات",
    cancel: "إلغاء",
    edit: "تعديل",
    delete: "حذف",
    empty: "لا توجد ملاحظات حتى الآن.",
    noResults: "لم يتم العثور على ملاحظات.",
    created: "تاريخ الإنشاء:",
    updated: "آخر تعديل:",
    confirmDelete: "هل أنت متأكد من حذف هذه الملاحظة؟",
    required: "يرجى إدخال عنوان الملاحظة.",
    loading: "جارٍ تحميل الملاحظات...",
    error: "حدث خطأ. حاول مرة أخرى.",
    count: "ملاحظة",
  },
  en: {
    title: "Notes",
    subtitle: "Organize your ideas, writing and important information.",
    newNote: "New note",
    search: "Search notes...",
    all: "All",
    general: "General",
    work: "Work",
    personal: "Personal",
    ideas: "Ideas",
    noteTitle: "Note title",
    content: "Write your note here...",
    category: "Category",
    save: "Save note",
    update: "Save changes",
    cancel: "Cancel",
    edit: "Edit",
    delete: "Delete",
    empty: "No notes have been created yet.",
    noResults: "No matching notes found.",
    created: "Created:",
    updated: "Last updated:",
    confirmDelete: "Are you sure you want to delete this note?",
    required: "Please enter a note title.",
    loading: "Loading notes...",
    error: "An error occurred. Please try again.",
    count: "notes",
  },
} satisfies Record<Language, Record<string, string>>;

const categories: Category[] = [
  "general",
  "work",
  "personal",
  "ideas",
];

function today(): string {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

export default function NotesPage({ language }: Props) {
  const t = text[language];
  const rtl = language !== "en";

  const [notes, setNotes] = useState<StoredNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Category | "all">("all");

  const [editingId, setEditingId] = useState<number | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [category, setCategory] = useState<Category>("general");

  async function loadNotes() {
    try {
      setLoading(true);
      setError("");

      const result = await getNotes();

      setNotes(
        [...result].sort((a, b) =>
          b.updatedAt.localeCompare(a.updatedAt) || b.id - a.id
        )
      );
    } catch {
      setError(t.error);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;

    async function loadInitialNotes() {
      try {
        const result = await getNotes();

        if (active) {
          setNotes(
            [...result].sort((a, b) =>
              b.updatedAt.localeCompare(a.updatedAt) || b.id - a.id
            )
          );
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

    void loadInitialNotes();

    return () => {
      active = false;
    };
  }, [t.error]);

  const filteredNotes = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();

    return notes.filter(note => {
      const matchesCategory =
        filter === "all" || note.category === filter;

      const matchesSearch =
        !query ||
        note.title.toLocaleLowerCase().includes(query) ||
        note.content.toLocaleLowerCase().includes(query);

      return matchesCategory && matchesSearch;
    });
  }, [notes, search, filter]);

  function resetForm() {
    setTitle("");
    setContent("");
    setCategory("general");
    setEditingId(null);
    setFormOpen(false);
  }

  function startNewNote() {
    setTitle("");
    setContent("");
    setCategory("general");
    setEditingId(null);
    setError("");
    setFormOpen(true);
  }

  function startEditing(note: StoredNote) {
    setTitle(note.title);
    setContent(note.content);
    setCategory(note.category);
    setEditingId(note.id);
    setError("");
    setFormOpen(true);
  }

  async function handleSave() {
    if (!title.trim()) {
      setError(t.required);
      return;
    }

    if (title.trim().length > 200 || content.length > 10000) {
      setError(t.error);
      return;
    }

    const existing = notes.find(note => note.id === editingId);
    const date = today();

    const note: StoredNote = {
      id: editingId ?? Date.now(),
      title: title.trim(),
      content: content.trim(),
      category,
      createdAt: existing?.createdAt ?? date,
      updatedAt: date,
    };

    try {
      setSaving(true);
      setError("");

      await saveNote(note);
      await loadNotes();

      resetForm();
    } catch {
      setError(t.error);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number) {
    if (!window.confirm(t.confirmDelete)) return;

    try {
      setError("");

      await deleteNote(id);
      setNotes(current => current.filter(note => note.id !== id));

      if (editingId === id) {
        resetForm();
      }
    } catch {
      setError(t.error);
    }
  }

  function formatDate(value: string) {
    if (language === "fa") {
      return new Intl.DateTimeFormat("fa-IR").format(
        new Date(`${value}T12:00:00`)
      );
    }

    if (language === "ar") {
      return new Intl.DateTimeFormat("ar").format(
        new Date(`${value}T12:00:00`)
      );
    }

    return value;
  }

  return (
    <div className="notes-page" dir={rtl ? "rtl" : "ltr"}>
      <div className="notes-header">
        <div>
          <h1>{t.title}</h1>
          <p>{t.subtitle}</p>
        </div>

        <button
          type="button"
          className="notes-primary-button"
          onClick={startNewNote}
        >
          + {t.newNote}
        </button>
      </div>

      {error && (
        <div className="notes-error" role="alert">
          {error}
        </div>
      )}

      {formOpen && (
        <section className="notes-editor">
          <h2>
            {editingId === null ? t.newNote : t.edit}
          </h2>

          <label>{t.noteTitle}</label>
          <input
            type="text"
            maxLength={200}
            value={title}
            onChange={event => setTitle(event.target.value)}
            placeholder={t.noteTitle}
          />

          <label>{t.content}</label>
          <textarea
            maxLength={10000}
            rows={7}
            value={content}
            onChange={event => setContent(event.target.value)}
            placeholder={t.content}
          />

          <label>{t.category}</label>
          <select
            value={category}
            onChange={event =>
              setCategory(event.target.value as Category)
            }
          >
            {categories.map(item => (
              <option key={item} value={item}>
                {t[item]}
              </option>
            ))}
          </select>

          <div className="notes-form-actions">
            <button
              type="button"
              className="notes-primary-button"
              onClick={() => void handleSave()}
              disabled={saving}
            >
              {saving ? "..." : editingId === null ? t.save : t.update}
            </button>

            <button
              type="button"
              className="notes-secondary-button"
              onClick={resetForm}
              disabled={saving}
            >
              {t.cancel}
            </button>
          </div>
        </section>
      )}

      <div className="notes-toolbar">
        <input
          className="notes-search"
          type="search"
          placeholder={t.search}
          value={search}
          onChange={event => setSearch(event.target.value)}
        />

        <div className="notes-filters">
          <button
            type="button"
            className={filter === "all" ? "active" : ""}
            onClick={() => setFilter("all")}
          >
            {t.all}
          </button>

          {categories.map(item => (
            <button
              type="button"
              key={item}
              className={filter === item ? "active" : ""}
              onClick={() => setFilter(item)}
            >
              {t[item]}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="notes-empty">{t.loading}</div>
      ) : filteredNotes.length === 0 ? (
        <div className="notes-empty">
          {notes.length === 0 && !search && filter === "all"
            ? t.empty
            : t.noResults}
        </div>
      ) : (
        <div className="notes-grid">
          {filteredNotes.map(note => (
            <article className="note-card" key={note.id}>
              <div className="note-card-top">
                <span className={`note-category ${note.category}`}>
                  {t[note.category]}
                </span>

                <div className="note-actions">
                  <button
                    type="button"
                    onClick={() => startEditing(note)}
                  >
                    {t.edit}
                  </button>

                  <button
                    type="button"
                    className="note-delete"
                    onClick={() => void handleDelete(note.id)}
                  >
                    {t.delete}
                  </button>
                </div>
              </div>

              <h3>{note.title}</h3>

              <p className="note-content">
                {note.content || "—"}
              </p>

              <div className="note-dates">
                <span>{t.created} {formatDate(note.createdAt)}</span>
                <span>{t.updated} {formatDate(note.updatedAt)}</span>
              </div>
            </article>
          ))}
        </div>
      )}

      {!loading && (
        <div className="notes-count">
          {filteredNotes.length} {t.count}
        </div>
      )}
    </div>
  );
}
