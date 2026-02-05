"use client";
import React, { useState } from 'react';
import { supabase } from '@/lib/supabaseClient';
import { useCrypto } from '@/context/CryptoContext';
import {
  generateAesKey,
  encryptAesGcm,
  exportKeyToBase64,
  rsaEncrypt,
  sha256,
  computeMerkleRoot
} from '@/lib/crypto';

export default function UploadPage() {
  const { user } = useCrypto(); // Get auth state from context
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<string>('');

  const handleUpload = async () => {
    if (!file || !user) return;
    setUploading(true);
    setUploadProgress('Reading file...');

    try {
      const fileBuffer = await file.arrayBuffer();

      // 1. Generate a random AES key for this specific file
      setUploadProgress('Generating encryption key...');
      const fileKey = await generateAesKey();

      // 2. Encrypt the file content locally
      setUploadProgress('Encrypting file (AES-256-GCM)...');
      const encryptedData = await encryptAesGcm(fileKey, fileBuffer);

      // 3. Hash the original file for integrity (SHA-256)
      setUploadProgress('Computing SHA-256 hash...');
      const fileHash = await sha256(fileBuffer);

      // 4. Compute Merkle root for chunk verification (demo with file hash)
      setUploadProgress('Computing Merkle root...');
      const merkleRoot = await computeMerkleRoot([fileHash]);

      // 5. Encrypt the file key (RSA-OAEP) so only the owner can unlock it later
      setUploadProgress('Encrypting file key with RSA...');
      const rawFileKey = await exportKeyToBase64(fileKey);
      const encoder = new TextEncoder();
      const publicKey = user.user_metadata?.public_key;

      if (!publicKey) {
        throw new Error("User public key not found. Please re-register.");
      }

      const encryptedKeyBuffer = await rsaEncrypt(publicKey, encoder.encode(rawFileKey).buffer);

      // Convert encrypted key to Base64 for database storage
      const encryptedKeyB64 = btoa(String.fromCharCode(...new Uint8Array(encryptedKeyBuffer)));

      // 6. Convert encrypted data to Blob for upload
      setUploadProgress('Preparing upload...');
      const ciphertextBytes = Uint8Array.from(atob(encryptedData.ciphertext), c => c.charCodeAt(0));
      const ciphertextBlob = new Blob([ciphertextBytes], { type: 'application/octet-stream' });

      // 7. Upload the ciphertext to Supabase Storage
      setUploadProgress('Uploading to Supabase Storage...');
      const fileName = `${crypto.randomUUID()}.enc`;
      const { data: storageData, error: storageError } = await supabase.storage
        .from('encrypted-files')
        .upload(fileName, ciphertextBlob);

      if (storageError) throw storageError;

      // 8. Save metadata to the 'files' table
      setUploadProgress('Saving metadata...');
      const { error: dbError } = await supabase.from('files').insert({
        uploader_id: user.id,
        name: file.name,
        ciphertext_url: storageData.path,
        iv: encryptedData.iv,
        tag: encryptedData.tag,
        sha256_hash: fileHash,
        merkle_root: merkleRoot,
        encrypted_key: encryptedKeyB64,
        size: file.size,
        mime_type: file.type
      });

      if (dbError) throw dbError;

      setUploadProgress('✅ File uploaded securely!');
      setTimeout(() => {
        setUploadProgress('');
        setFile(null);
      }, 3000);

    } catch (error: any) {
      console.error("Upload failed:", error);
      setUploadProgress(`❌ Error: ${error.message}`);
    } finally {
      setUploading(false);
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-200 p-8 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-4">Authentication Required</h1>
          <p className="text-slate-400">Please log in to upload files securely.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 p-8 flex flex-col items-center">
      <div className="max-w-3xl w-full space-y-8">
        <header className="text-center space-y-2">
          <h1 className="text-4xl font-extrabold tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-emerald-400">
            Secure E2E File Upload
          </h1>
          <p className="text-slate-400">End-to-End Encrypted • Zero-Knowledge Architecture</p>
          <p className="text-sm text-slate-500">Logged in as: {user.email}</p>
        </header>

        <main className="bg-slate-900/50 border border-slate-800 rounded-2xl p-8 backdrop-blur-xl shadow-2xl">
          <div className="flex flex-col items-center space-y-6">
            <label className="w-full flex flex-col items-center justify-center h-48 border-2 border-dashed border-slate-700 rounded-xl cursor-pointer hover:border-blue-500 hover:bg-slate-800/50 transition-all group">
              <div className="flex flex-col items-center justify-center pt-5 pb-6">
                <svg className="w-10 h-10 mb-3 text-slate-500 group-hover:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"></path>
                </svg>
                <p className="mb-2 text-sm text-slate-400">
                  <span className="font-semibold">{file ? file.name : 'Click to select file'}</span>
                </p>
                {file && (
                  <p className="text-xs text-slate-500">
                    {(file.size / 1024 / 1024).toFixed(2)} MB
                  </p>
                )}
              </div>
              <input
                type="file"
                className="hidden"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                disabled={uploading}
              />
            </label>

            <button
              onClick={handleUpload}
              disabled={!file || uploading}
              className="w-full py-4 bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl font-bold text-lg shadow-lg shadow-blue-500/20 transition-all transform active:scale-[0.98]"
            >
              {uploading ? 'Encrypting & Uploading...' : 'Upload Securely'}
            </button>

            {uploadProgress && (
              <div className="w-full p-4 bg-slate-800/50 rounded-lg border border-slate-700">
                <p className="text-sm text-center text-slate-300">{uploadProgress}</p>
              </div>
            )}
          </div>

          <div className="mt-8 p-4 bg-slate-800/30 rounded-lg border border-slate-700">
            <h3 className="text-sm font-bold text-slate-300 mb-2">🔐 Security Features</h3>
            <ul className="text-xs text-slate-400 space-y-1">
              <li>✓ AES-256-GCM encryption (client-side)</li>
              <li>✓ RSA-OAEP key wrapping</li>
              <li>✓ SHA-256 integrity hashing</li>
              <li>✓ Merkle tree verification support</li>
              <li>✓ Zero-knowledge storage (server cannot decrypt)</li>
            </ul>
          </div>
        </main>
      </div>
    </div>
  );
}
