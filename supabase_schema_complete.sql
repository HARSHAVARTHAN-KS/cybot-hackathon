-- Complete Database Schema for Secure File-Sharing Platform
-- Run this entire script in Supabase SQL Editor

-- ========================================
-- PART 1: DATABASE TABLES
-- ========================================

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
    encrypted_key TEXT,
    size INTEGER NOT NULL,
    mime_type TEXT,
    chunk_size_bytes INTEGER DEFAULT 1048576,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- 2. File Shares table
CREATE TABLE IF NOT EXISTS public.file_shares (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    file_id UUID REFERENCES public.files(id) ON DELETE CASCADE,
    owner_id UUID REFERENCES auth.users(id),
    shared_with_id UUID REFERENCES auth.users(id),
    encrypted_key TEXT,
    permissions TEXT DEFAULT 'read',
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- 3. Access Logs
CREATE TABLE IF NOT EXISTS public.access_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    file_id UUID REFERENCES public.files(id) ON DELETE SET NULL,
    user_id UUID REFERENCES auth.users(id),
    action TEXT NOT NULL,
    ip_address INET,
    user_agent TEXT,
    status TEXT,
    timestamp TIMESTAMPTZ DEFAULT now(),
    hour_of_day INTEGER,
    ip_integer BIGINT
);

-- ========================================
-- PART 2: ROW LEVEL SECURITY (RLS)
-- ========================================

-- Enable RLS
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

-- Create database table policies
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

CREATE POLICY "Shares visible by owner" ON public.file_shares
    FOR SELECT USING (auth.uid() = owner_id);

CREATE POLICY "Shares visible by recipient" ON public.file_shares
    FOR SELECT USING (auth.uid() = shared_with_id);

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

-- ========================================
-- PART 3: STORAGE BUCKET POLICIES
-- ========================================

-- Drop ALL existing storage policies (including UI-created ones)
DROP POLICY IF EXISTS "Allow authenticated uploads" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can read" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can update" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can delete" ON storage.objects;
DROP POLICY IF EXISTS "authenticated_file_access" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated uploads 14ku4a6_0" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated uploads 14ku4a6_2" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated uploads 14ku4a6_3" ON storage.objects;

-- Create storage policies for encrypted-files bucket with unique names
CREATE POLICY "encrypted_files_insert_policy"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'encrypted-files');

CREATE POLICY "encrypted_files_select_policy"
ON storage.objects
FOR SELECT
TO authenticated
USING (bucket_id = 'encrypted-files');

CREATE POLICY "encrypted_files_update_policy"
ON storage.objects
FOR UPDATE
TO authenticated
USING (bucket_id = 'encrypted-files');

CREATE POLICY "encrypted_files_delete_policy"
ON storage.objects
FOR DELETE
TO authenticated
USING (bucket_id = 'encrypted-files');
