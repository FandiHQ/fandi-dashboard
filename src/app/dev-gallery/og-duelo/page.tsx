/**
 * DEV-ONLY: the Duelo de Leyendas share card (1200x630), drawn with the
 * real fonts and tokens, then captured once with headless Chrome and saved
 * as public/og-duelo.jpg. 404 in production builds.
 *
 *   chrome --headless=new --hide-scrollbars --window-size=1200,630 \
 *     --screenshot=og.png http://localhost:3000/dev-gallery/og-duelo
 *
 * WhatsApp, Instagram and iMessage crop the card to the middle; everything
 * that matters sits well inside the edges.
 */
import { notFound } from 'next/navigation';

export default function OgDueloPage() {
    if (process.env.NODE_ENV === 'production') notFound();
    return (
        <main
            className="fixed inset-0 z-[100] flex overflow-hidden bg-blue"
            style={{ width: 1200, height: 630 }}
        >
            {/* The dev-tools badge must not end up in the capture. */}
            <style>{'nextjs-portal{display:none!important}'}</style>
            <div className="flex w-[620px] shrink-0 flex-col justify-center gap-5 px-14">
                {/* eslint-disable-next-line @next/next/no-img-element -- capture page */}
                <img src="/fandi-logo.png" alt="" width={967} height={747} className="h-auto w-[96px]" />
                <p className="label-mono text-[17px] text-lilac">Duelo de Leyendas · 5 y 11 dic</p>
                <p className="font-hero text-[56px] leading-[0.92] text-white">
                    Un parche con el Pibe y Puyol.
                </p>
                <p className="font-hero tilt-hero self-start rounded-[16px] border-2 border-ink bg-white px-4 pb-1 pt-2.5 text-[38px] leading-none text-blue shadow-ext-xl">
                    Ahora se gana en Fandi.
                </p>
                <p className="label-mono text-[17px] text-white">Desde 20 mil pesos · En vivo</p>
            </div>
            <div className="relative flex-1 border-l-2 border-ink">
                {/* eslint-disable-next-line @next/next/no-img-element -- capture page */}
                <img
                    src="/images/duelo/leyendas.webp"
                    alt=""
                    className="absolute inset-0 h-full w-full object-cover object-top"
                />
            </div>
        </main>
    );
}
