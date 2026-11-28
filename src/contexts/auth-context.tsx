'use client';

import { createContext, useContext, useEffect, useMemo, useState, useCallback, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { supabase, signInSharedSession, signOutSharedSession } from '@/lib/supabase';
import { authApi } from '@/lib/api-hooks';
import {
    DashboardAccessError, SyncFailedError, dashboardAccessOf, hasPanelAccess, sessionSyncFailure, withOneRetry,
} from '@/lib/auth-flow';
import { twoStepGate, type TwoStepGate } from '@/lib/two-step';
import type { UserSyncResponse } from '@/types/api';
import { SessionChangedError, SessionFence, type SessionTicket } from '@/lib/session-fence';

// Closing a session the panel can't use is LOCAL on purpose: the default
// (global) scope revokes every session of that account, which would also
// log a fan out of the mobile app just for trying the dashboard.
const signOutHere = (ticket: SessionTicket) => signOutSharedSession(ticket.token);

/** The session's two-step state, from Supabase (decoded locally, no API call). */
export interface SessionAssurance {
    /** 'aal2' once this session verified the 6-digit code. */
    currentLevel: string | null;
    /** The account has a verified authenticator (Supabase nextLevel 'aal2'). */
    hasVerifiedFactor: boolean;
}

async function readAssurance(): Promise<SessionAssurance> {
    try {
        const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
        if (error || !data) return { currentLevel: null, hasVerifiedFactor: false };
        return { currentLevel: data.currentLevel ?? null, hasVerifiedFactor: data.nextLevel === 'aal2' };
    } catch {
        // Unknown: the API still answers 403 MFA_REQUIRED when it matters.
        return { currentLevel: null, hasVerifiedFactor: false };
    }
}

interface AuthContextType {
    user: UserSyncResponse | null;
    isLoading: boolean;
    isAuthenticated: boolean;
    /**
     * There is a session but our API did not answer on load (offline,
     * deploy, restart). The session is kept; layouts offer a retry instead
     * of sending the person to the login form.
     */
    isUnreachable: boolean;
    retrySession: () => Promise<void>;
    organization: UserSyncResponse['organization'];
    memberRole: string | null;
    /** Fandi Admin (persisted users.role; the API checks it on every call). */
    isPlatformAdmin: boolean;
    /** Two-step verification of this session (null until known). */
    assurance: SessionAssurance | null;
    /** What a protected area must do first (verify / enrol / remind / ok). */
    twoStep: TwoStepGate;
    /** Re-read the assurance after a verify, enrol or removal. */
    refreshAssurance: () => Promise<SessionAssurance>;
    login: (email: string, password: string) => Promise<UserSyncResponse>;
    logout: () => Promise<void>;
    refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
    const t = useTranslations('auth');
    const [user, setUser] = useState<UserSyncResponse | null>(null);
    const [assurance, setAssurance] = useState<SessionAssurance | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isUnreachable, setIsUnreachable] = useState(false);
    const queryClient = useQueryClient();
    const [fence] = useState(() => new SessionFence());
    const inFlight = useRef<{ revision: number; promise: Promise<UserSyncResponse> } | null>(null);
    const loginPending = useRef(0);

    const clearPrivateData = useCallback(() => {
        // clear() cancels/removes in-flight queries as well as their cached data.
        queryClient.clear();
        try { window.localStorage.removeItem('fandi:staff:scanCache'); } catch { /* storage may be unavailable */ }
    }, [queryClient]);

    const isCurrent = useCallback(async (ticket: SessionTicket) => {
        if (!fence.isCurrent(ticket)) return false;
        const { data: { session } } = await supabase.auth.getSession();
        return fence.isCurrent(ticket, session);
    }, [fence]);

    const refreshAssurance = useCallback(async () => {
        const ticket = fence.ticket();
        const unknown = { currentLevel: null, hasVerifiedFactor: false };
        if (!ticket) return unknown;
        const next = await readAssurance();
        if (!await isCurrent(ticket)) return unknown;
        setAssurance(next);
        return next;
    }, [fence, isCurrent]);

    const syncCurrent = useCallback((ticket: SessionTicket) => {
        if (inFlight.current?.revision === ticket.revision) return inFlight.current.promise;
        const promise = (async () => {
            const response = await withOneRetry(() => {
                if (!fence.isCurrent(ticket)) throw new SessionChangedError();
                return authApi.sync();
            });
            if (!await isCurrent(ticket)) throw new SessionChangedError();
            if (response.supabaseId !== ticket.subject) throw new Error('SESSION_IDENTITY_MISMATCH');
            const access = dashboardAccessOf(response);
            if (!hasPanelAccess(access)) throw new DashboardAccessError(access);
            const nextAssurance = await readAssurance();
            if (!await isCurrent(ticket)) throw new SessionChangedError();
            setAssurance(nextAssurance);
            setIsUnreachable(false);
            setUser(response);
            return response;
        })();
        inFlight.current = { revision: ticket.revision, promise };
        void promise.finally(() => {
            if (inFlight.current?.promise === promise) inFlight.current = null;
        }).catch(() => { /* caller handles the original promise */ });
        return promise;
    }, [fence, isCurrent]);

    const loadSession = useCallback(async (ticket: SessionTicket) => {
        try {
            await syncCurrent(ticket);
        } catch (err: unknown) {
            if (!await isCurrent(ticket)) return;
            if (sessionSyncFailure(err) === 'keepAndRetry') {
                setIsUnreachable(true);
            } else {
                try { await signOutHere(ticket); }
                catch {
                    if (fence.isCurrent(ticket)) setIsUnreachable(true);
                }
            }
        } finally {
            if (fence.isCurrent(ticket)) setIsLoading(false);
        }
    }, [fence, isCurrent, syncCurrent]);

    // The initial render already starts loading. Reset retry state only
    // in the explicit user action, not synchronously in the mount effect.
    const retrySession = useCallback(async () => {
        const ticket = fence.ticket();
        if (!ticket) return;
        setIsLoading(true);
        setIsUnreachable(false);
        await loadSession(ticket);
    }, [fence, loadSession]);

    // Subscribe to Supabase auth state changes
    useEffect(() => {
        fence.activate();
        let scheduled: ReturnType<typeof setTimeout> | undefined;
        let assuranceScheduled: ReturnType<typeof setTimeout> | undefined;
        const { data: { subscription } } = supabase.auth.onAuthStateChange(
            (event, session) => {
                const previous = fence.ticket();
                const changed = fence.observe(session);
                // Repeated SIGNED_IN on focus must not restart sync or clear caches.
                if (!changed && session) {
                    if (event === 'MFA_CHALLENGE_VERIFIED') {
                        clearTimeout(assuranceScheduled);
                        assuranceScheduled = setTimeout(() => { void refreshAssurance(); }, 0);
                    }
                    return;
                }
                clearTimeout(scheduled);
                if (!session || previous?.subject !== session.user.id) {
                    setUser(null);
                    setAssurance(null);
                    setIsUnreachable(false);
                    // Keep the login form mounted for account-type error messages.
                    setIsLoading(!!session && loginPending.current === 0);
                    clearPrivateData();
                }
                // A refreshed token fences old requests but must not unmount
                // the same account's forms (including password reauthentication).
                const ticket = fence.ticket();
                // Do not await Supabase calls inside its auth callback/lock.
                if (ticket) scheduled = setTimeout(() => {
                    if (!fence.isCurrent(ticket)) return;
                    // login() owns this exact sync/error path; a DIFFERENT
                    // account arriving from another tab still needs its own sync.
                    if (loginPending.current > 0 && inFlight.current?.revision === ticket.revision) return;
                    if (previous?.subject !== ticket.subject) setIsLoading(true);
                    void loadSession(ticket);
                }, 0);
            }
        );
        // Supabase emits INITIAL_SESSION after registration, including null.
        return () => {
            clearTimeout(scheduled);
            clearTimeout(assuranceScheduled);
            subscription.unsubscribe();
            fence.dispose();
        };
    }, [clearPrivateData, fence, loadSession, refreshAssurance]);

    // login() returns Promise<UserSyncResponse> so callers can read role
    // for routing decisions without stale closures.
    const login = useCallback(async (email: string, password: string): Promise<UserSyncResponse> => {
        loginPending.current++;
        try {
        const { data, error } = await signInSharedSession(email, password);
        if (error) throw error;
        const ticket = fence.ticket();
        if (!ticket || !fence.isCurrent(ticket, data.session)) throw new SessionChangedError();

        // The password was right. If our API doesn't answer (offline,
        // restarting), close the Supabase session so nothing stays half
        // signed in, and let the form say "couldn't reach Fandi".
        try {
            return await syncCurrent(ticket);
        } catch (syncError) {
            if (await isCurrent(ticket)) await signOutHere(ticket);
            if (syncError instanceof DashboardAccessError || syncError instanceof SessionChangedError) throw syncError;
            throw new SyncFailedError(syncError);
        } finally {
            if (fence.isCurrent(ticket)) setIsLoading(false);
        }
        } finally {
            loginPending.current--;
        }
    }, [fence, isCurrent, syncCurrent]);

    const logout = useCallback(async () => {
        // "Cerrar sesión" closes THIS browser only (same reason as above:
        // the global default would also log the person out of the app).
        const ticket = fence.ticket();
        fence.observe(null);
        setUser(null);
        setAssurance(null);
        // Do not offer a new login while the SDK is still clearing this session.
        setIsLoading(true);
        setIsUnreachable(false);
        clearPrivateData();
        try {
            const cleared = ticket ? await signOutSharedSession(ticket.token, true) : false;
            if (!cleared) {
                const { data: { session } } = await supabase.auth.getSession();
                fence.observe(session);
                const current = fence.ticket();
                if (current) await loadSession(current);
                else setIsLoading(false);
                return;
            }
        } catch {
            // Unsupported coordination, timeout or network failure must not leave
            // a spinner forever, nor pretend that logout succeeded.
            toast.error(t('networkError'));
            try {
                const { data: { session } } = await supabase.auth.getSession();
                fence.observe(session);
                const current = fence.ticket();
                if (current) await syncCurrent(current);
            } catch { setIsUnreachable(true); }
            setIsLoading(false);
            return;
        }
        // Small delay to let Supabase clear cookies before hard navigation
        // prevents Turbopack module-factory race condition on SSR
        if (typeof window !== 'undefined') {
            setTimeout(() => { if (!fence.ticket() && ticket) window.location.href = '/'; }, 100);
        }
    }, [clearPrivateData, fence, loadSession, syncCurrent, t]);

    const refreshUser = useCallback(async () => {
        const ticket = fence.ticket();
        if (!ticket) return;
        try {
            await syncCurrent(ticket);
        } catch { /* silently fail */ }
    }, [fence, syncCurrent]);

    const isAuthenticated = user !== null;
    const organization = user?.organization ?? null;
    const memberRole = user?.organization?.memberRole ?? null;
    const isPlatformAdmin = user?.role === 'admin';
    const twoStep = useMemo<TwoStepGate>(() => {
        if (!user || !assurance) return { kind: 'ok' };
        return twoStepGate({
            role: user.role,
            mfa: user.mfa ?? null,
            currentLevel: assurance.currentLevel,
            hasVerifiedFactor: assurance.hasVerifiedFactor,
        });
    }, [user, assurance]);

    return (
        <AuthContext.Provider value={{
            user, isLoading, isAuthenticated, isUnreachable, retrySession,
            organization, memberRole, isPlatformAdmin, assurance, twoStep, refreshAssurance,
            login, logout, refreshUser,
        }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const ctx = useContext(AuthContext);
    if (!ctx) throw new Error('useAuth must be used within AuthProvider');
    return ctx;
}
