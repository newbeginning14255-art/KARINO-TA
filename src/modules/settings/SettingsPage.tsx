
import { useEffect, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import { useLanguage } from "../../i18n/LanguageContext";
import type { Language } from "../../i18n/translations";

import {
  isMasterPasswordConfigured,
  isSessionUnlocked,
  setupRecoveryKey,
  lockSession,
} from "../../core/security/auth";

import { configureDataKeyRecovery } from "../../core/storage";

import {
  exportEncryptedBackup,
  importEncryptedBackup,
} from "../../core/backup";

import "./SettingsPage.css";

type Props = {
  language: Language;
};

type Message = {
  type: "success" | "error";
  text: string;
};

type UpdateState =
  | "idle"
  | "checking"
  | "available"
  | "not-available"
  | "downloading"
  | "downloaded"
  | "error"
  | "unavailable";

type UpdaterResult = {
  success: boolean;
  message: string;
};

type UpdaterStatusPayload = {
  status: UpdateState;
  version?: string;
  percent?: number;
  message?: string;
};

type UpdaterApi = {
  checkForUpdates: () => Promise<UpdaterResult>;
  downloadUpdate: () => Promise<UpdaterResult>;
  installUpdate: () => Promise<UpdaterResult>;
  onStatus: (
    callback: (data: UpdaterStatusPayload) => void
  ) => () => void;
};

const translations = {
  fa: {
    title: "تنظیمات برنامه",
    subtitle: "مدیریت و کنترل KARINO-TA",
    general: "تنظیمات عمومی",
    language: "زبان برنامه",
    languageDescription: "زبان محیط برنامه را انتخاب کن.",
    appearance: "ظاهر برنامه",
    theme: "مشکی و طلایی",
    themeStatus: "پوسته فعال",
    direction: "جهت نمایش",
    rtl: "راست‌چین",
    ltr: "چپ‌چین",
    security: "امنیت و حریم خصوصی",
    securityDescription: "مدیریت امنیت و دسترسی به اطلاعات.",
    passwordStatus: "وضعیت رمز اصلی",
    configured: "رمز اصلی تنظیم شده است",
    notConfigured: "رمز اصلی تنظیم نشده است",
    sessionStatus: "وضعیت نشست",
    unlocked: "برنامه باز است",
    locked: "برنامه قفل است",
    recovery: "کلید بازیابی",
    recoveryDescription: "برای بازیابی دسترسی، کلید بازیابی بساز و در جای امن نگهداری کن.",
    recoveryPassword: "رمز اصلی را وارد کن",
    createRecovery: "ساخت کلید بازیابی",
    recoveryCreated: "کلید بازیابی ساخته شد. آن را در جای امن ذخیره کن.",
    copy: "کپی کلید",
    copied: "کلید بازیابی کپی شد.",
    lock: "قفل کردن برنامه",
    lockDescription: "برای جلوگیری از دسترسی دیگران، برنامه را قفل کن.",
    backup: "پشتیبان‌گیری و بازیابی",
    backupDescription: "از اطلاعات رمزگذاری‌شده برنامه نسخه پشتیبان تهیه کن.",
    createBackup: "دریافت نسخه پشتیبان",
    restoreBackup: "بازیابی نسخه پشتیبان",
    backupWarning: "بازیابی، اطلاعات فعلی برنامه را با اطلاعات نسخه پشتیبان جایگزین می‌کند.",
    backupSuccess: "نسخه پشتیبان با موفقیت بازیابی شد. برنامه در حال بارگذاری مجدد است.",
    backupCreated: "نسخه پشتیبان رمزگذاری‌شده آماده دریافت است.",
    chooseFile: "ابتدا فایل پشتیبان را انتخاب کن.",
    confirmRestore: "با بازیابی، اطلاعات فعلی جایگزین می‌شوند. ادامه می‌دهی؟",
    dataSecurity: "امنیت اطلاعات",
    dataSecurityText: "اطلاعات ذخیره‌شده در پایگاه داده برنامه به‌صورت رمزگذاری‌شده نگهداری می‌شوند. فایل پشتیبان نیز با رمز اصلی نشست رمزگذاری می‌شود.",
    about: "درباره برنامه",
    product: "نام محصول",
    productValue: "KARINO-TA",
    version: "نسخه برنامه",
    versionValue: "0.1.0",
    platform: "پلتفرم",
    platformValue: "وب / دسکتاپ",
    languages: "زبان‌های پشتیبانی‌شده",
    languagesValue: "فارسی، عربی، انگلیسی",
    footer: "KARINO-TA © 2026",
    loading: "لطفاً صبر کن...",
    updateTitle: "به‌روزرسانی برنامه",
    updateDescription: "بررسی نسخه‌های جدید KARINO-TA و دریافت به‌روزرسانی‌ها.",
    updateCheck: "بررسی به‌روزرسانی",
    updateDownload: "دانلود نسخه جدید",
    updateInstall: "نصب و راه‌اندازی مجدد",
    updateIdle: "برای بررسی نسخه جدید، دکمه زیر را انتخاب کن.",
    updateChecking: "در حال بررسی نسخه‌های جدید...",
    updateAvailable: "نسخه جدید پیدا شد.",
    updateNotAvailable: "برنامه شما به‌روز است.",
    updateDownloading: "در حال دانلود به‌روزرسانی...",
    updateDownloaded: "دانلود نسخه جدید کامل شد و آماده نصب است.",
    updateError: "در بررسی یا دریافت به‌روزرسانی خطایی رخ داد.",
    updateUnavailable: "سیستم به‌روزرسانی هنوز راه‌اندازی نشده است.",
    updateVersion: "نسخه جدید",
    updateProgress: "میزان دانلود",
    updateWebOnly: "به‌روزرسانی خودکار فقط در نسخه دسکتاپ قابل استفاده است.",
  },
  en: {
    title: "Application Settings",
    subtitle: "Manage and control KARINO-TA",
    general: "General Settings",
    language: "Application Language",
    languageDescription: "Choose the application language.",
    appearance: "Appearance",
    theme: "Black and Gold",
    themeStatus: "Active theme",
    direction: "Layout Direction",
    rtl: "Right to left",
    ltr: "Left to right",
    security: "Security and Privacy",
    securityDescription: "Manage application security and access.",
    passwordStatus: "Master Password",
    configured: "Master password is configured",
    notConfigured: "Master password is not configured",
    sessionStatus: "Session Status",
    unlocked: "Application is unlocked",
    locked: "Application is locked",
    recovery: "Recovery Key",
    recoveryDescription: "Create a recovery key and keep it somewhere safe.",
    recoveryPassword: "Enter your master password",
    createRecovery: "Create Recovery Key",
    recoveryCreated: "Recovery key created. Store it somewhere safe.",
    copy: "Copy Key",
    copied: "Recovery key copied.",
    lock: "Lock Application",
    lockDescription: "Lock the application to prevent unauthorized access.",
    backup: "Backup and Restore",
    backupDescription: "Create a backup of your encrypted application data.",
    createBackup: "Download Backup",
    restoreBackup: "Restore Backup",
    backupWarning: "Restoring will replace your current application data.",
    backupSuccess: "Backup restored successfully. Reloading application.",
    backupCreated: "Encrypted backup is ready to download.",
    chooseFile: "Choose a backup file first.",
    confirmRestore: "Current data will be replaced. Do you want to continue?",
    dataSecurity: "Data Security",
    dataSecurityText: "Application database records are stored encrypted. Backup files are also encrypted using your current session password.",
    about: "About",
    product: "Product",
    productValue: "KARINO-TA",
    version: "Application Version",
    versionValue: "0.1.0",
    platform: "Platform",
    platformValue: "Web / Desktop",
    languages: "Supported Languages",
    languagesValue: "Persian, Arabic, English",
    footer: "KARINO-TA © 2026",
    loading: "Please wait...",
    updateTitle: "Application Updates",
    updateDescription: "Check for new KARINO-TA versions and download updates.",
    updateCheck: "Check for Updates",
    updateDownload: "Download Update",
    updateInstall: "Install and Restart",
    updateIdle: "Select the button below to check for a new version.",
    updateChecking: "Checking for updates...",
    updateAvailable: "A new version is available.",
    updateNotAvailable: "Your application is up to date.",
    updateDownloading: "Downloading update...",
    updateDownloaded: "The new version has been downloaded and is ready to install.",
    updateError: "An error occurred while checking or downloading the update.",
    updateUnavailable: "The update system has not been configured yet.",
    updateVersion: "New version",
    updateProgress: "Download progress",
    updateWebOnly: "Automatic updates are available only in the desktop application.",
  },
  ar: {
    title: "إعدادات التطبيق",
    subtitle: "إدارة KARINO-TA والتحكم فيه",
    general: "الإعدادات العامة",
    language: "لغة التطبيق",
    languageDescription: "اختر لغة التطبيق.",
    appearance: "المظهر",
    theme: "الأسود والذهبي",
    themeStatus: "السمة النشطة",
    direction: "اتجاه العرض",
    rtl: "من اليمين إلى اليسار",
    ltr: "من اليسار إلى اليمين",
    security: "الأمان والخصوصية",
    securityDescription: "إدارة أمان التطبيق والوصول إلى البيانات.",
    passwordStatus: "كلمة المرور الرئيسية",
    configured: "تم إعداد كلمة المرور الرئيسية",
    notConfigured: "لم يتم إعداد كلمة المرور الرئيسية",
    sessionStatus: "حالة الجلسة",
    unlocked: "التطبيق مفتوح",
    locked: "التطبيق مقفل",
    recovery: "مفتاح الاسترداد",
    recoveryDescription: "أنشئ مفتاح استرداد واحتفظ به في مكان آمن.",
    recoveryPassword: "أدخل كلمة المرور الرئيسية",
    createRecovery: "إنشاء مفتاح الاسترداد",
    recoveryCreated: "تم إنشاء مفتاح الاسترداد. احتفظ به في مكان آمن.",
    copy: "نسخ المفتاح",
    copied: "تم نسخ مفتاح الاسترداد.",
    lock: "قفل التطبيق",
    lockDescription: "اقفل التطبيق لمنع الوصول غير المصرح به.",
    backup: "النسخ الاحتياطي والاستعادة",
    backupDescription: "أنشئ نسخة احتياطية مشفرة من بيانات التطبيق.",
    createBackup: "تنزيل النسخة الاحتياطية",
    restoreBackup: "استعادة النسخة الاحتياطية",
    backupWarning: "ستؤدي الاستعادة إلى استبدال البيانات الحالية.",
    backupSuccess: "تمت استعادة النسخة الاحتياطية بنجاح. جارٍ إعادة تحميل التطبيق.",
    backupCreated: "النسخة الاحتياطية المشفرة جاهزة للتنزيل.",
    chooseFile: "اختر ملف النسخة الاحتياطية أولاً.",
    confirmRestore: "سيتم استبدال البيانات الحالية. هل تريد المتابعة؟",
    dataSecurity: "أمان البيانات",
    dataSecurityText: "يتم تخزين بيانات قاعدة التطبيق بشكل مشفر. كما يتم تشفير ملفات النسخ الاحتياطية باستخدام كلمة مرور الجلسة الحالية.",
    about: "حول التطبيق",
    product: "المنتج",
    productValue: "KARINO-TA",
    version: "إصدار التطبيق",
    versionValue: "0.1.0",
    platform: "المنصة",
    platformValue: "الويب / سطح المكتب",
    languages: "اللغات المدعومة",
    languagesValue: "الفارسية، العربية، الإنجليزية",
    footer: "KARINO-TA © 2026",
    loading: "يرجى الانتظار...",
    updateTitle: "تحديث التطبيق",
    updateDescription: "التحقق من الإصدارات الجديدة من KARINO-TA وتنزيل التحديثات.",
    updateCheck: "التحقق من وجود تحديثات",
    updateDownload: "تنزيل التحديث",
    updateInstall: "التثبيت وإعادة التشغيل",
    updateIdle: "اضغط على الزر أدناه للتحقق من وجود إصدار جديد.",
    updateChecking: "جارٍ التحقق من التحديثات...",
    updateAvailable: "يتوفر إصدار جديد.",
    updateNotAvailable: "التطبيق محدّث بالفعل.",
    updateDownloading: "جارٍ تنزيل التحديث...",
    updateDownloaded: "اكتمل تنزيل الإصدار الجديد وأصبح جاهزاً للتثبيت.",
    updateError: "حدث خطأ أثناء التحقق من التحديث أو تنزيله.",
    updateUnavailable: "لم يتم إعداد نظام التحديث بعد.",
    updateVersion: "الإصدار الجديد",
    updateProgress: "نسبة التنزيل",
    updateWebOnly: "التحديث التلقائي متاح فقط في إصدار سطح المكتب.",
  },
};

export default function SettingsPage({ language }: Props) {
  const { direction, setLanguage } = useLanguage();
  const t = translations[language];

  const fileInputRef = useRef<HTMLInputElement>(null);

  const [recoveryPassword, setRecoveryPassword] = useState("");
  const [recoveryKey, setRecoveryKey] = useState("");
  const [message, setMessage] = useState<Message | null>(null);
  const [busy, setBusy] = useState(false);

  const updaterApi = (
    window as Window & { karinoUpdater?: UpdaterApi }
  ).karinoUpdater;

  const [updateState, setUpdateState] = useState<UpdateState>(
    () => updaterApi ? "idle" : "unavailable"
  );

  const [updateVersion, setUpdateVersion] = useState("");
  const [updateProgress, setUpdateProgress] = useState(0);
  const [updateNotice, setUpdateNotice] = useState("");

  const configured = isMasterPasswordConfigured();
  const unlocked = isSessionUnlocked();

  useEffect(() => {
    if (!updaterApi) {
      return;
    }

    const unsubscribe = updaterApi.onStatus((data) => {
      setUpdateState(data.status);

      if (data.version) {
        setUpdateVersion(data.version);
      }

      if (typeof data.percent === "number") {
        setUpdateProgress(Math.min(100, Math.max(0, data.percent)));
      }

      if (data.message) {
        setUpdateNotice(data.message);
      }
    });

    return unsubscribe;
  }, [updaterApi]);

  function getUpdateStatusText() {
    switch (updateState) {
      case "checking":
        return t.updateChecking;
      case "available":
        return t.updateAvailable;
      case "not-available":
        return t.updateNotAvailable;
      case "downloading":
        return t.updateDownloading;
      case "downloaded":
        return t.updateDownloaded;
      case "error":
        return updateNotice || t.updateError;
      case "unavailable":
        return t.updateUnavailable;
      default:
        return t.updateIdle;
    }
  }

  async function handleCheckUpdate() {
    if (!updaterApi) {
      setUpdateState("unavailable");
      return;
    }

    setUpdateNotice("");
    setUpdateVersion("");
    setUpdateProgress(0);
    setUpdateState("checking");

    try {
      const result = await updaterApi.checkForUpdates();

      if (!result.success) {
        setUpdateState(
          result.message.includes("هنوز")
            ? "unavailable"
            : "error"
        );
        setUpdateNotice(result.message);
      }
    } catch (error) {
      setUpdateState("error");
      setUpdateNotice(
        error instanceof Error ? error.message : t.updateError
      );
    }
  }

  async function handleDownloadUpdate() {
    if (!updaterApi) return;

    setUpdateNotice("");

    try {
      const result = await updaterApi.downloadUpdate();

      if (!result.success) {
        setUpdateState("error");
        setUpdateNotice(result.message);
      }
    } catch (error) {
      setUpdateState("error");
      setUpdateNotice(
        error instanceof Error ? error.message : t.updateError
      );
    }
  }

  async function handleInstallUpdate() {
    if (!updaterApi) return;

    try {
      const result = await updaterApi.installUpdate();

      if (!result.success) {
        setUpdateState("error");
        setUpdateNotice(result.message);
      }
    } catch (error) {
      setUpdateState("error");
      setUpdateNotice(
        error instanceof Error ? error.message : t.updateError
      );
    }
  }

  async function handleCreateRecoveryKey() {
    setMessage(null);

    if (!recoveryPassword.trim()) {
      setMessage({
        type: "error",
        text: language === "fa"
          ? "رمز اصلی را وارد کن."
          : language === "ar"
            ? "أدخل كلمة المرور الرئيسية."
            : "Enter your master password.",
      });
      return;
    }

    setBusy(true);

    try {
      const key = await setupRecoveryKey(recoveryPassword);
      await configureDataKeyRecovery(key);

      setRecoveryKey(key);
      setRecoveryPassword("");

      setMessage({
        type: "success",
        text: t.recoveryCreated,
      });
    } catch (error) {
      setMessage({
        type: "error",
        text: error instanceof Error
          ? error.message
          : "Recovery key could not be created.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleCopyRecoveryKey() {
    if (!recoveryKey) return;

    try {
      await navigator.clipboard.writeText(recoveryKey);

      setMessage({
        type: "success",
        text: t.copied,
      });
    } catch {
      setMessage({
        type: "error",
        text: language === "fa"
          ? "کپی خودکار انجام نشد. کلید را دستی کپی کن."
          : language === "ar"
            ? "تعذر النسخ التلقائي. انسخ المفتاح يدوياً."
            : "Automatic copy failed. Please copy the key manually.",
      });
    }
  }

  async function handleBackup() {
    setMessage(null);
    setBusy(true);

    try {
      const backupText = await exportEncryptedBackup();

      const blob = new Blob(
        [backupText],
        { type: "application/json;charset=utf-8" }
      );

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.download = `KARINO-TA-backup-${new Date()
        .toISOString()
        .slice(0, 10)}.karino-backup.json`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      URL.revokeObjectURL(url);

      setMessage({
        type: "success",
        text: t.backupCreated,
      });
    } catch (error) {
      setMessage({
        type: "error",
        text: error instanceof Error
          ? error.message
          : "Backup could not be created.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleRestoreFile(
    event: ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];

    if (!file) return;

    setMessage(null);

    if (!window.confirm(t.confirmRestore)) {
      event.target.value = "";
      return;
    }

    setBusy(true);

    try {
      const backupText = await file.text();

      await importEncryptedBackup(backupText);

      setMessage({
        type: "success",
        text: t.backupSuccess,
      });

      window.setTimeout(() => {
        window.location.reload();
      }, 1200);
    } catch (error) {
      setMessage({
        type: "error",
        text: error instanceof Error
          ? error.message
          : "Backup could not be restored.",
      });
    } finally {
      setBusy(false);
      event.target.value = "";
    }
  }

  function handleLock() {
    const confirmed = window.confirm(
      language === "fa"
        ? "آیا می‌خواهی برنامه قفل شود؟"
        : language === "ar"
          ? "هل تريد قفل التطبيق؟"
          : "Do you want to lock the application?"
    );

    if (!confirmed) return;

    lockSession();
    window.location.reload();
  }

  return (
    <main className="settings-page" dir={direction}>
      <header className="settings-header">
        <span className="settings-eyebrow">
          KARINO-TA CONTROL CENTER
        </span>

        <h1>{t.title}</h1>
        <p>{t.subtitle}</p>
      </header>

      {message && (
        <div
          className={`settings-message ${message.type}`}
          role="status"
        >
          {message.text}
        </div>
      )}

      <section className="settings-card">
        <div className="settings-card-heading">
          <span className="settings-icon">⚙️</span>
          <div>
            <h2>{t.general}</h2>
          </div>
        </div>

        <div className="settings-subsection">
          <h3>{t.language}</h3>
          <p>{t.languageDescription}</p>

          <div className="settings-language-options">
            <button
              type="button"
              className={language === "fa" ? "selected" : ""}
              onClick={() => setLanguage("fa")}
            >
              فارسی
              {language === "fa" && <span>✓</span>}
            </button>

            <button
              type="button"
              className={language === "ar" ? "selected" : ""}
              onClick={() => setLanguage("ar")}
            >
              العربية
              {language === "ar" && <span>✓</span>}
            </button>

            <button
              type="button"
              className={language === "en" ? "selected" : ""}
              onClick={() => setLanguage("en")}
            >
              English
              {language === "en" && <span>✓</span>}
            </button>
          </div>
        </div>

        <div className="settings-info-row">
          <span>{t.appearance}</span>
          <strong>{t.theme}</strong>
        </div>

        <div className="settings-info-row">
          <span>{t.themeStatus}</span>
          <strong>{t.theme}</strong>
        </div>

        <div className="settings-info-row">
          <span>{t.direction}</span>
          <strong>{direction === "rtl" ? t.rtl : t.ltr}</strong>
        </div>
      </section>

      <section className="settings-card">
        <div className="settings-card-heading">
          <span className="settings-icon">🔐</span>
          <div>
            <h2>{t.security}</h2>
            <p>{t.securityDescription}</p>
          </div>
        </div>

        <div className="settings-info-row">
          <span>{t.passwordStatus}</span>
          <strong className={configured ? "settings-positive" : "settings-negative"}>
            {configured ? t.configured : t.notConfigured}
          </strong>
        </div>

        <div className="settings-info-row">
          <span>{t.sessionStatus}</span>
          <strong className={unlocked ? "settings-positive" : "settings-negative"}>
            {unlocked ? t.unlocked : t.locked}
          </strong>
        </div>

        <div className="settings-security-note">
          <span className="settings-status-dot" />
          <span>{t.dataSecurityText}</span>
        </div>

        {unlocked && (
          <>
            <div className="settings-subsection">
              <h3>{t.recovery}</h3>
              <p>{t.recoveryDescription}</p>

              <label
                className="settings-label"
                htmlFor="settings-recovery-password"
              >
                {t.recoveryPassword}
              </label>

              <input
                id="settings-recovery-password"
                className="settings-input"
                type="password"
                autoComplete="current-password"
                value={recoveryPassword}
                onChange={event => setRecoveryPassword(event.target.value)}
                placeholder={t.recoveryPassword}
              />

              <button
                type="button"
                className="settings-button primary"
                onClick={handleCreateRecoveryKey}
                disabled={busy || !configured}
              >
                {busy ? t.loading : t.createRecovery}
              </button>

              {recoveryKey && (
                <div className="settings-recovery-result">
                  <p>{t.recoveryCreated}</p>

                  <textarea
                    className="settings-recovery-key"
                    value={recoveryKey}
                    readOnly
                    rows={3}
                  />

                  <button
                    type="button"
                    className="settings-button secondary"
                    onClick={handleCopyRecoveryKey}
                  >
                    {t.copy}
                  </button>
                </div>
              )}
            </div>

            <div className="settings-subsection settings-lock-section">
              <h3>{t.lock}</h3>
              <p>{t.lockDescription}</p>

              <button
                type="button"
                className="settings-button danger"
                onClick={handleLock}
                disabled={busy}
              >
                🔒 {t.lock}
              </button>
            </div>
          </>
        )}
      </section>

      <section className="settings-card">
        <div className="settings-card-heading">
          <span className="settings-icon">💾</span>
          <div>
            <h2>{t.backup}</h2>
            <p>{t.backupDescription}</p>
          </div>
        </div>

        <div className="settings-security-note">
          <span className="settings-status-dot" />
          <span>{t.backupWarning}</span>
        </div>

        <div className="settings-backup-actions">
          <button
            type="button"
            className="settings-button primary"
            onClick={handleBackup}
            disabled={busy || !unlocked}
          >
            {busy ? t.loading : `↓ ${t.createBackup}`}
          </button>

          <button
            type="button"
            className="settings-button secondary"
            onClick={() => fileInputRef.current?.click()}
            disabled={busy || !unlocked}
          >
            ↑ {t.restoreBackup}
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.karino-backup.json,application/json"
            className="settings-file-input"
            onChange={handleRestoreFile}
          />
        </div>

        {!unlocked && (
          <p className="settings-hint">
            {language === "fa"
              ? "برای پشتیبان‌گیری یا بازیابی، ابتدا برنامه را باز کن."
              : language === "ar"
                ? "افتح التطبيق أولاً لإنشاء نسخة احتياطية أو استعادتها."
                : "Unlock the application before creating or restoring a backup."}
          </p>
        )}
      </section>

      <section className="settings-card">
        <div className="settings-card-heading">
          <span className="settings-icon">↻</span>
          <div>
            <h2>{t.updateTitle}</h2>
            <p>{t.updateDescription}</p>
          </div>
        </div>

        <div className="settings-update-status" role="status">
          <span
            className={`settings-status-dot ${
              updateState === "error" || updateState === "unavailable"
                ? "settings-update-dot-error"
                : ""
            }`}
          />
          <span>{getUpdateStatusText()}</span>
        </div>

        {updateVersion && (
          <div className="settings-info-row">
            <span>{t.updateVersion}</span>
            <strong>{updateVersion}</strong>
          </div>
        )}

        {updateState === "downloading" && (
          <div className="settings-update-progress">
            <div className="settings-update-progress-label">
              <span>{t.updateProgress}</span>
              <strong>{updateProgress}%</strong>
            </div>

            <div className="settings-update-progress-track">
              <div
                className="settings-update-progress-fill"
                style={{ width: `${updateProgress}%` }}
              />
            </div>
          </div>
        )}

        {!updaterApi && (
          <p className="settings-hint">
            {t.updateWebOnly}
          </p>
        )}

        <div className="settings-backup-actions">
          <button
            type="button"
            className="settings-button primary"
            onClick={handleCheckUpdate}
            disabled={
              !updaterApi ||
              updateState === "checking" ||
              updateState === "downloading"
            }
          >
            {updateState === "checking" ? t.loading : t.updateCheck}
          </button>

          {updateState === "available" && (
            <button
              type="button"
              className="settings-button secondary"
              onClick={handleDownloadUpdate}
            >
              {t.updateDownload}
            </button>
          )}

          {updateState === "downloaded" && (
            <button
              type="button"
              className="settings-button primary"
              onClick={handleInstallUpdate}
            >
              {t.updateInstall}
            </button>
          )}
        </div>
      </section>

      <section className="settings-card">
        <div className="settings-card-heading">
          <span className="settings-icon">ⓘ</span>
          <div>
            <h2>{t.about}</h2>
          </div>
        </div>

        <div className="settings-info-row">
          <span>{t.product}</span>
          <strong>{t.productValue}</strong>
        </div>

        <div className="settings-info-row">
          <span>{t.version}</span>
          <strong>{t.versionValue}</strong>
        </div>

        <div className="settings-info-row">
          <span>{t.platform}</span>
          <strong>{t.platformValue}</strong>
        </div>

        <div className="settings-info-row">
          <span>{t.languages}</span>
          <strong>{t.languagesValue}</strong>
        </div>
      </section>

      <footer className="settings-footer">
        {t.footer}
      </footer>
    </main>
  );
}
