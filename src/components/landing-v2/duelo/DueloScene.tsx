'use client';

import { motion } from 'framer-motion';
import { useTranslations } from 'next-intl';
import { StoreBadges } from '../Cta';
import { reveal } from '../scroll';
import {
    DueloActions,
    DueloClocks,
    DueloCountdown,
    DueloFine,
    DueloHow,
    DueloRoster,
} from './DueloParts';
import Pibe from './Pibe';

/**
 * Duelo de Leyendas in the page itself: Fandi's first event, shown right
 * after "AHORA SÍ PASAS." as the proof of that promise.
 *
 * Normal flow, no pinning: dates, prizes and names are reference material,
 * and people come back to this block to check an hour. It takes the place
 * of the generic mid-page download moment while the campaign runs, and
 * carries the store badges itself.
 *
 * Says everything the arrival sheet says, for everyone the sheet is never
 * shown to (search visitors, crawlers, whoever closed it).
 */

const VS = ['col', 'esp'] as const;

export default function DueloScene({ now }: { now: number }) {
    const t = useTranslations('landingV2.duelo');

    return (
        <section
            id="duelo"
            aria-labelledby="duelo-title"
            className="scroll-mt-[72px] bg-blue px-5 py-16 md:px-9 md:py-24"
        >
            <div className="mx-auto flex max-w-6xl flex-col gap-12 md:gap-16">
                {/* The event. On a phone the poster comes right under the
                    title (picture before words); on a wide screen it stands
                    beside the whole block. */}
                <div className="grid gap-7 [grid-template-areas:'head'_'poster'_'body'] lg:grid-cols-[minmax(0,1fr)_minmax(340px,430px)] lg:items-center lg:gap-x-12 lg:[grid-template-areas:'head_poster'_'body_poster']">
                    <motion.div
                        {...reveal(0, 30, 0.3)}
                        className="flex min-w-0 flex-col items-start gap-5 [grid-area:head] lg:self-end"
                    >
                        <span className="label-mono text-[13px] text-lilac">{t('scene.kicker')}</span>
                        <h2
                            id="duelo-title"
                            className="font-hero text-[clamp(40px,12.5vw,64px)] text-white md:text-[80px] lg:text-[66px] xl:text-[92px]"
                        >
                            {t('event.name')}
                        </h2>
                    </motion.div>

                    {/* The official poster, as a block: the section's one tilt. */}
                    <motion.div
                        {...reveal(0.06, 30, 0.2)}
                        className="mx-auto w-full max-w-[430px] [grid-area:poster]"
                    >
                        {/* eslint-disable-next-line @next/next/no-img-element -- official artwork, pre-sized */}
                        <img
                            src="/images/duelo/afiche.webp"
                            alt={t('scene.posterAlt')}
                            width={960}
                            height={1200}
                            loading="lazy"
                            decoding="async"
                            className="block h-auto w-full rotate-[1.5deg] rounded-[20px] border-2 border-ink shadow-ext-xl"
                        />
                    </motion.div>

                    <motion.div
                        {...reveal(0.08, 30, 0.2)}
                        className="flex min-w-0 flex-col items-start gap-5 [grid-area:body] lg:self-start"
                    >
                        <div className="flex flex-wrap items-center gap-2.5">
                            {VS.map((team, i) => (
                                <span key={team} className="flex items-center gap-2.5">
                                    {i === 1 && (
                                        <span className="font-display text-[18px] text-lilac" aria-hidden="true">
                                            VS
                                        </span>
                                    )}
                                    <span className="rounded-full border-2 border-ink bg-white px-4 py-2 font-display text-[16px] text-ink shadow-ext-sm md:text-[18px]">
                                        {t(`roster.${team}`)}
                                    </span>
                                </span>
                            ))}
                        </div>
                        <p className="label-mono flex flex-col gap-1.5 text-[13px] leading-relaxed text-white">
                            <span>{t('event.when')}</span>
                            <span>{t('event.where')}</span>
                        </p>
                        <p className="max-w-[52ch] text-[18px] leading-relaxed text-white md:text-[20px]">
                            {t('scene.lead')}
                        </p>
                        <DueloCountdown now={now} className="mt-1 w-full max-w-[460px] shadow-ext-live" />
                    </motion.div>
                </div>

                {/* The prizes */}
                <motion.div {...reveal(0, 30, 0.15)} className="flex flex-col gap-6">
                    <h3 className="font-display text-[28px] text-white md:text-[40px]">
                        {t('scene.prizesTitle')}
                    </h3>
                    <DueloClocks cardClassName="shadow-ext-block" />
                </motion.div>

                {/* Who, and how */}
                {/* The squads are long, the steps are short. Each card
                    takes its own height and the steps ride along (sticky)
                    while the names scroll by: no empty white block, and the
                    download stays in reach. */}
                <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
                    <motion.div {...reveal(0, 30, 0.15)} className="block-white overflow-hidden">
                        {/* eslint-disable-next-line @next/next/no-img-element -- official artwork, pre-sized */}
                        <img
                            src="/images/duelo/sofa.webp"
                            alt={t('scene.sofaAlt')}
                            width={900}
                            height={400}
                            loading="lazy"
                            decoding="async"
                            className="block h-auto w-full border-b-2 border-ink"
                        />
                        <div className="p-5 md:p-7">
                            <h3 className="font-display text-[24px] text-ink md:text-[30px]">
                                {t('scene.rosterTitle')}
                            </h3>
                            <DueloRoster layout="list" limit={6} className="mt-5" />
                        </div>
                    </motion.div>

                    <motion.div
                        {...reveal(0.08, 30, 0.15)}
                        className="block-white flex flex-col gap-6 p-5 md:p-7 lg:sticky lg:top-[96px]"
                    >
                        <h3 className="font-display text-[24px] text-ink md:text-[30px]">
                            {t('scene.howTitle')}
                        </h3>
                        <DueloHow voice="scene" />
                        <StoreBadges className="!justify-start" />
                        <DueloActions voice="scene" />
                    </motion.div>
                </div>

                <Pibe />

                <DueloFine className="max-w-[70ch] text-lilac" />
            </div>
        </section>
    );
}
