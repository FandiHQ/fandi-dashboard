import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

/**
 * Every text the Duelo de Leyendas pieces ask for exists in both
 * languages. A missing key does not fail the build: next-intl renders the
 * key itself ("LANDINGV2.DUELO.PIBE.EARLY") on the live page, which is
 * exactly what a fan who scans a poster must never see.
 *
 * The keys are read from the components themselves: each file names its
 * namespace in `useTranslations('landingV2.duelo...')` and then calls
 * `t('key')`. Template keys (`t(\`c${clock}Tag\`)`) are covered by the
 * explicit list below.
 */
const DIR = new URL('../../components/landing-v2/duelo/', import.meta.url);

const load = (name: string) =>
    JSON.parse(readFileSync(new URL(`../../../messages/${name}.json`, import.meta.url), 'utf8')) as Record<string, unknown>;

function lookup(root: Record<string, unknown>, path: string): unknown {
    return path.split('.').reduce<unknown>(
        (node, key) => (node && typeof node === 'object' ? (node as Record<string, unknown>)[key] : undefined),
        root
    );
}

/** `{ namespace, key }` for every literal t('…') in the campaign components. */
function literalKeys(): { file: string; path: string }[] {
    const out: { file: string; path: string }[] = [];
    for (const file of readdirSync(DIR).filter((f) => f.endsWith('.tsx'))) {
        const src = readFileSync(new URL(file, DIR), 'utf8');
        // Read top to bottom: several components in one file each bind
        // their own `t`, so a call belongs to the latest binding above it.
        const bindings = new Map<string, string>();
        const token = /const (\w+) = useTranslations\(([^)]*)\)|\b(\w+)(?:\.rich)?\('([\w.]+)'/g;
        for (const m of src.matchAll(token)) {
            if (m[1]) {
                // A namespace built at runtime (`landingV2.duelo.${voice}`)
                // is covered by VOICE_KEYS instead.
                const literal = /^['`]([\w.]+)['`]$/.exec(m[2].trim());
                if (literal) bindings.set(m[1], literal[1]);
                else bindings.delete(m[1]);
            } else if (bindings.has(m[3])) {
                out.push({ file, path: `${bindings.get(m[3])}.${m[4]}` });
            }
        }
    }
    return out;
}

const TEMPLATE_KEYS = [
    ...['1', '2'].flatMap((c) => [`c${c}Tag`, `c${c}Day`, `c${c}Note`]),
    ...['p1', 'p2', 'p3', 'p4', 'p5', 'p6'].flatMap((p) => [p, `${p}Desc`, `${p}Meta`]),
    'auction',
    'chance',
].map((k) => `landingV2.duelo.clocks.${k}`);

const VOICE_KEYS = ['sheet', 'scene'].flatMap((v) =>
    ['how1', 'how2', 'how3', 'how4', 'alarm', 'follow'].map((k) => `landingV2.duelo.${v}.${k}`)
);

const QUICK_KEYS = ['quick1', 'quick2', 'quick3'].flatMap((k) => [
    `landingV2.duelo.sheet.${k}`,
    `landingV2.duelo.sheet.${k}Meta`,
]);

describe('Duelo de Leyendas copy', () => {
    const found = literalKeys();

    test('the scan finds the components (guards the test itself)', () => {
        assert.ok(found.length > 40, `only ${found.length} keys found`);
        assert.ok(found.some((k) => k.path === 'landingV2.duelo.pibe.early'));
    });

    for (const lang of ['es', 'en']) {
        test(`every key the components use exists in ${lang}`, () => {
            const messages = load(lang);
            const paths = [
                ...found.map((k) => k.path),
                ...TEMPLATE_KEYS,
                ...VOICE_KEYS,
                ...QUICK_KEYS,
                ...['col', 'esp'].map((t) => `landingV2.duelo.roster.${t}`),
            ];
            const missing = [...new Set(paths)].filter((p) => typeof lookup(messages, p) !== 'string');
            assert.deepEqual(missing, []);
        });
    }
});
