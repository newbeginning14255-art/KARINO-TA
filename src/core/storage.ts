
import {
  encryptText,
  decryptText,
  generateDataKey,
  exportDataKey,
  importDataKey,
  encryptWithDataKey,
  decryptWithDataKey,
  type EncryptedData,
  type DataEncryptedData,
  type DataKey,
} from "./security/security";

import { getSessionPassword } from "./security/auth";

const DB_NAME = "KARINO_TA_DATABASE";
const DB_VERSION = 2;

const TASKS_STORE = "tasks";
const SECURE_STORE = "secure_data";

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

export type StoredTask = {
  id: number;
  title: string;
  completed: boolean;
  dueDate?: string;
};

export type CalendarEvent = {
  id: number;
  date: string;
  title: string;
  description: string;
};

export type StoredGoal = {
  id: number;
  title: string;
  description: string;
  targetDate?: string;
  progress: number;
};

export type StoredHabit = {
  id: number;
  title: string;
  description: string;
  frequency: "daily" | "weekly";
  weekdays: number[];
  createdAt: string;
  completions: string[];
};

type SecureRecord = {
  key: string;
  encrypted?: EncryptedData;
  encryptedData?: DataEncryptedData;
};

// ==========================================
// DATABASE
// ==========================================

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(TASKS_STORE)) {
        db.createObjectStore(TASKS_STORE, { keyPath: "id" });
      }

      if (!db.objectStoreNames.contains(SECURE_STORE)) {
        db.createObjectStore(SECURE_STORE, { keyPath: "key" });
      }
    };

    request.onsuccess = () => {
      const db = request.result;

      db.onversionchange = () => {
        db.close();
      };

      resolve(db);
    };

    request.onerror = () => {
      reject(request.error ?? new Error("Unable to open database."));
    };

    request.onblocked = () => {
      reject(new Error("Database upgrade is blocked by another connection."));
    };
  });
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();

    transaction.onerror = () => {
      reject(transaction.error ?? new Error("Database transaction failed."));
    };

    transaction.onabort = () => {
      reject(transaction.error ?? new Error("Database transaction aborted."));
    };
  });
}

function getPassword(): string {
  const password = getSessionPassword();

  if (!password) {
    throw new Error("Please unlock KARINO-TA first.");
  }

  return password;
}

// ==========================================
// COMMON VALIDATION
// ==========================================

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T12:00:00`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function hasUniqueIds<T extends { id: number }>(
  items: T[]
): boolean {
  return new Set(items.map(item => item.id)).size === items.length;
}

function getEncryptedDataOrThrow(
  record: SecureRecord | undefined,
  key: string
): DataEncryptedData | null {
  if (!record) {
    return null;
  }

  if (
    record.key !== key ||
    !record.encryptedData ||
    typeof record.encryptedData !== "object"
  ) {
    throw new Error(`Encrypted record "${key}" is invalid.`);
  }

  return record.encryptedData;
}

function getEncryptedWrapperOrThrow(
  record: SecureRecord | undefined,
  key: string
): EncryptedData | null {
  if (!record) {
    return null;
  }

  if (
    record.key !== key ||
    !record.encrypted ||
    typeof record.encrypted !== "object"
  ) {
    throw new Error(`Encrypted key wrapper "${key}" is invalid.`);
  }

  return record.encrypted;
}

// ==========================================
// TASK VALIDATION
// ==========================================

function validateTask(task: unknown): task is StoredTask {
  if (!task || typeof task !== "object") {
    return false;
  }

  const value = task as StoredTask;

  return (
    Number.isSafeInteger(value.id) &&
    value.id >= 0 &&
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
  if (
    !Array.isArray(value) ||
    !value.every(validateTask) ||
    !hasUniqueIds(value)
  ) {
    throw new Error("Invalid tasks data.");
  }

  return value;
}

// ==========================================
// CALENDAR VALIDATION
// ==========================================

function validateCalendarEvent(
  event: unknown
): event is CalendarEvent {
  if (!event || typeof event !== "object") {
    return false;
  }

  const value = event as CalendarEvent;

  return (
    Number.isSafeInteger(value.id) &&
    value.id >= 0 &&
    typeof value.date === "string" &&
    isValidDate(value.date) &&
    typeof value.title === "string" &&
    value.title.trim().length > 0 &&
    value.title.length <= 200 &&
    typeof value.description === "string" &&
    value.description.length <= 2000
  );
}

function validateCalendarEvents(
  value: unknown
): CalendarEvent[] {
  if (
    !Array.isArray(value) ||
    !value.every(validateCalendarEvent) ||
    !hasUniqueIds(value)
  ) {
    throw new Error("Invalid calendar events data.");
  }

  return value;
}

// ==========================================
// GOALS VALIDATION
// ==========================================

function validateGoal(goal: unknown): goal is StoredGoal {
  if (!goal || typeof goal !== "object") {
    return false;
  }

  const value = goal as StoredGoal;

  return (
    Number.isSafeInteger(value.id) &&
    value.id >= 0 &&
    typeof value.title === "string" &&
    value.title.trim().length > 0 &&
    value.title.length <= 200 &&
    typeof value.description === "string" &&
    value.description.length <= 2000 &&
    Number.isInteger(value.progress) &&
    value.progress >= 0 &&
    value.progress <= 100 &&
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
  if (
    !Array.isArray(value) ||
    !value.every(validateGoal) ||
    !hasUniqueIds(value)
  ) {
    throw new Error("Invalid goals data.");
  }

  return value;
}

// ==========================================
// HABITS VALIDATION
// ==========================================

function validateHabit(habit: unknown): habit is StoredHabit {
  if (!habit || typeof habit !== "object") {
    return false;
  }

  const value = habit as StoredHabit;

  return (
    Number.isSafeInteger(value.id) &&
    value.id >= 0 &&
    typeof value.title === "string" &&
    value.title.trim().length > 0 &&
    value.title.length <= 200 &&
    typeof value.description === "string" &&
    value.description.length <= 1000 &&
    (
      value.frequency === "daily" ||
      value.frequency === "weekly"
    ) &&
    Array.isArray(value.weekdays) &&
    value.weekdays.every(
      day => Number.isInteger(day) && day >= 0 && day <= 6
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
  if (
    !Array.isArray(value) ||
    !value.every(validateHabit) ||
    !hasUniqueIds(value)
  ) {
    throw new Error("Invalid habits data.");
  }

  return value;
}

// ==========================================
// DATABASE RECORD HELPERS
// ==========================================

async function readRecord(
  db: IDBDatabase,
  key: string
): Promise<SecureRecord | undefined> {
  const transaction = db.transaction(SECURE_STORE, "readonly");
  const done = transactionDone(transaction);

  const request = transaction.objectStore(SECURE_STORE).get(key);

  const result = await new Promise<SecureRecord | undefined>(
    (resolve, reject) => {
      request.onsuccess = () => resolve(request.result);

      request.onerror = () => {
        reject(request.error ?? new Error("Unable to read database record."));
      };
    }
  );

  await done;

  return result;
}

async function writeRecord(
  db: IDBDatabase,
  record: SecureRecord
): Promise<void> {
  if (!record.key) {
    throw new Error("Invalid database record key.");
  }

  const transaction = db.transaction(SECURE_STORE, "readwrite");
  const done = transactionDone(transaction);

  transaction.objectStore(SECURE_STORE).put(record);

  await done;
}

async function readLegacyTasks(
  db: IDBDatabase
): Promise<StoredTask[]> {
  const transaction = db.transaction(TASKS_STORE, "readonly");
  const done = transactionDone(transaction);

  const request = transaction.objectStore(TASKS_STORE).getAll();

  const result = await new Promise<unknown>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);

    request.onerror = () => {
      reject(request.error ?? new Error("Unable to read legacy tasks."));
    };
  });

  await done;

  return validateTasks(result);
}

async function readOldEncryptedTasks(
  db: IDBDatabase,
  password: string
): Promise<StoredTask[] | null> {
  const record = await readRecord(db, OLD_TASKS_KEY);

  const encrypted = getEncryptedWrapperOrThrow(
    record,
    OLD_TASKS_KEY
  );

  if (!encrypted) {
    return null;
  }

  const decrypted = await decryptText(encrypted, password);

  return validateTasks(JSON.parse(decrypted));
}

// ==========================================
// DATA KEY MANAGEMENT
// ==========================================

async function readDataKey(
  db: IDBDatabase,
  password: string
): Promise<DataKey | null> {
  const record = await readRecord(db, DATA_KEY_PASSWORD_KEY);

  const encrypted = getEncryptedWrapperOrThrow(
    record,
    DATA_KEY_PASSWORD_KEY
  );

  if (!encrypted) {
    return null;
  }

  const decrypted = await decryptText(encrypted, password);

  return importDataKey(decrypted);
}

async function createDataKey(
  db: IDBDatabase,
  password: string
): Promise<DataKey> {
  const dataKey = generateDataKey();

  const encrypted = await encryptText(
    exportDataKey(dataKey),
    password
  );

  const verification = await decryptText(encrypted, password);
  const verifiedKey = importDataKey(verification);

  if (exportDataKey(verifiedKey) !== exportDataKey(dataKey)) {
    throw new Error("Data key verification failed.");
  }

  await writeRecord(db, {
    key: DATA_KEY_PASSWORD_KEY,
    encrypted,
  });

  return dataKey;
}

async function hasModernEncryptedData(
  db: IDBDatabase
): Promise<boolean> {
  const keys = [
    DATA_KEY_PASSWORD_KEY,
    DATA_KEY_RECOVERY_KEY,
    NEW_TASKS_KEY,
    CALENDAR_EVENTS_KEY,
    GOALS_KEY,
    HABITS_KEY,
    FINANCE_KEY,
    PROJECTS_KEY,
    NOTES_KEY,
  ];

  const records = await Promise.all(
    keys.map(key => readRecord(db, key))
  );

  return records.some(
    record => record !== undefined && record !== null
  );
}

async function getOrCreateDataKey(
  db: IDBDatabase,
  password: string
): Promise<DataKey> {
  const existing = await readDataKey(db, password);

  if (existing) {
    return existing;
  }

  if (await hasModernEncryptedData(db)) {
    throw new Error(
      "Encrypted data exists but its master data key is unavailable. Use the recovery key or restore a backup."
    );
  }

  return createDataKey(db, password);
}

// ==========================================
// TASK ENCRYPTION
// ==========================================

async function saveEncryptedTasks(
  db: IDBDatabase,
  tasks: StoredTask[],
  dataKey: DataKey
): Promise<void> {
  validateTasks(tasks);

  const encryptedData = await encryptWithDataKey(
    JSON.stringify(tasks),
    dataKey
  );

  const verification = await decryptWithDataKey(
    encryptedData,
    dataKey
  );

  validateTasks(JSON.parse(verification));

  await writeRecord(db, {
    key: NEW_TASKS_KEY,
    encryptedData,
  });
}

async function readNewEncryptedTasks(
  db: IDBDatabase,
  dataKey: DataKey
): Promise<StoredTask[] | null> {
  const record = await readRecord(db, NEW_TASKS_KEY);

  const encryptedData = getEncryptedDataOrThrow(
    record,
    NEW_TASKS_KEY
  );

  if (!encryptedData) {
    return null;
  }

  const decrypted = await decryptWithDataKey(
    encryptedData,
    dataKey
  );

  return validateTasks(JSON.parse(decrypted));
}

// ==========================================
// CALENDAR ENCRYPTION
// ==========================================

async function readEncryptedCalendarEvents(
  db: IDBDatabase,
  dataKey: DataKey
): Promise<CalendarEvent[]> {
  const record = await readRecord(db, CALENDAR_EVENTS_KEY);

  const encryptedData = getEncryptedDataOrThrow(
    record,
    CALENDAR_EVENTS_KEY
  );

  if (!encryptedData) {
    return [];
  }

  const decrypted = await decryptWithDataKey(
    encryptedData,
    dataKey
  );

  return validateCalendarEvents(JSON.parse(decrypted));
}

async function writeEncryptedCalendarEvents(
  db: IDBDatabase,
  events: CalendarEvent[],
  dataKey: DataKey
): Promise<void> {
  validateCalendarEvents(events);

  const encryptedData = await encryptWithDataKey(
    JSON.stringify(events),
    dataKey
  );

  const verification = await decryptWithDataKey(
    encryptedData,
    dataKey
  );

  validateCalendarEvents(JSON.parse(verification));

  await writeRecord(db, {
    key: CALENDAR_EVENTS_KEY,
    encryptedData,
  });
}

// ==========================================
// GOALS ENCRYPTION
// ==========================================

async function readEncryptedGoals(
  db: IDBDatabase,
  dataKey: DataKey
): Promise<StoredGoal[]> {
  const record = await readRecord(db, GOALS_KEY);

  const encryptedData = getEncryptedDataOrThrow(
    record,
    GOALS_KEY
  );

  if (!encryptedData) {
    return [];
  }

  const decrypted = await decryptWithDataKey(
    encryptedData,
    dataKey
  );

  return validateGoals(JSON.parse(decrypted));
}

async function writeEncryptedGoals(
  db: IDBDatabase,
  goals: StoredGoal[],
  dataKey: DataKey
): Promise<void> {
  validateGoals(goals);

  const encryptedData = await encryptWithDataKey(
    JSON.stringify(goals),
    dataKey
  );

  const verification = await decryptWithDataKey(
    encryptedData,
    dataKey
  );

  validateGoals(JSON.parse(verification));

  await writeRecord(db, {
    key: GOALS_KEY,
    encryptedData,
  });
}

// ==========================================
// HABITS ENCRYPTION
// ==========================================

async function readEncryptedHabits(
  db: IDBDatabase,
  dataKey: DataKey
): Promise<StoredHabit[]> {
  const record = await readRecord(db, HABITS_KEY);

  const encryptedData = getEncryptedDataOrThrow(
    record,
    HABITS_KEY
  );

  if (!encryptedData) {
    return [];
  }

  const decrypted = await decryptWithDataKey(
    encryptedData,
    dataKey
  );

  return validateHabits(JSON.parse(decrypted));
}

async function writeEncryptedHabits(
  db: IDBDatabase,
  habits: StoredHabit[],
  dataKey: DataKey
): Promise<void> {
  validateHabits(habits);

  const encryptedData = await encryptWithDataKey(
    JSON.stringify(habits),
    dataKey
  );

  const verification = await decryptWithDataKey(
    encryptedData,
    dataKey
  );

  validateHabits(JSON.parse(verification));

  await writeRecord(db, {
    key: HABITS_KEY,
    encryptedData,
  });
}

// ==========================================
// FINANCE VALIDATION
// ==========================================

export type StoredTransaction = {
  id: number;
  type: "income" | "expense";
  amount: number;
  currency: string;
  category: string;
  description: string;
  date: string;
};

function validateTransaction(
  transaction: unknown
): transaction is StoredTransaction {
  if (!transaction || typeof transaction !== "object") {
    return false;
  }

  const value = transaction as StoredTransaction;

  return (
    Number.isSafeInteger(value.id) &&
    value.id >= 0 &&
    (value.type === "income" || value.type === "expense") &&
    Number.isSafeInteger(value.amount) &&
    value.amount > 0 &&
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

function validateTransactions(
  value: unknown
): StoredTransaction[] {
  if (
    !Array.isArray(value) ||
    !value.every(validateTransaction) ||
    !hasUniqueIds(value)
  ) {
    throw new Error("Invalid financial transactions data.");
  }

  return value;
}

async function readEncryptedTransactions(
  db: IDBDatabase,
  dataKey: DataKey
): Promise<StoredTransaction[]> {
  const record = await readRecord(db, FINANCE_KEY);

  const encryptedData = getEncryptedDataOrThrow(
    record,
    FINANCE_KEY
  );

  if (!encryptedData) {
    return [];
  }

  const decrypted = await decryptWithDataKey(
    encryptedData,
    dataKey
  );

  return validateTransactions(JSON.parse(decrypted));
}

async function writeEncryptedTransactions(
  db: IDBDatabase,
  transactions: StoredTransaction[],
  dataKey: DataKey
): Promise<void> {
  validateTransactions(transactions);

  const encryptedData = await encryptWithDataKey(
    JSON.stringify(transactions),
    dataKey
  );

  const verification = await decryptWithDataKey(
    encryptedData,
    dataKey
  );

  validateTransactions(JSON.parse(verification));

  await writeRecord(db, {
    key: FINANCE_KEY,
    encryptedData,
  });
}

// ==========================================
// PROJECTS VALIDATION
// ==========================================

export type StoredProject = {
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

function validateProject(project: unknown): project is StoredProject {
  if (!project || typeof project !== "object") {
    return false;
  }

  const value = project as StoredProject;

  return (
    Number.isSafeInteger(value.id) &&
    value.id >= 0 &&
    typeof value.title === "string" &&
    value.title.trim().length > 0 &&
    value.title.length <= 200 &&
    typeof value.description === "string" &&
    value.description.length <= 3000 &&
    ["not_started", "in_progress", "paused", "completed"].includes(value.status) &&
    ["low", "medium", "high"].includes(value.priority) &&
    Number.isInteger(value.progress) &&
    value.progress >= 0 &&
    value.progress <= 100 &&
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
      value.endDate >= value.startDate
    ) &&
    typeof value.createdAt === "string" &&
    isValidDate(value.createdAt) &&
    typeof value.updatedAt === "string" &&
    isValidDate(value.updatedAt)
  );
}

function validateProjects(value: unknown): StoredProject[] {
  if (
    !Array.isArray(value) ||
    !value.every(validateProject) ||
    !hasUniqueIds(value)
  ) {
    throw new Error("Invalid projects data.");
  }

  return value;
}

async function readEncryptedProjects(
  db: IDBDatabase,
  dataKey: DataKey
): Promise<StoredProject[]> {
  const record = await readRecord(db, PROJECTS_KEY);

  const encryptedData = getEncryptedDataOrThrow(
    record,
    PROJECTS_KEY
  );

  if (!encryptedData) {
    return [];
  }

  const decrypted = await decryptWithDataKey(
    encryptedData,
    dataKey
  );

  return validateProjects(JSON.parse(decrypted));
}

async function writeEncryptedProjects(
  db: IDBDatabase,
  projects: StoredProject[],
  dataKey: DataKey
): Promise<void> {
  validateProjects(projects);

  const encryptedData = await encryptWithDataKey(
    JSON.stringify(projects),
    dataKey
  );

  const verification = await decryptWithDataKey(
    encryptedData,
    dataKey
  );

  validateProjects(JSON.parse(verification));

  await writeRecord(db, {
    key: PROJECTS_KEY,
    encryptedData,
  });
}

// ==========================================
// NOTES VALIDATION
// ==========================================

export type StoredNote = {
  id: number;
  title: string;
  content: string;
  category: "general" | "work" | "personal" | "ideas";
  createdAt: string;
  updatedAt: string;
};

function validateNote(note: unknown): note is StoredNote {
  if (!note || typeof note !== "object") {
    return false;
  }

  const value = note as StoredNote;

  return (
    Number.isSafeInteger(value.id) &&
    value.id >= 0 &&
    typeof value.title === "string" &&
    value.title.trim().length > 0 &&
    value.title.length <= 200 &&
    typeof value.content === "string" &&
    value.content.length <= 10000 &&
    ["general", "work", "personal", "ideas"].includes(value.category) &&
    typeof value.createdAt === "string" &&
    isValidDate(value.createdAt) &&
    typeof value.updatedAt === "string" &&
    isValidDate(value.updatedAt)
  );
}

function validateNotes(value: unknown): StoredNote[] {
  if (
    !Array.isArray(value) ||
    !value.every(validateNote) ||
    !hasUniqueIds(value)
  ) {
    throw new Error("Invalid notes data.");
  }

  return value;
}

async function readEncryptedNotes(
  db: IDBDatabase,
  dataKey: DataKey
): Promise<StoredNote[]> {
  const record = await readRecord(db, NOTES_KEY);

  const encryptedData = getEncryptedDataOrThrow(
    record,
    NOTES_KEY
  );

  if (!encryptedData) {
    return [];
  }

  const decrypted = await decryptWithDataKey(
    encryptedData,
    dataKey
  );

  return validateNotes(JSON.parse(decrypted));
}

async function writeEncryptedNotes(
  db: IDBDatabase,
  notes: StoredNote[],
  dataKey: DataKey
): Promise<void> {
  validateNotes(notes);

  const encryptedData = await encryptWithDataKey(
    JSON.stringify(notes),
    dataKey
  );

  const verification = await decryptWithDataKey(
    encryptedData,
    dataKey
  );

  validateNotes(JSON.parse(verification));

  await writeRecord(db, {
    key: NOTES_KEY,
    encryptedData,
  });
}

// ==========================================
// RECOVERY KEY CONFIGURATION
// ==========================================

export async function configureDataKeyRecovery(
  recoveryKey: string
): Promise<void> {
  if (
    typeof recoveryKey !== "string" ||
    recoveryKey.length < 20
  ) {
    throw new Error("Invalid recovery key.");
  }

  const password = getPassword();

  await getTasks();

  const db = await openDatabase();

  try {
    const dataKey = await readDataKey(db, password);

    if (!dataKey) {
      throw new Error("Data key is unavailable.");
    }

    const encrypted = await encryptText(
      exportDataKey(dataKey),
      recoveryKey
    );

    const verification = await decryptText(
      encrypted,
      recoveryKey
    );

    const verifiedDataKey = importDataKey(verification);

    if (
      exportDataKey(verifiedDataKey) !==
      exportDataKey(dataKey)
    ) {
      throw new Error("Recovery key verification failed.");
    }

    await writeRecord(db, {
      key: DATA_KEY_RECOVERY_KEY,
      encrypted,
    });
  } finally {
    db.close();
  }
}

// ==========================================
// RECOVERY DATA VALIDATION
// ==========================================

async function validateRecoveredDataKey(
  db: IDBDatabase,
  dataKey: DataKey
): Promise<void> {
  const encryptedRecords = [
    {
      key: NEW_TASKS_KEY,
      validate: validateTasks,
      label: "tasks",
    },
    {
      key: CALENDAR_EVENTS_KEY,
      validate: validateCalendarEvents,
      label: "calendar events",
    },
    {
      key: GOALS_KEY,
      validate: validateGoals,
      label: "goals",
    },
    {
      key: HABITS_KEY,
      validate: validateHabits,
      label: "habits",
    },
    {
      key: FINANCE_KEY,
      validate: validateTransactions,
      label: "financial transactions",
    },
    {
      key: PROJECTS_KEY,
      validate: validateProjects,
      label: "projects",
    },
    {
      key: NOTES_KEY,
      validate: validateNotes,
      label: "notes",
    },
  ];

  for (const item of encryptedRecords) {
    const record = await readRecord(db, item.key);

    if (!record) {
      continue;
    }

    const encryptedData = getEncryptedDataOrThrow(
      record,
      item.key
    );

    if (!encryptedData) {
      throw new Error(
        `Encrypted ${item.label} record is invalid.`
      );
    }

    const decrypted = await decryptWithDataKey(
      encryptedData,
      dataKey
    );

    const parsed: unknown = JSON.parse(decrypted);

    item.validate(parsed);
  }
}

// ==========================================
// RESTORE DATA KEY WITH RECOVERY KEY
// ==========================================

export async function restoreDataKeyWithRecovery(
  recoveryKey: string,
  newPassword: string
): Promise<void> {
  if (
    typeof recoveryKey !== "string" ||
    !recoveryKey ||
    recoveryKey.length < 20
  ) {
    throw new Error("Invalid recovery key.");
  }

  if (
    typeof newPassword !== "string" ||
    newPassword.length < 12 ||
    newPassword.length > 1024
  ) {
    throw new Error("Invalid new password.");
  }

  const db = await openDatabase();

  try {
    const recoveryRecord = await readRecord(
      db,
      DATA_KEY_RECOVERY_KEY
    );

    const encryptedRecovery = getEncryptedWrapperOrThrow(
      recoveryRecord,
      DATA_KEY_RECOVERY_KEY
    );

    if (!encryptedRecovery) {
      throw new Error("Recovery data is not configured.");
    }

    const exportedKey = await decryptText(
      encryptedRecovery,
      recoveryKey
    );

    const dataKey = importDataKey(exportedKey);

    await validateRecoveredDataKey(db, dataKey);

    const encrypted = await encryptText(
      exportDataKey(dataKey),
      newPassword
    );

    const verification = await decryptText(
      encrypted,
      newPassword
    );

    const verifiedDataKey = importDataKey(verification);

    if (
      exportDataKey(verifiedDataKey) !==
      exportDataKey(dataKey)
    ) {
      throw new Error("Data key verification failed.");
    }

    await writeRecord(db, {
      key: DATA_KEY_PASSWORD_KEY,
      encrypted,
    });
  } finally {
    db.close();
  }
}

// ==========================================
// TASKS API
// ==========================================

export async function getTasks(): Promise<StoredTask[]> {
  const password = getPassword();
  const db = await openDatabase();

  try {
    const existingKey = await readDataKey(db, password);

    if (existingKey) {
      const newTasks = await readNewEncryptedTasks(
        db,
        existingKey
      );

      if (newTasks !== null) {
        return newTasks;
      }

      const oldTasks = await readOldEncryptedTasks(
        db,
        password
      );

      const tasks = oldTasks ?? await readLegacyTasks(db);

      await saveEncryptedTasks(db, tasks, existingKey);

      return tasks;
    }

    if (await hasModernEncryptedData(db)) {
      throw new Error(
        "Encrypted data exists but its master data key is unavailable. Use the recovery key or restore a backup."
      );
    }

    const oldTasks = await readOldEncryptedTasks(
      db,
      password
    );

    const tasks = oldTasks ?? await readLegacyTasks(db);

    const dataKey = await createDataKey(db, password);

    await saveEncryptedTasks(db, tasks, dataKey);

    return tasks;
  } finally {
    db.close();
  }
}

export async function saveTask(task: StoredTask): Promise<void> {
  if (!validateTask(task)) {
    throw new Error("Invalid task.");
  }

  const password = getPassword();
  const tasks = await getTasks();

  const index = tasks.findIndex(item => item.id === task.id);
  const updatedTasks = [...tasks];

  const normalizedTask: StoredTask = {
    ...task,
    title: task.title.trim(),
  };

  if (index >= 0) {
    updatedTasks[index] = normalizedTask;
  } else {
    updatedTasks.push(normalizedTask);
  }

  const db = await openDatabase();

  try {
    const dataKey = await getOrCreateDataKey(db, password);

    await saveEncryptedTasks(
      db,
      updatedTasks,
      dataKey
    );
  } finally {
    db.close();
  }
}

export async function deleteTask(id: number): Promise<void> {
  if (!Number.isSafeInteger(id) || id < 0) {
    throw new Error("Invalid task ID.");
  }

  const password = getPassword();
  const tasks = await getTasks();

  const updatedTasks = tasks.filter(task => task.id !== id);

  const db = await openDatabase();

  try {
    const dataKey = await getOrCreateDataKey(db, password);

    await saveEncryptedTasks(
      db,
      updatedTasks,
      dataKey
    );
  } finally {
    db.close();
  }
}

// ==========================================
// CALENDAR API
// ==========================================

export async function getCalendarEvents(): Promise<CalendarEvent[]> {
  const password = getPassword();

  await getTasks();

  const db = await openDatabase();

  try {
    const dataKey = await readDataKey(db, password);

    if (!dataKey) {
      throw new Error("Data key is unavailable.");
    }

    return await readEncryptedCalendarEvents(db, dataKey);
  } finally {
    db.close();
  }
}

export async function saveCalendarEvent(
  event: CalendarEvent
): Promise<void> {
  if (!validateCalendarEvent(event)) {
    throw new Error("Invalid calendar event.");
  }

  const password = getPassword();
  const events = await getCalendarEvents();

  const normalizedEvent: CalendarEvent = {
    ...event,
    title: event.title.trim(),
    description: event.description.trim(),
  };

  const index = events.findIndex(item => item.id === event.id);
  const updatedEvents = [...events];

  if (index >= 0) {
    updatedEvents[index] = normalizedEvent;
  } else {
    updatedEvents.push(normalizedEvent);
  }

  const db = await openDatabase();

  try {
    const dataKey = await getOrCreateDataKey(db, password);

    await writeEncryptedCalendarEvents(
      db,
      updatedEvents,
      dataKey
    );
  } finally {
    db.close();
  }
}

export async function deleteCalendarEvent(id: number): Promise<void> {
  if (!Number.isSafeInteger(id) || id < 0) {
    throw new Error("Invalid calendar event ID.");
  }

  const password = getPassword();
  const events = await getCalendarEvents();

  const updatedEvents = events.filter(event => event.id !== id);

  const db = await openDatabase();

  try {
    const dataKey = await getOrCreateDataKey(db, password);

    await writeEncryptedCalendarEvents(
      db,
      updatedEvents,
      dataKey
    );
  } finally {
    db.close();
  }
}

// ==========================================
// GOALS API
// ==========================================

export async function getGoals(): Promise<StoredGoal[]> {
  const password = getPassword();

  await getTasks();

  const db = await openDatabase();

  try {
    const dataKey = await readDataKey(db, password);

    if (!dataKey) {
      throw new Error("Data key is unavailable.");
    }

    return await readEncryptedGoals(db, dataKey);
  } finally {
    db.close();
  }
}

export async function saveGoal(goal: StoredGoal): Promise<void> {
  if (!validateGoal(goal)) {
    throw new Error("Invalid goal.");
  }

  const password = getPassword();
  const goals = await getGoals();

  const normalizedGoal: StoredGoal = {
    ...goal,
    title: goal.title.trim(),
    description: goal.description.trim(),
  };

  const index = goals.findIndex(item => item.id === goal.id);
  const updatedGoals = [...goals];

  if (index >= 0) {
    updatedGoals[index] = normalizedGoal;
  } else {
    updatedGoals.push(normalizedGoal);
  }

  const db = await openDatabase();

  try {
    const dataKey = await getOrCreateDataKey(db, password);

    await writeEncryptedGoals(
      db,
      updatedGoals,
      dataKey
    );
  } finally {
    db.close();
  }
}

export async function deleteGoal(id: number): Promise<void> {
  if (!Number.isSafeInteger(id) || id < 0) {
    throw new Error("Invalid goal ID.");
  }

  const password = getPassword();
  const goals = await getGoals();

  const updatedGoals = goals.filter(goal => goal.id !== id);

  const db = await openDatabase();

  try {
    const dataKey = await getOrCreateDataKey(db, password);

    await writeEncryptedGoals(
      db,
      updatedGoals,
      dataKey
    );
  } finally {
    db.close();
  }
}

// ==========================================
// HABITS API
// ==========================================

export async function getHabits(): Promise<StoredHabit[]> {
  const password = getPassword();

  await getTasks();

  const db = await openDatabase();

  try {
    const dataKey = await readDataKey(db, password);

    if (!dataKey) {
      throw new Error("Data key is unavailable.");
    }

    return await readEncryptedHabits(db, dataKey);
  } finally {
    db.close();
  }
}

export async function saveHabit(habit: StoredHabit): Promise<void> {
  if (!validateHabit(habit)) {
    throw new Error("Invalid habit.");
  }

  const password = getPassword();
  const habits = await getHabits();

  const normalizedHabit: StoredHabit = {
    ...habit,
    title: habit.title.trim(),
    description: habit.description.trim(),
    weekdays: [...habit.weekdays],
    completions: [...new Set(habit.completions)],
  };

  const index = habits.findIndex(item => item.id === habit.id);
  const updatedHabits = [...habits];

  if (index >= 0) {
    updatedHabits[index] = normalizedHabit;
  } else {
    updatedHabits.push(normalizedHabit);
  }

  const db = await openDatabase();

  try {
    const dataKey = await getOrCreateDataKey(db, password);

    await writeEncryptedHabits(
      db,
      updatedHabits,
      dataKey
    );
  } finally {
    db.close();
  }
}

export async function deleteHabit(id: number): Promise<void> {
  if (!Number.isSafeInteger(id) || id < 0) {
    throw new Error("Invalid habit ID.");
  }

  const password = getPassword();
  const habits = await getHabits();

  const updatedHabits = habits.filter(habit => habit.id !== id);

  const db = await openDatabase();

  try {
    const dataKey = await getOrCreateDataKey(db, password);

    await writeEncryptedHabits(
      db,
      updatedHabits,
      dataKey
    );
  } finally {
    db.close();
  }
}

export async function toggleHabitCompletion(
  id: number,
  date: string
): Promise<StoredHabit[]> {
  if (
    !Number.isSafeInteger(id) ||
    id < 0 ||
    !isValidDate(date)
  ) {
    throw new Error("Invalid habit completion.");
  }

  const habits = await getHabits();
  const habit = habits.find(item => item.id === id);

  if (!habit) {
    throw new Error("Habit not found.");
  }

  const completed = habit.completions.includes(date);

  const updatedHabit: StoredHabit = {
    ...habit,
    completions: completed
      ? habit.completions.filter(item => item !== date)
      : [...habit.completions, date],
  };

  await saveHabit(updatedHabit);

  return getHabits();
}

// ==========================================
// FINANCE API
// ==========================================

export async function getTransactions(): Promise<StoredTransaction[]> {
  const password = getPassword();

  await getTasks();

  const db = await openDatabase();

  try {
    const dataKey = await readDataKey(db, password);

    if (!dataKey) {
      throw new Error("Data key is unavailable.");
    }

    return await readEncryptedTransactions(db, dataKey);
  } finally {
    db.close();
  }
}

export async function saveTransaction(
  transaction: StoredTransaction
): Promise<void> {
  if (!validateTransaction(transaction)) {
    throw new Error("Invalid financial transaction.");
  }

  const password = getPassword();
  const transactions = await getTransactions();

  const normalizedTransaction: StoredTransaction = {
    ...transaction,
    currency: transaction.currency.trim(),
    category: transaction.category.trim(),
    description: transaction.description.trim(),
  };

  const index = transactions.findIndex(
    item => item.id === transaction.id
  );

  const updatedTransactions = [...transactions];

  if (index >= 0) {
    updatedTransactions[index] = normalizedTransaction;
  } else {
    updatedTransactions.push(normalizedTransaction);
  }

  const db = await openDatabase();

  try {
    const dataKey = await getOrCreateDataKey(db, password);

    await writeEncryptedTransactions(
      db,
      updatedTransactions,
      dataKey
    );
  } finally {
    db.close();
  }
}

export async function deleteTransaction(
  id: number
): Promise<void> {
  if (!Number.isSafeInteger(id) || id < 0) {
    throw new Error("Invalid transaction ID.");
  }

  const password = getPassword();
  const transactions = await getTransactions();

  const updatedTransactions = transactions.filter(
    transaction => transaction.id !== id
  );

  const db = await openDatabase();

  try {
    const dataKey = await getOrCreateDataKey(db, password);

    await writeEncryptedTransactions(
      db,
      updatedTransactions,
      dataKey
    );
  } finally {
    db.close();
  }
}

// ==========================================
// PROJECTS API
// ==========================================

export async function getProjects(): Promise<StoredProject[]> {
  const password = getPassword();

  await getTasks();

  const db = await openDatabase();

  try {
    const dataKey = await readDataKey(db, password);

    if (!dataKey) {
      throw new Error("Data key is unavailable.");
    }

    return await readEncryptedProjects(db, dataKey);
  } finally {
    db.close();
  }
}

export async function saveProject(
  project: StoredProject
): Promise<void> {
  if (!validateProject(project)) {
    throw new Error("Invalid project.");
  }

  const password = getPassword();
  const projects = await getProjects();

  const normalizedProject: StoredProject = {
    ...project,
    title: project.title.trim(),
    description: project.description.trim(),
  };

  const index = projects.findIndex(
    item => item.id === project.id
  );

  const updatedProjects = [...projects];

  if (index >= 0) {
    updatedProjects[index] = normalizedProject;
  } else {
    updatedProjects.push(normalizedProject);
  }

  const db = await openDatabase();

  try {
    const dataKey = await getOrCreateDataKey(db, password);

    await writeEncryptedProjects(
      db,
      updatedProjects,
      dataKey
    );
  } finally {
    db.close();
  }
}

export async function deleteProject(id: number): Promise<void> {
  if (!Number.isSafeInteger(id) || id < 0) {
    throw new Error("Invalid project ID.");
  }

  const password = getPassword();
  const projects = await getProjects();

  const updatedProjects = projects.filter(
    project => project.id !== id
  );

  const db = await openDatabase();

  try {
    const dataKey = await getOrCreateDataKey(db, password);

    await writeEncryptedProjects(
      db,
      updatedProjects,
      dataKey
    );
  } finally {
    db.close();
  }
}

// ==========================================
// NOTES API
// ==========================================

export async function getNotes(): Promise<StoredNote[]> {
  const password = getPassword();

  await getTasks();

  const db = await openDatabase();

  try {
    const dataKey = await readDataKey(db, password);

    if (!dataKey) {
      throw new Error("Data key is unavailable.");
    }

    return await readEncryptedNotes(db, dataKey);
  } finally {
    db.close();
  }
}

export async function saveNote(
  note: StoredNote
): Promise<void> {
  if (!validateNote(note)) {
    throw new Error("Invalid note.");
  }

  const password = getPassword();
  const notes = await getNotes();

  const normalizedNote: StoredNote = {
    ...note,
    title: note.title.trim(),
    content: note.content.trim(),
  };

  const index = notes.findIndex(
    item => item.id === note.id
  );

  const updatedNotes = [...notes];

  if (index >= 0) {
    updatedNotes[index] = normalizedNote;
  } else {
    updatedNotes.push(normalizedNote);
  }

  const db = await openDatabase();

  try {
    const dataKey = await getOrCreateDataKey(db, password);

    await writeEncryptedNotes(
      db,
      updatedNotes,
      dataKey
    );
  } finally {
    db.close();
  }
}

export async function deleteNote(id: number): Promise<void> {
  if (!Number.isSafeInteger(id) || id < 0) {
    throw new Error("Invalid note ID.");
  }

  const password = getPassword();
  const notes = await getNotes();

  const updatedNotes = notes.filter(
    note => note.id !== id
  );

  const db = await openDatabase();

  try {
    const dataKey = await getOrCreateDataKey(db, password);

    await writeEncryptedNotes(
      db,
      updatedNotes,
      dataKey
    );
  } finally {
    db.close();
  }
}


// ==========================================
// REMINDERS API - KARINO
// ==========================================

const REMINDERS_KEY = "encrypted_reminders_v1";

export type StoredReminder = {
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

function validateReminder(value: unknown): value is StoredReminder {
  if (!value || typeof value !== "object") return false;

  const item = value as Record<string, unknown>;

  const validDate =
    typeof item.date === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(item.date) &&
    !Number.isNaN(Date.parse(`${item.date}T00:00:00`));

  const validTime =
    typeof item.time === "string" &&
    /^([01]\d|2[0-3]):[0-5]\d$/.test(item.time);

  return (
    Number.isSafeInteger(item.id) &&
    (item.id as number) >= 0 &&
    typeof item.title === "string" &&
    item.title.trim().length > 0 &&
    item.title.length <= 200 &&
    typeof item.description === "string" &&
    item.description.length <= 1000 &&
    validDate &&
    validTime &&
    (item.kind === "reminder" || item.kind === "alarm") &&
    (item.repeat === "none" ||
      item.repeat === "daily" ||
      item.repeat === "weekly") &&
    typeof item.enabled === "boolean" &&
    [5, 10, 15, 30].includes(item.snoozeMinutes as number) &&
    typeof item.createdAt === "string" &&
    !Number.isNaN(Date.parse(item.createdAt))
  );
}

function validateReminders(value: unknown): StoredReminder[] {
  if (
    !Array.isArray(value) ||
    !value.every(validateReminder) ||
    !hasUniqueIds(value)
  ) {
    throw new Error("Invalid reminders data.");
  }

  return value;
}

async function readEncryptedReminders(
  db: IDBDatabase,
  dataKey: DataKey
): Promise<StoredReminder[]> {
  const record = await readRecord(db, REMINDERS_KEY);

  const encryptedData = getEncryptedDataOrThrow(
    record,
    REMINDERS_KEY
  );

  if (!encryptedData) return [];

  const decrypted = await decryptWithDataKey(
    encryptedData,
    dataKey
  );

  return validateReminders(JSON.parse(decrypted));
}

async function writeEncryptedReminders(
  db: IDBDatabase,
  reminders: StoredReminder[],
  dataKey: DataKey
): Promise<void> {
  validateReminders(reminders);

  const encryptedData = await encryptWithDataKey(
    JSON.stringify(reminders),
    dataKey
  );

  const verification = await decryptWithDataKey(
    encryptedData,
    dataKey
  );

  validateReminders(JSON.parse(verification));

  await writeRecord(db, {
    key: REMINDERS_KEY,
    encryptedData,
  });
}

export async function getReminders(): Promise<StoredReminder[]> {
  const password = getPassword();

  await getTasks();

  const db = await openDatabase();

  try {
    const dataKey = await readDataKey(db, password);

    if (!dataKey) {
      throw new Error("Data key is unavailable.");
    }

    return await readEncryptedReminders(db, dataKey);
  } finally {
    db.close();
  }
}

export async function saveReminder(
  reminder: StoredReminder
): Promise<void> {
  if (!validateReminder(reminder)) {
    throw new Error("Invalid reminder.");
  }

  const password = getPassword();
  const reminders = await getReminders();

  const normalized: StoredReminder = {
    ...reminder,
    title: reminder.title.trim(),
    description: reminder.description.trim(),
  };

  const index = reminders.findIndex(
    item => item.id === reminder.id
  );

  const updated = [...reminders];

  if (index >= 0) {
    updated[index] = normalized;
  } else {
    updated.push(normalized);
  }

  const db = await openDatabase();

  try {
    const dataKey = await getOrCreateDataKey(db, password);

    await writeEncryptedReminders(
      db,
      updated,
      dataKey
    );
  } finally {
    db.close();
  }
}

export async function deleteReminder(id: number): Promise<void> {
  if (!Number.isSafeInteger(id) || id < 0) {
    throw new Error("Invalid reminder ID.");
  }

  const password = getPassword();
  const reminders = await getReminders();

  const updated = reminders.filter(
    reminder => reminder.id !== id
  );

  const db = await openDatabase();

  try {
    const dataKey = await getOrCreateDataKey(db, password);

    await writeEncryptedReminders(
      db,
      updated,
      dataKey
    );
  } finally {
    db.close();
  }
}