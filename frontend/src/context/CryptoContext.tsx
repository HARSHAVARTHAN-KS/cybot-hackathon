"use client";
// frontend/src/context/CryptoContext.tsx
import React, { createContext, useContext, useState } from 'react';
import { handleSignIn, handleSignUp, handleSignOut } from '@/lib/auth';

interface CryptoContextType {
    user: any | null;
    privateKey: string | null; // Decrypted RSA Private Key in memory
    isLoading: boolean;
    login: (email: string, pass: string) => Promise<void>;
    register: (email: string, pass: string) => Promise<void>;
    logout: () => Promise<void>;
}

const CryptoContext = createContext<CryptoContextType | undefined>(undefined);

export const CryptoProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [user, setUser] = useState<any | null>(null);
    const [privateKey, setPrivateKey] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);

    const login = async (email: string, pass: string) => {
        setIsLoading(true);
        try {
            const { user, privateKeyPem } = await handleSignIn(email, pass);
            setUser(user);
            setPrivateKey(privateKeyPem); // Stored in RAM only
        } finally {
            setIsLoading(false);
        }
    };

    const register = async (email: string, pass: string) => {
        setIsLoading(true);
        try {
            await handleSignUp(email, pass);
            // After signup, you might want to auto-login or redirect
        } finally {
            setIsLoading(false);
        }
    };

    const logout = async () => {
        setUser(null);
        setPrivateKey(null);
        // Sign out from Supabase
        await handleSignOut();
    };

    return (
        <CryptoContext.Provider value={{ user, privateKey, isLoading, login, register, logout }}>
            {children}
        </CryptoContext.Provider>
    );
};

export const useCrypto = () => {
    const context = useContext(CryptoContext);
    if (!context) throw new Error('useCrypto must be used within a CryptoProvider');
    return context;
};
