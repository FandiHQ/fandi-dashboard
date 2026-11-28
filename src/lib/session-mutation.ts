/** Serializes explicit cookie-writing auth operations across tabs of this origin.
 * This is separate from Supabase's internal lock: its password sign-in does not
 * acquire that lock. Never call this recursively from an auth-state callback.
 */
export async function runSessionMutation<T>(
    work: () => Promise<T>,
    locks: Pick<LockManager, 'request'> | undefined,
    name: string,
): Promise<T> {
    // Do not silently fall back to a per-tab mutex: it leaves the same race open.
    if (!locks) throw new Error('SESSION_COORDINATION_UNAVAILABLE');
    return locks.request(name, { mode: 'exclusive', signal: AbortSignal.timeout(30000) }, work);
}

/** Refresh keeps session_id; signing in again creates a new session. */
export function sameAuthSession(expected: string, current: string): boolean {
    if (expected === current) return true;
    try {
        const decode = (token: string) => JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
        const a = decode(expected), b = decode(current);
        return typeof a.session_id === 'string' && a.session_id.length > 0 &&
            a.session_id === b.session_id && typeof a.sub === 'string' && a.sub === b.sub;
    } catch { return false; }
}
