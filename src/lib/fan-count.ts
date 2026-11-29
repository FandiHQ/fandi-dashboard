/**
 * How many fans have registered on Fandi: the number behind the landing's
 * live counter (the Pibe loses a curl every thousand).
 *
 * The landing never talks to the API from the visitor's browser. Its own
 * server asks, at most once per window, and hands every visitor the same
 * answer, so a poster campaign that sends thousands of phones here at once
 * costs the API a handful of requests.
 *
 * Kept free of Next and of imports so it runs under `node --test`.
 */

export const FAN_COUNT_TTL_MS = 20_000;
const FAN_COUNT_TIMEOUT_MS = 2_500;

export type FanCountReader = () => Promise<number | null>;

/**
 * Wraps a reader with a time-boxed, single-flight memo.
 *
 * A failed read is remembered for the window too: with the API down, one
 * request per window pays the timeout and everyone else gets the last
 * known number at once (or `null` if there never was one). The number
 * never goes down: a restart behind a load balancer must not make a curl
 * grow back.
 */
export function createFanCounter(
    read: FanCountReader,
    ttlMs: number = FAN_COUNT_TTL_MS,
    clock: () => number = Date.now
): FanCountReader {
    let value: number | null = null;
    let checkedAt = Number.NEGATIVE_INFINITY;
    let inflight: Promise<number | null> | null = null;

    return () => {
        if (clock() - checkedAt < ttlMs) return Promise.resolve(value);
        if (!inflight) {
            inflight = read()
                .catch(() => null)
                .then((fresh) => {
                    if (fresh !== null && Number.isFinite(fresh) && fresh >= 0) {
                        value = Math.max(value ?? 0, Math.floor(fresh));
                    }
                    checkedAt = clock();
                    inflight = null;
                    return value;
                });
        }
        return inflight;
    };
}

/** Reads the count from the API's public endpoint. `null` when it can't. */
export async function readFanCountFromApi(): Promise<number | null> {
    const base = process.env.NEXT_PUBLIC_API_URL;
    if (!base) return null;
    const response = await fetch(new URL('/public/stats/fans', base), {
        cache: 'no-store',
        signal: AbortSignal.timeout(FAN_COUNT_TIMEOUT_MS),
    });
    if (!response.ok) return null;
    const body: unknown = await response.json();
    const fans =
        typeof body === 'object' && body !== null && 'fans' in body
            ? Number((body as { fans: unknown }).fans)
            : Number.NaN;
    return Number.isFinite(fans) ? fans : null;
}

/** One memo per server process. */
export const fanCount = createFanCounter(readFanCountFromApi);
