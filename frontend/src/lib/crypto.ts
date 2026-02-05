// WebCrypto helper utilities for client-side encryption
export async function generateAesKey() {
  return await window.crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );
}

export async function exportKeyToBase64(key: CryptoKey) {
  const raw = await window.crypto.subtle.exportKey('raw', key);
  return arrayBufferToBase64(raw);
}

export async function importKeyFromBase64(b64: string) {
  const raw = base64ToArrayBuffer(b64);
  return await window.crypto.subtle.importKey('raw', raw, 'AES-GCM', true, ['encrypt', 'decrypt']);
}

export async function encryptAesGcm(key: CryptoKey, data: ArrayBuffer) {
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await window.crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, data);
  // WebCrypto returns ciphertext that already includes the tag at the end. We'll split tag (16 bytes).
  const ct = new Uint8Array(ciphertext);
  const tagLength = 16;
  const tag = ct.slice(ct.length - tagLength);
  const cipherWithoutTag = ct.slice(0, ct.length - tagLength);

  return {
    ciphertext: arrayBufferToBase64(cipherWithoutTag.buffer),
    iv: arrayBufferToBase64(iv.buffer),
    tag: arrayBufferToBase64(tag.buffer)
  };
}

export async function decryptAesGcm(key: CryptoKey, ciphertextB64: string, ivB64: string, tagB64: string) {
  const cipherBuf = base64ToArrayBuffer(ciphertextB64);
  const tagBuf = base64ToArrayBuffer(tagB64);
  // concatenate
  const combined = new Uint8Array(cipherBuf.byteLength + tagBuf.byteLength);
  combined.set(new Uint8Array(cipherBuf), 0);
  combined.set(new Uint8Array(tagBuf), cipherBuf.byteLength);

  const iv = base64ToArrayBuffer(ivB64);
  const plain = await window.crypto.subtle.decrypt({ name: 'AES-GCM', iv: new Uint8Array(iv) }, key, combined.buffer);
  return plain;
}

export async function sha256(data: ArrayBuffer) {
  const digest = await window.crypto.subtle.digest('SHA-256', data);
  return arrayBufferToBase64(digest);
}

export async function generateRsaKeypair() {
  const keyPair = await window.crypto.subtle.generateKey(
    { name: 'RSA-OAEP', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true,
    ['encrypt', 'decrypt']
  );
  const pub = await window.crypto.subtle.exportKey('spki', keyPair.publicKey);
  const priv = await window.crypto.subtle.exportKey('pkcs8', keyPair.privateKey);
  return {
    publicKeyPem: spkiToPem(pub),
    privateKeyPem: pkcs8ToPem(priv)
  };
}

export async function generateSigningKeypair() {
  const keyPair = await window.crypto.subtle.generateKey(
    {
      name: 'RSA-PSS',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['sign', 'verify']
  );
  const pub = await window.crypto.subtle.exportKey('spki', keyPair.publicKey);
  const priv = await window.crypto.subtle.exportKey('pkcs8', keyPair.privateKey);
  return {
    publicKeyPem: spkiToPem(pub),
    privateKeyPem: pkcs8ToPem(priv)
  };
}

export async function signData(privateKeyPem: string, data: ArrayBuffer) {
  const privateKey = await importPrivateKey(privateKeyPem, 'RSA-PSS', ['sign']);
  const signature = await window.crypto.subtle.sign(
    {
      name: 'RSA-PSS',
      saltLength: 32,
    },
    privateKey,
    data
  );
  return arrayBufferToBase64(signature);
}

export async function verifyDataSignature(publicKeyPem: string, signatureB64: string, data: ArrayBuffer) {
  const publicKey = await importPublicKey(publicKeyPem, 'RSA-PSS', ['verify']);
  const signature = base64ToArrayBuffer(signatureB64);
  return await window.crypto.subtle.verify(
    {
      name: 'RSA-PSS',
      saltLength: 32,
    },
    publicKey,
    signature,
    data
  );
}

export async function importPublicKey(pem: string, algorithm: string = 'RSA-OAEP', usages: KeyUsage[] = ['encrypt']) {
  const b64 = pem.replace(/-----BEGIN PUBLIC KEY-----|-----END PUBLIC KEY-----|\n/g, '');
  const buffer = base64ToArrayBuffer(b64);
  return await window.crypto.subtle.importKey(
    'spki',
    buffer,
    { name: algorithm, hash: 'SHA-256' },
    true,
    usages
  );
}

async function importPrivateKey(pem: string, algorithm: string, usages: KeyUsage[]) {
  const b64 = pem.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\n/g, '');
  const buffer = base64ToArrayBuffer(b64);
  return await window.crypto.subtle.importKey(
    'pkcs8',
    buffer,
    { name: algorithm, hash: 'SHA-256' },
    true,
    usages
  );
}

export async function rsaEncrypt(publicKeyPem: string, data: ArrayBuffer) {
  const publicKey = await importPublicKey(publicKeyPem, 'RSA-OAEP', ['encrypt']);
  return await window.crypto.subtle.encrypt({ name: 'RSA-OAEP' }, publicKey, data);
}

export async function rsaDecrypt(privateKeyPem: string, ciphertext: ArrayBuffer) {
  const privateKey = await importPrivateKey(privateKeyPem, 'RSA-OAEP', ['decrypt']);
  return await window.crypto.subtle.decrypt({ name: 'RSA-OAEP' }, privateKey, ciphertext);
}

function arrayBufferToBase64(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

function base64ToArrayBuffer(b64: string) {
  const binary = atob(b64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

function spkiToPem(spki: ArrayBuffer) {
  const b64 = arrayBufferToBase64(spki);
  const chunk = b64.match(/.{1,64}/g)?.join('\n') ?? b64;
  return `-----BEGIN PUBLIC KEY-----\n${chunk}\n-----END PUBLIC KEY-----`;
}

function pkcs8ToPem(pkcs8: ArrayBuffer) {
  const b64 = arrayBufferToBase64(pkcs8);
  const chunk = b64.match(/.{1,64}/g)?.join('\n') ?? b64;
  return `-----BEGIN PRIVATE KEY-----\n${chunk}\n-----END PRIVATE KEY-----`;
}

export async function computeMerkleRoot(chunkHashes: string[]): Promise<string> {
  if (chunkHashes.length === 0) return '';
  if (chunkHashes.length === 1) return chunkHashes[0];

  const nextLevel: string[] = [];
  const encoder = new TextEncoder();

  for (let i = 0; i < chunkHashes.length; i += 2) {
    const left = chunkHashes[i];
    const right = i + 1 < chunkHashes.length ? chunkHashes[i + 1] : left;

    const combined = encoder.encode(left + right);
    const hashBuffer = await window.crypto.subtle.digest('SHA-256', combined);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    nextLevel.push(hashArray.map((b) => b.toString(16).padStart(2, '0')).join(''));
  }

  return await computeMerkleRoot(nextLevel);
}

export async function getMerkleProof(chunkHashes: string[], index: number): Promise<any[]> {
  if (chunkHashes.length <= 1) return [];

  const nextLevel: string[] = [];
  const proof: any[] = [];
  const encoder = new TextEncoder();

  const siblingIndex = index % 2 === 0 ? index + 1 : index - 1;
  if (siblingIndex < chunkHashes.length) {
    proof.push({
      position: index % 2 !== 0 ? 'left' : 'right',
      hash: chunkHashes[siblingIndex]
    });
  } else {
    proof.push({
      position: 'right',
      hash: chunkHashes[index]
    });
  }

  for (let i = 0; i < chunkHashes.length; i += 2) {
    const left = chunkHashes[i];
    const right = i + 1 < chunkHashes.length ? chunkHashes[i + 1] : left;
    const combined = encoder.encode(left + right);
    const hashBuffer = await window.crypto.subtle.digest('SHA-256', combined);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    nextLevel.push(hashArray.map((b) => b.toString(16).padStart(2, '0')).join(''));
  }

  const subProof = await getMerkleProof(nextLevel, Math.floor(index / 2));
  return [...proof, ...subProof];
}

export async function verifyMerkleProof(leafHash: string, proof: any[], root: string): Promise<boolean> {
  let currentHash = leafHash;
  const encoder = new TextEncoder();

  for (const p of proof) {
    const siblingHash = p.hash;
    const combined = p.position === 'left' ? encoder.encode(siblingHash + currentHash) : encoder.encode(currentHash + siblingHash);
    const hashBuffer = await window.crypto.subtle.digest('SHA-256', combined);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    currentHash = hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  return currentHash === root;
}

export function arrayBufferToHex(buffer: ArrayBuffer) {
  return Array.from(new Uint8Array(buffer)).map(b => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Generates a random 16-byte salt for a new user.
 */
export function generateSalt(): string {
  const salt = window.crypto.getRandomValues(new Uint8Array(16));
  return arrayBufferToBase64(salt.buffer);
}

/**
 * Derives a deterministic Master Key from a password and salt.
 * This key can then be used to encrypt the user's RSA Private Key.
 */
export async function deriveKeyFromPassword(password: string, saltB64: string): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const passwordBuffer = encoder.encode(password);
  const saltBuffer = base64ToArrayBuffer(saltB64);

  // 1. Import the raw password as a "Key Material"
  const baseKey = await window.crypto.subtle.importKey(
    'raw',
    passwordBuffer,
    'PBKDF2',
    false,
    ['deriveKey']
  );

  // 2. Derive the actual AES-GCM key using PBKDF2
  return await window.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBuffer,
      iterations: 100000, // High iteration count makes brute-forcing harder
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    true, // Allow this key to be exported if needed
    ['encrypt', 'decrypt']
  );
}

