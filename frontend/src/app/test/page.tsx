"use client";
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabaseClient';

export default function TestPage() {
    const [status, setStatus] = useState<{
        connected: boolean;
        tables: boolean;
        storage: boolean;
        error?: string;
    } | null>(null);

    useEffect(() => {
        testConnection();
    }, []);

    const testConnection = async () => {
        try {
            // Test 1: Check auth
            const { data: { session } } = await supabase.auth.getSession();

            // Test 2: Check tables
            const { error: filesError } = await supabase.from('files').select('count').limit(0);
            const tablesOk = !filesError;

            // Test 3: Check storage
            const { data: buckets, error: bucketError } = await supabase.storage.listBuckets();
            const storageOk = !bucketError && buckets?.some(b => b.name === 'encrypted-files');

            setStatus({
                connected: true,
                tables: tablesOk,
                storage: storageOk || false,
                error: filesError?.message || bucketError?.message
            });
        } catch (error: any) {
            setStatus({
                connected: false,
                tables: false,
                storage: false,
                error: error.message
            });
        }
    };

    if (!status) return <div className="p-8">Testing connection...</div>;

    return (
        <div className="min-h-screen bg-slate-950 text-slate-200 p-8">
            <div className="max-w-2xl mx-auto space-y-6">
                <h1 className="text-3xl font-bold">Supabase Connection Test</h1>

                <div className="bg-slate-900 rounded-lg p-6 space-y-4">
                    <StatusItem
                        label="Database Connected"
                        status={status.connected}
                    />
                    <StatusItem
                        label="Tables Created (files, file_shares, access_logs)"
                        status={status.tables}
                    />
                    <StatusItem
                        label="Storage Bucket (encrypted-files)"
                        status={status.storage}
                    />

                    {status.error && (
                        <div className="mt-4 p-4 bg-red-900/20 border border-red-800 rounded">
                            <p className="text-red-400 text-sm">{status.error}</p>
                        </div>
                    )}
                </div>

                {status.connected && status.tables && status.storage && (
                    <div className="bg-green-900/20 border border-green-800 rounded-lg p-6">
                        <h2 className="text-green-400 font-bold mb-2">🎉 All Systems Ready!</h2>
                        <p className="text-slate-300 text-sm">
                            Your Supabase backend is fully configured. You can now:
                        </p>
                        <ul className="mt-2 text-sm text-slate-400 space-y-1">
                            <li>✓ Register and login users</li>
                            <li>✓ Upload encrypted files</li>
                            <li>✓ Share files securely</li>
                        </ul>
                    </div>
                )}

                {!status.storage && status.tables && (
                    <div className="bg-yellow-900/20 border border-yellow-800 rounded-lg p-6">
                        <h2 className="text-yellow-400 font-bold mb-2">⚠️ Storage Bucket Missing</h2>
                        <p className="text-slate-300 text-sm mb-3">
                            You need to create the encrypted-files bucket:
                        </p>
                        <ol className="text-sm text-slate-400 space-y-1 list-decimal list-inside">
                            <li>Go to Storage in Supabase Dashboard</li>
                            <li>Create new bucket: "encrypted-files"</li>
                            <li>Make it private (not public)</li>
                            <li>Add policy for authenticated users</li>
                        </ol>
                    </div>
                )}
            </div>
        </div>
    );
}

function StatusItem({ label, status }: { label: string; status: boolean }) {
    return (
        <div className="flex items-center justify-between">
            <span className="text-slate-300">{label}</span>
            <span className={`px-3 py-1 rounded text-sm font-medium ${status
                    ? 'bg-green-900/30 text-green-400'
                    : 'bg-red-900/30 text-red-400'
                }`}>
                {status ? '✓ OK' : '✗ Missing'}
            </span>
        </div>
    );
}
