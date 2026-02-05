/**
 * Shared Cryptographic Utilities using WebCrypto API
 */

export const generateSymmetricKey = async (): Promise<CryptoKey> => {
    return await window.crypto.subtle.generateKey(
        {
            name: 'AES-GCM',
            length: 256,
        },
        true,
        ['encrypt', 'decrypt']
    );
};

export const exportKey = async (key: CryptoKey): Promise<string> => {
    const exported = await window.crypto.subtle.exportKey('raw', key);
    return btoa(String.fromCharCode(...new Uint8Array(exported)));
};

export const importKey = async (keyB64: string): Promise<CryptoKey> => {
    const keyBuffer = Uint8Array.from(atob(keyB64), (c) => c.charCodeAt(0));
    return await window.crypto.subtle.importKey(
        'raw',
        keyBuffer,
        'AES-GCM',
        true,
        ['encrypt', 'decrypt']
    );
};

export const encryptFile = async (data: ArrayBuffer, key: CryptoKey): Promise<{ ciphertext: ArrayBuffer; iv: Uint8Array }> => {
    const iv = window.crypto.getRandomValues(new Uint8Array(12));
    const ciphertext = await window.crypto.subtle.encrypt(
        {
            name: 'AES-GCM',
            iv: iv,
        },
        key,
        data
    );
    return { ciphertext, iv };
};

export const decryptFile = async (ciphertext: ArrayBuffer, key: CryptoKey, iv: Uint8Array): Promise<ArrayBuffer> => {
    return await window.crypto.subtle.decrypt(
        {
            name: 'AES-GCM',
            iv: iv,
        },
        key,
        ciphertext
    );
};

export const computeHash = async (data: ArrayBuffer): Promise<string> => {
    const hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
};

/**
 * Merkle Tree Root computation in the client
 */
export const computeMerkleRoot = async (hashes: string[]): Promise<string> => {
    if (hashes.length === 0) return '';
    if (hashes.length === 1) return hashes[0];

    const nextLevel: string[] = [];
    const encoder = new TextEncoder();

    for (let i = 0; i < hashes.length; i += 2) {
        const left = hashes[i];
        const right = i + 1 < hashes.length ? hashes[i + 1] : left;

        const combined = encoder.encode(left + right);
        const hashBuffer = await window.crypto.subtle.digest('SHA-256', combined);
        const hashArray = Array.from(new Uint8Array(hashBuffer));
        nextLevel.push(hashArray.map((b) => b.toString(16).padStart(2, '0')).join(''));
    }

    return computeMerkleRoot(nextLevel);
};
