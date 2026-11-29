import { fanCount } from '@/lib/fan-count';

/**
 * `/pulso` — the landing's live number: `{ "fans": 12431 }`, or
 * `{ "fans": null }` while the API cannot be reached (the page then shows
 * the Pibe with all his hair and no figure, never an error).
 *
 * Always 200 and always cheap: lib/fan-count asks the API at most once per
 * window per server process, whatever the traffic. `max-age=15` lets the
 * browser and any CDN in front share the answer as well.
 *
 * Public by construction: src/proxy.ts only matches /dashboard and /staff.
 */
export const dynamic = 'force-dynamic';

export async function GET() {
    return Response.json(
        { fans: await fanCount() },
        { headers: { 'Cache-Control': 'public, max-age=15' } }
    );
}
