
const ITERATIONS = 600_000;
const SALT_LENGTH = 16;
const IV_LENGTH = 12;
const DATA_KEY_LENGTH = 32;

export type EncryptedData = {
  version: 1;
  salt: string;
  iv: string;
  ciphertext: string;
};

export type DataEncryptedData = {
  version: 1;
  iv: string;
  ciphertext: string;
};

export type DataKey = Uint8Array<ArrayBuffer>;

function toBase64(data: Uint8Array): string {
  let binary = "";

  for (const byte of data) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary);
}

function fromBase64(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value);
  const result = new Uint8Array(new ArrayBuffer(binary.length));

  for (let i = 0; i < binary.length; i++) {
    result[i] = binary.charCodeAt(i);
  }

  return result;
}

function copyToArrayBuffer(
  data: Uint8Array
): Uint8Array<ArrayBuffer> {
  const result = new Uint8Array(
    new ArrayBuffer(data.byteLength)
  );

  result.set(data);
  return result;
}

async function deriveKey(
  password: string,
  salt: Uint8Array<ArrayBuffer>
): Promise<CryptoKey> {
  const passwordBytes = new TextEncoder().encode(password);

  const material = await crypto.subtle.importKey(
    "raw",
    passwordBytes,
    "PBKDF2",
    false,
    ["deriveKey"]
  );

  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt,
      iterations: ITERATIONS,
      hash: "SHA-256",
    },
    material,
    {
      name: "AES-GCM",
      length: 256,
    },
    false,
    ["encrypt", "decrypt"]
  );
}

export async function encryptText(
  plainText: string,
  password: string
): Promise<EncryptedData> {
  if (
    typeof password !== "string" ||
    password.length < 12 ||
    password.length > 1024
  ) {
    throw new Error("Password must contain 12 to 1024 characters.");
  }

  const salt = crypto.getRandomValues(
    new Uint8Array(new ArrayBuffer(SALT_LENGTH))
  );

  const iv = crypto.getRandomValues(
    new Uint8Array(new ArrayBuffer(IV_LENGTH))
  );

  const key = await deriveKey(password, salt);

  const plainBytes = new TextEncoder().encode(plainText);

  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    plainBytes
  );

  return {
    version: 1,
    salt: toBase64(salt),
    iv: toBase64(iv),
    ciphertext: toBase64(new Uint8Array(encrypted)),
  };
}

export async function decryptText(
  data: EncryptedData,
  password: string
): Promise<string> {
  if (
    !data ||
    data.version !== 1 ||
    typeof data.salt !== "string" ||
    typeof data.iv !== "string" ||
    typeof data.ciphertext !== "string"
  ) {
    throw new Error("Invalid encrypted data.");
  }

  const salt = fromBase64(data.salt);
  const iv = fromBase64(data.iv);
  const ciphertext = fromBase64(data.ciphertext);

  if (
    salt.length !== SALT_LENGTH ||
    iv.length !== IV_LENGTH ||
    ciphertext.length < 16
  ) {
    throw new Error("Invalid encrypted data.");
  }

  const key = await deriveKey(password, salt);

  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv },
    key,
    ciphertext
  );

  return new TextDecoder().decode(decrypted);
}

// Generate an independent 256-bit key for application data.
export function generateDataKey(): DataKey {
  return crypto.getRandomValues(
    new Uint8Array(new ArrayBuffer(DATA_KEY_LENGTH))
  );
}

// Convert the data key to a string so it can be wrapped
// (encrypted) by the master password or recovery key.
export function exportDataKey(dataKey: DataKey): string {
  if (dataKey.length !== DATA_KEY_LENGTH) {
    throw new Error("Invalid data key.");
  }

  return toBase64(dataKey);
}

export function importDataKey(value: string): DataKey {
  if (typeof value !== "string") {
    throw new Error("Invalid data key.");
  }

  const dataKey = fromBase64(value);

  if (dataKey.length !== DATA_KEY_LENGTH) {
    throw new Error("Invalid data key.");
  }

  return dataKey;
}

// Encrypt application data using the independent data key.
export async function encryptWithDataKey(
  plainText: string,
  dataKey: DataKey
): Promise<DataEncryptedData> {
  if (dataKey.length !== DATA_KEY_LENGTH) {
    throw new Error("Invalid data key.");
  }

  const iv = crypto.getRandomValues(
    new Uint8Array(new ArrayBuffer(IV_LENGTH))
  );

  const rawKey = copyToArrayBuffer(dataKey);

  const key = await crypto.subtle.importKey(
    "raw",
    rawKey,
    { name: "AES-GCM" },
    false,
    ["encrypt"]
  );

  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    new TextEncoder().encode(plainText)
  );

  return {
    version: 1,
    iv: toBase64(iv),
    ciphertext: toBase64(new Uint8Array(encrypted)),
  };
}

// Decrypt application data using the independent data key.
export async function decryptWithDataKey(
  data: DataEncryptedData,
  dataKey: DataKey
): Promise<string> {
  if (
    !data ||
    data.version !== 1 ||
    typeof data.iv !== "string" ||
    typeof data.ciphertext !== "string" ||
    dataKey.length !== DATA_KEY_LENGTH
  ) {
    throw new Error("Invalid encrypted data.");
  }

  const iv = fromBase64(data.iv);
  const ciphertext = fromBase64(data.ciphertext);

  if (
    iv.length !== IV_LENGTH ||
    ciphertext.length < 16
  ) {
    throw new Error("Invalid encrypted data.");
  }

  const rawKey = copyToArrayBuffer(dataKey);

  const key = await crypto.subtle.importKey(
    "raw",
    rawKey,
    { name: "AES-GCM" },
    false,
    ["decrypt"]
  );

  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv },
    key,
    ciphertext
  );

  return new TextDecoder().decode(decrypted);
}
