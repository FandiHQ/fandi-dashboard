import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
    DUELO_CLOCKS,
    DUELO_ENDS,
    DUELO_LEGENDS,
    DUELO_POSTER_COUNT,
    DUELO_ROSTER,
    FANS_PER_CURL,
    PIBE_CURLS,
    afroCurls,
    countdown,
    dueloIcs,
    dueloPhase,
    fanLocalTime,
    nextMoment,
    pibeState,
    sheetDecision,
} from '../duelo.ts';

const at = (iso: string) => Date.parse(iso);
const PHONE =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';

describe('the facts', () => {
    test('the confirmed squads: 21 for Colombia, 18 for Spain', () => {
        assert.equal(DUELO_ROSTER.col.length, 21);
        assert.equal(DUELO_ROSTER.esp.length, 18);
        const names = [...DUELO_ROSTER.col, ...DUELO_ROSTER.esp].map((n) => n.join(' ').trim());
        assert.equal(new Set(names).size, 39);
        assert.equal(DUELO_LEGENDS, 39);
        for (const late of ['Asprilla', 'Arenas', 'Bedoya']) {
            assert.ok(DUELO_ROSTER.col.some(([, family]) => family === late), late);
        }
    });

    test('the printed posters said 36, and nobody was dropped since', () => {
        assert.equal(DUELO_POSTER_COUNT, 36);
        assert.ok(DUELO_LEGENDS >= DUELO_POSTER_COUNT);
    });

    test('both clocks run 6 to 10 p. m. Colombia time, on 5 and 11 December', () => {
        const local = (ms: number) =>
            new Intl.DateTimeFormat('en-GB', {
                timeZone: 'America/Bogota',
                day: '2-digit',
                month: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
            }).format(ms);
        assert.equal(local(DUELO_CLOCKS[0].opens), '05/12, 18:00');
        assert.equal(local(DUELO_CLOCKS[0].closes), '05/12, 22:00');
        assert.equal(local(DUELO_CLOCKS[1].opens), '11/12, 18:00');
        assert.equal(local(DUELO_CLOCKS[1].closes), '11/12, 22:00');
    });
});

describe('dueloPhase / nextMoment', () => {
    test('walks the campaign in order', () => {
        assert.equal(dueloPhase(at('2026-11-29T12:00:00-05:00')), 'before');
        assert.equal(dueloPhase(at('2026-12-05T18:00:00-05:00')), 'clock1');
        assert.equal(dueloPhase(at('2026-12-05T21:59:59-05:00')), 'clock1');
        assert.equal(dueloPhase(at('2026-12-05T22:00:00-05:00')), 'between');
        assert.equal(dueloPhase(at('2026-12-11T19:30:00-05:00')), 'clock2');
        assert.equal(dueloPhase(at('2026-12-11T22:00:00-05:00')), 'over');
    });

    test('counts down to the opening, then to the close while live', () => {
        assert.deepEqual(nextMoment(at('2026-12-01T00:00:00-05:00')), {
            kind: 'opens',
            clock: 1,
            at: DUELO_CLOCKS[0].opens,
        });
        assert.deepEqual(nextMoment(at('2026-12-05T19:00:00-05:00')), {
            kind: 'closes',
            clock: 1,
            at: DUELO_CLOCKS[0].closes,
        });
        assert.deepEqual(nextMoment(at('2026-12-08T00:00:00-05:00')), {
            kind: 'opens',
            clock: 2,
            at: DUELO_CLOCKS[1].opens,
        });
        assert.equal(nextMoment(DUELO_ENDS), null);
    });

    test('countdown splits and never goes negative', () => {
        assert.deepEqual(countdown(((2 * 24 + 3) * 60 + 4) * 60_000 + 5_999), {
            days: 2,
            hours: 3,
            minutes: 4,
            seconds: 5,
        });
        assert.deepEqual(countdown(-5_000), { days: 0, hours: 0, minutes: 0, seconds: 0 });
    });
});

describe('sheetDecision', () => {
    const now = at('2026-12-01T20:00:00-05:00');
    const base = { now, userAgent: PHONE, host: 'fandi.app' };

    test('a scan (no referrer) gets the sheet', () => {
        assert.equal(sheetDecision(base), true);
        assert.equal(sheetDecision({ ...base, referer: '' }), true);
    });

    test('a link from outside gets it too', () => {
        assert.equal(sheetDecision({ ...base, referer: 'https://l.instagram.com/?u=x' }), true);
    });

    test('human arrivals from search results get the sheet on mobile too', () => {
        for (const referer of [
            'https://www.google.com/',
            'https://www.google.com.co/search?q=fandi',
            'https://www.bing.com/search?q=fandi',
            'https://duckduckgo.com/',
        ]) {
            assert.equal(sheetDecision({ ...base, referer }), true, referer);
        }
    });

    test('Android and iPhone browsers use the same entry rule', () => {
        for (const userAgent of [
            PHONE,
            'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36',
            'Mozilla/5.0 (Linux; Android 14; SAMSUNG SM-S928B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/27.0 Chrome/125.0.0.0 Mobile Safari/537.36',
        ]) {
            for (const referer of [undefined, 'https://www.google.com/', 'https://api.whatsapp.com/']) {
                assert.equal(sheetDecision({ ...base, userAgent, referer }), true);
            }
        }
    });

    test('never for a crawler or a link preview', () => {
        for (const userAgent of [
            'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
            'Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
            'facebookexternalhit/1.1',
            'WhatsApp/2.23.20.0',
            'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/130.0.0.0 Safari/537.36',
            '',
        ]) {
            assert.equal(sheetDecision({ ...base, userAgent }), false, userAgent);
        }
        assert.equal(sheetDecision({ ...base, userAgent: null }), false);
    });

    test('not when moving around inside the site', () => {
        assert.equal(sheetDecision({ ...base, referer: 'https://fandi.app/terminos' }), false);
        assert.equal(
            sheetDecision({ ...base, host: 'localhost:3000', referer: 'http://localhost:3000/privacidad' }),
            false
        );
    });

    test('not after the campaign', () => {
        assert.equal(sheetDecision({ ...base, now: DUELO_ENDS }), false);
        assert.equal(sheetDecision({ ...base, now: DUELO_ENDS - 1 }), true);
    });

    test('an unreadable referrer does not hide it', () => {
        assert.equal(sheetDecision({ ...base, referer: 'not a url' }), true);
    });
});

describe('el Pibe', () => {
    test('one curl per thousand registrations', () => {
        assert.deepEqual(pibeState(0), { fallen: 0, bald: false, toNext: 1000, progress: 0 });
        assert.deepEqual(pibeState(999), { fallen: 0, bald: false, toNext: 1, progress: 0.999 });
        assert.deepEqual(pibeState(1000), { fallen: 1, bald: false, toNext: 1000, progress: 0 });
        assert.deepEqual(pibeState(12_431), { fallen: 12, bald: false, toNext: 569, progress: 0.431 });
    });

    test('bald at 100,000 and it stays that way', () => {
        assert.equal(PIBE_CURLS * FANS_PER_CURL, 100_000);
        assert.deepEqual(pibeState(99_999).fallen, 99);
        assert.deepEqual(pibeState(100_000), { fallen: 100, bald: true, toNext: 0, progress: 1 });
        assert.deepEqual(pibeState(250_000), { fallen: 100, bald: true, toNext: 0, progress: 1 });
    });

    test('no number yet reads as a full head of hair', () => {
        for (const fans of [null, undefined, Number.NaN, -3]) {
            assert.deepEqual(pibeState(fans), { fallen: 0, bald: false, toNext: 1000, progress: 0 });
        }
    });

    test('the afro is exactly 100 curls with a full, unique shaving order', () => {
        const curls = afroCurls();
        assert.equal(curls.length, PIBE_CURLS);
        assert.deepEqual(
            curls.map((c) => c.order).sort((a, b) => a - b),
            Array.from({ length: PIBE_CURLS }, (_, i) => i)
        );
        assert.deepEqual(afroCurls(), curls, 'deterministic');
    });

    test('the clipper starts on top, in the middle, and ends at the sides', () => {
        const byOrder = [...afroCurls()].sort((a, b) => a.order - b.order);
        const first = byOrder[0];
        assert.ok(Math.abs(first.x - 160) < 10, `first curl is central (x=${first.x})`);
        const top = Math.min(...byOrder.map((c) => c.y));
        assert.ok(first.y - top < 20, `first curl is on top (y=${first.y}, top=${top})`);
        const last = byOrder[PIBE_CURLS - 1];
        assert.ok(Math.abs(last.x - 160) > 90, `last curl is a side tuft (x=${last.x})`);
    });

    test('no curl grows over the face or outside the drawing', () => {
        for (const c of afroCurls()) {
            const f = ((c.x - 160) / 51) ** 2 + ((c.y - 198) / 62) ** 2;
            assert.ok(f >= 1, `curl over the face at ${c.x},${c.y}`);
            assert.ok(
                c.x - c.r >= 0 && c.x + c.r <= 320 && c.y - c.r >= 0,
                `curl out of frame at ${c.x},${c.y}`
            );
        }
    });
});

describe('fanLocalTime', () => {
    test('nothing to add for a clock that agrees with Colombia', () => {
        assert.equal(fanLocalTime(DUELO_CLOCKS[0].opens, 'America/Bogota', 'es-CO'), null);
        assert.equal(fanLocalTime(DUELO_CLOCKS[0].opens, 'America/Lima', 'es-CO'), null);
    });

    test('shows the fan their own hour, and the day when it changes', () => {
        const madrid = fanLocalTime(DUELO_CLOCKS[0].opens, 'Europe/Madrid', 'es-CO');
        assert.ok(madrid && /12:00/.test(madrid) && /dom/i.test(madrid), String(madrid));
        const la = fanLocalTime(DUELO_CLOCKS[0].opens, 'America/Los_Angeles', 'en-US');
        assert.ok(la && /3:00/.test(la) && /Sat/.test(la), String(la));
        // New York is on Colombia's hour in December: nothing to add.
        assert.equal(fanLocalTime(DUELO_CLOCKS[0].opens, 'America/New_York', 'en-US'), null);
    });

    test('an unknown zone is ignored', () => {
        assert.equal(fanLocalTime(DUELO_CLOCKS[0].opens, 'Mars/Olympus', 'es-CO'), null);
        assert.equal(fanLocalTime(DUELO_CLOCKS[0].opens, undefined, 'es-CO'), null);
    });
});

describe('dueloIcs', () => {
    const ics = dueloIcs({
        summaries: ['Fandi: reloj 1, Duelo de Leyendas', 'Fandi: reloj 2; durante el partido'],
        description: 'Abre Fandi a las 6:00 p. m.\nRecarga antes.',
        alarm: 'Fandi abre en 30 minutos',
    });

    test('two events in UTC with a reminder each', () => {
        assert.equal((ics.match(/BEGIN:VEVENT/g) ?? []).length, 2);
        assert.equal((ics.match(/TRIGGER:-PT30M/g) ?? []).length, 2);
        assert.ok(ics.includes('DTSTART:20261205T230000Z'));
        assert.ok(ics.includes('DTEND:20261206T030000Z'));
        assert.ok(ics.includes('DTSTART:20261211T230000Z'));
    });

    test('escapes text and uses CRLF with folded lines', () => {
        assert.ok(ics.includes('SUMMARY:Fandi: reloj 1\\, Duelo de Leyendas'));
        assert.ok(ics.includes('reloj 2\\; durante'));
        assert.ok(ics.includes('p. m.\\nRecarga'));
        assert.ok(!/[^\r]\n/.test(ics), 'bare LF');
        const encoder = new TextEncoder();
        for (const line of ics.split('\r\n')) {
            assert.ok(encoder.encode(line).length <= 75, `line too long: ${line}`);
        }
    });
});
