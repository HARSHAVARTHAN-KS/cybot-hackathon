# TODO List for Secure File-Sharing Platform Prototype

## 1. Set up project structure
- [x] Create directories: frontend/, backend/, shared/
- [x] Initialize git repository

## 2. Set up backend algorithms and services
- [x] Create Python FastAPI service for crypto processing (AES-256-GCM, SHA256, Merkle trees, digital signatures)
- [x] Implement client-side encryption utilities (WebCrypto in frontend)
- [x] Set up Supabase project (auth, DB schema for users, files, shares, access_logs)
- [x] Install dependencies (Python: fastapi, uvicorn, cryptography)

## 3. Initialize frontend
- [x] Create Next.js app
- [x] Integrate WebCrypto for client-side encryption
- [x] Build basic UI components for login, upload, share

## 4. Implement core features
- [x] User authentication via Supabase (Login/Signup pages created)
- [x] File upload/download with E2E encryption (Upload, Files pages created)
- [x] File sharing interface (Share page created)
- [x] RBAC/ABAC policies in Supabase RLS (Storage and DB policies configured)
- [x] Integrity verification (SHA256 hashes, Merkle trees implemented)

## 5. Add advanced features
- [ ] Audit trail (simplified logging, placeholder for blockchain)
- [ ] Basic anomaly detection (Python ML service with Isolation Forest)
- [ ] File expiry and key revocation

## 6. Test and deploy locally
- [ ] Run frontend and backend locally
- [ ] Test encryption, access controls, integrity
- [ ] Basic end-to-end testing
