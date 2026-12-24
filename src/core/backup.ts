import {
  encryptText,
  decryptText,
  decryptWithDataKey,
  importDataKey,
  type EncryptedData,
  type DataEncryptedData,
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

const DATA_KEY_PASSWORD_KEY = "data_key_password";
const DATA_KEY_RECOVERY_KEY = "data_key_recovery";
const OLD_TASKS_KEY = "encrypted_tasks";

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

      resolve(db);
    };

    request.onerror = () => {
      reject(
        request.error ?? new Error("Could not open database.")
      );
    };

    request.onblocked = () => {
      reject(new Error("Database access is blocked."));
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
        transaction.error ?? new Error("Database transaction failed.")
      );
    };

    transaction.onabort = () => {
      reject(
        transaction.error ?? new Error("Database transaction was aborted.")
      );
    };
  });
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);

    request.onerror = () => {
      reject(
        request.error ?? new Error("Database request failed.")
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

function validateTaskRecord(value: unknown): boolean {
  if (!isObject(value)) return false;

  return (
    Number.isSafeInteger(value.id) &&
    (value.id as number) >= 0
  );
}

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

  const taskIds = new Set<number>();

  for (const task of tasks) {
    if (!validateTaskRecord(task)) {
      throw new Error("اطلاعات وظایف در فایل پشتیبان معتبر نیست.");
    }

    const id = (task as Record<string, unknown>).id as number;

    if (taskIds.has(id)) {
      throw new Error("شناسه تکراری در اطلاعات وظایف پیدا شد.");
    }

    taskIds.add(id);
  }

  const secureKeys = new Set<string>();

  for (const record of secureData) {
    if (
      !isObject(record) ||
      typeof record.key !== "string" ||
      record.key.length === 0 ||
      record.key.length > 200
    ) {
      throw new Error("اطلاعات رکوردهای رمزگذاری‌شده معتبر نیست.");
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
  }

  if (!secureKeys.has(DATA_KEY_PASSWORD_KEY)) {
    throw new Error("کلید اصلی اطلاعات در فایل پشتیبان وجود ندارد.");
  }

  return value as unknown as BackupPayload;
}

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

  let dataKey;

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
      if (!record.encrypted) {
        throw new Error("ساختار وظایف قدیمی معتبر نیست.");
      }

      try {
        const decrypted = await decryptText(
          record.encrypted,
          password
        );

        const parsed: unknown = JSON.parse(decrypted);

        if (
          !Array.isArray(parsed) ||
          !parsed.every(validateTaskRecord)
        ) {
          throw new Error("Invalid legacy tasks.");
        }
      } catch {
        throw new Error(
          "اطلاعات وظایف قدیمی در نسخه پشتیبان معتبر نیست."
        );
      }

      continue;
    }

    if (record.encryptedData) {
      try {
        const decrypted = await decryptWithDataKey(
          record.encryptedData,
          dataKey
        );

        const parsed: unknown = JSON.parse(decrypted);

        if (!Array.isArray(parsed)) {
          throw new Error("Invalid encrypted module data.");
        }
      } catch {
        throw new Error(
          `اطلاعات بخش ${record.key} قابل بازیابی نیست.`
        );
      }

      continue;
    }

    if (record.encrypted) {
      throw new Error(
        `نوع رمزگذاری رکورد ${record.key} پشتیبانی نمی‌شود.`
      );
    }
  }
}

export async function exportEncryptedBackup(): Promise<string> {
  const password = getPassword();

  // Ensure the application data key has been initialized.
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

  // Validate all encrypted records before touching current data.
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
        : "بازیابی نسخه پشتیبان انجام نشد."
    );
  } finally {
    db.close();
  }
}