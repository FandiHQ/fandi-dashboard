'use client';

/**
 * Settings → change password.
 *
 * 1. The current password is checked by signing in again with it. Besides
 *    proving it's the owner of the session (not someone at an unlocked
 *    laptop), the fresh session satisfies Supabase's "secure password
 *    change" rule (sessions older than 24 h would otherwise need an
 *    emailed nonce). A wrong password leaves the current session intact.
 * 2. updateUser({ password }) on that fresh session.
 */
import { useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { KeyRound, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { FormAlert, NewPasswordFields, PasswordInput } from '@/components/auth/password-fields';
import { useAuth } from '@/contexts/auth-context';
import { changeSharedSessionPassword, completeSharedSessionPassword } from '@/lib/supabase';
import type { PasswordContinuation, PasswordResult } from '@/lib/session-password';
import {
    PASSWORD_MIN_LENGTH, currentPasswordErrorKey, passwordUpdateErrorKey, validatePasswordChange,
} from '@/lib/auth-flow';
import { TotpVerifyForm } from '@/components/security/two-step-forms';

const FIELD_LABEL = 'label-mono block text-[11px] text-muted-white';
const FIELD_INPUT = 'h-12 rounded-[10px] px-3 text-base md:text-sm';

export function ChangePasswordCard() {
    const { user } = useAuth();
    // A new identity gets an entirely fresh form, including pending MFA state.
    return <PasswordForm key={user?.supabaseId ?? 'signed-out'} />;
}

function PasswordForm() {
    const t = useTranslations('settings.security');
    const tAuth = useTranslations('auth');
    const { user, refreshAssurance } = useAuth();
    const [current, setCurrent] = useState('');
    const [password, setPassword] = useState('');
    const [confirm, setConfirm] = useState('');
    const [saving, setSaving] = useState(false);
    const [triedSubmit, setTriedSubmit] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [currentInvalid, setCurrentInvalid] = useState(false);
    const [needsCode, setNeedsCode] = useState(false);
    const pending = useRef<PasswordContinuation | null>(null);

    function fail(message: string, onCurrent = false) {
        setError(message);
        setCurrentInvalid(onCurrent);
        setSaving(false);
    }

    async function onSubmit(e: React.FormEvent) {
        e.preventDefault();
        if (saving) return;
        const problem = validatePasswordChange(current, password, confirm);
        // Mark the new-password inputs only when they are the problem.
        setTriedSubmit(problem === 'tooShort' || problem === 'mismatch');
        if (problem === 'currentRequired') return fail(t('currentRequired'), true);
        if (problem === 'sameAsCurrent') return fail(t('sameAsCurrent'));
        if (problem) return fail(tAuth(`newPassword.${problem}`, { min: PASSWORD_MIN_LENGTH }));

        setError(null);
        setCurrentInvalid(false);
        setSaving(true);

        if (!user?.supabaseId) return fail(tAuth('sessionExpired'));
        let result;
        try {
            // Reauthentication and update must share the same cross-tab lock.
            result = await changeSharedSessionPassword(user.supabaseId, current, password);
        } catch {
            return fail(tAuth('sessionExpired'));
        }
        if (result.phase === 'verify' && result.error) {
            const key = currentPasswordErrorKey(result.error);
            return fail(key === 'currentWrong' ? t('currentWrong') : tAuth(key), key === 'currentWrong');
        }

        finishPasswordChange(result);
    }

    function finishPasswordChange(result: PasswordResult) {
        if (result.phase === 'mfa') {
            pending.current = result.continuation;
            setSaving(false);
            setNeedsCode(true);
            return;
        }
        const updateError = result.error;
        if (updateError) {
            const key = passwordUpdateErrorKey(updateError);
            if (key === 'linkExpired') return fail(tAuth('sessionExpired'));
            if (key === 'tooManyAttempts' || key === 'networkError') return fail(tAuth(key));
            return fail(tAuth(`passwordErrors.${key}`));
        }

        setSaving(false);
        pending.current = null;
        setNeedsCode(false);
        setCurrent('');
        setPassword('');
        setConfirm('');
        setTriedSubmit(false);
        toast.success(t('success'), { description: t('otherDevices') });
    }

    return (
        <section className="block-white flex flex-col overflow-hidden" aria-labelledby="settings-password-title">
            <div className="flex items-center gap-2.5 border-b-2 border-ink px-6 py-4">
                <KeyRound size={16} className="text-ink" aria-hidden="true" />
                <h2 id="settings-password-title" className="font-display text-[17px]">{t('title')}</h2>
            </div>

            {needsCode ? (
                <div className="flex max-w-[520px] flex-col gap-5 px-6 py-6" data-testid="password-two-step">
                    <p className="text-sm leading-relaxed text-body-white">{t('twoStepCode')}</p>
                    <TotpVerifyForm
                        idPrefix="settings-password-code"
                        submitLabel={t('submit')}
                        onVerified={async () => {
                            const continuation = pending.current;
                            if (!continuation) return fail(tAuth('sessionExpired'));
                            setSaving(true);
                            try {
                                const result = await completeSharedSessionPassword(continuation, password);
                                await refreshAssurance();
                                finishPasswordChange(result);
                            } catch {
                                pending.current = null;
                                setNeedsCode(false);
                                fail(tAuth('sessionExpired'));
                            }
                        }}
                    />
                    <FormAlert>{error}</FormAlert>
                </div>
            ) : (
            <form onSubmit={onSubmit} noValidate className="flex flex-col">
                <div className="flex max-w-[520px] flex-col gap-5 px-6 py-6">
                    <p className="text-sm leading-relaxed text-body-white">{t('subtitle')}</p>

                    {/* Lets password managers update the saved entry for this account. */}
                    {user?.email && (
                        <input type="email" name="username" autoComplete="username" value={user.email} readOnly hidden />
                    )}

                    <div className="flex flex-col gap-2">
                        <label htmlFor="settings-password-current" className={FIELD_LABEL}>
                            {t('current')}
                        </label>
                        <PasswordInput
                            id="settings-password-current"
                            value={current}
                            onChange={(e) => { setCurrent(e.target.value); setError(null); setCurrentInvalid(false); }}
                            autoComplete="current-password"
                            disabled={saving}
                            aria-invalid={currentInvalid ? true : undefined}
                            className={FIELD_INPUT}
                        />
                        <p className="text-[12px] leading-relaxed text-muted-white">{t('forgotHint')}</p>
                    </div>

                    <NewPasswordFields
                        idPrefix="settings-password"
                        password={password}
                        confirm={confirm}
                        onPasswordChange={(v) => { setPassword(v); setError(null); }}
                        onConfirmChange={(v) => { setConfirm(v); setError(null); }}
                        disabled={saving}
                        invalid={triedSubmit}
                        labelClassName={FIELD_LABEL}
                        inputClassName={FIELD_INPUT}
                    />

                    <FormAlert>{error}</FormAlert>
                </div>

                <div className="mt-auto flex justify-end border-t-2 border-line-white px-6 py-4">
                    <Button type="submit" variant="secondary" size="lg" disabled={saving}>
                        {saving ? (
                            <>
                                <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                                {t('saving')}
                            </>
                        ) : t('submit')}
                    </Button>
                </div>
            </form>
            )}
        </section>
    );
}
