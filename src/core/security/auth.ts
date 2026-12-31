
const AUTH_STORAGE_KEY = "karino_master_auth";
const PBKDF2_ITERATIONS = 600_000;
const SALT_LENGTH = 16;
const VERIFIER_LENGTH = 32;
const RECOVERY_KEY_LENGTH = 32;

type AuthRecord = {
  version: 1 | 2;
  salt: string;
  verifier: string;
  recoverySalt?: string;
  recoveryVerifier?: string;
};

let sessionPassword: string | null = null;
let sessionRecoveryKey: string | null = null;

function copyToArrayBuffer(
  data: Uint8Array
): Uint8Array<ArrayBuffer> {
  const result = new Uint8Array(new ArrayBuffer(data.byteLength));
  result.set(data);
  return result;
}

function toBase64(data: Uint8Array): string {
  let binary = "";

  for (const byte of data) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary);
}

function fromBase64(value: string): Uint8Array<ArrayBuffer> {
  if (
    typeof value !== "string" ||
    value.length === 0 ||
    !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(
      value
    )
  ) {
    throw new Error("Invalid encoded authentication data.");
  }

  const binary = atob(value);
  const result = new Uint8Array(new ArrayBuffer(binary.length));

  for (let i = 0; i < binary.length; i++) {
    result[i] = binary.charCodeAt(i);
  }

  if (toBase64(result) !== value) {
    throw new Error("Invalid encoded authentication data.");
  }

  return result;
}

function validatePassword(password: string): void {
  if (
    typeof password !== "string" ||
    password.length < 12 ||
    password.length > 1024
  ) {
    throw new Error(
      "Password must contain 12 to 1024 characters."
    );
  }
}

async function deriveVerifier(
  password: string,
  salt: Uint8Array
): Promise<Uint8Array<ArrayBuffer>> {
  const passwordBytes = copyToArrayBuffer(
    new TextEncoder().encode(password)
  );

  const safeSalt = copyToArrayBuffer(salt);

  const material = await crypto.subtle.importKey(
    "raw",
    passwordBytes,
    "PBKDF2",
    false,
    ["deriveBits"]
  );

  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: safeSalt,
      iterations: PBKDF2_ITERATIONS,
      hash: "SHA-256",
    },
    material,
    VERIFIER_LENGTH * 8
  );

  return new Uint8Array(bits);
}

function equalBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;

  let difference = 0;

  for (let i = 0; i < a.length; i++) {
    difference |= a[i] ^ b[i];
  }

  return difference === 0;
}

function validateAuthRecord(value: unknown): AuthRecord {
  if (
    typeof value !== "object" ||
    value === null ||
    Array.isArray(value)
  ) {
    throw new Error("Authentication data is damaged.");
  }

  const record = value as Record<string, unknown>;

  if (
    (record.version !== 1 && record.version !== 2) ||
    typeof record.salt !== "string" ||
    typeof record.verifier !== "string"
  ) {
    throw new Error("Authentication data is damaged.");
  }

  const salt = fromBase64(record.salt);
  const verifier = fromBase64(record.verifier);

  if (
    salt.length !== SALT_LENGTH ||
    verifier.length !== VERIFIER_LENGTH
  ) {
    throw new Error("Authentication data is damaged.");
  }

  if (record.version === 1) {
    if (
      record.recoverySalt !== undefined ||
      record.recoveryVerifier !== undefined
    ) {
      throw new Error("Authentication data is damaged.");
    }

    return {
      version: 1,
      salt: record.salt,
      verifier: record.verifier,
    };
  }

  if (
    typeof record.recoverySalt !== "string" ||
    typeof record.recoveryVerifier !== "string"
  ) {
    throw new Error("Authentication data is damaged.");
  }

  const recoverySalt = fromBase64(record.recoverySalt);
  const recoveryVerifier = fromBase64(record.recoveryVerifier);

  if (
    recoverySalt.length !== SALT_LENGTH ||
    recoveryVerifier.length !== VERIFIER_LENGTH
  ) {
    throw new Error("Authentication data is damaged.");
  }

  return {
    version: 2,
    salt: record.salt,
    verifier: record.verifier,
    recoverySalt: record.recoverySalt,
    recoveryVerifier: record.recoveryVerifier,
  };
}

function readAuthRecord(): AuthRecord | null {
  const stored = localStorage.getItem(AUTH_STORAGE_KEY);

  if (stored === null) return null;

  try {
    return validateAuthRecord(JSON.parse(stored));
  } catch {
    throw new Error("Authentication data is damaged.");
  }
}

function saveAuthRecord(record: AuthRecord): void {
  const serialized = JSON.stringify(record);

  localStorage.setItem(AUTH_STORAGE_KEY, serialized);

  const saved = localStorage.getItem(AUTH_STORAGE_KEY);

  if (saved !== serialized) {
    throw new Error("Could not verify saved authentication data.");
  }

  const verifiedRecord = validateAuthRecord(JSON.parse(saved));

  if (
    verifiedRecord.version !== record.version ||
    verifiedRecord.salt !== record.salt ||
    verifiedRecord.verifier !== record.verifier ||
    verifiedRecord.recoverySalt !== record.recoverySalt ||
    verifiedRecord.recoveryVerifier !== record.recoveryVerifier
  ) {
    throw new Error("Saved authentication data verification failed.");
  }
}

export function isMasterPasswordConfigured(): boolean {
  return readAuthRecord() !== null;
}

export async function setupMasterPassword(
  password: string
): Promise<void> {
  validatePassword(password);

  if (isMasterPasswordConfigured()) {
    throw new Error("Master password is already configured.");
  }

  const salt = crypto.getRandomValues(
    new Uint8Array(SALT_LENGTH)
  );

  const verifier = await deriveVerifier(password, salt);

  saveAuthRecord({
    version: 1,
    salt: toBase64(salt),
    verifier: toBase64(verifier),
  });

  sessionPassword = password;
  sessionRecoveryKey = null;
}

export async function unlockSession(
  password: string
): Promise<boolean> {
  validatePassword(password);

  const record = readAuthRecord();

  if (!record) {
    throw new Error("Master password is not configured.");
  }

  const actual = await deriveVerifier(
    password,
    fromBase64(record.salt)
  );

  if (!equalBytes(actual, fromBase64(record.verifier))) {
    return false;
  }

  sessionPassword = password;
  sessionRecoveryKey = null;

  return true;
}

export async function setupRecoveryKey(
  password: string
): Promise<string> {
  validatePassword(password);

  const record = readAuthRecord();

  if (!record) {
    throw new Error("Master password is not configured.");
  }

  const actual = await deriveVerifier(
    password,
    fromBase64(record.salt)
  );

  if (!equalBytes(actual, fromBase64(record.verifier))) {
    throw new Error("Incorrect master password.");
  }

  const recoveryBytes = crypto.getRandomValues(
    new Uint8Array(RECOVERY_KEY_LENGTH)
  );

  const recoveryKey = toBase64(recoveryBytes);

  const recoverySalt = crypto.getRandomValues(
    new Uint8Array(SALT_LENGTH)
  );

  const recoveryVerifier = await deriveVerifier(
    recoveryKey,
    recoverySalt
  );

  saveAuthRecord({
    version: 2,
    salt: record.salt,
    verifier: record.verifier,
    recoverySalt: toBase64(recoverySalt),
    recoveryVerifier: toBase64(recoveryVerifier),
  });

  sessionPassword = password;
  sessionRecoveryKey = recoveryKey;

  return recoveryKey;
}

/**
 * بررسی کلید بازیابی بدون تغییر رمز اصلی.
 */
export async function verifyRecoveryKey(
  recoveryKey: string
): Promise<boolean> {
  if (
    typeof recoveryKey !== "string" ||
    recoveryKey.length < 20 ||
    recoveryKey.length > 200
  ) {
    return false;
  }

  const record = readAuthRecord();

  if (
    !record ||
    record.version !== 2 ||
    !record.recoverySalt ||
    !record.recoveryVerifier
  ) {
    throw new Error("Recovery key is not configured.");
  }

  try {
    const actual = await deriveVerifier(
      recoveryKey,
      fromBase64(record.recoverySalt)
    );

    return equalBytes(
      actual,
      fromBase64(record.recoveryVerifier)
    );
  } catch {
    return false;
  }
}

/**
 * ثبت رمز جدید پس از تأیید کلید بازیابی.
 */
export async function recoverMasterPassword(
  recoveryKey: string,
  newPassword: string
): Promise<boolean> {
  validatePassword(newPassword);

  const isValid = await verifyRecoveryKey(recoveryKey);

  if (!isValid) {
    return false;
  }

  const record = readAuthRecord();

  if (
    !record ||
    record.version !== 2 ||
    !record.recoverySalt ||
    !record.recoveryVerifier
  ) {
    throw new Error("Recovery data is unavailable.");
  }

  const newSalt = crypto.getRandomValues(
    new Uint8Array(SALT_LENGTH)
  );

  const newVerifier = await deriveVerifier(
    newPassword,
    newSalt
  );

  saveAuthRecord({
    version: 2,
    salt: toBase64(newSalt),
    verifier: toBase64(newVerifier),
    recoverySalt: record.recoverySalt,
    recoveryVerifier: record.recoveryVerifier,
  });

  sessionPassword = newPassword;
  sessionRecoveryKey = recoveryKey;

  return true;
}

export function getSessionPassword(): string | null {
  return sessionPassword;
}

export function getSessionRecoveryKey(): string | null {
  return sessionRecoveryKey;
}

export function isSessionUnlocked(): boolean {
  return sessionPassword !== null;
}

export function lockSession(): void {
  sessionPassword = null;
  sessionRecoveryKey = null;
}
