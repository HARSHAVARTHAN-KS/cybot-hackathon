-- Database Schema for Secure File-Sharing Platform
-- Run this entire script in Supabase SQL Editor

-- 0. User Profile Extensions for Zero-Knowledge Architecture
-- Note: auth.users is managed by Supabase, we'll add columns via raw_user_meta_data instead
-- These will be stored in user_metadata during signup

-- 1. Files table
CREATE TABLE IF NOT EXISTS public.files (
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
CREATE TABLE IF NOT EXISTS public.file_shares (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    file_id UUID REFERENCES public.files(id) ON DELETE CASCADE,
    owner_id UUID REFERENCES auth.users(id),
    shared_with_id UUID REFERENCES auth.users(id),
    encrypted_key TEXT, -- RSA encrypted key for the recipient
    permissions TEXT DEFAULT 'read', -- 'read', 'write'
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- 3. Access Logs (for audit trail and anomaly detection)
CREATE TABLE IF NOT EXISTS public.access_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    file_id UUID REFERENCES public.files(id) ON DELETE SET NULL,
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
ALTER TABLE public.files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.file_shares ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.access_logs ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Files are visible by owner" ON public.files;
DROP POLICY IF EXISTS "Files are visible by shared users" ON public.files;
DROP POLICY IF EXISTS "Users can upload their own files" ON public.files;
DROP POLICY IF EXISTS "Shares visible by owner" ON public.file_shares;
DROP POLICY IF EXISTS "Shares visible by recipient" ON public.file_shares;
DROP POLICY IF EXISTS "Owners can see their file logs" ON public.access_logs;

-- File access: only uploader or someone with a share
CREATE POLICY "Files are visible by owner" ON public.files
    FOR SELECT USING (auth.uid() = uploader_id);

CREATE POLICY "Files are visible by shared users" ON public.files
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.file_shares 
            WHERE file_id = files.id AND shared_with_id = auth.uid()
        )
    );

CREATE POLICY "Users can upload their own files" ON public.files
    FOR INSERT WITH CHECK (auth.uid() = uploader_id);

-- Shared entries access
CREATE POLICY "Shares visible by owner" ON public.file_shares
    FOR SELECT USING (auth.uid() = owner_id);

CREATE POLICY "Shares visible by recipient" ON public.file_shares
    FOR SELECT USING (auth.uid() = shared_with_id);

-- Access logs access (only for admins or owners)
CREATE POLICY "Owners can see their file logs" ON public.access_logs
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.files 
            WHERE files.id = access_logs.file_id AND files.uploader_id = auth.uid()
        )
    );

-- Grant permissions
GRANT ALL ON public.files TO authenticated;
GRANT ALL ON public.file_shares TO authenticated;
GRANT ALL ON public.access_logs TO authenticated;
