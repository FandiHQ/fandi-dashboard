'use client';

import { useEffect, useRef, useState } from 'react';
import { motion, useInView } from 'framer-motion';
import { PIBE_CURLS, afroCurls, type Curl } from '@/lib/duelo';

/**
 * El Pibe, drawn for Fandi: flat fills, ink outlines, no gradients, so he
 * sits on the Azul Bloque blue like any other block.
 *
 * The afro is 100 separate curls. `fallen` of them are gone, in the order
 * the clipper takes them (down the middle, then wider), so the drawing is
 * a readout of the registration counter and nothing in it is decorative.
 *
 * Decorative for assistive tech when `label` is omitted: the caption next
 * to it says the same thing in words.
 */

const INK = '#0B0B0F';
const SKIN = '#B9774F';
const SKIN_DEEP = '#9C5F3C';
const BLOND = ['#F7C948', '#FFDD6B'] as const;
const BLOND_LINE = '#8A6508';
const JERSEY = '#FFD400';
const COL_BLUE = '#1B3A8C';
const COL_RED = '#D7263D';
const LIME = '#C6FF3D';

const CURLS = afroCurls();
const BY_ORDER = [...CURLS].sort((a, b) => a.order - b.order);

function CurlShape({ curl, index }: { curl: Curl; index: number }) {
    return (
        <>
            <circle
                cx={curl.x}
                cy={curl.y}
                r={curl.r}
                fill={BLOND[index % 2]}
                stroke={INK}
                strokeWidth="2.5"
            />
            <path
                d={`M${curl.x - 5.5} ${curl.y + 2.5} a5.5 5.5 0 1 1 7 3.5`}
                fill="none"
                stroke={BLOND_LINE}
                strokeWidth="2"
                strokeLinecap="round"
            />
        </>
    );
}

/** The clipper, parked over the next curl it will take. */
function Clipper({ at, buzzing }: { at: Curl; buzzing: boolean }) {
    // Lean it towards the centre line so it reads as working inwards.
    const lean = at.x < 160 ? -24 : at.x > 160 ? 24 : -14;
    return (
        <g transform={`translate(${at.x} ${at.y - 16}) rotate(${lean})`}>
            <motion.g
                animate={buzzing ? { x: [0, 1.6, -1.6, 0] } : { x: 0 }}
                transition={
                    buzzing
                        ? { duration: 0.14, repeat: Infinity, ease: 'linear' }
                        : { duration: 0 }
                }
            >
                <path
                    d="M0 -46 q14 -16 30 -6"
                    fill="none"
                    stroke={INK}
                    strokeWidth="3"
                    strokeLinecap="round"
                />
                <rect x="-10" y="-46" width="20" height="36" rx="7" fill={INK} />
                <rect x="-6" y="-38" width="12" height="5" rx="2.5" fill="#FFFFFF" />
                <rect
                    x="-13"
                    y="-12"
                    width="26"
                    height="11"
                    rx="2.5"
                    fill={LIME}
                    stroke={INK}
                    strokeWidth="2.5"
                />
                {[-8, -4, 0, 4, 8].map((x) => (
                    <path
                        key={x}
                        d={`M${x} -6 V-1`}
                        stroke={INK}
                        strokeWidth="1.6"
                        strokeLinecap="round"
                    />
                ))}
            </motion.g>
        </g>
    );
}

export default function PibeFigure({
    fallen,
    label,
    className = '',
}: {
    /** Curls already shaved off, 0..100. */
    fallen: number;
    /** Accessible name. Omit when a visible caption already says it. */
    label?: string;
    className?: string;
}) {
    const gone = Math.max(0, Math.min(PIBE_CURLS, Math.floor(fallen)));
    const next = gone < PIBE_CURLS ? BY_ORDER[gone] : null;

    const ref = useRef<SVGSVGElement>(null);
    const inView = useInView(ref, { amount: 0.5 });

    // The curl that is falling right now. It falls once when the Pibe
    // first comes into view (the latest one taken), and again each time
    // the counter crosses another thousand while the page is open.
    const [dropping, setDropping] = useState<{ curl: Curl; key: number } | null>(null);
    const lastDropped = useRef<number | null>(null);
    useEffect(() => {
        if (!inView || gone === 0 || lastDropped.current === gone) return;
        lastDropped.current = gone;
        const curl = BY_ORDER[gone - 1];
        // Deferred a frame: the drop is a reaction to the counter, and
        // setting state synchronously inside the effect would cascade.
        const id = requestAnimationFrame(() => setDropping({ curl, key: gone }));
        return () => cancelAnimationFrame(id);
    }, [inView, gone]);

    return (
        <svg
            ref={ref}
            viewBox="0 -44 320 374"
            className={className}
            {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
        >
            {/* Jersey */}
            <path
                d="M36 330 C36 290 84 266 126 258 L194 258 C236 266 284 290 284 330 Z"
                fill={JERSEY}
                stroke={INK}
                strokeWidth="3"
                strokeLinejoin="round"
            />
            {/* Neck */}
            <path
                d="M137 236 L137 262 C147 278 173 278 183 262 L183 236 Z"
                fill={SKIN_DEEP}
                stroke={INK}
                strokeWidth="3"
                strokeLinejoin="round"
            />
            {/* Collar: the tricolour trim */}
            <path
                d="M126 259 C137 286 183 286 194 259"
                fill="none"
                stroke={INK}
                strokeWidth="15"
                strokeLinecap="round"
            />
            <path
                d="M126 259 C137 286 183 286 194 259"
                fill="none"
                stroke={COL_BLUE}
                strokeWidth="10"
                strokeLinecap="round"
            />
            <path
                d="M126 259 C137 286 183 286 194 259"
                fill="none"
                stroke={COL_RED}
                strokeWidth="3.5"
                strokeLinecap="round"
            />

            {/* Ears and head. The dome is what shows once the hair is gone. */}
            <ellipse cx="100" cy="196" rx="11" ry="16" fill={SKIN} stroke={INK} strokeWidth="3" />
            <ellipse cx="220" cy="196" rx="11" ry="16" fill={SKIN} stroke={INK} strokeWidth="3" />
            <ellipse cx="160" cy="186" rx="56" ry="70" fill={SKIN} stroke={INK} strokeWidth="3" />

            {/* Earring */}
            <circle cx="222" cy="218" r="6" fill="none" stroke={INK} strokeWidth="5.5" />
            <circle cx="222" cy="218" r="6" fill="none" stroke="#F2B705" strokeWidth="2.5" />

            {/* The afro: every curl still standing */}
            {CURLS.map((curl, i) =>
                curl.order >= gone ? <CurlShape key={curl.order} curl={curl} index={i} /> : null
            )}

            {/* Face */}
            <path
                d="M126 176 Q139 163 153 168"
                fill="none"
                stroke={INK}
                strokeWidth="5.5"
                strokeLinecap="round"
            />
            <path
                d="M194 176 Q181 163 167 168"
                fill="none"
                stroke={INK}
                strokeWidth="5.5"
                strokeLinecap="round"
            />
            <ellipse cx="141" cy="190" rx="9.5" ry="8.5" fill="#FFFFFF" stroke={INK} strokeWidth="2.5" />
            <ellipse cx="179" cy="190" rx="9.5" ry="8.5" fill="#FFFFFF" stroke={INK} strokeWidth="2.5" />
            {/* Looking up, at the clipper. */}
            <circle cx="142" cy="186.5" r="4.2" fill={INK} />
            <circle cx="180" cy="186.5" r="4.2" fill={INK} />
            <path
                d="M152 214 Q160 222 168 214"
                fill="none"
                stroke={INK}
                strokeWidth="3"
                strokeLinecap="round"
            />
            <path
                d="M129 231 C137 215 154 216 160 224 C166 216 183 215 191 231 C182 238 169 234 160 232 C151 234 138 238 129 231 Z"
                fill="#2B1B12"
                stroke={INK}
                strokeWidth="2.5"
                strokeLinejoin="round"
            />
            <path
                d="M151 242 Q160 247 169 242"
                fill="none"
                stroke={INK}
                strokeWidth="3"
                strokeLinecap="round"
            />

            {/* The curl that just came off */}
            {dropping && (
                <motion.g
                    key={dropping.key}
                    initial={{ y: 0, rotate: 0, opacity: 1 }}
                    animate={{ y: 190, rotate: 70, opacity: 0 }}
                    transition={{ duration: 1.25, ease: [0.5, 0, 0.9, 0.6] }}
                    onAnimationComplete={() => setDropping(null)}
                    style={{ transformOrigin: `${dropping.curl.x}px ${dropping.curl.y}px` }}
                >
                    <CurlShape curl={dropping.curl} index={0} />
                </motion.g>
            )}

            {next && <Clipper at={next} buzzing={inView} />}
        </svg>
    );
}
