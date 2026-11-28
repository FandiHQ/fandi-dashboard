/** All methods run inside the caller's cross-tab auth-mutation lock. */
interface PasswordAuth {
    getSession(): Promise<{ data: { session: { access_token: string; user: { id: string; email?: string } } | null }; error: unknown }>;
    signInWithPassword(input: { email: string; password: string }): Promise<{ error: unknown }>;
    updateUser(input: { password: string }): Promise<{ error: unknown }>;
    mfa: { getAuthenticatorAssuranceLevel(): Promise<{ data: { currentLevel: string | null; nextLevel: string | null } | null; error: unknown }> };
}

export interface PasswordContinuation { subject: string; token: string }
export type PasswordResult =
    | { phase: 'verify' | 'update'; error: unknown }
    | { phase: 'mfa'; error: null; continuation: PasswordContinuation };

export function createPasswordFlow(auth: PasswordAuth, sameSession: (a: string, b: string) => boolean) {
    async function identity(subject: string, token?: string) {
        const { data, error } = await auth.getSession();
        if (error) throw error;
        const session = data.session;
        if (!session?.user.email || session.user.id !== subject ||
            (token && !sameSession(token, session.access_token))) throw new Error('SESSION_CHANGED');
        return session;
    }

    async function update(subject: string, password: string, token: string, requireMfa: boolean): Promise<PasswordResult> {
        await identity(subject, token);
        const { data, error } = await auth.mfa.getAuthenticatorAssuranceLevel();
        if (error || !data?.currentLevel || !data.nextLevel) throw error ?? new Error('MFA_ASSURANCE_UNAVAILABLE');
        await identity(subject, token);
        if ((requireMfa || data.nextLevel === 'aal2') && data.currentLevel !== 'aal2') {
            return { phase: 'mfa', error: null, continuation: { subject, token } };
        }
        const result = await auth.updateUser({ password });
        return { phase: 'update', error: result.error };
    }

    return {
        async begin(subject: string, current: string, password: string): Promise<PasswordResult> {
            const session = await identity(subject);
            const signed = await auth.signInWithPassword({ email: session.user.email!, password: current });
            if (signed.error) return { phase: 'verify', error: signed.error };
            const fresh = await identity(subject);
            return update(subject, password, fresh.access_token, false);
        },
        complete(continuation: PasswordContinuation, password: string) {
            return update(continuation.subject, password, continuation.token, true);
        },
    };
}
