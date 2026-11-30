import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import LandingV2, { type DueloCampaign } from '@/components/landing-v2/LandingV2';
import { dueloActive, sheetDecision } from '@/lib/duelo';
import {
    APP_STORE_URL,
    PLAY_STORE_URL,
    SMART_APP_BANNER,
} from '@/lib/app-links';
import { FAQ_ORDER } from '@/lib/landing-faq';
import { isDashboardHost } from '@/lib/site-routing';

const SITE = 'https://fandi.app';

/**
 * The link preview while the Duelo de Leyendas campaign runs: when someone
 * forwards fandi.app on WhatsApp, the card shows the legends, not the
 * generic brand card. The page <title> (what search shows) does not change.
 */
const DUELO_SHARE = {
    title: 'Duelo de Leyendas en Fandi: un parche con el Pibe y Puyol',
    description:
        'Compite en vivo por cenar con las leyendas de Colombia y España, parchar con ellas en su hotel o llevarte un balón o una camiseta firmada. Desde 20 mil pesos. 5 y 11 de diciembre.',
    image: {
        url: '/og-duelo.jpg',
        width: 1200,
        height: 630,
        alt: 'Duelo de Leyendas en Fandi: un parche con el Pibe y Puyol. Ahora se gana en Fandi.',
    },
} as const;

/** Everything else (title, icons, the evergreen card) comes from the (public) layout. */
export async function generateMetadata(): Promise<Metadata> {
    const base: Metadata = {
        // iOS Safari: native "Get / Open" banner for the app on top of the page.
        other: SMART_APP_BANNER,
    };
    if (!dueloActive(Date.now())) return base;
    // openGraph and twitter replace the layout's objects whole, so every
    // field is restated here.
    return {
        ...base,
        openGraph: {
            title: DUELO_SHARE.title,
            description: DUELO_SHARE.description,
            type: 'website',
            locale: 'es_CO',
            url: SITE,
            siteName: 'Fandi',
            images: [DUELO_SHARE.image],
        },
        twitter: {
            card: 'summary_large_image',
            title: DUELO_SHARE.title,
            description: DUELO_SHARE.description,
            images: [DUELO_SHARE.image],
        },
    };
}

/**
 * `/` — the Fandi landing page.
 *
 * The implementation lives in components/landing-v2/LandingV2 so this route
 * file stays a thin entry point and can render structured data on the
 * server.
 *
 * The JSON-LD graph describes the organisation, the site, the app and the
 * real FAQ. FAQPage is the one with immediate upside: Google can surface
 * those answers as expandable rich results, and they are exactly the
 * questions that gate a first-time fan (is it rigged, is my money safe, do
 * I have to be at the stadium). MobileApplication ties both store listings
 * to the same entity as the organisation and the site.
 */
export default async function HomePage() {
    const requestHeaders = await headers();
    const host = requestHeaders.get('host');

    // In each environment the public host renders the landing, while the
    // explicit dashboard host opens staff login. Authorization is unchanged.
    if (isDashboardHost(host)) {
        redirect('/login');
    }

    const t = await getTranslations('landingV2');

    // Duelo de Leyendas: the event block is in the page for everyone while
    // the campaign runs. Human external arrivals, including mobile search
    // visits, get the sheet; crawlers and internal navigation do not.
    // The request clock is the point: the campaign switches itself off.
    // eslint-disable-next-line react-hooks/purity -- per-request server render
    const now = Date.now();
    const duelo: DueloCampaign | undefined = dueloActive(now)
        ? {
              now,
              sheet: sheetDecision({
                  now,
                  userAgent: requestHeaders.get('user-agent'),
                  referer: requestHeaders.get('referer'),
                  host,
              }),
          }
        : undefined;

    const jsonLd = {
        '@context': 'https://schema.org',
        '@graph': [
            {
                '@type': 'Organization',
                '@id': `${SITE}/#organization`,
                name: 'Fandi',
                url: SITE,
                logo: `${SITE}/icon-512.png`,
                image: `${SITE}/og-image.jpg`,
                email: 'hola@fandi.app',
                slogan: t('hero.slogan'),
                description: t('hero.sub'),
                areaServed: { '@type': 'Country', name: 'Colombia' },
            },
            {
                '@type': 'WebSite',
                '@id': `${SITE}/#website`,
                url: SITE,
                name: 'Fandi',
                inLanguage: 'es-CO',
                publisher: { '@id': `${SITE}/#organization` },
            },
            {
                '@type': 'MobileApplication',
                '@id': `${SITE}/#app`,
                name: 'Fandi',
                operatingSystem: 'iOS, Android',
                applicationCategory: 'EntertainmentApplication',
                description: t('hero.sub'),
                image: `${SITE}/icon-512.png`,
                downloadUrl: [APP_STORE_URL, PLAY_STORE_URL],
                sameAs: [APP_STORE_URL, PLAY_STORE_URL],
                offers: {
                    '@type': 'Offer',
                    price: 0,
                    priceCurrency: 'COP',
                },
                publisher: { '@id': `${SITE}/#organization` },
                author: { '@id': `${SITE}/#organization` },
            },
            {
                '@type': 'FAQPage',
                '@id': `${SITE}/#faq`,
                mainEntity: FAQ_ORDER.map((i) => ({
                    '@type': 'Question',
                    name: t(`faq.q${i}`),
                    acceptedAnswer: {
                        '@type': 'Answer',
                        text: t(`faq.a${i}`),
                    },
                })),
            },
        ],
    };

    return (
        <>
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
            />
            <LandingV2 duelo={duelo} />
        </>
    );
}
