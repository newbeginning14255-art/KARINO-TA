import { useEffect, useMemo, useState } from "react";
import type { Language } from "../../i18n/translations";
import {
  getTasks,
  getGoals,
  getHabits,
  getProjects,
  getTransactions,
  type StoredTask,
  type StoredGoal,
  type StoredHabit,
  type StoredProject,
  type StoredTransaction,
} from "../../core/storage";
import "./ReportsPage.css";

type Props = {
  language: Language;
};

type ReportData = {
  tasks: StoredTask[];
  goals: StoredGoal[];
  habits: StoredHabit[];
  projects: StoredProject[];
  transactions: StoredTransaction[];
};

const translations = {
  fa: {
    title: "گزارش‌ها و آمار",
    subtitle: "نمای کلی عملکرد و اطلاعات KARINO-TA",
    loading: "در حال آماده‌سازی گزارش‌ها...",
    error: "دریافت اطلاعات گزارش‌ها با خطا مواجه شد.",
    retry: "تلاش مجدد",
    refresh: "به‌روزرسانی آمار",
    tasks: "وظایف",
    completedTasks: "وظایف انجام‌شده",
    pendingTasks: "وظایف باقی‌مانده",
    goals: "اهداف",
    averageProgress: "میانگین پیشرفت",
    habits: "عادت‌ها",
    habitRecords: "دفعات ثبت عادت",
    projects: "پروژه‌ها",
    activeProjects: "پروژه‌های در جریان",
    completedProjects: "پروژه‌های تکمیل‌شده",
    finance: "خلاصه مالی",
    income: "درآمد",
    expense: "هزینه",
    balance: "مانده",
    noFinance: "هنوز تراکنش مالی ثبت نشده است.",
    noData: "اطلاعاتی برای نمایش وجود ندارد.",
    taskRate: "درصد انجام وظایف",
    projectStatus: "وضعیت پروژه‌ها",
    goalStatus: "وضعیت اهداف",
    currencyNote: "مبالغ هر ارز جداگانه محاسبه شده‌اند.",
    notStarted: "شروع‌نشده",
    inProgress: "در حال انجام",
    paused: "متوقف",
    completed: "تکمیل‌شده",
    general: "نمای کلی",
  },
  en: {
    title: "Reports & Analytics",
    subtitle: "Your KARINO-TA performance overview",
    loading: "Preparing reports...",
    error: "Could not load report data.",
    retry: "Try again",
    refresh: "Refresh statistics",
    tasks: "Tasks",
    completedTasks: "Completed tasks",
    pendingTasks: "Pending tasks",
    goals: "Goals",
    averageProgress: "Average progress",
    habits: "Habits",
    habitRecords: "Habit completions",
    projects: "Projects",
    activeProjects: "Active projects",
    completedProjects: "Completed projects",
    finance: "Financial summary",
    income: "Income",
    expense: "Expenses",
    balance: "Balance",
    noFinance: "No financial transactions yet.",
    noData: "No data available.",
    taskRate: "Task completion rate",
    projectStatus: "Project status",
    goalStatus: "Goal progress",
    currencyNote: "Each currency is calculated separately.",
    notStarted: "Not started",
    inProgress: "In progress",
    paused: "Paused",
    completed: "Completed",
    general: "Overview",
  },
  ar: {
    title: "التقارير والإحصائيات",
    subtitle: "نظرة عامة على أداء ومعلومات KARINO-TA",
    loading: "جارٍ إعداد التقارير...",
    error: "تعذر تحميل بيانات التقارير.",
    retry: "إعادة المحاولة",
    refresh: "تحديث الإحصائيات",
    tasks: "المهام",
    completedTasks: "المهام المكتملة",
    pendingTasks: "المهام المتبقية",
    goals: "الأهداف",
    averageProgress: "متوسط التقدم",
    habits: "العادات",
    habitRecords: "مرات إكمال العادات",
    projects: "المشاريع",
    activeProjects: "المشاريع الجارية",
    completedProjects: "المشاريع المكتملة",
    finance: "الملخص المالي",
    income: "الدخل",
    expense: "المصروفات",
    balance: "الرصيد",
    noFinance: "لا توجد معاملات مالية بعد.",
    noData: "لا توجد بيانات للعرض.",
    taskRate: "نسبة إنجاز المهام",
    projectStatus: "حالة المشاريع",
    goalStatus: "تقدم الأهداف",
    currencyNote: "يتم حساب كل عملة بشكل منفصل.",
    notStarted: "لم يبدأ",
    inProgress: "قيد التنفيذ",
    paused: "متوقف",
    completed: "مكتمل",
    general: "نظرة عامة",
  },
} satisfies Record<Language, Record<string, string>>;

function formatNumber(value: number, language: Language): string {
  return new Intl.NumberFormat(
    language === "fa" ? "fa-IR" : language === "ar" ? "ar" : "en",
  ).format(value);
}

function formatMoney(
  value: number,
  currency: string,
  language: Language,
): string {
  return `${formatNumber(value, language)} ${currency}`;
}

async function fetchReportData(): Promise<ReportData> {
  const [tasks, goals, habits, projects, transactions] =
    await Promise.all([
      getTasks(),
      getGoals(),
      getHabits(),
      getProjects(),
      getTransactions(),
    ]);

  return {
    tasks,
    goals,
    habits,
    projects,
    transactions,
  };
}

export default function ReportsPage({ language }: Props) {
  const t = translations[language];

  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;

    async function loadReports() {
      setLoading(true);
      setError(false);

      try {
        const reportData = await fetchReportData();

        if (active) {
          setData(reportData);
        }
      } catch {
        if (active) {
          setError(true);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadReports();

    return () => {
      active = false;
    };
  }, [refreshKey]);

  const statistics = useMemo(() => {
    if (!data) return null;

    const completedTasks = data.tasks.filter(
      (task) => task.completed,
    ).length;

    const pendingTasks = data.tasks.length - completedTasks;

    const averageGoalProgress = data.goals.length
      ? Math.round(
          data.goals.reduce(
            (sum, goal) => sum + goal.progress,
            0,
          ) / data.goals.length,
        )
      : 0;

    const habitRecords = data.habits.reduce(
      (sum, habit) => sum + habit.completions.length,
      0,
    );

    const activeProjects = data.projects.filter(
      (project) => project.status === "in_progress",
    ).length;

    const completedProjects = data.projects.filter(
      (project) => project.status === "completed",
    ).length;

    const currencies = Array.from(
      new Set(
        data.transactions.map(
          (transaction) => transaction.currency,
        ),
      ),
    );

    const finance = currencies.map((currency) => {
      const currencyTransactions = data.transactions.filter(
        (transaction) => transaction.currency === currency,
      );

      const income = currencyTransactions
        .filter((transaction) => transaction.type === "income")
        .reduce((sum, transaction) => sum + transaction.amount, 0);

      const expense = currencyTransactions
        .filter((transaction) => transaction.type === "expense")
        .reduce((sum, transaction) => sum + transaction.amount, 0);

      return {
        currency,
        income,
        expense,
        balance: income - expense,
      };
    });

    return {
      completedTasks,
      pendingTasks,
      taskRate: data.tasks.length
        ? Math.round(
            (completedTasks / data.tasks.length) * 100,
          )
        : 0,
      averageGoalProgress,
      habitRecords,
      activeProjects,
      completedProjects,
      finance,
    };
  }, [data]);

  if (loading) {
    return (
      <div
        className="reports-page"
        dir={language === "en" ? "ltr" : "rtl"}
      >
        <div className="reports-message">{t.loading}</div>
      </div>
    );
  }

  if (error || !data || !statistics) {
    return (
      <div
        className="reports-page"
        dir={language === "en" ? "ltr" : "rtl"}
      >
        <div className="reports-error">
          <p>{t.error}</p>
          <button onClick={() => setRefreshKey((value) => value + 1)}>
            {t.retry}
          </button>
        </div>
      </div>
    );
  }

  const projectStatuses = [
    {
      label: t.notStarted,
      count: data.projects.filter(
        (item) => item.status === "not_started",
      ).length,
      className: "not-started",
    },
    {
      label: t.inProgress,
      count: statistics.activeProjects,
      className: "in-progress",
    },
    {
      label: t.paused,
      count: data.projects.filter(
        (item) => item.status === "paused",
      ).length,
      className: "paused",
    },
    {
      label: t.completed,
      count: statistics.completedProjects,
      className: "completed",
    },
  ];

  return (
    <main
      className="reports-page"
      dir={language === "en" ? "ltr" : "rtl"}
    >
      <header className="reports-header">
        <div>
          <span className="reports-eyebrow">
            KARINO-TA ANALYTICS
          </span>
          <h1>{t.title}</h1>
          <p>{t.subtitle}</p>
        </div>

        <button
          className="reports-refresh"
          onClick={() => setRefreshKey((value) => value + 1)}
        >
          ↻ {t.refresh}
        </button>
      </header>

      <section className="reports-section">
        <h2>{t.general}</h2>

        <div className="reports-stat-grid">
          <article className="report-stat-card">
            <span>{t.tasks}</span>
            <strong>
              {formatNumber(data.tasks.length, language)}
            </strong>
            <small>
              {t.completedTasks}:{" "}
              {formatNumber(statistics.completedTasks, language)}
            </small>
          </article>

          <article className="report-stat-card">
            <span>{t.goals}</span>
            <strong>
              {formatNumber(data.goals.length, language)}
            </strong>
            <small>
              {t.averageProgress}:{" "}
              {formatNumber(statistics.averageGoalProgress, language)}%
            </small>
          </article>

          <article className="report-stat-card">
            <span>{t.habits}</span>
            <strong>
              {formatNumber(data.habits.length, language)}
            </strong>
            <small>
              {t.habitRecords}:{" "}
              {formatNumber(statistics.habitRecords, language)}
            </small>
          </article>

          <article className="report-stat-card">
            <span>{t.projects}</span>
            <strong>
              {formatNumber(data.projects.length, language)}
            </strong>
            <small>
              {t.activeProjects}:{" "}
              {formatNumber(statistics.activeProjects, language)}
            </small>
          </article>
        </div>
      </section>

      <section className="reports-section">
        <h2>{t.tasks}</h2>

        <div className="report-panel">
          <div className="report-progress-heading">
            <span>{t.taskRate}</span>
            <strong>
              {formatNumber(statistics.taskRate, language)}%
            </strong>
          </div>

          <div className="report-progress-track">
            <div
              className="report-progress-fill"
              style={{ width: `${statistics.taskRate}%` }}
            />
          </div>

          <div className="report-detail-row">
            <span>{t.completedTasks}</span>
            <strong>
              {formatNumber(statistics.completedTasks, language)}
            </strong>
          </div>

          <div className="report-detail-row">
            <span>{t.pendingTasks}</span>
            <strong>
              {formatNumber(statistics.pendingTasks, language)}
            </strong>
          </div>
        </div>
      </section>

      <section className="reports-section">
        <h2>{t.goalStatus}</h2>

        <div className="report-list">
          {data.goals.length === 0 && (
            <p className="report-empty">{t.noData}</p>
          )}

          {data.goals.map((goal) => (
            <article className="report-list-item" key={goal.id}>
              <div className="report-list-heading">
                <strong>{goal.title}</strong>
                <span>
                  {formatNumber(goal.progress, language)}%
                </span>
              </div>

              <div className="report-progress-track">
                <div
                  className="report-progress-fill"
                  style={{ width: `${goal.progress}%` }}
                />
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="reports-section">
        <h2>{t.projectStatus}</h2>

        <div className="report-panel">
          {data.projects.length === 0 && (
            <p className="report-empty">{t.noData}</p>
          )}

          {projectStatuses.map((status) => (
            <div
              className="report-detail-row"
              key={status.className}
            >
              <span
                className={`report-status-dot ${status.className}`}
              />
              <span className="report-status-label">
                {status.label}
              </span>
              <strong>
                {formatNumber(status.count, language)}
              </strong>
            </div>
          ))}
        </div>

        <div className="report-list">
          {data.projects.map((project) => (
            <article
              className="report-list-item"
              key={project.id}
            >
              <div className="report-list-heading">
                <strong>{project.title}</strong>
                <span>
                  {formatNumber(project.progress, language)}%
                </span>
              </div>

              <div className="report-progress-track">
                <div
                  className="report-progress-fill"
                  style={{ width: `${project.progress}%` }}
                />
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="reports-section">
        <h2>{t.finance}</h2>

        {statistics.finance.length === 0 ? (
          <div className="report-panel">
            <p className="report-empty">{t.noFinance}</p>
          </div>
        ) : (
          <>
            <p className="report-currency-note">
              {t.currencyNote}
            </p>

            <div className="report-finance-grid">
              {statistics.finance.map((item) => (
                <article
                  className="report-finance-card"
                  key={item.currency}
                >
                  <h3>{item.currency}</h3>

                  <div className="report-detail-row income">
                    <span>{t.income}</span>
                    <strong>
                      {formatMoney(
                        item.income,
                        item.currency,
                        language,
                      )}
                    </strong>
                  </div>

                  <div className="report-detail-row expense">
                    <span>{t.expense}</span>
                    <strong>
                      {formatMoney(
                        item.expense,
                        item.currency,
                        language,
                      )}
                    </strong>
                  </div>

                  <div className="report-finance-balance">
                    <span>{t.balance}</span>
                    <strong>
                      {formatMoney(
                        item.balance,
                        item.currency,
                        language,
                      )}
                    </strong>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
      </section>

      <footer className="reports-footer">
        KARINO-TA · {t.title}
      </footer>
    </main>
  );
}