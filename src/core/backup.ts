
import {
  encryptText,
  decryptText,
  decryptWithDataKey,
  importDataKey,
  type EncryptedData,
  type DataEncryptedData,
  type DataKey,
} from "./security/security";

import { getSessionPassword } from "./security/auth";
import { getTasks } from "./storage";

const DB_NAME = "KARINO_TA_DATABASE";
const DB_VERSION = 2;

const TASKS_STORE = "tasks";
const SECURE_STORE = "secure_data";

const BACKUP_FORMAT = "KARINO-TA-ENCRYPTED-BACKUP";
const BACKUP_VERSION = 1;
const MAX_BACKUP_SIZE = 50 * 1024 * 1024;

const OLD_TASKS_KEY = "encrypted_tasks";
const DATA_KEY_PASSWORD_KEY = "data_key_password";
const DATA_KEY_RECOVERY_KEY = "data_key_recovery";
const NEW_TASKS_KEY = "encrypted_tasks_v2";
const CALENDAR_EVENTS_KEY = "encrypted_calendar_events_v1";
const GOALS_KEY = "encrypted_goals_v1";
const HABITS_KEY = "encrypted_habits_v1";
const FINANCE_KEY = "encrypted_finance_transactions_v1";
const PROJECTS_KEY = "encrypted_projects_v1";
const NOTES_KEY = "encrypted_notes_v1";
const REMINDERS_KEY = "encrypted_reminders_v1";

type BackupPayload = {
  format: string;
  version: number;
  createdAt: string;
  database: {
    tasks: unknown[];
    secureData: unknown[];
  };
};

type BackupEnvelope = {
  format: string;
  version: number;
  encrypted: EncryptedData;
};

type SecureRecord = {
  key: string;
  encrypted?: EncryptedData;
  encryptedData?: DataEncryptedData;
};

type StoredTask = {
  id: number;
  title: string;
  completed: boolean;
  dueDate?: string;
};

type CalendarEvent = {
  id: number;
  date: string;
  title: string;
  description: string;
};

type StoredGoal = {
  id: number;
  title: string;
  description: string;
  targetDate?: string;
  progress: number;
};

type StoredHabit = {
  id: number;
  title: string;
  description: string;
  frequency: "daily" | "weekly";
  weekdays: number[];
  createdAt: string;
  completions: string[];
};

type StoredTransaction = {
  id: number;
  type: "income" | "expense";
  amount: number;
  currency: string;
  category: string;
  description: string;
  date: string;
};

type StoredProject = {
  id: number;
  title: string;
  description: string;
  status: "not_started" | "in_progress" | "paused" | "completed";
  priority: "low" | "medium" | "high";
  startDate?: string;
  endDate?: string;
  progress: number;
  createdAt: string;
  updatedAt: string;
};

type StoredNote = {
  id: number;
  title: string;
  content: string;
  category: "general" | "work" | "personal" | "ideas";
  createdAt: string;
  updatedAt: string;
};

function isObject(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function isEncryptedData(value: unknown): value is EncryptedData {
  if (!isObject(value)) return false;

  return (
    value.version === 1 &&
    typeof value.salt === "string" &&
    typeof value.iv === "string" &&
    typeof value.ciphertext === "string"
  );
}

function isDataEncryptedData(
  value: unknown
): value is DataEncryptedData {
  if (!isObject(value)) return false;

  return (
    value.version === 1 &&
    typeof value.iv === "string" &&
    typeof value.ciphertext === "string"
  );
}

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const date = new Date(`${value}T12:00:00`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onsuccess = () => {
      const db = request.result;

      if (
        !db.objectStoreNames.contains(TASKS_STORE) ||
        !db.objectStoreNames.contains(SECURE_STORE)
      ) {
        db.close();
        reject(new Error("ساختار پایگاه داده کامل نیست."));
        return;
      }

      db.onversionchange = () => db.close();

      resolve(db);
    };

    request.onerror = () => {
      reject(
        request.error ?? new Error("باز کردن پایگاه داده ناموفق بود.")
      );
    };

    request.onblocked = () => {
      reject(new Error("دسترسی به پایگاه داده مسدود شده است."));
    };
  });
}

function transactionDone(
  transaction: IDBTransaction
): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();

    transaction.onerror = () => {
      reject(
        transaction.error ?? new Error("تراکنش پایگاه داده ناموفق بود.")
      );
    };

    transaction.onabort = () => {
      reject(
        transaction.error ?? new Error("تراکنش پایگاه داده لغو شد.")
      );
    };
  });
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);

    request.onerror = () => {
      reject(
        request.error ?? new Error("خواندن اطلاعات پایگاه داده ناموفق بود.")
      );
    };
  });
}

function getPassword(): string {
  const password = getSessionPassword();

  if (!password) {
    throw new Error("ابتدا قفل KARINO-TA را باز کن.");
  }

  return password;
}

// ==========================================
// DATA VALIDATION
// ==========================================

function validateTaskRecord(value: unknown): value is StoredTask {
  if (!isObject(value)) return false;

  return (
    Number.isSafeInteger(value.id) &&
    (value.id as number) >= 0 &&
    typeof value.title === "string" &&
    value.title.trim().length > 0 &&
    value.title.length <= 500 &&
    typeof value.completed === "boolean" &&
    (
      value.dueDate === undefined ||
      (
        typeof value.dueDate === "string" &&
        isValidDate(value.dueDate)
      )
    )
  );
}

function validateTasks(value: unknown): StoredTask[] {
  if (!Array.isArray(value) || !value.every(validateTaskRecord)) {
    throw new Error("اطلاعات وظایف معتبر نیست.");
  }

  const ids = new Set<number>();

  for (const task of value) {
    if (ids.has(task.id)) {
      throw new Error("شناسه تکراری در وظایف وجود دارد.");
    }

    ids.add(task.id);
  }

  return value;
}

function validateCalendarEvent(value: unknown): value is CalendarEvent {
  if (!isObject(value)) return false;

  return (
    Number.isSafeInteger(value.id) &&
    (value.id as number) >= 0 &&
    typeof value.date === "string" &&
    isValidDate(value.date) &&
    typeof value.title === "string" &&
    value.title.trim().length > 0 &&
    value.title.length <= 200 &&
    typeof value.description === "string" &&
    value.description.length <= 2000
  );
}

function validateCalendarEvents(value: unknown): CalendarEvent[] {
  if (
    !Array.isArray(value) ||
    !value.every(validateCalendarEvent)
  ) {
    throw new Error("اطلاعات رویدادهای تقویم معتبر نیست.");
  }

  const ids = new Set<number>();

  for (const event of value) {
    if (ids.has(event.id)) {
      throw new Error("شناسه تکراری در رویدادهای تقویم وجود دارد.");
    }

    ids.add(event.id);
  }

  return value;
}

function validateGoal(value: unknown): value is StoredGoal {
  if (!isObject(value)) return false;

  return (
    Number.isSafeInteger(value.id) &&
    (value.id as number) >= 0 &&
    typeof value.title === "string" &&
    value.title.trim().length > 0 &&
    value.title.length <= 200 &&
    typeof value.description === "string" &&
    value.description.length <= 2000 &&
    Number.isInteger(value.progress) &&
    (value.progress as number) >= 0 &&
    (value.progress as number) <= 100 &&
    (
      value.targetDate === undefined ||
      (
        typeof value.targetDate === "string" &&
        isValidDate(value.targetDate)
      )
    )
  );
}

function validateGoals(value: unknown): StoredGoal[] {
  if (!Array.isArray(value) || !value.every(validateGoal)) {
    throw new Error("اطلاعات اهداف معتبر نیست.");
  }

  const ids = new Set<number>();

  for (const goal of value) {
    if (ids.has(goal.id)) {
      throw new Error("شناسه تکراری در اهداف وجود دارد.");
    }

    ids.add(goal.id);
  }

  return value;
}

function validateHabit(value: unknown): value is StoredHabit {
  if (!isObject(value)) return false;

  return (
    Number.isSafeInteger(value.id) &&
    (value.id as number) >= 0 &&
    typeof value.title === "string" &&
    value.title.trim().length > 0 &&
    value.title.length <= 200 &&
    typeof value.description === "string" &&
    value.description.length <= 1000 &&
    (value.frequency === "daily" || value.frequency === "weekly") &&
    Array.isArray(value.weekdays) &&
    value.weekdays.every(
      day =>
        Number.isInteger(day) &&
        (day as number) >= 0 &&
        (day as number) <= 6
    ) &&
    new Set(value.weekdays).size === value.weekdays.length &&
    (
      value.frequency !== "weekly" ||
      value.weekdays.length > 0
    ) &&
    typeof value.createdAt === "string" &&
    isValidDate(value.createdAt) &&
    Array.isArray(value.completions) &&
    value.completions.every(
      date => typeof date === "string" && isValidDate(date)
    ) &&
    new Set(value.completions).size === value.completions.length
  );
}

function validateHabits(value: unknown): StoredHabit[] {
  if (!Array.isArray(value) || !value.every(validateHabit)) {
    throw new Error("اطلاعات عادت‌ها معتبر نیست.");
  }

  const ids = new Set<number>();

  for (const habit of value) {
    if (ids.has(habit.id)) {
      throw new Error("شناسه تکراری در عادت‌ها وجود دارد.");
    }

    ids.add(habit.id);
  }

  return value;
}

function validateTransaction(
  value: unknown
): value is StoredTransaction {
  if (!isObject(value)) return false;

  return (
    Number.isSafeInteger(value.id) &&
    (value.id as number) >= 0 &&
    (value.type === "income" || value.type === "expense") &&
    Number.isSafeInteger(value.amount) &&
    (value.amount as number) > 0 &&
    typeof value.currency === "string" &&
    value.currency.trim().length > 0 &&
    value.currency.length <= 12 &&
    typeof value.category === "string" &&
    value.category.trim().length > 0 &&
    value.category.length <= 100 &&
    typeof value.description === "string" &&
    value.description.length <= 1000 &&
    typeof value.date === "string" &&
    isValidDate(value.date)
  );
}

function validateTransactions(value: unknown): StoredTransaction[] {
  if (
    !Array.isArray(value) ||
    !value.every(validateTransaction)
  ) {
    throw new Error("اطلاعات تراکنش‌های مالی معتبر نیست.");
  }

  const ids = new Set<number>();

  for (const transaction of value) {
    if (ids.has(transaction.id)) {
      throw new Error("شناسه تکراری در تراکنش‌های مالی وجود دارد.");
    }

    ids.add(transaction.id);
  }

  return value;
}

function validateProject(value: unknown): value is StoredProject {
  if (!isObject(value)) return false;

  return (
    Number.isSafeInteger(value.id) &&
    (value.id as number) >= 0 &&
    typeof value.title === "string" &&
    value.title.trim().length > 0 &&
    value.title.length <= 200 &&
    typeof value.description === "string" &&
    value.description.length <= 3000 &&
    ["not_started", "in_progress", "paused", "completed"].includes(
      value.status as string
    ) &&
    ["low", "medium", "high"].includes(value.priority as string) &&
    Number.isInteger(value.progress) &&
    (value.progress as number) >= 0 &&
    (value.progress as number) <= 100 &&
    (
      value.startDate === undefined ||
      (
        typeof value.startDate === "string" &&
        isValidDate(value.startDate)
      )
    ) &&
    (
      value.endDate === undefined ||
      (
        typeof value.endDate === "string" &&
        isValidDate(value.endDate)
      )
    ) &&
    (
      !value.startDate ||
      !value.endDate ||
      (
        typeof value.startDate === "string" &&
        typeof value.endDate === "string" &&
        value.endDate >= value.startDate
      )
    ) &&
    typeof value.createdAt === "string" &&
    isValidDate(value.createdAt) &&
    typeof value.updatedAt === "string" &&
    isValidDate(value.updatedAt)
  );
}

function validateProjects(value: unknown): StoredProject[] {
  if (!Array.isArray(value) || !value.every(validateProject)) {
    throw new Error("اطلاعات پروژه‌ها معتبر نیست.");
  }

  const ids = new Set<number>();

  for (const project of value) {
    if (ids.has(project.id)) {
      throw new Error("شناسه تکراری در پروژه‌ها وجود دارد.");
    }

    ids.add(project.id);
  }

  return value;
}

function validateNote(value: unknown): value is StoredNote {
  if (!isObject(value)) return false;

  return (
    Number.isSafeInteger(value.id) &&
    (value.id as number) >= 0 &&
    typeof value.title === "string" &&
    value.title.trim().length > 0 &&
    value.title.length <= 200 &&
    typeof value.content === "string" &&
    value.content.length <= 10000 &&
    ["general", "work", "personal", "ideas"].includes(
      value.category as string
    ) &&
    typeof value.createdAt === "string" &&
    isValidDate(value.createdAt) &&
    typeof value.updatedAt === "string" &&
    isValidDate(value.updatedAt)
  );
}

function validateNotes(value: unknown): StoredNote[] {
  if (!Array.isArray(value) || !value.every(validateNote)) {
    throw new Error("اطلاعات یادداشت‌ها معتبر نیست.");
  }

  const ids = new Set<number>();

  for (const note of value) {
    if (ids.has(note.id)) {
      throw new Error("شناسه تکراری در یادداشت‌ها وجود دارد.");
    }

    ids.add(note.id);
  }

  return value;
}

// ==========================================
// REMINDERS BACKUP VALIDATION - KARINO
// ==========================================

type StoredReminder = {
  id: number;
  title: string;
  description: string;
  date: string;
  time: string;
  kind: "reminder" | "alarm";
  repeat: "none" | "daily" | "weekly";
  enabled: boolean;
  snoozeMinutes: number;
  createdAt: string;
};

function validateReminders(value: unknown): StoredReminder[] {
  if (!Array.isArray(value)) {
    throw new Error("Invalid reminders data.");
  }

  const ids = new Set<number>();

  for (const entry of value) {
    if (!isObject(entry)) {
      throw new Error("Invalid reminder.");
    }

    const item = entry as Record<string, unknown>;

    const validDate =
      typeof item.date === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(item.date) &&
      !Number.isNaN(Date.parse(`${item.date}T00:00:00`));

    const validTime =
      typeof item.time === "string" &&
      /^([01]\d|2[0-3]):[0-5]\d$/.test(item.time);

    if (
      !Number.isSafeInteger(item.id) ||
      (item.id as number) < 0 ||
      ids.has(item.id as number) ||
      typeof item.title !== "string" ||
      item.title.trim().length === 0 ||
      item.title.length > 200 ||
      typeof item.description !== "string" ||
      item.description.length > 1000 ||
      !validDate ||
      !validTime ||
      (item.kind !== "reminder" && item.kind !== "alarm") ||
      (item.repeat !== "none" &&
        item.repeat !== "daily" &&
        item.repeat !== "weekly") ||
      typeof item.enabled !== "boolean" ||
      ![5, 10, 15, 30].includes(item.snoozeMinutes as number) ||
      typeof item.createdAt !== "string" ||
      Number.isNaN(Date.parse(item.createdAt))
    ) {
      throw new Error("Invalid reminder data.");
    }

    ids.add(item.id as number);
  }

  return value as StoredReminder[];
}
// ==========================================
// BACKUP PAYLOAD VALIDATION
// ==========================================

function validateBackupPayload(value: unknown): BackupPayload {
  if (!isObject(value)) {
    throw new Error("ساختار فایل پشتیبان معتبر نیست.");
  }

  if (
    value.format !== BACKUP_FORMAT ||
    value.version !== BACKUP_VERSION ||
    typeof value.createdAt !== "string" ||
    Number.isNaN(Date.parse(value.createdAt)) ||
    !isObject(value.database)
  ) {
    throw new Error("نسخه یا ساختار فایل پشتیبان پشتیبانی نمی‌شود.");
  }

  const tasks = value.database.tasks;
  const secureData = value.database.secureData;

  if (!Array.isArray(tasks) || !Array.isArray(secureData)) {
    throw new Error("اطلاعات فایل پشتیبان ناقص است.");
  }

  validateTasks(tasks);

  const secureKeys = new Set<string>();

  const allowedKeys = new Set([
    OLD_TASKS_KEY,
    DATA_KEY_PASSWORD_KEY,
    DATA_KEY_RECOVERY_KEY,
    NEW_TASKS_KEY,
    CALENDAR_EVENTS_KEY,
    GOALS_KEY,
    HABITS_KEY,
    FINANCE_KEY,
    PROJECTS_KEY,
    NOTES_KEY,
    REMINDERS_KEY,
  ]);

  for (const record of secureData) {
    if (
      !isObject(record) ||
      typeof record.key !== "string" ||
      record.key.length === 0 ||
      record.key.length > 200
    ) {
      throw new Error("اطلاعات رکوردهای رمزگذاری‌شده معتبر نیست.");
    }

    if (!allowedKeys.has(record.key)) {
      throw new Error("رکورد ناشناخته در فایل پشتیبان پیدا شد.");
    }

    if (secureKeys.has(record.key)) {
      throw new Error("کلید تکراری در اطلاعات پشتیبان پیدا شد.");
    }

    secureKeys.add(record.key);

    const hasEncrypted = record.encrypted !== undefined;
    const hasEncryptedData = record.encryptedData !== undefined;

    if (hasEncrypted === hasEncryptedData) {
      throw new Error("ساختار یک رکورد رمزگذاری‌شده معتبر نیست.");
    }

    if (hasEncrypted && !isEncryptedData(record.encrypted)) {
      throw new Error("ساختار رمزگذاری رکورد معتبر نیست.");
    }

    if (
      hasEncryptedData &&
      !isDataEncryptedData(record.encryptedData)
    ) {
      throw new Error("ساختار اطلاعات رمزگذاری‌شده معتبر نیست.");
    }

    if (
      (
        record.key === DATA_KEY_PASSWORD_KEY ||
        record.key === DATA_KEY_RECOVERY_KEY ||
        record.key === OLD_TASKS_KEY
      ) &&
      !hasEncrypted
    ) {
      throw new Error("نوع رمزگذاری رکورد با ساختار آن سازگار نیست.");
    }

    if (
      record.key !== DATA_KEY_PASSWORD_KEY &&
      record.key !== DATA_KEY_RECOVERY_KEY &&
      record.key !== OLD_TASKS_KEY &&
      !hasEncryptedData
    ) {
      throw new Error("نوع رمزگذاری ماژول معتبر نیست.");
    }
  }

  if (!secureKeys.has(DATA_KEY_PASSWORD_KEY)) {
    throw new Error("کلید اصلی اطلاعات در فایل پشتیبان وجود ندارد.");
  }

  return value as unknown as BackupPayload;
}

// ==========================================
// ENCRYPTED RECORD VALIDATION
// ==========================================

async function validateEncryptedRecords(
  payload: BackupPayload,
  password: string
): Promise<void> {
  const records = payload.database.secureData as SecureRecord[];

  const passwordRecord = records.find(
    record => record.key === DATA_KEY_PASSWORD_KEY
  );

  if (!passwordRecord?.encrypted) {
    throw new Error("کلید اصلی اطلاعات معتبر نیست.");
  }

  let dataKey: DataKey;

  try {
    const exportedKey = await decryptText(
      passwordRecord.encrypted,
      password
    );

    dataKey = importDataKey(exportedKey);
  } catch {
    throw new Error(
      "کلید اطلاعات با رمز اصلی فعلی سازگار نیست یا فایل آسیب دیده است."
    );
  }

  for (const record of records) {
    if (record.key === DATA_KEY_PASSWORD_KEY) {
      continue;
    }

    if (record.key === DATA_KEY_RECOVERY_KEY) {
      if (!record.encrypted) {
        throw new Error("ساختار کلید بازیابی معتبر نیست.");
      }

      continue;
    }

    if (record.key === OLD_TASKS_KEY) {
      // Legacy tasks are retained only for backward compatibility.
      // Their encryption may use an older password.
      // Current tasks are validated through NEW_TASKS_KEY using DataKey.
      continue;
    }

    if (!record.encryptedData) {
      throw new Error("اطلاعات رمزگذاری‌شده یک ماژول ناقص است.");
    }

    try {
      const decrypted = await decryptWithDataKey(
        record.encryptedData,
        dataKey
      );

      const parsed: unknown = JSON.parse(decrypted);

      switch (record.key) {
        case NEW_TASKS_KEY:
          validateTasks(parsed);
          break;

        case CALENDAR_EVENTS_KEY:
          validateCalendarEvents(parsed);
          break;

        case GOALS_KEY:
          validateGoals(parsed);
          break;

        case HABITS_KEY:
          validateHabits(parsed);
          break;

        case FINANCE_KEY:
          validateTransactions(parsed);
          break;

        case PROJECTS_KEY:
          validateProjects(parsed);
          break;

        case NOTES_KEY:
          validateNotes(parsed);
          break;

        case REMINDERS_KEY:
          validateReminders(parsed);
          break;

        default:
          throw new Error("ماژول رمزگذاری‌شده ناشناخته است.");
      }
    } catch {
      throw new Error(
        `اطلاعات بخش ${record.key} قابل بازیابی نیست یا ساختار آن معتبر نیست.`
      );
    }
  }
}

// ==========================================
// EXPORT BACKUP
// ==========================================

export async function exportEncryptedBackup(): Promise<string> {
  const password = getPassword();

  await getTasks();

  const db = await openDatabase();

  try {
    const transaction = db.transaction(
      [TASKS_STORE, SECURE_STORE],
      "readonly"
    );

    const done = transactionDone(transaction);

    const tasksRequest = transaction
      .objectStore(TASKS_STORE)
      .getAll();

    const secureRequest = transaction
      .objectStore(SECURE_STORE)
      .getAll();

    const [tasks, secureData] = await Promise.all([
      requestResult<unknown[]>(tasksRequest),
      requestResult<unknown[]>(secureRequest),
    ]);

    await done;

    const payload: BackupPayload = {
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      createdAt: new Date().toISOString(),
      database: {
        tasks,
        secureData,
      },
    };

    validateBackupPayload(payload);
    await validateEncryptedRecords(payload, password);

    const encrypted = await encryptText(
      JSON.stringify(payload),
      password
    );

    const envelope: BackupEnvelope = {
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      encrypted,
    };

    return JSON.stringify(envelope, null, 2);
  } finally {
    db.close();
  }
}

// ==========================================
// IMPORT BACKUP
// ==========================================

export async function importEncryptedBackup(
  backupText: string
): Promise<void> {
  const password = getPassword();

  if (
    typeof backupText !== "string" ||
    backupText.length === 0 ||
    backupText.length > MAX_BACKUP_SIZE
  ) {
    throw new Error("حجم یا محتوای فایل پشتیبان معتبر نیست.");
  }

  let envelope: unknown;

  try {
    envelope = JSON.parse(backupText);
  } catch {
    throw new Error("فایل پشتیبان JSON معتبر نیست.");
  }

  if (
    !isObject(envelope) ||
    envelope.format !== BACKUP_FORMAT ||
    envelope.version !== BACKUP_VERSION ||
    !isEncryptedData(envelope.encrypted)
  ) {
    throw new Error("این فایل، نسخه پشتیبان معتبر KARINO-TA نیست.");
  }

  let decrypted: string;

  try {
    decrypted = await decryptText(
      envelope.encrypted,
      password
    );
  } catch {
    throw new Error(
      "رمز فایل پشتیبان اشتباه است یا فایل آسیب دیده است."
    );
  }

  let parsed: unknown;

  try {
    parsed = JSON.parse(decrypted);
  } catch {
    throw new Error("محتوای رمزگشایی‌شده معتبر نیست.");
  }

  const payload = validateBackupPayload(parsed);

  // Validate all current encrypted records before touching current data.
  await validateEncryptedRecords(payload, password);

  const db = await openDatabase();

  try {
    const transaction = db.transaction(
      [TASKS_STORE, SECURE_STORE],
      "readwrite"
    );

    const done = transactionDone(transaction);

    const tasksStore = transaction.objectStore(TASKS_STORE);
    const secureStore = transaction.objectStore(SECURE_STORE);

    tasksStore.clear();
    secureStore.clear();

    for (const task of payload.database.tasks) {
      tasksStore.put(task);
    }

    for (const record of payload.database.secureData) {
      secureStore.put(record);
    }

    await done;
  } catch (error) {
    throw new Error(
      error instanceof Error
        ? `بازیابی انجام نشد: ${error.message}`
        : "بازیابی نسخه پشتیبان انجام نشد.",
      { cause: error }
    );
  } finally {
    db.close();
  }
}
