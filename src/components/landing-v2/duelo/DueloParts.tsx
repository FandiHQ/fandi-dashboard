'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { CalendarPlus, Handshake, Shirt, Utensils, type LucideIcon } from 'lucide-react';
import {
    DUELO_CLOCKS,
    DUELO_LEGENDS,
    DUELO_POSTER_COUNT,
    DUELO_ROSTER,
    countdown,
    fanLocalTime,
    nextMoment,
} from '@/lib/duelo';

/**
 * The building blocks of the Duelo de Leyendas campaign, shared by the
 * arrival sheet and the in-page section so both always say the same thing.
 *
 * Facts (dates, prizes, names) are written once, in a neutral voice. Only
 * the lines that speak to the reader change with `voice`: the sheet
 * answers the street posters in their own paisa voseo, the page keeps the
 * landing's "tú".
 *
 * Everything here is drawn for a WHITE surface (ink text).
 */

export type Voice = 'sheet' | 'scene';

export const INSTAGRAM_URL = 'https://www.instagram.com/fandi.app/';
export const ICS_PATH = '/duelo-de-leyendas.ics';

/* ───────────────────────── countdown ───────────────────────── */

/** Server time first (same HTML on both sides), the device's clock after. */
function useNow(initial: number): number {
    const [now, setNow] = useState(initial);
    useEffect(() => {
        const tick = () => setNow(Date.now());
        const first = requestAnimationFrame(tick);
        const id = setInterval(tick, 1000);
        return () => {
            cancelAnimationFrame(first);
            clearInterval(id);
        };
    }, []);
    return now;
}

const noop = () => () => {};

/** The visitor's time zone; `undefined` on the server and while hydrating. */
function useTimeZone(): string | undefined {
    return useSyncExternalStore(
        noop,
        () => Intl.DateTimeFormat().resolvedOptions().timeZone,
        () => undefined
    );
}

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * Counts down to the next clock opening; while a clock is live, to its
 * close. Renders nothing once the campaign is over.
 */
export function DueloCountdown({
    now: serverNow,
    size = 'md',
    className = '',
}: {
    now: number;
    size?: 'sm' | 'md';
    className?: string;
}) {
    const t = useTranslations('landingV2.duelo.countdown');
    const locale = useLocale();
    const now = useNow(serverNow);
    const zone = useTimeZone();
    const moment = nextMoment(now);
    if (!moment) return null;

    const live = moment.kind === 'closes';
    const left = countdown(moment.at - now);
    const cells: [string, string][] = [
        [String(left.days), t('d')],
        [pad(left.hours), t('h')],
        [pad(left.minutes), t('m')],
        [pad(left.seconds), t('s')],
    ];
    const opens = DUELO_CLOCKS[moment.clock - 1].opens;
    const theirs = fanLocalTime(opens, zone, locale === 'es' ? 'es-CO' : 'en-US');
    const digit = size === 'sm' ? 'text-[26px]' : 'text-[32px] md:text-[44px]';

    return (
        <div className={`surface-ink rounded-[16px] border-2 border-ink bg-ink p-4 md:p-5 ${className}`}>
            <p className="label-mono flex items-center gap-2 text-[12px] text-white">
                {live && <span className="live-dot text-lime" aria-hidden="true" />}
                {live ? t('live') : t(moment.clock === 1 ? 'opens1' : 'opens2')}
            </p>
            {/* A ticking clock is noise for a screen reader: the label
                above and the dates below carry the information. */}
            <div className="mt-3 grid grid-cols-4 gap-2" aria-hidden="true">
                {cells.map(([value, unit]) => (
                    <div
                        key={unit}
                        className="flex flex-col items-center rounded-[10px] bg-chip-ink px-1 py-2.5"
                    >
                        <span className={`font-display tabular ${digit} ${live ? 'text-lime' : 'text-white'}`}>
                            {value}
                        </span>
                        <span className="label-mono mt-1.5 text-[11px] text-muted-ink">{unit}</span>
                    </div>
                ))}
            </div>
            {theirs && (
                <p className="label-mono mt-3 text-[12px] text-lilac">
                    {t('yourTime', { time: theirs })}
                </p>
            )}
        </div>
    );
}

/* ───────────────────────── prizes ───────────────────────── */

/** A football in the same line style as the lucide icons next to it. */
function Ball({ size = 24 }: { size?: number }) {
    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <circle cx="12" cy="12" r="10" />
            <path d="M12 8l3.8 2.76-1.45 4.48h-4.7L8.2 10.76z" />
            <path d="M12 8V2.5M15.8 10.76l5.2-1.7M14.35 15.24l3.2 4.4M9.65 15.24l-3.2 4.4M8.2 10.76L3 9.06" />
        </svg>
    );
}

type PrizeIcon = LucideIcon | typeof Ball;
type PrizeKey = 'p1' | 'p2' | 'p3' | 'p4' | 'p5' | 'p6';

/** One picture per prize: read at a glance, before any of the words. */
const CLOCK_PRIZES: Record<
    1 | 2,
    readonly (readonly ['auction' | 'chance', PrizeKey, PrizeIcon])[]
> = {
    1: [
        ['auction', 'p1', Utensils],
        ['auction', 'p2', Utensils],
        ['chance', 'p3', Handshake],
    ],
    2: [
        ['chance', 'p4', Ball],
        ['chance', 'p5', Shirt],
        ['chance', 'p6', Utensils],
    ],
};

function ClockCard({ clock, className = '' }: { clock: 1 | 2; className?: string }) {
    const t = useTranslations('landingV2.duelo.clocks');
    return (
        <article className={`flex flex-col rounded-[16px] border-2 border-ink bg-white ${className}`}>
            <header className="flex flex-col gap-1.5 border-b-2 border-ink px-4 py-4 md:px-5">
                <span className="label-mono self-start rounded-full bg-ink px-2.5 py-1 text-[11px] text-white">
                    {t(`c${clock}Tag`)}
                </span>
                <h4 className="font-display text-[22px] text-ink md:text-[26px]">{t(`c${clock}Day`)}</h4>
                <p className="label-mono text-[12px] text-body-white">{t('hours')}</p>
            </header>
            <ul className="flex flex-col">
                {CLOCK_PRIZES[clock].map(([kind, key, Icon]) => (
                    <li
                        key={key}
                        className="flex items-start gap-3.5 border-b-2 border-line-white px-4 py-4 last:border-b-0 md:px-5"
                    >
                        <span
                            className={`grid size-12 shrink-0 place-items-center rounded-[12px] border-2 border-ink ${
                                kind === 'auction' ? 'bg-white text-ink' : 'bg-blue text-white'
                            }`}
                        >
                            <Icon size={24} aria-hidden="true" />
                        </span>
                        <span className="flex min-w-0 flex-col gap-1">
                            <span className="text-[17px] font-bold leading-snug text-ink">{t(key)}</span>
                            <span className="text-[15px] leading-snug text-body-white">
                                {t(`${key}Desc`)}
                            </span>
                            {/* Whole chips that wrap as units: a tag never
                                breaks across two lines. Every opportunity
                                shows its minimum; an auction has none. */}
                            <span className="label-mono mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-ink">
                                <span
                                    className={`rounded-[5px] border-2 border-ink px-1.5 py-px ${
                                        kind === 'auction' ? 'bg-white' : 'bg-blue text-white'
                                    }`}
                                >
                                    {t(kind)}
                                </span>
                                <span className="whitespace-nowrap rounded-[5px] bg-line-white px-1.5 py-0.5">
                                    {t(`${key}Meta`)}
                                </span>
                                {kind === 'chance' && (
                                    <span className="whitespace-nowrap rounded-[5px] bg-line-white px-1.5 py-0.5">
                                        {t('minChance')}
                                    </span>
                                )}
                            </span>
                        </span>
                    </li>
                ))}
            </ul>
            <p className="mt-auto border-t-2 border-ink bg-line-white px-4 py-3 text-[14px] leading-snug text-body-white md:px-5">
                {t(`c${clock}Note`)}
            </p>
        </article>
    );
}

export function DueloClocks({
    className = '',
    cardClassName = '',
}: {
    className?: string;
    cardClassName?: string;
}) {
    return (
        <div className={`grid gap-4 md:grid-cols-2 ${className}`}>
            <ClockCard clock={1} className={cardClassName} />
            <ClockCard clock={2} className={cardClassName} />
        </div>
    );
}

/* ───────────────────────── the 36 ───────────────────────── */

/** A flag reduced to its bands: enough to tell the sides apart. */
function TeamBands({ team }: { team: 'col' | 'esp' }) {
    const bands =
        team === 'col'
            ? ['#FFD400', '#FFD400', '#1B3A8C', '#D7263D']
            : ['#C8102E', '#FFC400', '#FFC400', '#C8102E'];
    return (
        <span
            className="flex h-[18px] w-7 shrink-0 flex-col overflow-hidden rounded-[4px] border-2 border-ink"
            aria-hidden="true"
        >
            {bands.map((color, i) => (
                <span key={i} className="flex-1" style={{ background: color }} />
            ))}
        </span>
    );
}

function TeamHeader({ team }: { team: 'col' | 'esp' }) {
    const t = useTranslations('landingV2.duelo.roster');
    return (
        // The count always sits under the name, on both sides, so the two
        // squads line up whatever the width.
        <h4 className="flex flex-col gap-1">
            <span className="flex items-center gap-2.5">
                <TeamBands team={team} />
                <span className="font-display text-[18px] text-ink">{t(team)}</span>
            </span>
            <span className="label-mono text-[11px] text-body-white">
                {t('count', { count: DUELO_ROSTER[team].length })}
            </span>
        </h4>
    );
}

/**
 * `flow`: both squads as running text, for the sheet, where height is
 * scarce. `list`: one name per line, for the page.
 */
export function DueloRoster({
    layout,
    limit,
    className = '',
}: {
    layout: 'flow' | 'list';
    /** Show only the first N per side (the headliners) until expanded. */
    limit?: number;
    className?: string;
}) {
    const t = useTranslations('landingV2.duelo.roster');
    const [expanded, setExpanded] = useState(false);
    const cut = limit !== undefined && !expanded ? limit : undefined;
    return (
        <div className={`grid gap-5 ${layout === 'list' ? 'grid-cols-2 gap-x-4' : ''} ${className}`}>
            {(['col', 'esp'] as const).map((team) => (
                <section key={team} className="flex flex-col gap-2.5">
                    <TeamHeader team={team} />
                    {layout === 'flow' ? (
                        <p className="text-[15px] leading-relaxed text-body-white">
                            {DUELO_ROSTER[team].map(([given, family], i) => (
                                <span key={family + given}>
                                    {i > 0 && <span aria-hidden="true"> · </span>}
                                    <span className="whitespace-nowrap">
                                        {given && `${given} `}
                                        <b className="font-bold text-ink">{family}</b>
                                    </span>
                                </span>
                            ))}
                        </p>
                    ) : (
                        <ul className="flex flex-col gap-1 text-[15px] leading-snug text-body-white md:text-[17px]">
                            {DUELO_ROSTER[team].slice(0, cut).map(([given, family]) => (
                                <li key={family + given}>
                                    {given && `${given} `}
                                    <b className="font-bold text-ink">{family}</b>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            ))}
            {limit !== undefined && (
                <button
                    type="button"
                    onClick={() => setExpanded((v) => !v)}
                    aria-expanded={expanded}
                    className={`press inline-flex min-h-11 cursor-pointer items-center justify-center rounded-[12px] border-2 border-ink bg-white px-4 font-display text-[13px] text-ink shadow-ext-sm hover:bg-line-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue ${
                        layout === 'list' ? 'col-span-2' : ''
                    }`}
                >
                    {expanded ? t('showLess') : t('showAll', { total: DUELO_LEGENDS })}
                </button>
            )}
            {/* The street posters say 36; the squads have grown since. */}
            {DUELO_LEGENDS > DUELO_POSTER_COUNT && (
                <p
                    className={`label-mono rounded-[10px] bg-line-white px-3 py-2.5 text-[12px] leading-relaxed text-ink ${
                        layout === 'list' ? 'col-span-2' : ''
                    }`}
                >
                    {t('more', { total: DUELO_LEGENDS })}
                </p>
            )}
        </div>
    );
}

/* ───────────────────────── how ───────────────────────── */

export function DueloHow({ voice, className = '' }: { voice: Voice; className?: string }) {
    const t = useTranslations(`landingV2.duelo.${voice}`);
    return (
        <div className={className}>
            <ol className="flex flex-col gap-3.5">
                {(['how1', 'how2', 'how3'] as const).map((key, i) => (
                    <li key={key} className="flex items-start gap-3">
                        <span
                            className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-ink font-display text-[16px] text-white"
                            aria-hidden="true"
                        >
                            {i + 1}
                        </span>
                        <span className="pt-0.5 text-[17px] leading-snug text-ink">{t(key)}</span>
                    </li>
                ))}
            </ol>
            <p className="mt-4 rounded-[12px] bg-line-white px-4 py-3 text-[15px] leading-snug text-body-white">
                {t('how4')}
            </p>
        </div>
    );
}

/* ───────────────────────── actions ───────────────────────── */

const WHITE_BUTTON =
    'press inline-flex min-h-12 items-center justify-center gap-2 rounded-[14px] border-2 border-ink bg-white px-5 py-3 ' +
    'font-display text-[14px] text-ink shadow-ext-sm transition-colors hover:bg-line-white ' +
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue';

/** "Pon la alarma" and Instagram: the two things to do besides downloading. */
export function DueloActions({ voice, className = '' }: { voice: Voice; className?: string }) {
    const t = useTranslations('landingV2.duelo');
    return (
        <div className={`flex flex-col gap-3 sm:flex-row sm:flex-wrap ${className}`}>
            {/* Same tab: the phone hands a calendar file to its calendar
                app; a new tab would just be left behind, empty. */}
            <a href={ICS_PATH} className={WHITE_BUTTON}>
                <CalendarPlus size={18} aria-hidden="true" />
                {t(`${voice}.alarm`)}
            </a>
            <a
                href={INSTAGRAM_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={`${WHITE_BUTTON} flex-col !gap-0.5 sm:flex-row sm:!gap-2`}
            >
                <span>{t(`${voice}.follow`)}</span>
                <span className="font-space-mono text-[13px] font-bold normal-case text-blue">
                    {t('instagram')}
                </span>
            </a>
        </div>
    );
}

export function DueloFine({ className = '' }: { className?: string }) {
    const t = useTranslations('landingV2.duelo');
    return (
        <p className={`text-[13px] leading-relaxed ${className}`}>
            {t('fine')}{' '}
            <a
                href="/terminos"
                className="underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
            >
                {t('terms')}
            </a>
        </p>
    );
}
