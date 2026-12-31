
import { useEffect, useMemo, useState } from "react";
import {
  deleteTransaction,
  getTransactions,
  saveTransaction,
  type StoredTransaction,
} from "../../core/storage";
import "./FinancePage.css";

type Language = "fa" | "ar" | "en";
type TransactionType = "income" | "expense";

type FinancePageProps = {
  language: Language;
};

const todayISO = () => {
  const now = new Date();

  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
};

const translations = {
  fa: {
    title: "مدیریت مالی",
    subtitle: "درآمدها، هزینه‌ها و وضعیت مالی خود را مدیریت کن.",
    income: "درآمد",
    expense: "هزینه",
    balance: "مانده",
    addTransaction: "ثبت تراکنش جدید",
    editTransaction: "ویرایش تراکنش",
    amount: "مبلغ",
    currency: "واحد پول",
    currencyPlaceholder: "مثلاً تومان، ریال یا EUR",
    category: "دسته‌بندی",
    categoryPlaceholder: "مثلاً فروش، حقوق، خوراک",
    description: "توضیحات",
    descriptionPlaceholder: "توضیحات اختیاری",
    date: "تاریخ",
    save: "ذخیره تراکنش",
    update: "ثبت تغییرات",
    cancel: "انصراف",
    history: "تاریخچه تراکنش‌ها",
    search: "جست‌وجو در تراکنش‌ها...",
    all: "همه",
    noTransactions: "هنوز تراکنشی ثبت نشده است.",
    noResults: "تراکنشی با این مشخصات پیدا نشد.",
    monthlyReport: "گزارش ماهانه",
    monthlyIncome: "درآمد ماه",
    monthlyExpense: "هزینه ماه",
    monthlyBalance: "خالص ماه",
    actions: "عملیات",
    edit: "ویرایش",
    delete: "حذف",
    required: "لطفاً اطلاعات ضروری را کامل وارد کن.",
    invalidAmount: "مبلغ باید یک عدد صحیح مثبت و معتبر باشد.",
    invalidCurrency: "واحد پول را وارد کن.",
    loadError: "دریافت اطلاعات مالی با خطا مواجه شد.",
    saveError: "ذخیره تراکنش انجام نشد.",
    deleteError: "حذف تراکنش انجام نشد.",
    deleteConfirm: "آیا از حذف این تراکنش مطمئن هستی؟",
    success: "تراکنش با موفقیت ذخیره شد.",
    incomeCategories: [
      "فروش",
      "حقوق",
      "خدمات",
      "سرمایه‌گذاری",
      "سایر درآمدها",
    ],
    expenseCategories: [
      "خرید",
      "اجاره",
      "قبوض",
      "حمل‌ونقل",
      "خوراک",
      "حقوق کارکنان",
      "سایر هزینه‌ها",
    ],
  },
  ar: {
    title: "الإدارة المالية",
    subtitle: "أدر دخلك ومصروفاتك ووضعك المالي.",
    income: "الدخل",
    expense: "المصروفات",
    balance: "الرصيد",
    addTransaction: "إضافة معاملة",
    editTransaction: "تعديل المعاملة",
    amount: "المبلغ",
    currency: "العملة",
    currencyPlaceholder: "مثلاً EUR أو تومان",
    category: "التصنيف",
    categoryPlaceholder: "مثلاً المبيعات أو الراتب",
    description: "الوصف",
    descriptionPlaceholder: "وصف اختياري",
    date: "التاريخ",
    save: "حفظ المعاملة",
    update: "حفظ التعديلات",
    cancel: "إلغاء",
    history: "سجل المعاملات",
    search: "البحث في المعاملات...",
    all: "الكل",
    noTransactions: "لا توجد معاملات مسجلة بعد.",
    noResults: "لم يتم العثور على معاملات.",
    monthlyReport: "التقرير الشهري",
    monthlyIncome: "دخل الشهر",
    monthlyExpense: "مصروفات الشهر",
    monthlyBalance: "صافي الشهر",
    actions: "الإجراءات",
    edit: "تعديل",
    delete: "حذف",
    required: "يرجى إدخال البيانات المطلوبة.",
    invalidAmount: "يجب أن يكون المبلغ عدداً صحيحاً موجباً.",
    invalidCurrency: "يرجى إدخال العملة.",
    loadError: "تعذر تحميل البيانات المالية.",
    saveError: "تعذر حفظ المعاملة.",
    deleteError: "تعذر حذف المعاملة.",
    deleteConfirm: "هل أنت متأكد من حذف هذه المعاملة؟",
    success: "تم حفظ المعاملة بنجاح.",
    incomeCategories: [
      "المبيعات",
      "الراتب",
      "الخدمات",
      "الاستثمار",
      "دخل آخر",
    ],
    expenseCategories: [
      "المشتريات",
      "الإيجار",
      "الفواتير",
      "النقل",
      "الطعام",
      "رواتب الموظفين",
      "مصروفات أخرى",
    ],
  },
  en: {
    title: "Financial Management",
    subtitle: "Manage your income, expenses and financial position.",
    income: "Income",
    expense: "Expenses",
    balance: "Balance",
    addTransaction: "Add Transaction",
    editTransaction: "Edit Transaction",
    amount: "Amount",
    currency: "Currency",
    currencyPlaceholder: "For example: EUR, IRR, Toman",
    category: "Category",
    categoryPlaceholder: "For example: Sales, Salary",
    description: "Description",
    descriptionPlaceholder: "Optional description",
    date: "Date",
    save: "Save Transaction",
    update: "Save Changes",
    cancel: "Cancel",
    history: "Transaction History",
    search: "Search transactions...",
    all: "All",
    noTransactions: "No transactions have been recorded yet.",
    noResults: "No matching transactions found.",
    monthlyReport: "Monthly Report",
    monthlyIncome: "Monthly Income",
    monthlyExpense: "Monthly Expenses",
    monthlyBalance: "Monthly Net",
    actions: "Actions",
    edit: "Edit",
    delete: "Delete",
    required: "Please complete the required fields.",
    invalidAmount: "Amount must be a valid positive whole number.",
    invalidCurrency: "Please enter a currency.",
    loadError: "Could not load financial information.",
    saveError: "Could not save the transaction.",
    deleteError: "Could not delete the transaction.",
    deleteConfirm: "Are you sure you want to delete this transaction?",
    success: "Transaction saved successfully.",
    incomeCategories: [
      "Sales",
      "Salary",
      "Services",
      "Investment",
      "Other Income",
    ],
    expenseCategories: [
      "Purchases",
      "Rent",
      "Bills",
      "Transport",
      "Food",
      "Staff Salaries",
      "Other Expenses",
    ],
  },
};

function formatAmount(amount: number, language: Language): string {
  const locale =
    language === "fa"
      ? "fa-IR"
      : language === "ar"
        ? "ar"
        : "en-US";

  return new Intl.NumberFormat(locale, {
    maximumFractionDigits: 0,
  }).format(amount);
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
    month: "short",
    day: "numeric",
  }).format(date);
}

function createEmptyForm() {
  return {
    type: "income" as TransactionType,
    amount: "",
    currency: "تومان",
    category: "",
    description: "",
    date: todayISO(),
  };
}

function FinancePage({ language }: FinancePageProps) {
  const t = translations[language];
  const direction = language === "en" ? "ltr" : "rtl";

  const [transactions, setTransactions] = useState<StoredTransaction[]>([]);
  const [form, setForm] = useState(createEmptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | TransactionType>("all");
  const [selectedMonth, setSelectedMonth] = useState(
    todayISO().slice(0, 7)
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function loadTransactions() {
    try {
      setLoading(true);
      setError("");

      const data = await getTransactions();
      setTransactions(
        [...data].sort((a, b) => b.date.localeCompare(a.date))
      );
    } catch {
      setError(t.loadError);
    } finally {
      setLoading(false);
    }
  }

  // بارگذاری اولیه اطلاعات به‌صورت غیرهم‌زمان
  // و جلوگیری از به‌روزرسانی کامپوننت پس از خروج از صفحه.
  useEffect(() => {
    let active = true;

    async function loadInitialTransactions() {
      try {
        const data = await getTransactions();

        if (active) {
          setTransactions(
            [...data].sort((a, b) => b.date.localeCompare(a.date))
          );
        }
      } catch {
        if (active) {
          setError(t.loadError);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadInitialTransactions();

    return () => {
      active = false;
    };
  }, [t.loadError]);

  const monthlyTransactions = useMemo(
    () =>
      transactions.filter(
        item => item.date.slice(0, 7) === selectedMonth
      ),
    [transactions, selectedMonth]
  );

  const monthlyTotals = useMemo(() => {
    const totals: Record<
      string,
      { income: number; expense: number }
    > = {};

    for (const transaction of monthlyTransactions) {
      const currency = transaction.currency;

      if (!totals[currency]) {
        totals[currency] = { income: 0, expense: 0 };
      }

      if (transaction.type === "income") {
        totals[currency].income += transaction.amount;
      } else {
        totals[currency].expense += transaction.amount;
      }
    }

    return Object.entries(totals).sort(([a], [b]) =>
      a.localeCompare(b)
    );
  }, [monthlyTransactions]);

  const filteredTransactions = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();

    return transactions
      .filter(item => item.date.slice(0, 7) === selectedMonth)
      .filter(item => filter === "all" || item.type === filter)
      .filter(item => {
        if (!query) return true;

        return [
          item.category,
          item.description,
          item.currency,
          String(item.amount),
        ].some(value =>
          value.toLocaleLowerCase().includes(query)
        );
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [transactions, selectedMonth, filter, search]);

  const categories =
    form.type === "income"
      ? t.incomeCategories
      : t.expenseCategories;

  function resetForm() {
    setForm(createEmptyForm());
    setEditingId(null);
    setError("");
    setNotice("");
  }

  async function handleSubmit(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();
    setError("");
    setNotice("");

    const amountText = form.amount.trim();

    if (
      !amountText ||
      !form.currency.trim() ||
      !form.category.trim() ||
      !form.date
    ) {
      setError(t.required);
      return;
    }

    // Only whole-number amounts are accepted.
    // This prevents floating-point money calculations.
    if (!/^\d+$/.test(amountText)) {
      setError(t.invalidAmount);
      return;
    }

    const amount = Number(amountText);

    if (!Number.isSafeInteger(amount) || amount <= 0) {
      setError(t.invalidAmount);
      return;
    }

    if (!form.currency.trim()) {
      setError(t.invalidCurrency);
      return;
    }

    const existingIds = transactions.map(item => item.id);
    const nextId =
      editingId ??
      Math.max(Date.now(), ...existingIds.map(id => id + 1));

    const transaction: StoredTransaction = {
      id: nextId,
      type: form.type,
      amount,
      currency: form.currency.trim(),
      category: form.category.trim(),
      description: form.description.trim(),
      date: form.date,
    };

    try {
      setSaving(true);

      await saveTransaction(transaction);
      await loadTransactions();

      resetForm();
      setNotice(t.success);
    } catch {
      setError(t.saveError);
    } finally {
      setSaving(false);
    }
  }

  function handleEdit(transaction: StoredTransaction) {
    setEditingId(transaction.id);

    setForm({
      type: transaction.type,
      amount: String(transaction.amount),
      currency: transaction.currency,
      category: transaction.category,
      description: transaction.description,
      date: transaction.date,
    });

    setError("");
    setNotice("");

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  async function handleDelete(id: number) {
    if (!window.confirm(t.deleteConfirm)) {
      return;
    }

    setError("");
    setNotice("");

    try {
      await deleteTransaction(id);

      if (editingId === id) {
        resetForm();
      }

      await loadTransactions();
    } catch {
      setError(t.deleteError);
    }
  }

  return (
    <div className="finance-page" dir={direction}>
      <div className="finance-intro">
        <div>
          <span className="finance-eyebrow">KARINO-TA FINANCE</span>
          <h2>{t.title}</h2>
          <p>{t.subtitle}</p>
        </div>
        <div className="finance-symbol">₿</div>
      </div>

      <section className="finance-report">
        <div className="finance-report-heading">
          <h3>{t.monthlyReport}</h3>
          <input
            type="month"
            value={selectedMonth}
            onChange={event => setSelectedMonth(event.target.value)}
            aria-label={t.monthlyReport}
          />
        </div>

        {monthlyTotals.length === 0 ? (
          <p className="finance-muted">{t.noTransactions}</p>
        ) : (
          <div className="finance-currency-reports">
            {monthlyTotals.map(([currency, totals]) => (
              <div className="finance-currency-card" key={currency}>
                <h4>{currency}</h4>

                <div className="finance-total-row">
                  <span>{t.monthlyIncome}</span>
                  <strong className="finance-income">
                    +{formatAmount(totals.income, language)}
                  </strong>
                </div>

                <div className="finance-total-row">
                  <span>{t.monthlyExpense}</span>
                  <strong className="finance-expense">
                    -{formatAmount(totals.expense, language)}
                  </strong>
                </div>

                <div className="finance-total-row finance-net-row">
                  <span>{t.monthlyBalance}</span>
                  <strong
                    className={
                      totals.income - totals.expense >= 0
                        ? "finance-income"
                        : "finance-expense"
                    }
                  >
                    {formatAmount(
                      totals.income - totals.expense,
                      language
                    )}
                  </strong>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="finance-form-panel">
        <div className="finance-section-heading">
          <h3>
            {editingId !== null
              ? t.editTransaction
              : t.addTransaction}
          </h3>
        </div>

        <form className="finance-form" onSubmit={handleSubmit}>
          <div className="finance-type-switch">
            <button
              type="button"
              className={
                form.type === "income"
                  ? "finance-type-button active income-active"
                  : "finance-type-button"
              }
              onClick={() =>
                setForm(previous => ({
                  ...previous,
                  type: "income",
                  category: "",
                }))
              }
            >
              + {t.income}
            </button>

            <button
              type="button"
              className={
                form.type === "expense"
                  ? "finance-type-button active expense-active"
                  : "finance-type-button"
              }
              onClick={() =>
                setForm(previous => ({
                  ...previous,
                  type: "expense",
                  category: "",
                }))
              }
            >
              − {t.expense}
            </button>
          </div>

          <div className="finance-form-grid">
            <label>
              <span>{t.amount}</span>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={form.amount}
                onChange={event =>
                  setForm(previous => ({
                    ...previous,
                    amount: event.target.value,
                  }))
                }
                placeholder="0"
                required
              />
            </label>

            <label>
              <span>{t.currency}</span>
              <input
                type="text"
                value={form.currency}
                onChange={event =>
                  setForm(previous => ({
                    ...previous,
                    currency: event.target.value,
                  }))
                }
                placeholder={t.currencyPlaceholder}
                maxLength={12}
                required
              />
            </label>

            <label>
              <span>{t.category}</span>
              <input
                type="text"
                list="finance-categories"
                value={form.category}
                onChange={event =>
                  setForm(previous => ({
                    ...previous,
                    category: event.target.value,
                  }))
                }
                placeholder={t.categoryPlaceholder}
                maxLength={100}
                required
              />
              <datalist id="finance-categories">
                {categories.map(category => (
                  <option value={category} key={category} />
                ))}
              </datalist>
            </label>

            <label>
              <span>{t.date}</span>
              <input
                type="date"
                value={form.date}
                onChange={event =>
                  setForm(previous => ({
                    ...previous,
                    date: event.target.value,
                  }))
                }
                required
              />
            </label>

            <label className="finance-full-width">
              <span>{t.description}</span>
              <textarea
                value={form.description}
                onChange={event =>
                  setForm(previous => ({
                    ...previous,
                    description: event.target.value,
                  }))
                }
                placeholder={t.descriptionPlaceholder}
                maxLength={1000}
                rows={3}
              />
            </label>
          </div>

          {error && (
            <p className="finance-error" role="alert">
              {error}
            </p>
          )}

          {notice && (
            <p className="finance-success" role="status">
              {notice}
            </p>
          )}

          <div className="finance-form-actions">
            <button
              type="submit"
              className="finance-primary-button"
              disabled={saving}
            >
              {saving
                ? "..."
                : editingId !== null
                  ? t.update
                  : t.save}
            </button>

            {editingId !== null && (
              <button
                type="button"
                className="finance-secondary-button"
                onClick={resetForm}
              >
                {t.cancel}
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="finance-history-panel">
        <div className="finance-section-heading">
          <h3>{t.history}</h3>
          <span className="finance-count">
            {formatAmount(filteredTransactions.length, language)}
          </span>
        </div>

        <div className="finance-filters">
          <input
            type="search"
            value={search}
            onChange={event => setSearch(event.target.value)}
            placeholder={t.search}
          />

          <select
            value={filter}
            onChange={event =>
              setFilter(event.target.value as "all" | TransactionType)
            }
            aria-label={t.history}
          >
            <option value="all">{t.all}</option>
            <option value="income">{t.income}</option>
            <option value="expense">{t.expense}</option>
          </select>
        </div>

        {loading ? (
          <p className="finance-muted">...</p>
        ) : filteredTransactions.length === 0 ? (
          <p className="finance-muted">
            {transactions.length === 0
              ? t.noTransactions
              : t.noResults}
          </p>
        ) : (
          <div className="finance-table-wrap">
            <table className="finance-table">
              <thead>
                <tr>
                  <th>{t.date}</th>
                  <th>{t.category}</th>
                  <th>{t.description}</th>
                  <th>{t.amount}</th>
                  <th>{t.actions}</th>
                </tr>
              </thead>

              <tbody>
                {filteredTransactions.map(transaction => (
                  <tr key={transaction.id}>
                    <td>{formatDate(transaction.date, language)}</td>

                    <td>
                      <span className="finance-category">
                        {transaction.category}
                      </span>
                    </td>

                    <td>
                      {transaction.description || "—"}
                    </td>

                    <td>
                      <strong
                        className={
                          transaction.type === "income"
                            ? "finance-income"
                            : "finance-expense"
                        }
                      >
                        {transaction.type === "income" ? "+" : "−"}
                        {formatAmount(transaction.amount, language)}
                        {" "}
                        {transaction.currency}
                      </strong>
                    </td>

                    <td>
                      <div className="finance-row-actions">
                        <button
                          type="button"
                          onClick={() => handleEdit(transaction)}
                        >
                          {t.edit}
                        </button>

                        <button
                          type="button"
                          className="finance-delete-button"
                          onClick={() =>
                            void handleDelete(transaction.id)
                          }
                        >
                          {t.delete}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export default FinancePage;
