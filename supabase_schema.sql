-- Database Schema for Secure File-Sharing Platform

-- 0. User Profile Extensions for Zero-Knowledge Architecture
-- These columns store the salt and encrypted private key for each user
ALTER TABLE auth.users ADD COLUMN IF NOT EXISTS master_salt TEXT;
ALTER TABLE auth.users ADD COLUMN IF NOT EXISTS encrypted_private_key TEXT;

-- 1. Files table
CREATE TABLE files (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    uploader_id UUID REFERENCES auth.users(id),
    name TEXT NOT NULL,
    ciphertext_url TEXT NOT NULL,
    iv TEXT NOT NULL,
    tag TEXT NOT NULL,
    sha256_hash TEXT NOT NULL,
    merkle_root TEXT NOT NULL,
    encrypted_key TEXT, -- RSA encrypted key for the uploader
    size INTEGER NOT NULL,
    mime_type TEXT,
    chunk_size_bytes INTEGER DEFAULT 1048576, -- 1MB chunks for Merkle tree verification
    created_at TIMESTAMPTZ DEFAULT now()
);

-- 2. File Shares table (RBAC/ABAC)
CREATE TABLE file_shares (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    file_id UUID REFERENCES files(id) ON DELETE CASCADE,
    owner_id UUID REFERENCES auth.users(id),
    shared_with_id UUID REFERENCES auth.users(id),
    encrypted_key TEXT, -- RSA encrypted key for the recipient
    permissions TEXT DEFAULT 'read', -- 'read', 'write'
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- 3. Access Logs (for audit trail and anomaly detection)
CREATE TABLE access_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    file_id UUID REFERENCES files(id) ON DELETE SET NULL,
    user_id UUID REFERENCES auth.users(id),
    action TEXT NOT NULL, -- 'upload', 'download', 'share', 'delete'
    ip_address INET,
    user_agent TEXT,
    status TEXT, -- 'success', 'denied'
    timestamp TIMESTAMPTZ DEFAULT now(),
    hour_of_day INTEGER, -- Extracted hour (0-23) for ML anomaly detection
    ip_integer BIGINT -- Numeric representation of IP for faster ML indexing
);

-- 4. RLS Policies (Row Level Security)
ALTER TABLE files ENABLE ROW LEVEL SECURITY;
ALTER TABLE file_shares ENABLE ROW LEVEL SECURITY;
ALTER TABLE access_logs ENABLE ROW LEVEL SECURITY;

-- File access: only uploader or someone with a share
CREATE POLICY "Files are visible by owner" ON files
    FOR SELECT USING (auth.uid() = uploader_id);

CREATE POLICY "Files are visible by shared users" ON files
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM file_shares 
            WHERE file_id = files.id AND shared_with_id = auth.uid()
        )
    );

-- Shared entries access
CREATE POLICY "Shares visible by owner" ON file_shares
    FOR SELECT USING (auth.uid() = owner_id);

CREATE POLICY "Shares visible by recipient" ON file_shares
    FOR SELECT USING (auth.uid() = shared_with_id);

-- Access logs access (only for admins or owners? for now let owners see their file logs)
CREATE POLICY "Owners can see their file logs" ON access_logs
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM files 
            WHERE files.id = access_logs.file_id AND files.uploader_id = auth.uid()
        )
    );
