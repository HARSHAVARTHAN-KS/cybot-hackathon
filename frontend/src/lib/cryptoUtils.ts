// WebCrypto helper utilities for file encryption/decryption
import { rsaDecrypt, decryptAesGcm } from './crypto';

function base64ToArrayBuffer(b64: string) {
    const binary = atob(b64);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i);
    return bytes.buffer;
}

function arrayBufferToBase64(buffer: ArrayBuffer) {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary);
}

/**
 * Decrypts an encrypted file blob using the user's private key and file metadata.
 * @param encryptedBlob - The encrypted file blob from storage
 * @param encryptedKeyB64 - Base64-encoded encrypted symmetric key
 * @param ivB64 - Base64-encoded IV
 * @param tagB64 - Base64-encoded authentication tag
 * @param privateKeyPem - User's RSA private key in PEM format
 * @returns Decrypted file as a Blob
 */
export async function decryptFile(
    encryptedBlob: Blob,
    encryptedKeyB64: string,
    ivB64: string,
    tagB64: string,
    privateKeyPem: string
): Promise<Blob> {
    // 1. Decrypt the symmetric key using RSA private key
    const encryptedKeyBuffer = base64ToArrayBuffer(encryptedKeyB64);
    const keyBuffer = await rsaDecrypt(privateKeyPem, encryptedKeyBuffer);

    // 2. Import the decrypted symmetric key
    const aesKey = await window.crypto.subtle.importKey(
        'raw',
        keyBuffer,
        'AES-GCM',
        true,
        ['decrypt']
    );

    // 3. Read the encrypted blob as ArrayBuffer
    const encryptedData = await encryptedBlob.arrayBuffer();

    // 4. Decrypt the file data
    const ciphertext = arrayBufferToBase64(encryptedData);
    const decryptedData = await decryptAesGcm(aesKey, ciphertext, ivB64, tagB64);

    // 5. Return as a Blob
    return new Blob([decryptedData]);
}
