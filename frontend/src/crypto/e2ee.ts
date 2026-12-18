/**
 * TOGETHR Client-Side End-to-End Encryption (E2EE) Module
 *
 * Uses standard WebCrypto primitives:
 * - ECDH (P-256) for ephemeral-static key agreement
 * - ECDSA (P-256) for signing public pre-keys
 * - HKDF (SHA-256) for key derivation
 * - AES-256-GCM for authenticated message & media attachment encryption
 *
 * Private keys are stored strictly on-device (IndexedDB) and never transmitted to the server.
 */

export interface StoredDeviceKeys {
  deviceId: string;
  ecdhPrivateJwk: JsonWebKey;
  ecdhPublicSpkiBase64: string;
  ecdsaPrivateJwk: JsonWebKey;
  ecdsaPublicSpkiBase64: string;
  signedPrekeyId: number;
  signedPrekeySignature: string;
}

export interface PublicKeyBundle {
  userId: string;
  deviceId: string;
  identityPublicKey: string;
  signedPrekeyId: number;
  signedPrekeyPublic: string;
  signedPrekeySignature: string;
}

export interface E2eeEnvelope {
  wrapIv: string;
  wrappedKey: string;
}

export interface E2eeHeader {
  alg: 'ECDH-P256+HKDF-SHA256+AES-256-GCM';
  iv: string;
  ephemeralPublicKey: string;
  envelopes: Record<string, E2eeEnvelope>;
}

const DB_NAME = 'togethr_e2ee_keystore';
const STORE_NAME = 'device_keys';
const memoryFallback = new Map<string, StoredDeviceKeys>();

function getSubtle(): SubtleCrypto {
  if (!globalThis.crypto?.subtle) {
    throw new Error('WebCrypto SubtleCrypto API is required for E2EE');
  }
  return globalThis.crypto.subtle;
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

async function readFromIdb(userId: string): Promise<StoredDeviceKeys | null> {
  if (typeof indexedDB === 'undefined') {
    return memoryFallback.get(userId) ?? null;
  }
  return new Promise((resolve) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE_NAME)) {
        req.result.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      const tx = db.transaction(STORE_NAME, 'readonly');
      const getReq = tx.objectStore(STORE_NAME).get(userId);
      getReq.onsuccess = () => resolve((getReq.result as StoredDeviceKeys | undefined) ?? null);
      getReq.onerror = () => resolve(memoryFallback.get(userId) ?? null);
    };
    req.onerror = () => resolve(memoryFallback.get(userId) ?? null);
  });
}

async function writeToIdb(userId: string, keys: StoredDeviceKeys): Promise<void> {
  memoryFallback.set(userId, keys);
  if (typeof indexedDB === 'undefined') return;
  await new Promise<void>((resolve) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE_NAME)) {
        req.result.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(keys, userId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    };
    req.onerror = () => resolve();
  });
}

export async function ensureLocalDeviceIdentity(userId: string): Promise<{
  stored: StoredDeviceKeys;
  publicBundlePayload: Omit<PublicKeyBundle, 'userId'>;
}> {
  const existing = await readFromIdb(userId);
  if (existing) {
    return {
      stored: existing,
      publicBundlePayload: {
        deviceId: existing.deviceId,
        identityPublicKey: existing.ecdsaPublicSpkiBase64,
        signedPrekeyId: existing.signedPrekeyId,
        signedPrekeyPublic: existing.ecdhPublicSpkiBase64,
        signedPrekeySignature: existing.signedPrekeySignature,
      },
    };
  }

  const subtle = getSubtle();
  const ecdhPair = await subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, [
    'deriveBits',
  ]);
  const ecdsaPair = await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
    'sign',
    'verify',
  ]);

  const ecdhPrivateJwk = await subtle.exportKey('jwk', ecdhPair.privateKey);
  const ecdsaPrivateJwk = await subtle.exportKey('jwk', ecdsaPair.privateKey);
  const ecdhPubRaw = new Uint8Array(await subtle.exportKey('spki', ecdhPair.publicKey));
  const ecdsaPubRaw = new Uint8Array(await subtle.exportKey('spki', ecdsaPair.publicKey));

  const sigBuffer = await subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    ecdsaPair.privateKey,
    toArrayBuffer(ecdhPubRaw),
  );

  const randomDevice = bytesToBase64(globalThis.crypto.getRandomValues(new Uint8Array(12))).replace(
    /[^a-zA-Z0-9]/g,
    '',
  );

  const stored: StoredDeviceKeys = {
    deviceId: `dev_${randomDevice.slice(0, 16)}`,
    ecdhPrivateJwk,
    ecdhPublicSpkiBase64: bytesToBase64(ecdhPubRaw),
    ecdsaPrivateJwk,
    ecdsaPublicSpkiBase64: bytesToBase64(ecdsaPubRaw),
    signedPrekeyId: 1,
    signedPrekeySignature: bytesToBase64(new Uint8Array(sigBuffer)),
  };

  await writeToIdb(userId, stored);

  return {
    stored,
    publicBundlePayload: {
      deviceId: stored.deviceId,
      identityPublicKey: stored.ecdsaPublicSpkiBase64,
      signedPrekeyId: stored.signedPrekeyId,
      signedPrekeyPublic: stored.ecdhPublicSpkiBase64,
      signedPrekeySignature: stored.signedPrekeySignature,
    },
  };
}

async function deriveWrappingKey(
  privateEcdhKey: CryptoKey,
  publicEcdhSpkiBase64: string,
  saltBytes: Uint8Array,
): Promise<CryptoKey> {
  const subtle = getSubtle();
  const remotePubKey = await subtle.importKey(
    'spki',
    toArrayBuffer(base64ToBytes(publicEcdhSpkiBase64)),
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    [],
  );

  const sharedBits = await subtle.deriveBits(
    { name: 'ECDH', public: remotePubKey },
    privateEcdhKey,
    256,
  );

  const hkdfBase = await subtle.importKey('raw', sharedBits, 'HKDF', false, ['deriveKey']);
  return subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: toArrayBuffer(saltBytes),
      info: toArrayBuffer(new TextEncoder().encode('TOGETHR-E2EE-WRAP-v1')),
    },
    hkdfBase,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function verifyPublicKeyBundle(bundle: PublicKeyBundle): Promise<boolean> {
  try {
    const subtle = getSubtle();
    const verifyKey = await subtle.importKey(
      'spki',
      toArrayBuffer(base64ToBytes(bundle.identityPublicKey)),
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify'],
    );
    return subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      verifyKey,
      toArrayBuffer(base64ToBytes(bundle.signedPrekeySignature)),
      toArrayBuffer(base64ToBytes(bundle.signedPrekeyPublic)),
    );
  } catch {
    return false;
  }
}

export async function encryptForRecipients(
  plaintext: string,
  recipients: PublicKeyBundle[],
  conversationId: string,
): Promise<{ ciphertext: string; encryptionHeader: E2eeHeader }> {
  const subtle = getSubtle();
  const cekBytes = globalThis.crypto.getRandomValues(new Uint8Array(32));
  const msgIv = globalThis.crypto.getRandomValues(new Uint8Array(12));

  const cekKey = await subtle.importKey('raw', toArrayBuffer(cekBytes), 'AES-GCM', false, [
    'encrypt',
  ]);
  const aadBytes = new TextEncoder().encode(conversationId);
  const plainBytes = new TextEncoder().encode(plaintext);

  const cipherBuffer = await subtle.encrypt(
    {
      name: 'AES-GCM',
      iv: toArrayBuffer(msgIv),
      additionalData: toArrayBuffer(aadBytes),
    },
    cekKey,
    toArrayBuffer(plainBytes),
  );

  const ephemeralPair = await subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, [
    'deriveBits',
  ]);
  const ephemeralPubSpki = new Uint8Array(
    await subtle.exportKey('spki', ephemeralPair.publicKey),
  );

  const envelopes: Record<string, E2eeEnvelope> = {};
  for (const recipient of recipients) {
    const validSig = await verifyPublicKeyBundle(recipient);
    if (!validSig) {
      throw new Error(`Invalid signed prekey signature for user ${recipient.userId}`);
    }

    const wrapIv = globalThis.crypto.getRandomValues(new Uint8Array(12));
    const wrapKey = await deriveWrappingKey(
      ephemeralPair.privateKey,
      recipient.signedPrekeyPublic,
      msgIv,
    );
    const wrappedBuffer = await subtle.encrypt(
      { name: 'AES-GCM', iv: toArrayBuffer(wrapIv) },
      wrapKey,
      toArrayBuffer(cekBytes),
    );
    envelopes[recipient.userId] = {
      wrapIv: bytesToBase64(wrapIv),
      wrappedKey: bytesToBase64(new Uint8Array(wrappedBuffer)),
    };
  }

  return {
    ciphertext: bytesToBase64(new Uint8Array(cipherBuffer)),
    encryptionHeader: {
      alg: 'ECDH-P256+HKDF-SHA256+AES-256-GCM',
      iv: bytesToBase64(msgIv),
      ephemeralPublicKey: bytesToBase64(ephemeralPubSpki),
      envelopes,
    },
  };
}

export async function decryptFromSender(
  userId: string,
  ciphertext: string,
  header: E2eeHeader,
  conversationId: string,
): Promise<string> {
  const local = await readFromIdb(userId);
  if (!local) {
    throw new Error('Local E2EE device key not found on this browser');
  }
  const envelope = header.envelopes?.[userId];
  if (!envelope) {
    throw new Error('Message was not encrypted for this account');
  }

  const subtle = getSubtle();
  const localPrivateKey = await subtle.importKey(
    'jwk',
    local.ecdhPrivateJwk,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    ['deriveBits'],
  );

  const msgIv = base64ToBytes(header.iv);
  const wrapKey = await deriveWrappingKey(localPrivateKey, header.ephemeralPublicKey, msgIv);
  const rawCek = await subtle.decrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(base64ToBytes(envelope.wrapIv)) },
    wrapKey,
    toArrayBuffer(base64ToBytes(envelope.wrappedKey)),
  );

  const cekKey = await subtle.importKey('raw', rawCek, 'AES-GCM', false, ['decrypt']);
  const decryptedBuffer = await subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: toArrayBuffer(msgIv),
      additionalData: toArrayBuffer(new TextEncoder().encode(conversationId)),
    },
    cekKey,
    toArrayBuffer(base64ToBytes(ciphertext)),
  );

  return new TextDecoder().decode(decryptedBuffer);
}

export async function encryptAttachmentBytes(plainBuffer: ArrayBuffer): Promise<{
  encryptedBlob: Blob;
  fileKeyBase64: string;
  fileIvBase64: string;
}> {
  const subtle = getSubtle();
  const rawKey = globalThis.crypto.getRandomValues(new Uint8Array(32));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const key = await subtle.importKey('raw', toArrayBuffer(rawKey), 'AES-GCM', false, ['encrypt']);
  const cipher = await subtle.encrypt({ name: 'AES-GCM', iv: toArrayBuffer(iv) }, key, plainBuffer);

  return {
    encryptedBlob: new Blob([cipher], { type: 'application/octet-stream' }),
    fileKeyBase64: bytesToBase64(rawKey),
    fileIvBase64: bytesToBase64(iv),
  };
}

export async function decryptAttachmentBytes(
  encryptedBuffer: ArrayBuffer,
  fileKeyBase64: string,
  fileIvBase64: string,
  mimeType: string,
): Promise<string> {
  const subtle = getSubtle();
  const key = await subtle.importKey(
    'raw',
    toArrayBuffer(base64ToBytes(fileKeyBase64)),
    'AES-GCM',
    false,
    ['decrypt'],
  );
  const plain = await subtle.decrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(base64ToBytes(fileIvBase64)) },
    key,
    encryptedBuffer,
  );
  const blob = new Blob([plain], { type: mimeType });
  return URL.createObjectURL(blob);
}
