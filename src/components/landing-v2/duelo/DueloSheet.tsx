'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Handshake, Shirt, Utensils, X } from 'lucide-react';
import { StoreBadges } from '../Cta';
import {
    DueloActions,
    DueloClocks,
    DueloCountdown,
    DueloFine,
    DueloHow,
    DueloRoster,
} from './DueloParts';
import PibeFigure from './PibeFigure';

/**
 * The answer to the street posters ("Mi novio me cambió por 36 manes").
 *
 * The posters' QR opens plain fandi.app, and whoever scans one gives the
 * page a few seconds. So this is rendered by the server, open, in the very
 * first HTML: it is on screen before any script runs, and the store badges
 * are plain links that work from that first paint.
 *
 * Whether it is rendered at all is decided on the server (lib/duelo
 * `sheetDecision`): never for crawlers or visits from a search result, so
 * it cannot count as an intrusive interstitial. Everything it says is also
 * in the page (DueloScene), which is what those visitors read.
 *
 * Closing is not remembered. Eight posters hang in the same park and each
 * scan has to answer; a reload brings it back and it is one tap to close.
 */

const QUICK = [
    ['quick1', Handshake],
    ['quick2', Utensils],
    ['quick3', Shirt],
] as const;

const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

export default function DueloSheet({ now }: { now: number }) {
    const t = useTranslations('landingV2.duelo.sheet');
    const [open, setOpen] = useState(true);
    const dialog = useRef<HTMLDivElement>(null);

    /** What to do once the sheet is gone (e.g. scroll to the Pibe). */
    const afterClose = useRef<(() => void) | null>(null);

    const close = useCallback((then?: () => void) => {
        afterClose.current = then ?? null;
        setOpen(false);
    }, []);

    useEffect(() => {
        if (!open) return;
        const html = document.documentElement;
        const previous = html.style.overflow;
        html.style.overflow = 'hidden';
        dialog.current?.focus({ preventScroll: true });

        const onKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                close();
                return;
            }
            if (event.key !== 'Tab' || !dialog.current) return;
            const items = dialog.current.querySelectorAll<HTMLElement>(FOCUSABLE);
            if (items.length === 0) return;
            const first = items[0];
            const last = items[items.length - 1];
            const active = document.activeElement;
            if (event.shiftKey && (active === first || active === dialog.current)) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && active === last) {
                event.preventDefault();
                first.focus();
            }
        };
        document.addEventListener('keydown', onKey);
        return () => {
            html.style.overflow = previous;
            document.removeEventListener('keydown', onKey);
        };
    }, [open, close]);

    // Runs after the effect above has released the scroll lock (cleanups
    // run before effects), so a scroll started here is not cut short.
    useEffect(() => {
        if (open) return;
        afterClose.current?.();
        afterClose.current = null;
    }, [open]);

    if (!open) return null;

    const seePibe = () =>
        close(() => {
            const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            document
                .getElementById('pibe')
                ?.scrollIntoView({ behavior: reduce ? 'instant' : 'smooth', block: 'start' });
        });

    return (
        <div className="fixed inset-0 z-[70] flex items-end justify-center md:items-center md:p-6">
            {/* Scrim. A click on it closes; it is not a tab stop (the X is). */}
            <div
                className="absolute inset-0 bg-ink/80"
                onClick={() => close()}
                aria-hidden="true"
            />

            <div
                ref={dialog}
                role="dialog"
                aria-modal="true"
                aria-labelledby="duelo-sheet-title"
                tabIndex={-1}
                className="duelo-rise surface-white relative flex max-h-[88dvh] w-full max-w-[720px] flex-col overflow-hidden rounded-t-[26px] border-2 border-b-0 border-ink bg-white outline-none md:max-h-[92vh] md:rounded-[26px] md:border-b-2 md:shadow-ext-xl"
            >
                <div className="flex items-center justify-between gap-3 border-b-2 border-ink px-4 py-2.5 md:px-6">
                    <span className="label-mono rounded-full bg-ink px-3 py-1.5 text-[11px] text-white">
                        {t('kicker')}
                    </span>
                    <button
                        type="button"
                        onClick={() => close()}
                        aria-label={t('close')}
                        className="press grid size-11 shrink-0 cursor-pointer place-items-center rounded-[12px] border-2 border-ink bg-white text-ink shadow-ext-sm hover:bg-line-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue"
                    >
                        <X size={22} strokeWidth={3} aria-hidden="true" />
                    </button>
                </div>

                <div className="flex flex-col gap-7 overflow-y-auto overscroll-contain px-4 pb-7 pt-5 md:px-7 md:pt-7">
                    <div>
                        {/* Read in half a second, and it answers the
                            poster they just scanned. */}
                        <h2
                            id="duelo-sheet-title"
                            className="font-hero text-[clamp(52px,16vw,68px)] leading-[0.9] text-ink md:text-[88px]"
                        >
                            {t('headA')}
                        </h2>
                        {/* The proof, before any explanation: these are the
                            "manes". The sheet's one tilt. */}
                        {/* eslint-disable-next-line @next/next/no-img-element -- official artwork, pre-sized, above the fold */}
                        <img
                            src="/images/duelo/leyendas.webp"
                            alt={t('posterAlt')}
                            width={1000}
                            height={785}
                            fetchPriority="high"
                            decoding="async"
                            className="tilt-hero mt-5 block h-auto w-full rounded-[16px] border-2 border-ink shadow-ext-md"
                        />
                        <p className="label-mono mt-4 text-[11px] text-body-white">{t('matchLine')}</p>
                        {/* The unreal part, said plainly. Accurate on
                            purpose: the hotel hangout is an opportunity,
                            from 4 Fandis (COP 20,000). */}
                        <p className="font-display mt-3 text-[clamp(23px,6.6vw,28px)] leading-[1.08] text-ink md:text-[36px]">
                            {t.rich('headB', {
                                hl: (chunks) => (
                                    <mark className="bg-blue px-1 text-white [box-decoration-break:clone] [-webkit-box-decoration-break:clone]">
                                        {chunks}
                                    </mark>
                                ),
                            })}
                        </p>
                        <p className="mt-4 text-[18px] font-bold leading-snug text-blue md:text-[20px]">
                            {t('impossible')}
                        </p>
                    </div>

                    {/* Three prizes at a glance, before the detail. */}
                    <ul className="grid gap-2.5 md:grid-cols-3">
                        {QUICK.map(([key, Icon]) => (
                            <li
                                key={key}
                                className="flex items-center gap-3 rounded-[14px] border-2 border-ink bg-white p-3 shadow-ext-sm md:flex-col md:items-start"
                            >
                                <span className="grid size-11 shrink-0 place-items-center rounded-[10px] bg-ink text-lime">
                                    <Icon size={22} aria-hidden="true" />
                                </span>
                                <span className="flex min-w-0 flex-col gap-1">
                                    <span className="text-[16px] font-bold leading-tight text-ink">{t(key)}</span>
                                    <span className="label-mono text-[11px] text-blue">{t(`${key}Meta`)}</span>
                                </span>
                            </li>
                        ))}
                    </ul>

                    {/* The objection a broke fan has, answered before they ask. */}
                    <p className="rounded-[14px] border-2 border-ink bg-blue px-4 py-3.5 text-[17px] font-bold leading-snug text-white">
                        {t('fair')}
                    </p>

                    <DueloCountdown now={now} size="sm" />

                    <section className="flex flex-col gap-3.5">
                        <h3 className="font-display text-[24px] text-ink md:text-[28px]">
                            {t('prizesTitle')}
                        </h3>
                        <DueloClocks />
                    </section>

                    <section className="flex flex-col gap-3.5">
                        <h3 className="font-display text-[24px] text-ink md:text-[28px]">
                            {t('howTitle')}
                        </h3>
                        <DueloHow voice="sheet" />
                    </section>

                    <section className="flex flex-col gap-4">
                        <h3 className="font-display text-[24px] text-ink md:text-[28px]">
                            {t('rosterTitle')}
                        </h3>
                        <DueloRoster layout="flow" />
                    </section>

                    <DueloActions voice="sheet" />

                    {/* The hook into the page: closes the sheet on the Pibe. */}
                    <div className="flex items-center gap-4 rounded-[16px] border-2 border-ink bg-blue p-3 pr-4">
                        <PibeFigure fallen={3} className="h-auto w-[84px] shrink-0" />
                        <div className="flex flex-col items-start gap-2.5">
                            <p className="text-[16px] font-bold leading-snug text-white">{t('pibe')}</p>
                            <button
                                type="button"
                                onClick={seePibe}
                                className="press inline-flex min-h-11 cursor-pointer items-center rounded-[12px] border-2 border-ink bg-white px-4 font-display text-[13px] text-ink shadow-ext-sm hover:bg-line-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                            >
                                {t('pibeCta')}
                            </button>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={() => close()}
                        className="label-mono min-h-11 cursor-pointer self-center px-3 text-[12px] text-body-white underline underline-offset-4 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue"
                    >
                        {t('more')}
                    </button>

                    <DueloFine className="text-muted-white" />
                </div>

                {/* Always in reach, whatever the scroll position. */}
                <div className="flex flex-col items-center gap-2 border-t-2 border-ink bg-white px-4 pb-[max(14px,env(safe-area-inset-bottom))] pt-3">
                    <span className="label-mono text-[11px] text-ink">{t('download')}</span>
                    <StoreBadges priority />
                    {/* The last doubts at the moment of the tap. */}
                    <span className="label-mono text-[10px] text-body-white">{t('trust')}</span>
                </div>
            </div>
        </div>
    );
}
