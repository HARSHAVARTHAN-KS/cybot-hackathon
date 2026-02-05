"use client";
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useCrypto } from '@/context/CryptoContext';
import { supabase } from '@/lib/supabaseClient';
import { decryptFile } from '@/lib/cryptoUtils';

interface FileMetadata {
    id: string;
    name: string;
    size: number;
    mime_type: string;
    ciphertext_url: string;
    iv: string;
    tag: string;
    encrypted_key: string;
    sha256_hash: string;
    merkle_root: string;
    created_at: string;
}

export default function FilesPage() {
    const router = useRouter();
    const { user, privateKey } = useCrypto();
    const [files, setFiles] = useState<FileMetadata[]>([]);
    const [loading, setLoading] = useState(true);
    const [downloading, setDownloading] = useState<string | null>(null);
    const [error, setError] = useState('');

    useEffect(() => {
        if (!user) {
            router.push('/login');
            return;
        }
        fetchFiles();
    }, [user, router]);

    const fetchFiles = async () => {
        try {
            const { data, error } = await supabase
                .from('files')
                .select('*')
                .order('created_at', { ascending: false });

            if (error) throw error;
            setFiles(data || []);
        } catch (err: any) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    const handleDownload = async (file: FileMetadata) => {
        if (!privateKey) {
            setError('Private key not available. Please log in again.');
            return;
        }

        setDownloading(file.id);
        setError('');

        try {
            // 1. Download encrypted file from storage
            const { data: blob, error: downloadError } = await supabase.storage
                .from('encrypted-files')
                .download(file.ciphertext_url);

            if (downloadError) throw downloadError;
            if (!blob) throw new Error('Failed to download file');

            // 2. Decrypt the file using our private key and file metadata
            const decryptedBlob = await decryptFile(
                blob,
                file.encrypted_key,
                file.iv,
                file.tag,
                privateKey
            );

            // 3. Trigger browser download
            const url = URL.createObjectURL(decryptedBlob);
            const a = document.createElement('a');
            a.href = url;
            a.download = file.name;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        } catch (err: any) {
            setError(`Failed to download ${file.name}: ${err.message}`);
        } finally {
            setDownloading(null);
        }
    };

    const formatFileSize = (bytes: number) => {
        if (bytes < 1024) return bytes + ' B';
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(2) + ' KB';
        return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
    };

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-gradient-to-br from-slate-950 via-blue-950 to-slate-950 flex items-center justify-center">
                <div className="text-center">
                    <div className="inline-block animate-spin rounded-full h-12 w-12 border-4 border-blue-500 border-t-transparent"></div>
                    <p className="mt-4 text-slate-400">Loading your files...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-950 via-blue-950 to-slate-950 p-8">
            <div className="max-w-6xl mx-auto">
                {/* Header */}
                <div className="mb-8">
                    <div className="flex items-center justify-between mb-6">
                        <div>
                            <h1 className="text-3xl font-bold text-white mb-2">My Files</h1>
                            <p className="text-slate-400">Download and decrypt your secure files</p>
                        </div>
                        <button
                            onClick={() => router.push('/upload')}
                            className="px-6 py-3 bg-gradient-to-r from-blue-600 to-blue-500 text-white rounded-lg font-medium hover:from-blue-500 hover:to-blue-400 transition shadow-lg shadow-blue-500/30"
                        >
                            Upload New File
                        </button>
                    </div>

                    {error && (
                        <div className="p-4 bg-red-900/20 border border-red-800 rounded-lg mb-6">
                            <p className="text-sm text-red-400">{error}</p>
                        </div>
                    )}
                </div>

                {/* Files List */}
                {files.length === 0 ? (
                    <div className="text-center py-16">
                        <div className="inline-flex items-center justify-center w-20 h-20 bg-slate-800/50 rounded-full mb-4">
                            <svg className="w-10 h-10 text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                            </svg>
                        </div>
                        <h3 className="text-xl font-medium text-slate-300 mb-2">No files yet</h3>
                        <p className="text-slate-500 mb-6">Upload your first encrypted file to get started</p>
                        <button
                            onClick={() => router.push('/upload')}
                            className="px-6 py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-500 transition"
                        >
                            Upload File
                        </button>
                    </div>
                ) : (
                    <div className="grid gap-4">
                        {files.map((file) => (
                            <div
                                key={file.id}
                                className="bg-slate-900/50 backdrop-blur border border-slate-800 rounded-xl p-6 hover:border-slate-700 transition"
                            >
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center space-x-4 flex-1">
                                        {/* File Icon */}
                                        <div className="flex-shrink-0 w-12 h-12 bg-blue-500/20 rounded-lg flex items-center justify-center">
                                            <svg className="w-6 h-6 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                            </svg>
                                        </div>

                                        {/* File Info */}
                                        <div className="flex-1 min-w-0">
                                            <h3 className="text-white font-medium truncate">{file.name}</h3>
                                            <div className="flex items-center space-x-4 mt-1 text-sm text-slate-400">
                                                <span>{formatFileSize(file.size)}</span>
                                                <span>•</span>
                                                <span>{formatDate(file.created_at)}</span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Download Button */}
                                    <button
                                        onClick={() => handleDownload(file)}
                                        disabled={downloading === file.id}
                                        className="ml-4 px-6 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition flex items-center space-x-2"
                                    >
                                        {downloading === file.id ? (
                                            <>
                                                <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                                </svg>
                                                <span>Decrypting...</span>
                                            </>
                                        ) : (
                                            <>
                                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                                                </svg>
                                                <span>Download</span>
                                            </>
                                        )}
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
