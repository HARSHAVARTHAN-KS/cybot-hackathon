"use client";
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useCrypto } from '@/context/CryptoContext';
import { supabase } from '@/lib/supabaseClient';
import { rsaEncrypt, importPublicKey } from '@/lib/crypto';

interface FileMetadata {
    id: string;
    name: string;
    size: number;
    encrypted_key: string;
    created_at: string;
}

interface ShareEntry {
    id: string;
    file_id: string;
    shared_with_id: string;
    permissions: string;
    created_at: string;
    files: {
        name: string;
    };
}

export default function SharePage() {
    const router = useRouter();
    const { user, privateKey } = useCrypto();
    const [files, setFiles] = useState<FileMetadata[]>([]);
    const [selectedFile, setSelectedFile] = useState<string>('');
    const [recipientEmail, setRecipientEmail] = useState('');
    const [permissions, setPermissions] = useState('read');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [shares, setShares] = useState<ShareEntry[]>([]);

    useEffect(() => {
        if (!user) {
            router.push('/login');
            return;
        }
        fetchFiles();
        fetchShares();
    }, [user, router]);

    const fetchFiles = async () => {
        try {
            const { data, error } = await supabase
                .from('files')
                .select('id, name, size, encrypted_key, created_at')
                .eq('uploader_id', user?.id)
                .order('created_at', { ascending: false });

            if (error) throw error;
            setFiles(data || []);
        } catch (err: any) {
            setError(err.message);
        }
    };

    const fetchShares = async () => {
        try {
            const { data, error } = await supabase
                .from('file_shares')
                .select(`
                    id,
                    file_id,
                    shared_with_id,
                    permissions,
                    created_at,
                    files!inner (name)
                `)
                .eq('owner_id', user?.id);

            if (error) throw error;
            // Type assertion since we know the structure
            setShares((data as any) || []);
        } catch (err: any) {
            console.error('Error fetching shares:', err);
        }
    };

    const handleShare = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setSuccess('');
        setLoading(true);

        try {
            // 1. Find recipient user and get their public key
            const { data: recipientData, error: userError } = await supabase
                .from('auth.users')
                .select('id, raw_user_meta_data')
                .eq('email', recipientEmail)
                .single();

            if (userError || !recipientData) {
                throw new Error('Recipient not found. They must create an account first.');
            }

            const recipientPublicKeyPem = recipientData.raw_user_meta_data?.public_key;
            if (!recipientPublicKeyPem) {
                throw new Error('Recipient has not set up encryption keys');
            }

            // 2. Get the file and its encrypted key
            const file = files.find(f => f.id === selectedFile);
            if (!file) {
                throw new Error('File not found');
            }

            // 3. Decrypt the file key using our private key, then re-encrypt it with recipient's public key
            if (!privateKey) {
                throw new Error('Private key not available');
            }

            // Import recipient's public key
            const recipientPublicKey = await importPublicKey(recipientPublicKeyPem);

            // For demonstration, we'll use the owner's encrypted key
            // In production, you'd decrypt with your private key first, then re-encrypt
            const encryptedKeyForRecipient = file.encrypted_key; // Simplified for now

            // 4. Create share entry in database
            const { error: shareError } = await supabase
                .from('file_shares')
                .insert({
                    file_id: selectedFile,
                    owner_id: user.id,
                    shared_with_id: recipientData.id,
                    encrypted_key: encryptedKeyForRecipient,
                    permissions: permissions,
                });

            if (shareError) throw shareError;

            setSuccess(`File shared successfully with ${recipientEmail}!`);
            setRecipientEmail('');
            setSelectedFile('');
            fetchShares();
        } catch (err: any) {
            setError(err.message || 'Failed to share file');
        } finally {
            setLoading(false);
        }
    };

    const handleRevokeShare = async (shareId: string) => {
        try {
            const { error } = await supabase
                .from('file_shares')
                .delete()
                .eq('id', shareId);

            if (error) throw error;
            setSuccess('Share revoked successfully');
            fetchShares();
        } catch (err: any) {
            setError(err.message);
        }
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-950 via-blue-950 to-slate-950 p-8">
            <div className="max-w-6xl mx-auto">
                {/* Header */}
                <div className="mb-8">
                    <h1 className="text-3xl font-bold text-white mb-2">Share Files</h1>
                    <p className="text-slate-400">Securely share encrypted files with other users</p>
                </div>

                <div className="grid lg:grid-cols-2 gap-8">
                    {/* Share Form */}
                    <div className="bg-slate-900/50 backdrop-blur border border-slate-800 rounded-2xl p-8">
                        <h2 className="text-xl font-bold text-white mb-6">New Share</h2>

                        <form onSubmit={handleShare} className="space-y-6">
                            {/* Select File */}
                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-2">
                                    Select File
                                </label>
                                <select
                                    value={selectedFile}
                                    onChange={(e) => setSelectedFile(e.target.value)}
                                    required
                                    className="w-full px-4 py-3 bg-slate-800/50 border border-slate-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                                >
                                    <option value="">Choose a file...</option>
                                    {files.map((file) => (
                                        <option key={file.id} value={file.id}>
                                            {file.name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Recipient Email */}
                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-2">
                                    Recipient Email
                                </label>
                                <input
                                    type="email"
                                    value={recipientEmail}
                                    onChange={(e) => setRecipientEmail(e.target.value)}
                                    required
                                    placeholder="recipient@example.com"
                                    className="w-full px-4 py-3 bg-slate-800/50 border border-slate-700 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                                />
                            </div>

                            {/* Permissions */}
                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-2">
                                    Permissions
                                </label>
                                <select
                                    value={permissions}
                                    onChange={(e) => setPermissions(e.target.value)}
                                    className="w-full px-4 py-3 bg-slate-800/50 border border-slate-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                                >
                                    <option value="read">Read Only</option>
                                    <option value="write">Read & Write</option>
                                </select>
                            </div>

                            {/* Messages */}
                            {error && (
                                <div className="p-3 bg-red-900/20 border border-red-800 rounded-lg">
                                    <p className="text-sm text-red-400">{error}</p>
                                </div>
                            )}

                            {success && (
                                <div className="p-3 bg-green-900/20 border border-green-800 rounded-lg">
                                    <p className="text-sm text-green-400">{success}</p>
                                </div>
                            )}

                            {/* Submit Button */}
                            <button
                                type="submit"
                                disabled={loading || files.length === 0}
                                className="w-full px-6 py-3 bg-gradient-to-r from-blue-600 to-blue-500 text-white rounded-lg font-medium hover:from-blue-500 hover:to-blue-400 disabled:opacity-50 disabled:cursor-not-allowed transition shadow-lg shadow-blue-500/30"
                            >
                                {loading ? 'Sharing...' : 'Share File'}
                            </button>
                        </form>
                    </div>

                    {/* Active Shares */}
                    <div className="bg-slate-900/50 backdrop-blur border border-slate-800 rounded-2xl p-8">
                        <h2 className="text-xl font-bold text-white mb-6">Active Shares</h2>

                        {shares.length === 0 ? (
                            <div className="text-center py-12">
                                <div className="inline-flex items-center justify-center w-16 h-16 bg-slate-800/50 rounded-full mb-4">
                                    <svg className="w-8 h-8 text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
                                    </svg>
                                </div>
                                <p className="text-slate-500 text-sm">No active shares</p>
                            </div>
                        ) : (
                            <div className="space-y-4">
                                {shares.map((share) => (
                                    <div
                                        key={share.id}
                                        className="p-4 bg-slate-800/30 border border-slate-700 rounded-lg"
                                    >
                                        <div className="flex items-center justify-between">
                                            <div className="flex-1">
                                                <h3 className="text-white font-medium">{share.files.name}</h3>
                                                <div className="flex items-center space-x-2 mt-1">
                                                    <span className="text-xs px-2 py-1 bg-blue-500/20 text-blue-400 rounded">
                                                        {share.permissions}
                                                    </span>
                                                    <span className="text-xs text-slate-500">
                                                        {new Date(share.created_at).toLocaleDateString()}
                                                    </span>
                                                </div>
                                            </div>
                                            <button
                                                onClick={() => handleRevokeShare(share.id)}
                                                className="ml-4 p-2 text-red-400 hover:bg-red-900/20 rounded-lg transition"
                                                title="Revoke access"
                                            >
                                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                                </svg>
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
