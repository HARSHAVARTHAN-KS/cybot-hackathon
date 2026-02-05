import { supabase } from '@/lib/supabaseClient';
import {
    generateSalt,
    deriveKeyFromPassword,
    generateRsaKeypair,
    encryptAesGcm,
    decryptAesGcm
} from '@/lib/crypto';

/**
 * 🏗️ Registration Logic (Sign Up)
 * When a user signs up, generate a unique salt and use the derived key 
 * to encrypt their new RSA Private Key before saving it.
 */
export async function handleSignUp(email: string, pass: string) {
    // 1. Generate salt and derive the Master Key
    const salt = generateSalt();
    const masterKey = await deriveKeyFromPassword(pass, salt);

    // 2. Generate RSA Keypair for E2EE sharing
    const { publicKeyPem, privateKeyPem } = await generateRsaKeypair();

    // 3. Encrypt the Private Key using the Master Key
    const encoder = new TextEncoder();
    const privateKeyData = encoder.encode(privateKeyPem);
    const encryptedPrivKey = await encryptAesGcm(masterKey, privateKeyData.buffer);

    // 4. Sign up the user in Supabase
    const { data, error } = await supabase.auth.signUp({
        email,
        password: pass,
        options: {
            data: {
                master_salt: salt,
                public_key: publicKeyPem,
                // Store the encrypted private key bundle
                enc_priv_key: encryptedPrivKey.ciphertext,
                enc_priv_iv: encryptedPrivKey.iv,
                enc_priv_tag: encryptedPrivKey.tag
            }
        }
    });

    if (error) throw error;
    return data;
}

/**
 * 🔓 Login Logic (Sign In)
 * During login, fetch the salt, recreate the Master Key, 
 * and use it to decrypt the RSA Private Key.
 */
export async function handleSignIn(email: string, pass: string) {
    // 1. Sign in normally
    const { data: { user }, error: authError } = await supabase.auth.signInWithPassword({
        email,
        password: pass
    });

    if (authError || !user) throw authError;

    // 2. Retrieve the salt and encrypted key from user metadata
    const { master_salt, enc_priv_key, enc_priv_iv, enc_priv_tag } = user.user_metadata;

    // 3. Re-derive the Master Key
    const masterKey = await deriveKeyFromPassword(pass, master_salt);

    // 4. Decrypt the RSA Private Key
    try {
        const decryptedBuffer = await decryptAesGcm(
            masterKey,
            enc_priv_key,
            enc_priv_iv,
            enc_priv_tag
        );

        const decoder = new TextDecoder();
        const privateKeyPem = decoder.decode(decryptedBuffer);

        // 5. Store the private key in a secure local state (e.g., a React Context or Zustand)
        // NEVER store this in localStorage in plain text!
        console.log("RSA Private Key successfully unlocked!");
        return { user, privateKeyPem };

    } catch (err) {
        throw new Error("Failed to decrypt your security key. Check your password.");
    }
}

/**
 * 🚪 Logout Logic
 */
export async function handleSignOut() {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    // Clear any in-memory keys
    console.log("User signed out successfully.");
}
