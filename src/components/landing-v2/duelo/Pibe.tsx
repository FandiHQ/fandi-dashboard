'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useLocale, useTranslations } from 'next-intl';
import { DOWNLOAD_PATH } from '@/lib/app-links';
import { PIBE_CURLS, pibeState } from '@/lib/duelo';
import { Cta, scrollToDownloadIfNoStore } from '../Cta';
import { reveal } from '../scroll';
import PibeFigure from './PibeFigure';

/**
 * "El Pibe no quiere que te registres": the registration counter, told as
 * a joke he is in on. One curl comes off for every thousand registrations
 * and at 100,000 he is bald.
 *
 * The number is real (see /pulso). While it has not arrived, or if the API
 * is unreachable, he keeps all his hair and no figure is shown: the joke
 * still reads, and nothing on the page is ever a made-up count.
 */

const POLL_MS = 30_000;

/** The live count from `/pulso`. Never goes down within a visit. */
function useFanCount(): number | null {
    const [fans, setFans] = useState<number | null>(null);

    useEffect(() => {
        let alive = true;
        const load = async () => {
            if (document.hidden) return;
            try {
                const response = await fetch('/pulso');
                const body: { fans?: unknown } = await response.json();
                if (alive && typeof body.fans === 'number') {
                    const fresh = body.fans;
                    setFans((prev) => (prev === null ? fresh : Math.max(prev, fresh)));
                }
            } catch {
                // Offline or blocked: keep what we have.
            }
        };
        void load();
        const id = setInterval(load, POLL_MS);
        document.addEventListener('visibilitychange', load);
        return () => {
            alive = false;
            clearInterval(id);
            document.removeEventListener('visibilitychange', load);
        };
    }, []);

    return fans;
}

export default function Pibe() {
    const t = useTranslations('landingV2.duelo.pibe');
    const locale = useLocale();
    const fans = useFanCount();
    const state = pibeState(fans);
    const number = new Intl.NumberFormat(locale === 'es' ? 'es-CO' : 'en-US');

    return (
        <section
            id="pibe"
            aria-labelledby="pibe-title"
            className="scroll-mt-[88px] grid items-center gap-10 md:grid-cols-[minmax(0,400px)_1fr] md:gap-14"
        >
            <motion.div {...reveal(0, 30, 0.3)} className="relative mx-auto w-full max-w-[400px]">
                {/* What he says. A real block, with a tail towards his mouth. */}
                <div className="relative z-10 mx-auto mb-1 w-[88%] -rotate-2 rounded-[18px] border-2 border-ink bg-white px-5 py-4 shadow-ext-md">
                    <p className="font-display text-[19px] leading-[1.05] text-ink md:text-[22px]">
                        {t('bubble')}
                    </p>
                    <span
                        className="absolute -bottom-[11px] left-[24%] size-5 rotate-45 border-b-2 border-r-2 border-ink bg-white"
                        aria-hidden="true"
                    />
                </div>
                <PibeFigure
                    fallen={state.fallen}
                    label={t('alt', { fallen: state.fallen })}
                    className="block h-auto w-full"
                />
            </motion.div>

            <motion.div {...reveal(0.08, 30, 0.3)} className="flex flex-col items-start gap-5">
                <span className="label-mono text-[13px] text-lilac">{t('kicker')}</span>
                <h3 id="pibe-title" className="font-hero text-[34px] text-white md:text-[52px]">
                    {t('title')}
                </h3>
                <p className="max-w-[46ch] text-[18px] leading-relaxed text-white md:text-[20px]">
                    {t('rule')}
                </p>

                <div className="block-white w-full max-w-[520px] p-5 md:p-6" aria-live="polite">
                    {fans === null ? (
                        <p className="label-mono text-[13px] text-body-white">{t('pending')}</p>
                    ) : state.fallen === 0 ? (
                        // Before the first thousand, a small public number
                        // reads as "nobody is here". Say what is true and
                        // more useful: you are early, and the first curl
                        // is close.
                        <>
                            <p className="font-display text-[34px] leading-none text-ink md:text-[44px]">
                                {t('early')}
                            </p>
                            <div
                                className="mt-4 h-4 overflow-hidden rounded-full border-2 border-ink bg-line-white"
                                role="progressbar"
                                aria-valuemin={0}
                                aria-valuemax={100}
                                aria-valuenow={Math.round(state.progress * 100)}
                                aria-label={t('earlyNext', { n: number.format(state.toNext) })}
                            >
                                <div
                                    className="h-full bg-blue transition-[width] duration-700"
                                    style={{ width: `${Math.max(state.progress * 100, 2)}%` }}
                                />
                            </div>
                            <p className="label-mono mt-2.5 text-[12px] text-ink">
                                {t('earlyNext', { n: number.format(state.toNext) })}
                            </p>
                        </>
                    ) : (
                        <>
                            <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                                <span className="font-display tabular text-[44px] text-ink md:text-[60px]">
                                    {number.format(fans)}
                                </span>
                                <span className="label-mono text-[12px] text-body-white">
                                    {t('fansLabel')}
                                </span>
                            </p>

                            <div className="mt-4 flex items-center justify-between gap-4 border-t-2 border-line-white pt-4">
                                <span className="label-mono text-[12px] text-body-white">
                                    {t('fallenLabel')}
                                </span>
                                <span className="font-display tabular text-[20px] text-ink">
                                    {t('fallenValue', { fallen: state.fallen })}
                                </span>
                            </div>

                            {/* Progress to the next curl. */}
                            <div
                                className="mt-3 h-4 overflow-hidden rounded-full border-2 border-ink bg-line-white"
                                role="progressbar"
                                aria-valuemin={0}
                                aria-valuemax={100}
                                aria-valuenow={Math.round(state.progress * 100)}
                                aria-label={
                                    state.bald ? t('bald') : t('next', { n: number.format(state.toNext) })
                                }
                            >
                                <div
                                    className="h-full bg-blue transition-[width] duration-700"
                                    style={{ width: `${Math.max(state.progress * 100, state.bald ? 100 : 2)}%` }}
                                />
                            </div>
                            <p className="label-mono mt-2.5 text-[12px] text-ink">
                                {state.bald
                                    ? t('bald')
                                    : t('next', { n: number.format(state.toNext) })}
                            </p>
                        </>
                    )}
                </div>

                {state.fallen < PIBE_CURLS && (
                    <Cta
                        href={DOWNLOAD_PATH}
                        onClick={scrollToDownloadIfNoStore}
                        variant="acid"
                        className="min-h-12"
                    >
                        {t('cta')}
                    </Cta>
                )}
            </motion.div>
        </section>
    );
}
