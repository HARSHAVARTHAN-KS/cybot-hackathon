# Changelog

## [2026-02-04]

### Added
- Created `CHANGELOG.md` to track project progress.
- Initialized local git repository.
- Added Merkle Tree algorithm (Root, Proof, Verification) to backend and frontend.
- Added Digital Signature (RSA-PSS) signing and verification to backend and frontend.
- Added RSA-OAEP encryption/decryption to frontend.
- Added **PBKDF2HMAC password hashing** (100,000 iterations, SHA256) for secure password storage in backend.
- Added **client-side PBKDF2 key derivation** in frontend for encrypting user RSA private keys with passwords.
- Created `shared/crypto-utils.ts` (shared) and `frontend/src/lib/crypto.ts` (Next.js specific) with WebCrypto implementations.
- Integrated `scikit-learn` and `pandas` for anomaly detection.
- Added Isolation Forest anomaly detection endpoint to backend.
- Reorganized project structure: moved Next.js application files to the `frontend/` directory.
- Created `supabase_schema.sql` with RLS policies and audit logs.
- Enhanced `supabase_schema.sql` with ML-ready columns (`hour_of_day`, `ip_integer` in `access_logs`) and Merkle tree support (`chunk_size_bytes` in `files`).
- Added user profile extensions (`master_salt`, `encrypted_private_key`) to `auth.users` for zero-knowledge architecture.
- Created `frontend/src/lib/supabaseClient.ts` for Supabase integration.
- Created `frontend/src/lib/auth.ts` with zero-knowledge signup/signin logic.
- Created `frontend/src/context/CryptoContext.tsx` for secure in-memory state management of user and private keys.
- Implemented **E2E encrypted file upload** in `frontend/src/app/upload/page.tsx` with AES-256-GCM, RSA key wrapping, SHA-256 hashing, and Supabase storage.
- Created `ZERO_KNOWLEDGE_AUTH.md` comprehensive documentation for authentication flows.
- Created `OVERVIEW.md` with project architecture and security details.
