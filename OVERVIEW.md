# Project Overview: Secure File-Sharing Platform

## Introduction
This platform is a high-security file-sharing solution designed for remote teams. It emphasizes end-to-end encryption (E2EE), integrity verification, and advanced threat detection.

## Architecture
The system consists of three main components:
1.  **Frontend (Next.js)**: Client-side application where encryption and hashing occur. No unencrypted files or keys ever leave the user's browser.
2.  **Backend (FastAPI)**: Python-based service for processing cryptographic proofs, managing digital signatures (when needed on server-side), and providing anomaly detection.
3.  **Database (Supabase)**: Handles user authentication, file metadata storage, and provides Row-Level Security (RLS) for access control.

## Security Algorithms

### 1. Confidentiality
- **AES-256-GCM**: Used for symmetric encryption of files. Each file gets a unique random symmetric key.
- **RSA-OAEP (2048-bit)**: Used for secure key sharing. Symmetric keys are encrypted with the recipient's public RSA key.

### 2. Integrity & Authenticity
- **SHA-256**: Used for hashing file content and generating unique identifiers for file chunks.
- **Merkle Trees**: Used for verifying the integrity of large files efficiently. Files are split into chunks, and a Merkle root is computed. The root is signed, and chunks can be verified individually.
- **RSA-PSS**: Digital signatures used to verify the authenticity of files and audit logs.

### 3. Threat Detection
- **Isolation Forest (ML)**: Anomaly detection algorithm that monitors access logs to identify suspicious behavior (e.g., unusual login times, high volume of downloads from unusual IPs).

### 4. Storage & Access Control
- **End-to-End Encryption**: The server never sees the raw content or the symmetric keys.
- **RLS (Row-Level Security)**: Database-level policies ensure that only authorized users can access specific file metadata and shares.

## Current Progress
- [x] Core Cryptographic Backend API
- [x] Client-side Cryptography (WebCrypto)
- [x] Database Schema and RLS Policies
- [x] Anomaly Detection Initial Implementation
- [ ] User Authentication & Onboarding
- [ ] File Upload/Download E2E Integration
- [ ] Merkle-based Integrity Checks in UI
