/**
 * Duelo de Leyendas (Colombia vs España, Medellín, 11 Dec 2026): the facts
 * and the pure rules behind the landing's campaign pieces.
 *
 * Kept free of React and of imports so it runs under `node --test`.
 *
 * Every instant is written with Colombia's offset. Colombia has no
 * daylight saving, so -05:00 is right all year.
 */

export interface DueloClock {
    /** 1 = a week before, so winners can travel. 2 = during the match. */
    id: 1 | 2;
    opens: number;
    closes: number;
}

export const DUELO_CLOCKS: readonly DueloClock[] = [
    {
        id: 1,
        opens: Date.parse('2026-12-05T18:00:00-05:00'),
        closes: Date.parse('2026-12-05T22:00:00-05:00'),
    },
    {
        id: 2,
        opens: Date.parse('2026-12-11T18:00:00-05:00'),
        closes: Date.parse('2026-12-11T22:00:00-05:00'),
    },
];

/** Kick-off at the Atanasio Girardot. */
export const DUELO_MATCH = Date.parse('2026-12-11T19:00:00-05:00');

/** The campaign ends when the second clock closes. */
export const DUELO_ENDS = DUELO_CLOCKS[1].closes;

/**
 * As printed on the official posters: [given name, the name in bold].
 *
 * The street posters were printed when the squads added up to 36 ("36
 * manes"). Colombia has confirmed three more since (Asprilla, Arenas,
 * Bedoya), so the list is 39 and the copy says so instead of hiding it.
 */
export const DUELO_POSTER_COUNT = 36;

export const DUELO_ROSTER = {
    col: [
        ['Pibe', 'Valderrama'],
        ['Óscar', 'Córdoba'],
        ['Faryd', 'Mondragón'],
        ['Fredy', 'Guarín'],
        ['Faustino “Tino”', 'Asprilla'],
        ['Mario Alberto', 'Yepes'],
        ['Gio', 'Moreno'],
        ['Cristian', 'Zapata'],
        ['Fabián', 'Vargas'],
        ['Giovanni', 'Hernández'],
        ['Pablo', 'Armero'],
        ['Macnelly', 'Torres'],
        ['Elkin', 'Soto'],
        ['Teófilo', 'Gutiérrez'],
        ['Choronta', 'Restrepo'],
        ['Abel', 'Aguilar'],
        ['Dayro', 'Moreno'],
        ['René', 'Higuita'],
        ['Pacho', 'Maturana'],
        ['Libis', 'Arenas'],
        ['Gerardo', 'Bedoya'],
    ],
    esp: [
        ['Carles', 'Puyol'],
        ['Jordi', 'Alba'],
        ['Santi', 'Cazorla'],
        ['Raúl', 'Albiol'],
        ['Marcos', 'Senna'],
        ['Joan', 'Capdevila'],
        ['Carlos', 'Marchena'],
        ['Salva', 'Ballesta'],
        ['Antonio', 'Álvarez'],
        ['Dani', 'García'],
        ['Diego', 'Capel'],
        ['Kiko', 'Casilla'],
        ['José', 'Callejón'],
        ['Gaizka', 'Mendieta'],
        ['Juanfran', 'García'],
        ['Luis', 'Milla'],
        ['', 'Nolito'],
        ['Ricardo', 'López'],
    ],
} as const satisfies Record<string, readonly (readonly [string, string])[]>;

/* ─────────────────────────── phases ─────────────────────────── */

export type DueloPhase = 'before' | 'clock1' | 'between' | 'clock2' | 'over';

export function dueloPhase(now: number): DueloPhase {
    const [c1, c2] = DUELO_CLOCKS;
    if (now < c1.opens) return 'before';
    if (now < c1.closes) return 'clock1';
    if (now < c2.opens) return 'between';
    if (now < c2.closes) return 'clock2';
    return 'over';
}

export const dueloActive = (now: number) => dueloPhase(now) !== 'over';

export interface DueloMoment {
    /** `opens`: counting down to a clock. `closes`: that clock is live. */
    kind: 'opens' | 'closes';
    clock: 1 | 2;
    at: number;
}

/** What the countdown counts to. `null` once the campaign is over. */
export function nextMoment(now: number): DueloMoment | null {
    for (const clock of DUELO_CLOCKS) {
        if (now < clock.opens) return { kind: 'opens', clock: clock.id, at: clock.opens };
        if (now < clock.closes) return { kind: 'closes', clock: clock.id, at: clock.closes };
    }
    return null;
}

export interface Countdown {
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
}

export function countdown(msLeft: number): Countdown {
    const total = Math.max(0, Math.floor(msLeft / 1000));
    return {
        days: Math.floor(total / 86_400),
        hours: Math.floor((total % 86_400) / 3_600),
        minutes: Math.floor((total % 3_600) / 60),
        seconds: total % 60,
    };
}

/** Everyone confirmed, both sides. */
export const DUELO_LEGENDS = DUELO_ROSTER.col.length + DUELO_ROSTER.esp.length;

/* ───────────────────── the QR arrival sheet ───────────────────── */

const BOT_UA =
    /bot|crawl|spider|slurp|mediapartners|facebookexternalhit|whatsapp|telegram|preview|lighthouse|pagespeed|headless|gtmetrix|pingdom|monitor/i;

const SEARCH_HOST =
    /(^|\.)(google|bing|duckduckgo|yahoo|yandex|baidu|ecosia|brave|startpage|qwant)\./i;

function hostOf(url: string): string | null {
    try {
        return new URL(url).hostname.toLowerCase();
    } catch {
        return null;
    }
}

/**
 * Whether `/` opens with the campaign sheet on top.
 *
 * The printed posters point at plain `fandi.app`, so a scan cannot be told
 * apart from someone typing the address. A scan arrives with no referrer;
 * that, and any link from outside (a bio, a chat), gets the sheet.
 *
 * Never for a crawler, and never for a visit that comes from a search
 * result: a sheet over the content there is what search engines penalise
 * as an intrusive interstitial. Those visitors read the same information
 * in the page itself. Never when moving around inside fandi.app either.
 *
 * Closing it is not remembered: there are eight posters in the same park,
 * and the second one a person scans must answer like the first. A reload
 * brings it back too; it is one tap to close.
 */
export function sheetDecision(input: {
    now: number;
    userAgent?: string | null;
    referer?: string | null;
    /** The page's own host, to recognise in-site navigation. */
    host?: string | null;
}): boolean {
    if (!dueloActive(input.now)) return false;
    const ua = input.userAgent ?? '';
    if (!ua || BOT_UA.test(ua)) return false;

    const referer = input.referer?.trim();
    if (!referer) return true;
    const from = hostOf(referer);
    if (!from) return true;
    if (SEARCH_HOST.test(from)) return false;
    const own = input.host?.split(':')[0].toLowerCase();
    if (own && from === own) return false;
    return true;
}

/* ───────────────────────── el Pibe ───────────────────────── */

export const PIBE_CURLS = 100;
export const FANS_PER_CURL = 1_000;

export interface PibeState {
    /** Curls already shaved off, 0..100. */
    fallen: number;
    /** Registrations still missing for the next curl; 0 once bald. */
    toNext: number;
    /** 0..1 towards the next curl. */
    progress: number;
    bald: boolean;
}

/** One curl falls for every thousand registrations; bald at 100,000. */
export function pibeState(fans: number | null | undefined): PibeState {
    const n = Number.isFinite(fans) && (fans as number) > 0 ? Math.floor(fans as number) : 0;
    const fallen = Math.min(PIBE_CURLS, Math.floor(n / FANS_PER_CURL));
    const bald = fallen >= PIBE_CURLS;
    const into = n % FANS_PER_CURL;
    return {
        fallen,
        bald,
        toNext: bald ? 0 : FANS_PER_CURL - into,
        progress: bald ? 1 : into / FANS_PER_CURL,
    };
}

export interface Curl {
    x: number;
    y: number;
    r: number;
    /** 0 falls first. */
    order: number;
}

/** Drawing space of the Pibe: 320 wide, the figure from y=0 to 330 (the
 * SVG adds headroom above for the clipper). */
const AFRO = { cx: 160, cy: 128, rx: 126, ry: 110 };
/** The face stays clear: no curl grows inside this ellipse. */
const FACE = { cx: 160, cy: 198, rx: 51, ry: 62 };
/** With this spacing the outline holds exactly 100 curls. */
const CURL_SPACING = 20;
const CURL_RADIUS = 14.5;

/**
 * The afro as exactly 100 curls, the same on every render and on every
 * machine (it is drawn on the server and again on the client).
 *
 * A hexagonal packing inside the afro's outline, minus the face. The 100
 * closest to the centre are kept, so the outline stays round.
 *
 * Shaving order: the clipper runs down the middle and the strip widens,
 * top first. The first thousands show a notch on top; near the end only
 * two side tufts are left.
 */
export function afroCurls(): Curl[] {
    const points: { x: number; y: number; d: number }[] = [];
    const rowHeight = (CURL_SPACING * Math.sqrt(3)) / 2;
    // Columns are counted out from the centre line, so the afro is the
    // same on both sides.
    const reach = Math.ceil(AFRO.rx / CURL_SPACING) + 1;
    let row = 0;
    for (let y = AFRO.cy - AFRO.ry + 4; y <= AFRO.cy + AFRO.ry; y += rowHeight, row++) {
        for (let k = -reach; k <= reach; k++) {
            const x = AFRO.cx + (k + (row % 2 === 0 ? 0 : 0.5)) * CURL_SPACING;
            const d = ((x - AFRO.cx) / AFRO.rx) ** 2 + ((y - AFRO.cy) / AFRO.ry) ** 2;
            if (d > 1) continue;
            const f = ((x - FACE.cx) / FACE.rx) ** 2 + ((y - FACE.cy) / FACE.ry) ** 2;
            if (f < 1) continue;
            points.push({ x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, d });
        }
    }
    const kept = points
        .sort((a, b) => a.d - b.d || a.y - b.y || a.x - b.x)
        .slice(0, PIBE_CURLS);

    const column = (p: { x: number }) =>
        Math.round(Math.abs(p.x - AFRO.cx) / (CURL_SPACING / 2));
    const shave = [...kept].sort(
        (a, b) => column(a) - column(b) || a.y - b.y || a.x - b.x
    );
    const order = new Map(shave.map((p, i) => [p, i]));

    // Painted top to bottom, so lower curls overlap the ones above.
    return kept
        .sort((a, b) => a.y - b.y || a.x - b.x)
        .map((p) => ({ x: p.x, y: p.y, r: CURL_RADIUS, order: order.get(p)! }));
}

/* ───────────────────────── times ───────────────────────── */

const BOGOTA = 'America/Bogota';

function clockTime(at: number, timeZone: string, locale: string): string {
    return new Intl.DateTimeFormat(locale, {
        timeZone,
        hour: 'numeric',
        minute: '2-digit',
        weekday: 'short',
    }).format(at);
}

/**
 * The same instant on the visitor's own clock, or `null` when their clock
 * already agrees with Colombia's (then repeating it is noise).
 */
export function fanLocalTime(
    at: number,
    timeZone: string | undefined,
    locale: string
): string | null {
    if (!timeZone) return null;
    try {
        const theirs = clockTime(at, timeZone, locale);
        return theirs === clockTime(at, BOGOTA, locale) ? null : theirs;
    } catch {
        return null;
    }
}

/* ───────────────────────── calendar ───────────────────────── */

function icsStamp(at: number): string {
    return new Date(at).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

function icsText(value: string): string {
    return value
        .replace(/\\/g, '\\\\')
        .replace(/;/g, '\\;')
        .replace(/,/g, '\\,')
        .replace(/\r?\n/g, '\\n');
}

/** RFC 5545: content lines are folded at 75 octets. */
function icsFold(line: string): string {
    const bytes = new TextEncoder();
    const out: string[] = [];
    let current = '';
    for (const char of line) {
        const limit = out.length === 0 ? 75 : 74;
        if (bytes.encode(current + char).length > limit) {
            out.push(current);
            current = char;
        } else {
            current += char;
        }
    }
    out.push(current);
    return out.join('\r\n ');
}

export interface IcsCopy {
    /** One per clock, in order. */
    summaries: readonly [string, string];
    description: string;
    alarm: string;
}

/**
 * "Pon la alarma": both clocks as calendar events with a reminder 30
 * minutes before each. The phone's own calendar does the reminding, so it
 * works without the app installed and without any account.
 */
export function dueloIcs(copy: IcsCopy, stamp: number = DUELO_CLOCKS[0].opens): string {
    const lines = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//Fandi//Duelo de Leyendas//ES',
        'CALSCALE:GREGORIAN',
        'METHOD:PUBLISH',
    ];
    DUELO_CLOCKS.forEach((clock, i) => {
        lines.push(
            'BEGIN:VEVENT',
            `UID:duelo-de-leyendas-reloj-${clock.id}@fandi.app`,
            `DTSTAMP:${icsStamp(stamp)}`,
            `DTSTART:${icsStamp(clock.opens)}`,
            `DTEND:${icsStamp(clock.closes)}`,
            `SUMMARY:${icsText(copy.summaries[i])}`,
            `DESCRIPTION:${icsText(copy.description)}`,
            'URL:https://fandi.app/descargar',
            'BEGIN:VALARM',
            'ACTION:DISPLAY',
            'TRIGGER:-PT30M',
            `DESCRIPTION:${icsText(copy.alarm)}`,
            'END:VALARM',
            'END:VEVENT'
        );
    });
    lines.push('END:VCALENDAR');
    return lines.map(icsFold).join('\r\n') + '\r\n';
}
