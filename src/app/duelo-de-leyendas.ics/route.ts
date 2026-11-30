import { getTranslations } from 'next-intl/server';
import { dueloIcs } from '@/lib/duelo';

/**
 * `/duelo-de-leyendas.ics` — "Pon la alarma": both Fandi clocks of the
 * Duelo de Leyendas as calendar events, each with a reminder 30 minutes
 * before. The phone's own calendar opens it; no app and no account needed.
 *
 * `inline`, not `attachment`: iOS Safari then offers "Add to Calendar"
 * directly instead of saving a file the visitor has to go and find.
 */
export async function GET() {
    const t = await getTranslations('landingV2.duelo.ics');
    const body = dueloIcs({
        summaries: [t('s1'), t('s2')],
        description: t('description'),
        alarm: t('alarm'),
    });
    return new Response(body, {
        headers: {
            'Content-Type': 'text/calendar; charset=utf-8',
            'Content-Disposition': 'inline; filename="duelo-de-leyendas.ics"',
            // The language follows the visitor's cookie.
            'Cache-Control': 'private, max-age=300',
        },
    });
}
