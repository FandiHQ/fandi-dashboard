import axios, { AxiosError } from 'axios';
import { supabase } from './supabase';
import { VERIFICATION_PATH, verificationUrl } from './two-step';
import { responseBelongsToSession } from './session-fence';

async function requestStillCurrent(authorization: unknown): Promise<boolean> {
    if (typeof authorization !== 'string' || !authorization.startsWith('Bearer ')) return true;
    const { data: { session } } = await supabase.auth.getSession();
    return responseBelongsToSession(authorization, session);
}

// ── Typed API error for TanStack Query error handling ──
export class ApiError extends Error {
    code: string;
    status: number;
    /**
     * The rest of a typed error body (shape B below), e.g. `missingBadges`
     * on EVENT_BADGES_NOT_READY. Empty for the other shapes.
     */
    details: Record<string, unknown>;

    constructor(code: string, message: string, status: number, details: Record<string, unknown> = {}) {
        super(message);
        this.name = 'ApiError';
        this.code = code;
        this.status = status;
        this.details = details;
    }
}

const api = axios.create({
    baseURL: process.env.NEXT_PUBLIC_API_URL,
    timeout: 15_000,
});

// ── REQUEST interceptor: attach Supabase JWT ──
api.interceptors.request.use(async (config) => {
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.access_token) {
        config.headers.Authorization = `Bearer ${session.access_token}`;
    }
    return config;
});

// ── RESPONSE interceptor: unwrap API envelope + handle errors ──
api.interceptors.response.use(
    async (response) => {
        // Includes mutation results: clearing QueryClient alone cannot prevent
        // an old onSuccess callback from writing private data back into storage.
        if (!await requestStillCurrent(response.config.headers.Authorization)) {
            throw new ApiError('SESSION_CHANGED', 'Session changed', 409);
        }
        // API returns { success: true, data: T }
        // Unwrap so callers get T directly via response.data
        if (response.data?.success !== undefined) {
            response.data = response.data.data;
        }
        return response;
    },
    async (error: AxiosError<unknown>) => {
        if (!await requestStillCurrent(error.config?.headers?.Authorization)) {
            throw new ApiError('SESSION_CHANGED', 'Session changed', 409);
        }
        if (error.response?.status === 401) {
            // Session expired — hard redirect
            // Cannot use Next.js router from non-component file
            const sent = error.config?.headers?.Authorization;
            const { data: { session } } = await supabase.auth.getSession();
            // A late 401 from A must not redirect the current B session.
            if (typeof window !== 'undefined' && session && sent === `Bearer ${session.access_token}`) {
                window.location.href = '/login?expired=true';
            }
            return Promise.reject(new ApiError('UNAUTHORIZED', 'Session expired', 401));
        }

        const status = error.response?.status ?? 0;
        const body = error.response?.data as
            | {
                  error?: { code?: string; message?: string };
                  code?: string;
                  message?: string | string[];
              }
            | undefined;

        // Two-step verification is required for this session (Fandi Admin,
        // or an idol owner/admin after the reminder period): go to the code
        // / enrol step and come back here afterwards. Like the 401 above,
        // a hard redirect: this file cannot use the Next router.
        const errorCode =
            body && typeof body === 'object'
                ? (body.error && typeof body.error === 'object' ? body.error.code : body.code)
                : undefined;
        if (status === 403 && errorCode === 'MFA_REQUIRED' && typeof window !== 'undefined'
            && !window.location.pathname.startsWith(VERIFICATION_PATH)) {
            window.location.href = verificationUrl(window.location.pathname + window.location.search);
        }

        if (body && typeof body === 'object') {
            // Shape A — standard envelope: { success: false, error: { code, message } }
            if (body.error && typeof body.error === 'object') {
                return Promise.reject(
                    new ApiError(body.error.code ?? 'ERROR', body.error.message ?? 'Error', status)
                );
            }
            // Shape B — object HttpException: { code, message }
            // Shape C — Nest default: { statusCode, message: string | string[], error }
            const rawMessage = Array.isArray(body.message)
                ? body.message.join(', ')
                : body.message;
            if (typeof rawMessage === 'string' && rawMessage.length > 0) {
                return Promise.reject(
                    new ApiError(body.code ?? 'ERROR', rawMessage, status, body as Record<string, unknown>),
                );
            }
        }

        // Network error / timeout — no usable body
        return Promise.reject(
            new ApiError('NETWORK_ERROR', error.message || 'Network error', 0)
        );
    }
);

export default api;

// RESULT of both interceptors working together:
// 1. api.get('/events') → backend responds { success: true, data: [...] }
// 2. Response interceptor unwraps → response.data = [...]
// 3. Caller does response.data → gets Event[]
// 4. On error → throws ApiError with code, message, status
