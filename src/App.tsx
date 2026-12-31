
import { useEffect, useMemo, useState } from "react";
import { useLanguage } from "./i18n/LanguageContext";

import TasksPage from "./modules/tasks/TasksPage";
import CalendarPage from "./modules/calendar/CalendarPage";
import GoalsPage from "./modules/goals/GoalsPage";
import HabitsPage from "./modules/habits/HabitsPage";
import FinancePage from "./modules/finance/FinancePage";
import ProjectsPage from "./modules/projects/ProjectsPage";
import NotesPage from "./modules/notes/NotesPage";
import ReportsPage from "./modules/reports/ReportsPage";
import SettingsPage from "./modules/settings/SettingsPage";
import RemindersPage from "./modules/reminders/RemindersPage";

import {
  isMasterPasswordConfigured,
  isSessionUnlocked,
  setupMasterPassword,
  setupRecoveryKey,
  unlockSession,
  lockSession,
  verifyRecoveryKey,
  recoverMasterPassword,
} from "./core/security/auth";

import {
  configureDataKeyRecovery,
  restoreDataKeyWithRecovery,
  getTasks,
  getCalendarEvents,
  type StoredTask,
  type CalendarEvent,
} from "./core/storage";

import "./App.css";

const menuKeys = [
  "dashboard",
  "tasks",
  "calendar",
  "goals",
  "habits",
  "finance",
  "projects",
  "notes",
  "reports",
  "reminders",
  "settings",
] as const;

type AuthMode =
  | "setup"
  | "login"
  | "recovery"
  | "forgot-password"
  | "unlocked";

type PasswordFieldProps = {
  id: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  autoComplete?: string;
  minLength?: number;
  maxLength?: number;
  required?: boolean;
  language: string;
};

function PasswordField({
  id,
  value,
  onChange,
  placeholder,
  autoComplete = "off",
  minLength,
  maxLength,
  required = false,
  language,
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);

  const buttonLabel =
    language === "fa"
      ? visible
        ? "مخفی کردن"
        : "نمایش"
      : language === "ar"
        ? visible
          ? "إخفاء"
          : "إظهار"
        : visible
          ? "Hide"
          : "Show";

  return (
    <div
      style={{
        display: "flex",
        alignItems: "stretch",
        gap: "8px",
        width: "100%",
        marginBottom: "14px",
      }}
    >
      <input
        id={id}
        type={visible ? "text" : "password"}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        minLength={minLength}
        maxLength={maxLength}
        required={required}
        style={{
          flex: 1,
          minWidth: 0,
          marginBottom: 0,
        }}
      />

      <button
        type="button"
        onClick={() => setVisible((previous) => !previous)}
        aria-label={buttonLabel}
        title={buttonLabel}
        style={{
          minWidth: "76px",
          padding: "0 12px",
          border: "1px solid #b99a45",
          borderRadius: "8px",
          background: "#222",
          color: "#d6b65c",
          cursor: "pointer",
          fontSize: "13px",
          fontWeight: 600,
          whiteSpace: "nowrap",
        }}
      >
        <span aria-hidden="true">
          {visible ? "◉" : "◎"}
        </span>
        {" "}
        {buttonLabel}
      </button>
    </div>
  );
}

function getTodayISO() {
  const now = new Date();

  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
}

function formatDashboardDate(value: string, language: string) {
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

function App() {
  const { language, direction, setLanguage, t } = useLanguage();

  const [authMode, setAuthMode] = useState<AuthMode>(() => {
    if (isSessionUnlocked()) return "unlocked";
    return isMasterPasswordConfigured() ? "login" : "setup";
  });

  const [activeTab, setActiveTab] =
    useState<(typeof menuKeys)[number]>("dashboard");

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [recoveryKey, setRecoveryKey] = useState("");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const [recoveryInput, setRecoveryInput] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");

  const [dashboardTasks, setDashboardTasks] = useState<StoredTask[]>([]);
  const [dashboardEvents, setDashboardEvents] = useState<CalendarEvent[]>([]);
  const [dashboardLoading, setDashboardLoading] = useState(false);
  const [dashboardError, setDashboardError] = useState("");

  const menuItems = menuKeys.map((key) => ({
    key,
    label: t(key),
  }));

  const dashboardText = {
    fa: {
      todayTasks: "وظایف امروز",
      overdueTasks: "وظایف عقب‌افتاده",
      pendingTasks: "وظایف باقی‌مانده",
      completedTasks: "وظایف تکمیل‌شده",
      todaySchedule: "برنامه‌های امروز",
      upcomingTasks: "نزدیک‌ترین سررسیدها",
      noTodayTasks: "برای امروز وظیفه‌ای ثبت نشده است.",
      noTodayEvents: "برای امروز رویدادی ثبت نشده است.",
      noUpcomingTasks: "وظیفه سررسیدداری وجود ندارد.",
      dueDate: "سررسید",
      completed: "تکمیل‌شده",
      pending: "در انتظار",
      overdue: "عقب‌افتاده",
      loading: "در حال دریافت اطلاعات...",
      error: "دریافت اطلاعات داشبورد با خطا مواجه شد.",
      viewTasks: "مشاهده وظایف",
      viewCalendar: "مشاهده تقویم",
      eventDate: "تاریخ",
    },
    ar: {
      todayTasks: "مهام اليوم",
      overdueTasks: "المهام المتأخرة",
      pendingTasks: "المهام المتبقية",
      completedTasks: "المهام المكتملة",
      todaySchedule: "جدول اليوم",
      upcomingTasks: "أقرب المواعيد",
      noTodayTasks: "لا توجد مهام لهذا اليوم.",
      noTodayEvents: "لا توجد أحداث لهذا اليوم.",
      noUpcomingTasks: "لا توجد مهام لها موعد استحقاق.",
      dueDate: "الاستحقاق",
      completed: "مكتملة",
      pending: "قيد الانتظار",
      overdue: "متأخرة",
      loading: "جارٍ تحميل البيانات...",
      error: "تعذر تحميل بيانات لوحة التحكم.",
      viewTasks: "عرض المهام",
      viewCalendar: "عرض التقويم",
      eventDate: "التاريخ",
    },
    en: {
      todayTasks: "Today's Tasks",
      overdueTasks: "Overdue Tasks",
      pendingTasks: "Pending Tasks",
      completedTasks: "Completed Tasks",
      todaySchedule: "Today's Schedule",
      upcomingTasks: "Upcoming Deadlines",
      noTodayTasks: "No tasks scheduled for today.",
      noTodayEvents: "No events scheduled for today.",
      noUpcomingTasks: "No tasks with due dates.",
      dueDate: "Due",
      completed: "Completed",
      pending: "Pending",
      overdue: "Overdue",
      loading: "Loading information...",
      error: "Could not load dashboard information.",
      viewTasks: "View Tasks",
      viewCalendar: "View Calendar",
      eventDate: "Date",
    },
  };

  const recoveryText = {
    fa: {
      title: "بازیابی رمز اصلی",
      description:
        "کلید بازیابی ذخیره‌شده خود را وارد کنید و یک رمز اصلی جدید بسازید.",
      recoveryKey: "کلید بازیابی",
      recoveryPlaceholder: "کلید بازیابی خود را وارد کنید",
      newPassword: "رمز اصلی جدید",
      newPasswordPlaceholder: "رمز جدید حداقل ۱۲ کاراکتری",
      confirmPassword: "تکرار رمز اصلی جدید",
      confirmPlaceholder: "رمز جدید را دوباره وارد کنید",
      submit: "بازیابی رمز و ورود به برنامه",
      back: "بازگشت به صفحه ورود",
      forgot: "رمز اصلی را فراموش کرده‌اید؟",
      forgotLink: "بازیابی با کلید بازیابی",
      invalidKey: "کلید بازیابی نامعتبر است.",
      mismatch: "رمز جدید و تکرار آن یکسان نیستند.",
      shortPassword: "رمز جدید باید حداقل ۱۲ کاراکتر باشد.",
      emptyKey: "لطفاً کلید بازیابی را وارد کنید.",
      failed: "بازیابی انجام نشد. اطلاعات واردشده را بررسی کنید.",
      success: "رمز اصلی با موفقیت بازیابی شد.",
      note:
        "کلید بازیابی را فقط در اختیار خودتان نگه دارید. آن را برای هیچ‌کس ارسال نکنید.",
    },
    ar: {
      title: "استعادة كلمة المرور الرئيسية",
      description:
        "أدخل مفتاح الاسترداد المحفوظ وأنشئ كلمة مرور رئيسية جديدة.",
      recoveryKey: "مفتاح الاسترداد",
      recoveryPlaceholder: "أدخل مفتاح الاسترداد",
      newPassword: "كلمة المرور الرئيسية الجديدة",
      newPasswordPlaceholder: "كلمة مرور جديدة من 12 حرفًا على الأقل",
      confirmPassword: "تأكيد كلمة المرور الجديدة",
      confirmPlaceholder: "أعد إدخال كلمة المرور الجديدة",
      submit: "استعادة كلمة المرور وتسجيل الدخول",
      back: "العودة إلى تسجيل الدخول",
      forgot: "هل نسيت كلمة المرور الرئيسية؟",
      forgotLink: "الاستعادة باستخدام مفتاح الاسترداد",
      invalidKey: "مفتاح الاسترداد غير صالح.",
      mismatch: "كلمتا المرور غير متطابقتين.",
      shortPassword: "يجب أن تتكون كلمة المرور من 12 حرفًا على الأقل.",
      emptyKey: "يرجى إدخال مفتاح الاسترداد.",
      failed: "فشلت عملية الاستعادة. تحقق من المعلومات المدخلة.",
      success: "تمت استعادة كلمة المرور الرئيسية بنجاح.",
      note:
        "احتفظ بمفتاح الاسترداد لنفسك فقط. لا ترسله إلى أي شخص.",
    },
    en: {
      title: "Recover Master Password",
      description:
        "Enter your saved recovery key and create a new master password.",
      recoveryKey: "Recovery Key",
      recoveryPlaceholder: "Enter your recovery key",
      newPassword: "New Master Password",
      newPasswordPlaceholder: "New password, at least 12 characters",
      confirmPassword: "Confirm New Password",
      confirmPlaceholder: "Enter your new password again",
      submit: "Recover Password and Sign In",
      back: "Back to Login",
      forgot: "Forgot your master password?",
      forgotLink: "Recover with recovery key",
      invalidKey: "The recovery key is invalid.",
      mismatch: "The new passwords do not match.",
      shortPassword: "The new password must be at least 12 characters.",
      emptyKey: "Please enter your recovery key.",
      failed: "Recovery failed. Check the information you entered.",
      success: "Your master password was recovered successfully.",
      note:
        "Keep your recovery key private. Never share it with anyone.",
    },
  };

  const dt = dashboardText[language];
  const rt = recoveryText[language];

  useEffect(() => {
    if (authMode !== "unlocked" || activeTab !== "dashboard") {
      return;
    }

    let active = true;

    async function loadDashboard() {
      try {
        setDashboardLoading(true);
        setDashboardError("");

        const [tasks, events] = await Promise.all([
          getTasks(),
          getCalendarEvents(),
        ]);

        if (active) {
          setDashboardTasks(tasks);
          setDashboardEvents(events);
        }
      } catch {
        if (active) {
          setDashboardError(dt.error);
        }
      } finally {
        if (active) {
          setDashboardLoading(false);
        }
      }
    }

    void loadDashboard();

    return () => {
      active = false;
    };
  }, [authMode, activeTab, dt.error]);

  const today = getTodayISO();

  const todayTasks = useMemo(
    () =>
      dashboardTasks.filter(
        (task) => !task.completed && task.dueDate === today
      ),
    [dashboardTasks, today]
  );

  const overdueTasks = useMemo(
    () =>
      dashboardTasks.filter(
        (task) =>
          !task.completed &&
          Boolean(task.dueDate) &&
          task.dueDate! < today
      ),
    [dashboardTasks, today]
  );

  const pendingTasks = useMemo(
    () => dashboardTasks.filter((task) => !task.completed),
    [dashboardTasks]
  );

  const completedTasks = useMemo(
    () => dashboardTasks.filter((task) => task.completed),
    [dashboardTasks]
  );

  const upcomingTasks = useMemo(
    () =>
      dashboardTasks
        .filter(
          (task) =>
            !task.completed &&
            Boolean(task.dueDate) &&
            task.dueDate! >= today
        )
        .sort((a, b) =>
          (a.dueDate ?? "").localeCompare(b.dueDate ?? "")
        )
        .slice(0, 5),
    [dashboardTasks, today]
  );

  const todayEvents = useMemo(
    () =>
      dashboardEvents
        .filter((event) => event.date === today)
        .sort((a, b) => a.title.localeCompare(b.title)),
    [dashboardEvents, today]
  );

  async function handleSetup(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (password !== confirmPassword) {
      setError(t("passwordMismatch"));
      return;
    }

    try {
      setLoading(true);

      await setupMasterPassword(password);

      const newRecoveryKey = await setupRecoveryKey(password);

      await configureDataKeyRecovery(newRecoveryKey);

      setRecoveryKey(newRecoveryKey);
      setCopied(false);
      setAuthMode("recovery");
      setPassword("");
      setConfirmPassword("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : t("generalError")
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleCopyRecoveryKey() {
    try {
      await navigator.clipboard.writeText(recoveryKey);
      setCopied(true);
    } catch {
      setError("کپی خودکار انجام نشد؛ کلید را دستی کپی کنید.");
    }
  }

  function handleContinueAfterRecovery() {
    setRecoveryKey("");
    setAuthMode("unlocked");
  }

  async function handleLogin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    try {
      setLoading(true);

      const success = await unlockSession(password);

      if (success) {
        setAuthMode("unlocked");
        setPassword("");
      } else {
        setError(t("wrongPassword"));
      }
    } catch {
      setError(t("wrongPassword"));
    } finally {
      setLoading(false);
    }
  }

  function openPasswordRecovery() {
    setRecoveryInput("");
    setNewPassword("");
    setConfirmNewPassword("");
    setError("");
    setAuthMode("forgot-password");
  }

  function returnToLogin() {
    setRecoveryInput("");
    setNewPassword("");
    setConfirmNewPassword("");
    setError("");
    setAuthMode("login");
  }

  async function handlePasswordRecovery(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();
    setError("");

    const recoveryKeyValue = recoveryInput.trim();

    if (!recoveryKeyValue) {
      setError(rt.emptyKey);
      return;
    }

    if (newPassword.length < 12 || newPassword.length > 1024) {
      setError(rt.shortPassword);
      return;
    }

    if (newPassword !== confirmNewPassword) {
      setError(rt.mismatch);
      return;
    }

    try {
      setLoading(true);

      const isValidRecoveryKey =
        await verifyRecoveryKey(recoveryKeyValue);

      if (!isValidRecoveryKey) {
        setError(rt.invalidKey);
        return;
      }

      // ابتدا کلید رمزگذاری اطلاعات بازیابی و اعتبارسنجی می‌شود.
      await restoreDataKeyWithRecovery(
        recoveryKeyValue,
        newPassword
      );

      // سپس رمز اصلی تغییر می‌کند.
      const passwordRecovered = await recoverMasterPassword(
        recoveryKeyValue,
        newPassword
      );

      if (!passwordRecovered) {
        throw new Error("Master password recovery failed.");
      }

      setPassword("");
      setConfirmPassword("");
      setRecoveryInput("");
      setNewPassword("");
      setConfirmNewPassword("");
      setError("");

      setDashboardTasks([]);
      setDashboardEvents([]);
      setDashboardError("");

      setAuthMode("unlocked");
      setActiveTab("dashboard");
    } catch (err) {
      console.error("Password recovery failed:", err);
      setError(rt.failed);
    } finally {
      setLoading(false);
    }
  }

  function handleLock() {
    lockSession();

    setAuthMode("login");
    setPassword("");
    setConfirmPassword("");
    setRecoveryKey("");
    setRecoveryInput("");
    setNewPassword("");
    setConfirmNewPassword("");
    setError("");
    setActiveTab("dashboard");
    setDashboardTasks([]);
    setDashboardEvents([]);
  }

  function renderLanguageSelector() {
    return (
      <div className="auth-language">
        <button
          type="button"
          className={language === "fa" ? "language-active" : ""}
          onClick={() => setLanguage("fa")}
        >
          فارسی
        </button>

        <button
          type="button"
          className={language === "ar" ? "language-active" : ""}
          onClick={() => setLanguage("ar")}
        >
          العربية
        </button>

        <button
          type="button"
          className={language === "en" ? "language-active" : ""}
          onClick={() => setLanguage("en")}
        >
          English
        </button>
      </div>
    );
  }

  if (authMode === "recovery") {
    return (
      <div className="auth-screen" dir={direction}>
        <div className="auth-card">
          <div className="auth-brand-icon">K</div>

          <h1>KARINO-TA</h1>
          <h2>کلید بازیابی رمز عبور</h2>

          <p className="auth-description">
            این کلید برای بازیابی رمز اصلی شماست.
            آن را در مکانی امن نگهداری کنید.
            این کلید فقط همین یک بار نمایش داده می‌شود.
          </p>

          <div
            style={{
              padding: "14px",
              margin: "18px 0",
              background: "#222",
              border: "1px solid #b99a45",
              borderRadius: "10px",
              overflowWrap: "anywhere",
              direction: "ltr",
              textAlign: "center",
              userSelect: "all",
            }}
          >
            {recoveryKey}
          </div>

          <button
            type="button"
            className="auth-submit"
            onClick={handleCopyRecoveryKey}
          >
            {copied ? "کلید کپی شد" : "کپی کلید بازیابی"}
          </button>

          {error && (
            <div className="auth-error" role="alert">
              {error}
            </div>
          )}

          <p className="auth-security-note">
            بدون این کلید، در صورت فراموشی رمز اصلی ممکن است
            دسترسی به اطلاعات رمزگذاری‌شده را از دست بدهید.
          </p>

          <button
            type="button"
            className="auth-submit"
            onClick={handleContinueAfterRecovery}
            style={{ marginTop: "12px" }}
          >
            کلید را ذخیره کردم؛ ادامه
          </button>

          {renderLanguageSelector()}
        </div>
      </div>
    );
  }

  if (authMode === "forgot-password") {
    return (
      <div className="auth-screen" dir={direction}>
        <div className="auth-card">
          <div className="auth-brand-icon">K</div>

          <h1>KARINO-TA</h1>

          <p className="auth-subtitle">
            {t("tagline")}
          </p>

          <div className="auth-divider" />

          <h2>{rt.title}</h2>

          <p className="auth-description">
            {rt.description}
          </p>

          <form onSubmit={handlePasswordRecovery}>
            <label htmlFor="recovery-key-input">
              {rt.recoveryKey}
            </label>

            <PasswordField
              id="recovery-key-input"
              value={recoveryInput}
              onChange={setRecoveryInput}
              placeholder={rt.recoveryPlaceholder}
              autoComplete="off"
              maxLength={512}
              required
              language={language}
            />

            <label htmlFor="new-master-password">
              {rt.newPassword}
            </label>

            <PasswordField
              id="new-master-password"
              value={newPassword}
              onChange={setNewPassword}
              placeholder={rt.newPasswordPlaceholder}
              autoComplete="new-password"
              minLength={12}
              maxLength={1024}
              required
              language={language}
            />

            <label htmlFor="confirm-new-master-password">
              {rt.confirmPassword}
            </label>

            <PasswordField
              id="confirm-new-master-password"
              value={confirmNewPassword}
              onChange={setConfirmNewPassword}
              placeholder={rt.confirmPlaceholder}
              autoComplete="new-password"
              minLength={12}
              maxLength={1024}
              required
              language={language}
            />

            {error && (
              <div className="auth-error" role="alert">
                {error}
              </div>
            )}

            <button
              type="submit"
              className="auth-submit"
              disabled={loading}
            >
              {loading ? t("pleaseWait") : rt.submit}
            </button>
          </form>

          <p className="auth-security-note">
            {rt.note}
          </p>

          <button
            type="button"
            className="auth-submit"
            onClick={returnToLogin}
            disabled={loading}
            style={{ marginTop: "12px" }}
          >
            {rt.back}
          </button>

          {renderLanguageSelector()}
        </div>
      </div>
    );
  }

  if (authMode !== "unlocked") {
    const isSetup = authMode === "setup";

    return (
      <div className="auth-screen" dir={direction}>
        <div className="auth-card">
          <div className="auth-brand-icon">K</div>

          <h1>KARINO-TA</h1>

          <p className="auth-subtitle">
            {t("tagline")}
          </p>

          <div className="auth-divider" />

          <h2>
            {isSetup
              ? t("setupPasswordTitle")
              : t("loginTitle")}
          </h2>

          <p className="auth-description">
            {isSetup
              ? t("setupPasswordDescription")
              : t("loginDescription")}
          </p>

          <form onSubmit={isSetup ? handleSetup : handleLogin}>
            <label htmlFor="master-password">
              {t("masterPassword")}
            </label>

            <PasswordField
              id="master-password"
              value={password}
              onChange={setPassword}
              placeholder={t("passwordPlaceholder")}
              autoComplete={
                isSetup ? "new-password" : "current-password"
              }
              minLength={12}
              maxLength={1024}
              required
              language={language}
            />

            {isSetup && (
              <>
                <label htmlFor="confirm-password">
                  {t("confirmPassword")}
                </label>

                <PasswordField
                  id="confirm-password"
                  value={confirmPassword}
                  onChange={setConfirmPassword}
                  placeholder={t("confirmPasswordPlaceholder")}
                  autoComplete="new-password"
                  minLength={12}
                  maxLength={1024}
                  required
                  language={language}
                />
              </>
            )}

            {error && (
              <div className="auth-error" role="alert">
                {error}
              </div>
            )}

            <button
              type="submit"
              className="auth-submit"
              disabled={loading}
            >
              {loading
                ? t("pleaseWait")
                : isSetup
                  ? t("createPassword")
                  : t("loginButton")}
            </button>
          </form>

          {!isSetup && (
            <div
              style={{
                marginTop: "18px",
                textAlign: "center",
                lineHeight: 1.8,
              }}
            >
              <p style={{ marginBottom: "4px" }}>
                {rt.forgot}
              </p>

              <button
                type="button"
                onClick={openPasswordRecovery}
                style={{
                  background: "transparent",
                  border: "none",
                  color: "#d6b65c",
                  cursor: "pointer",
                  fontSize: "14px",
                  fontWeight: 600,
                  textDecoration: "underline",
                  padding: "5px",
                }}
              >
                {rt.forgotLink}
              </button>
            </div>
          )}

          <div className="auth-security-note">
            {t("passwordSecurityNote")}
          </div>

          {renderLanguageSelector()}
        </div>
      </div>
    );
  }

  return (
    <div className="app" dir={direction}>
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">K</div>

          <div>
            <h2>KARINO-TA</h2>
            <span>{t("tagline")}</span>
          </div>
        </div>

        <div className="menu-title">
          {t("mainMenu")}
        </div>

        <nav>
          {menuItems.map((item) => (
            <button
              key={item.key}
              className={
                activeTab === item.key
                  ? "menu-item active"
                  : "menu-item"
              }
              onClick={() => setActiveTab(item.key)}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          {t("version")}
          <br />
          {t("footer")}
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div>
            <span className="welcome">
              {t("welcome")}
            </span>

            <h1>{t(activeTab)}</h1>
          </div>

          <div className="profile">
            <div className="avatar">K</div>

            <span>{t("user")}</span>

            <button
              type="button"
              className="lock-button"
              onClick={handleLock}
            >
              {t("lockApp")}
            </button>
          </div>
        </header>

        <section className="content">
          {activeTab === "tasks" ? (
            <TasksPage />
          ) : activeTab === "calendar" ? (
            <CalendarPage language={language} />
          ) : activeTab === "goals" ? (
            <GoalsPage language={language} />
          ) : activeTab === "habits" ? (
            <HabitsPage language={language} />
          ) : activeTab === "finance" ? (
            <FinancePage language={language} />
          ) : activeTab === "projects" ? (
            <ProjectsPage language={language} />
          ) : activeTab === "notes" ? (
            <NotesPage language={language} />
          ) : activeTab === "reports" ? (
            <ReportsPage language={language} />
          ) : activeTab === "settings" ? (
            <SettingsPage language={language} />
          ) : activeTab === "reminders" ? (
            <RemindersPage />
          ) : activeTab === "dashboard" ? (
            <>
              <div className="hero">
                <div>
                  <span className="hero-label">
                    KARINO SMART MANAGEMENT
                  </span>

                  <h2>{t("tagline")}</h2>

                  <p>{t("summary")}</p>
                </div>

                <div className="hero-symbol">K</div>
              </div>

              <div className="section-heading">
                <h2>{t("overview")}</h2>

                <span>
                  {formatDashboardDate(today, language)}
                </span>
              </div>

              {dashboardError && (
                <p className="auth-error" role="alert">
                  {dashboardError}
                </p>
              )}

              {dashboardLoading ? (
                <p>{dt.loading}</p>
              ) : (
                <>
                  <div className="stats">
                    <div className="stat-card">
                      <span>{dt.todayTasks}</span>
                      <strong>{todayTasks.length}</strong>
                    </div>

                    <div className="stat-card">
                      <span>{dt.overdueTasks}</span>
                      <strong>{overdueTasks.length}</strong>
                    </div>

                    <div className="stat-card">
                      <span>{dt.pendingTasks}</span>
                      <strong>{pendingTasks.length}</strong>
                    </div>

                    <div className="stat-card">
                      <span>{dt.completedTasks}</span>
                      <strong>{completedTasks.length}</strong>
                    </div>
                  </div>

                  <div className="bottom-grid">
                    <div className="panel">
                      <div className="section-heading">
                        <h3>{dt.todaySchedule}</h3>

                        <button
                          type="button"
                          onClick={() =>
                            setActiveTab("calendar")
                          }
                        >
                          {dt.viewCalendar}
                        </button>
                      </div>

                      {todayEvents.length === 0 ? (
                        <p>{dt.noTodayEvents}</p>
                      ) : (
                        <div className="dashboard-list">
                          {todayEvents.map((event) => (
                            <div
                              className="dashboard-list-item"
                              key={event.id}
                            >
                              <strong>{event.title}</strong>

                              {event.description && (
                                <p>{event.description}</p>
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      <hr />

                      <h3>{dt.todayTasks}</h3>

                      {todayTasks.length === 0 ? (
                        <p>{dt.noTodayTasks}</p>
                      ) : (
                        <div className="dashboard-list">
                          {todayTasks.map((task) => (
                            <div
                              className="dashboard-list-item"
                              key={task.id}
                            >
                              {task.title}
                            </div>
                          ))}
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          setActiveTab("tasks")
                        }
                      >
                        {dt.viewTasks}
                      </button>
                    </div>

                    <div className="panel">
                      <h3>{dt.upcomingTasks}</h3>

                      {upcomingTasks.length === 0 ? (
                        <p>{dt.noUpcomingTasks}</p>
                      ) : (
                        <div className="dashboard-list">
                          {upcomingTasks.map((task) => (
                            <div
                              className="dashboard-list-item"
                              key={task.id}
                            >
                              <strong>{task.title}</strong>

                              <small>
                                {dt.dueDate}:{" "}
                                {formatDashboardDate(
                                  task.dueDate!,
                                  language
                                )}
                              </small>
                            </div>
                          ))}
                        </div>
                      )}

                      <hr />

                      <h3>{dt.overdueTasks}</h3>

                      {overdueTasks.length === 0 ? (
                        <p>۰</p>
                      ) : (
                        <div className="dashboard-list">
                          {overdueTasks.slice(0, 5).map((task) => (
                            <div
                              className="dashboard-list-item"
                              key={task.id}
                            >
                              <strong>{task.title}</strong>

                              <small>
                                {dt.overdue}:{" "}
                                {formatDashboardDate(
                                  task.dueDate!,
                                  language
                                )}
                              </small>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}
            </>
          ) : (
            <>
              <div className="hero">
                <div>
                  <span className="hero-label">
                    KARINO SMART MANAGEMENT
                  </span>

                  <h2>{t(activeTab)}</h2>

                  <p>{t("summary")}</p>
                </div>

                <div className="hero-symbol">K</div>
              </div>

              <div className="panel">
                <p>{t("noActivities")}</p>
              </div>
            </>
          )}

          <div className="language-panel">
            <h3>{t("chooseLanguage")}</h3>

            <div className="language-options">
              <button
                className={
                  language === "fa" ? "language-active" : ""
                }
                onClick={() => setLanguage("fa")}
              >
                🇮🇷 فارسی
              </button>

              <button
                className={
                  language === "ar" ? "language-active" : ""
                }
                onClick={() => setLanguage("ar")}
              >
                🇸🇦 العربية
              </button>

              <button
                className={
                  language === "en" ? "language-active" : ""
                }
                onClick={() => setLanguage("en")}
              >
                🇬🇧 English
              </button>
            </div>
          </div>

          <footer>
            KARINO-TA © 2026 | {t("allRights")}
          </footer>
        </section>
      </main>
    </div>
  );
}

export default App;
