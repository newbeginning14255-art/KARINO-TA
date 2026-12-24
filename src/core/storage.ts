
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

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

function getPassword(): string {
  const password = getSessionPassword();

  if (!password) {
    throw new Error("Please unlock KARINO-TA first.");
  }

  return password;
}

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const date = new Date(`${value}T12:00:00`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function validateTask(task: unknown): task is StoredTask {
  if (!task || typeof task !== "object") return false;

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
  if (!Array.isArray(value) || !value.every(validateTask)) {
    throw new Error("Invalid tasks data.");
  }

  return value;
}

function validateCalendarEvent(event: unknown): event is CalendarEvent {
  if (!event || typeof event !== "object") return false;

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

function validateCalendarEvents(value: unknown): CalendarEvent[] {
  if (!Array.isArray(value) || !value.every(validateCalendarEvent)) {
    throw new Error("Invalid calendar events data.");
  }

  return value;
}

function validateGoal(goal: unknown): goal is StoredGoal {
  if (!goal || typeof goal !== "object") return false;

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
  if (!Array.isArray(value) || !value.every(validateGoal)) {
    throw new Error("Invalid goals data.");
  }

  return value;
}

function validateHabit(habit: unknown): habit is StoredHabit {
  if (!habit || typeof habit !== "object") return false;

  const value = habit as StoredHabit;

  return (
    Number.isSafeInteger(value.id) &&
    value.id >= 0 &&
    typeof value.title === "string" &&
    value.title.trim().length > 0 &&
    value.title.length <= 200 &&
    typeof value.description === "string" &&
    value.description.length <= 1000 &&
    (value.frequency === "daily" || value.frequency === "weekly") &&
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
  if (!Array.isArray(value) || !value.every(validateHabit)) {
    throw new Error("Invalid habits data.");
  }

  return value;
}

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
      request.onerror = () => reject(request.error);
    }
  );

  await done;
  return result;
}

async function writeRecord(
  db: IDBDatabase,
  record: SecureRecord
): Promise<void> {
  const transaction = db.transaction(SECURE_STORE, "readwrite");
  const done = transactionDone(transaction);

  transaction.objectStore(SECURE_STORE).put(record);
  await done;
}

async function readLegacyTasks(db: IDBDatabase): Promise<StoredTask[]> {
  const transaction = db.transaction(TASKS_STORE, "readonly");
  const done = transactionDone(transaction);
  const request = transaction.objectStore(TASKS_STORE).getAll();

  const result = await new Promise<unknown>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

  await done;
  return validateTasks(result);
}

async function readOldEncryptedTasks(
  db: IDBDatabase,
  password: string
): Promise<StoredTask[] | null> {
  const record = await readRecord(db, OLD_TASKS_KEY);

  if (!record?.encrypted) return null;

  const decrypted = await decryptText(record.encrypted, password);
  return validateTasks(JSON.parse(decrypted));
}

async function readDataKey(
  db: IDBDatabase,
  password: string
): Promise<DataKey | null> {
  const record = await readRecord(db, DATA_KEY_PASSWORD_KEY);

  if (!record?.encrypted) return null;

  const decrypted = await decryptText(record.encrypted, password);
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

  await writeRecord(db, {
    key: DATA_KEY_PASSWORD_KEY,
    encrypted,
  });

  return dataKey;
}

async function getOrCreateDataKey(
  db: IDBDatabase,
  password: string
): Promise<DataKey> {
  const existing = await readDataKey(db, password);

  if (existing) return existing;

  return createDataKey(db, password);
}

async function saveEncryptedTasks(
  db: IDBDatabase,
  tasks: StoredTask[],
  dataKey: DataKey
): Promise<void> {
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

  if (!record?.encryptedData) return null;

  const decrypted = await decryptWithDataKey(
    record.encryptedData,
    dataKey
  );

  return validateTasks(JSON.parse(decrypted));
}

async function readEncryptedCalendarEvents(
  db: IDBDatabase,
  dataKey: DataKey
): Promise<CalendarEvent[]> {
  const record = await readRecord(db, CALENDAR_EVENTS_KEY);

  if (!record?.encryptedData) return [];

  const decrypted = await decryptWithDataKey(
    record.encryptedData,
    dataKey
  );

  return validateCalendarEvents(JSON.parse(decrypted));
}

async function writeEncryptedCalendarEvents(
  db: IDBDatabase,
  events: CalendarEvent[],
  dataKey: DataKey
): Promise<void> {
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

async function readEncryptedGoals(
  db: IDBDatabase,
  dataKey: DataKey
): Promise<StoredGoal[]> {
  const record = await readRecord(db, GOALS_KEY);

  if (!record?.encryptedData) return [];

  const decrypted = await decryptWithDataKey(
    record.encryptedData,
    dataKey
  );

  return validateGoals(JSON.parse(decrypted));
}

async function writeEncryptedGoals(
  db: IDBDatabase,
  goals: StoredGoal[],
  dataKey: DataKey
): Promise<void> {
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

async function readEncryptedHabits(
  db: IDBDatabase,
  dataKey: DataKey
): Promise<StoredHabit[]> {
  const record = await readRecord(db, HABITS_KEY);

  if (!record?.encryptedData) return [];

  const decrypted = await decryptWithDataKey(
    record.encryptedData,
    dataKey
  );

  return validateHabits(JSON.parse(decrypted));
}

async function writeEncryptedHabits(
  db: IDBDatabase,
  habits: StoredHabit[],
  dataKey: DataKey
): Promise<void> {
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

export async function configureDataKeyRecovery(
  recoveryKey: string
): Promise<void> {
  if (!recoveryKey || recoveryKey.length < 20) {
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

    await writeRecord(db, {
      key: DATA_KEY_RECOVERY_KEY,
      encrypted,
    });
  } finally {
    db.close();
  }
}

export async function restoreDataKeyWithRecovery(
  recoveryKey: string,
  newPassword: string
): Promise<void> {
  if (!recoveryKey || recoveryKey.length < 20) {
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

    if (!recoveryRecord?.encrypted) {
      throw new Error("Recovery data is not configured.");
    }

    const exportedKey = await decryptText(
      recoveryRecord.encrypted,
      recoveryKey
    );

    const dataKey = importDataKey(exportedKey);

    const encrypted = await encryptText(
      exportDataKey(dataKey),
      newPassword
    );

    const verification = await decryptText(encrypted, newPassword);
    importDataKey(verification);

    await writeRecord(db, {
      key: DATA_KEY_PASSWORD_KEY,
      encrypted,
    });
  } finally {
    db.close();
  }
}

export async function getTasks(): Promise<StoredTask[]> {
  const password = getPassword();
  const db = await openDatabase();

  try {
    const existingKey = await readDataKey(db, password);

    if (existingKey) {
      const newTasks = await readNewEncryptedTasks(db, existingKey);

      if (newTasks !== null) return newTasks;

      const oldTasks = await readOldEncryptedTasks(db, password);
      const tasks = oldTasks ?? await readLegacyTasks(db);

      await saveEncryptedTasks(db, tasks, existingKey);
      return tasks;
    }

    const oldTasks = await readOldEncryptedTasks(db, password);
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
    await saveEncryptedTasks(db, updatedTasks, dataKey);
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
    await saveEncryptedTasks(db, updatedTasks, dataKey);
  } finally {
    db.close();
  }
}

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
    await writeEncryptedCalendarEvents(db, updatedEvents, dataKey);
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
    await writeEncryptedCalendarEvents(db, updatedEvents, dataKey);
  } finally {
    db.close();
  }
}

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
    await writeEncryptedGoals(db, updatedGoals, dataKey);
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
    await writeEncryptedGoals(db, updatedGoals, dataKey);
  } finally {
    db.close();
  }
}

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
    await writeEncryptedHabits(db, updatedHabits, dataKey);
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
    await writeEncryptedHabits(db, updatedHabits, dataKey);
  } finally {
    db.close();
  }
}

export async function toggleHabitCompletion(
  id: number,
  date: string
): Promise<StoredHabit[]> {
  if (!Number.isSafeInteger(id) || id < 0 || !isValidDate(date)) {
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
// KARINO-TA FINANCE STORAGE
// Encrypted offline financial transactions
// ==========================================

const FINANCE_KEY = "encrypted_finance_transactions_v1";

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
    !value.every(validateTransaction)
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

  if (!record?.encryptedData) {
    return [];
  }

  const decrypted = await decryptWithDataKey(
    record.encryptedData,
    dataKey
  );

  return validateTransactions(JSON.parse(decrypted));
}

async function writeEncryptedTransactions(
  db: IDBDatabase,
  transactions: StoredTransaction[],
  dataKey: DataKey
): Promise<void> {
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

export async function getTransactions(): Promise<StoredTransaction[]> {
  const password = getPassword();

  // Ensures that the existing data key is initialized or migrated.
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
// KARINO-TA PROJECTS STORAGE
// Encrypted offline project management
// ==========================================

const PROJECTS_KEY = "encrypted_projects_v1";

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
  if (!project || typeof project !== "object") return false;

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
      (typeof value.startDate === "string" && isValidDate(value.startDate))
    ) &&
    (
      value.endDate === undefined ||
      (typeof value.endDate === "string" && isValidDate(value.endDate))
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
  if (!Array.isArray(value) || !value.every(validateProject)) {
    throw new Error("Invalid projects data.");
  }

  return value;
}

async function readEncryptedProjects(
  db: IDBDatabase,
  dataKey: DataKey
): Promise<StoredProject[]> {
  const record = await readRecord(db, PROJECTS_KEY);

  if (!record?.encryptedData) return [];

  const decrypted = await decryptWithDataKey(
    record.encryptedData,
    dataKey
  );

  return validateProjects(JSON.parse(decrypted));
}

async function writeEncryptedProjects(
  db: IDBDatabase,
  projects: StoredProject[],
  dataKey: DataKey
): Promise<void> {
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
// KARINO-TA NOTES STORAGE
// Encrypted offline notes management
// ==========================================

const NOTES_KEY = "encrypted_notes_v1";

export type StoredNote = {
  id: number;
  title: string;
  content: string;
  category: "general" | "work" | "personal" | "ideas";
  createdAt: string;
  updatedAt: string;
};

function validateNote(note: unknown): note is StoredNote {
  if (!note || typeof note !== "object") return false;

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
  if (!Array.isArray(value) || !value.every(validateNote)) {
    throw new Error("Invalid notes data.");
  }

  return value;
}

async function readEncryptedNotes(
  db: IDBDatabase,
  dataKey: DataKey
): Promise<StoredNote[]> {
  const record = await readRecord(db, NOTES_KEY);

  if (!record?.encryptedData) return [];

  const decrypted = await decryptWithDataKey(
    record.encryptedData,
    dataKey
  );

  return validateNotes(JSON.parse(decrypted));
}

async function writeEncryptedNotes(
  db: IDBDatabase,
  notes: StoredNote[],
  dataKey: DataKey
): Promise<void> {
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
