// fandi-dashboard\src\lib\supabase.ts
import { createBrowserClient } from '@supabase/ssr';
import { runSessionMutation, sameAuthSession } from './session-mutation';
import { createPasswordFlow, type PasswordContinuation } from './session-password';

export const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
);

const mutate = <T>(work: () => Promise<T>) => runSessionMutation(
    work,
    typeof navigator !== 'undefined' ? navigator.locks : undefined,
    `fandi:auth-mutation:${process.env.NEXT_PUBLIC_SUPABASE_URL}`,
);

export const signInSharedSession = (email: string, password: string) =>
    mutate(() => supabase.auth.signInWithPassword({ email, password }));

export const signOutSharedSession = (expectedToken: string, explicit = false) => mutate(async () => {
    const { data: { session }, error } = await supabase.auth.getSession();
    if (error) throw error;
    // The operation may have waited behind a login in another tab.
    if (!session || !(explicit ? sameAuthSession(expectedToken, session.access_token) : session.access_token === expectedToken)) return false;
    const result = await supabase.auth.signOut({ scope: 'local' });
    if (result.error) throw result.error;
    return true;
});

const passwordFlow = createPasswordFlow(supabase.auth, sameAuthSession);
export const changeSharedSessionPassword = (subject: string, current: string, password: string) =>
    mutate(() => passwordFlow.begin(subject, current, password));
export const completeSharedSessionPassword = (continuation: PasswordContinuation, password: string) =>
    mutate(() => passwordFlow.complete(continuation, password));
