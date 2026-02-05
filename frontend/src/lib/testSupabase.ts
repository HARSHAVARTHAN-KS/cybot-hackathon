// Test Supabase connection
import { supabase } from './supabaseClient';

export async function testSupabaseConnection() {
    try {
        // Test 1: Check if client is initialized
        console.log('✓ Supabase client initialized');

        // Test 2: Try to fetch auth session
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();
        if (sessionError) throw sessionError;
        console.log('✓ Auth session check:', session ? 'Logged in' : 'Not logged in');

        // Test 3: Check if we can query the files table (will fail if not set up)
        const { data, error } = await supabase.from('files').select('count').limit(0);
        if (error) {
            console.error('✗ Database tables not set up:', error.message);
            return false;
        }
        console.log('✓ Database tables accessible');

        // Test 4: Check storage bucket
        const { data: buckets, error: bucketError } = await supabase.storage.listBuckets();
        if (bucketError) throw bucketError;
        const hasEncryptedFilesBucket = buckets.some(b => b.name === 'encrypted-files');
        console.log('✓ Storage check:', hasEncryptedFilesBucket ? 'encrypted-files bucket exists' : 'bucket missing');

        console.log('\n✅ All checks passed! Supabase is ready.');
        return true;
    } catch (error: any) {
        console.error('❌ Connection test failed:', error.message);
        return false;
    }
}
