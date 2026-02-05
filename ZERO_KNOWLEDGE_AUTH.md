# Zero-Knowledge Authentication Flow

This document describes the complete zero-knowledge authentication architecture for the Secure File-Sharing Platform.

## 🔐 Architecture Overview

The platform implements a **zero-knowledge architecture** where:
- User passwords **never** leave the browser in plaintext
- RSA private keys are **encrypted** with password-derived keys before storage
- The server **cannot** decrypt user private keys without the user's password
- End-to-end encryption is maintained throughout the file-sharing process

---

## 🏗️ User Registration Flow

### Step-by-Step Process

```typescript
1. User enters email and password in the registration form
2. Generate unique salt: const salt = generateSalt() // 16 random bytes
3. Derive master key: const masterKey = await deriveKeyFromPassword(password, salt)
   - Uses PBKDF2 with 100,000 iterations
   - Produces AES-256-GCM key
4. Generate RSA keypair: const {publicKeyPem, privateKeyPem} = await generateRsaKeypair()
   - 2048-bit RSA-OAEP keypair
   - Public key: for receiving encrypted file keys
   - Private key: for decrypting file keys
5. Encrypt private key: const encrypted = await encryptAesGcm(masterKey, privateKeyPem)
   - Returns: {ciphertext, iv, tag}
6. Store in Supabase user_metadata:
   - master_salt (base64-encoded)
   - public_key (PEM format, can be public)
   - enc_priv_key (encrypted private key ciphertext)
   - enc_priv_iv (initialization vector)
   - enc_priv_tag (authentication tag)
7. Supabase creates user account with hashed password
```

### Implementation

See `frontend/src/lib/auth.ts`:
```typescript
export async function handleSignUp(email: string, pass: string)
```

### Data Flow Diagram

```
User Password → PBKDF2 (100k iterations) → Master Key (AES-256)
                                              ↓
RSA Private Key → AES-GCM Encryption ← Master Key
                                              ↓
                  Encrypted Bundle → Supabase user_metadata
                  (ciphertext + iv + tag)
```

---

## 🔓 User Login Flow

### Step-by-Step Process

```typescript
1. User enters email and password in the login form
2. Supabase authenticates user with email/password
3. Fetch user_metadata from Supabase:
   - master_salt
   - enc_priv_key
   - enc_priv_iv
   - enc_priv_tag
4. Re-derive master key: const masterKey = await deriveKeyFromPassword(password, master_salt)
   - Uses the same salt stored during registration
   - Produces the same AES-256 key if password is correct
5. Decrypt private key: const privateKey = await decryptAesGcm(masterKey, enc_priv_key, enc_priv_iv, enc_priv_tag)
   - If password is wrong, decryption fails
   - If successful, user has access to their RSA private key
6. Store decrypted private key in secure in-memory state:
   - React Context / Zustand / Redux
   - ⚠️ NEVER in localStorage (security risk)
7. User can now decrypt file keys shared with them
```

### Implementation

See `frontend/src/lib/auth.ts`:
```typescript
export async function handleSignIn(email: string, pass: string)
```

### Data Flow Diagram

```
User Password → PBKDF2 (100k iterations) → Master Key (AES-256)
                                              ↓
Encrypted Bundle → AES-GCM Decryption ← Master Key
(from Supabase)                             ↓
                            RSA Private Key (in memory)
                                              ↓
                            Used to decrypt file keys
```

---

## 🔐 Security Properties

### ✅ What the Server Knows
- User's email
- Hashed password (Supabase Auth)
- User's **public** RSA key (can be shared with anyone)
- **Encrypted** private key (cannot decrypt without password)
- Salt (public information, useless without password)

### ❌ What the Server Does NOT Know
- User's plaintext password (only hash)
- User's RSA private key (encrypted)
- File encryption keys (encrypted with RSA public keys)
- File contents (encrypted client-side)

### 🛡️ Attack Resistance

| Attack Type | Protection |
|-------------|-----------|
| **Server Breach** | Private keys remain encrypted, useless without passwords |
| **Database Leak** | Encrypted private keys and salts leaked, but cannot be decrypted |
| **Rainbow Tables** | Per-user unique salts prevent pre-computed attacks |
| **Brute Force** | 100,000 PBKDF2 iterations make each guess computationally expensive |
| **Man-in-the-Middle** | HTTPS + client-side encryption prevents interception |
| **Insider Threat** | Even server admins cannot access user files or keys |

---

## 📂 File Sharing Flow (E2EE)

### Sharing a File with Another User

```typescript
1. Uploader encrypts file with random AES-256 key (fileKey)
2. Uploader encrypts fileKey with recipient's public RSA key
3. Encrypted fileKey stored in database for recipient
4. When recipient logs in:
   - Fetches encrypted fileKey
   - Decrypts with their RSA private key (unlocked with password)
   - Decrypts file with recovered fileKey
```

### Zero-Knowledge Property
- Server sees encrypted file (ciphertext)
- Server sees encrypted file key (RSA-encrypted)
- Server **cannot** decrypt file or file key
- Only the uploader and authorized recipients can decrypt

---

## 🔧 Implementation Files

| File | Purpose |
|------|---------|
| `frontend/src/lib/crypto.ts` | Cryptographic primitives (PBKDF2, AES-GCM, RSA, Merkle) |
| `frontend/src/lib/supabaseClient.ts` | Supabase client configuration |
| `frontend/src/lib/auth.ts` | Authentication logic (signup, signin, signout) |
| `backend/main.py` | Backend cryptography service (Python FastAPI) |
| `supabase_schema.sql` | Database schema with user metadata columns |

---

## ⚠️ Security Best Practices

### Do's ✅
- ✅ Store private keys in React Context / Zustand (in-memory)
- ✅ Clear keys from memory on logout
- ✅ Use HTTPS for all communications
- ✅ Validate user input (email, password strength)
- ✅ Implement rate limiting on login attempts
- ✅ Use Content Security Policy (CSP) headers

### Don'ts ❌
- ❌ Store private keys in localStorage
- ❌ Store private keys in sessionStorage
- ❌ Log private keys to console (except for debugging)
- ❌ Send private keys to the server
- ❌ Reduce PBKDF2 iterations (security tradeoff)
- ❌ Reuse salts across users

---

## 🚀 Next Steps

1. **Implement UI Components:**
   - Registration form (`/signup`)
   - Login form (`/login`)
   - User context provider for in-memory key storage

2. **Add File Upload/Download:**
   - Integrate with E2EE file encryption
   - Use RSA key sharing for multi-user access

3. **Implement Key Management:**
   - Password reset flow (requires re-encryption of private key)
   - Key rotation support

4. **Testing:**
   - Unit tests for crypto functions
   - Integration tests for auth flow
   - E2E tests for file sharing

---

## 📚 References

- [PBKDF2 Specification](https://datatracker.ietf.org/doc/html/rfc2898)
- [AES-GCM Mode](https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-38d.pdf)
- [Web Crypto API](https://www.w3.org/TR/WebCryptoAPI/)
- [Supabase Auth](https://supabase.com/docs/guides/auth)
- [Zero-Knowledge Architecture](https://en.wikipedia.org/wiki/Zero-knowledge_proof)
