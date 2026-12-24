
import {
  encryptText,
  decryptText,
  type EncryptedData,
} from "./security";

const STORAGE_PREFIX = "karino_secure_";

function validateKey(key: string): void {
  if (
    typeof key !== "string" ||
    key.length < 1 ||
    key.length > 100
  ) {
    throw new Error("Invalid storage key.");
  }
}

function validatePassword(password: string): void {
  if (
    typeof password !== "string" ||
    password.length < 12 ||
    password.length > 1024
  ) {
    throw new Error("Invalid password.");
  }
}

export async function secureSave<T>(
  key: string,
  value: T,
  password: string
): Promise<void> {
  validateKey(key);
  validatePassword(password);

  const serialized = JSON.stringify(value);

  if (typeof serialized !== "string") {
    throw new Error("Data cannot be serialized.");
  }

  const encrypted: EncryptedData = await encryptText(
    serialized,
    password
  );

  localStorage.setItem(
    STORAGE_PREFIX + key,
    JSON.stringify(encrypted)
  );
}

export async function secureLoad<T>(
  key: string,
  password: string
): Promise<T | null> {
  validateKey(key);
  validatePassword(password);

  const stored = localStorage.getItem(
    STORAGE_PREFIX + key
  );

  if (!stored) return null;

  let encrypted: EncryptedData;

  try {
    encrypted = JSON.parse(stored) as EncryptedData;
  } catch {
    throw new Error("Encrypted data is damaged.");
  }

  const decrypted = await decryptText(encrypted, password);

  try {
    return JSON.parse(decrypted) as T;
  } catch {
    throw new Error("Decrypted data is invalid.");
  }
}

export function secureDelete(key: string): void {
  validateKey(key);
  localStorage.removeItem(STORAGE_PREFIX + key);
}
