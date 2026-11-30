'use client';

import { useState } from 'react';
import PibeFigure from '@/components/landing-v2/duelo/PibeFigure';
import { pibeState } from '@/lib/duelo';

const STAGES = [0, 1_000, 5_000, 12_431, 30_000, 60_000, 90_000, 100_000];

export function PibeStages() {
    const [fans, setFans] = useState(3_250);
    const state = pibeState(fans);

    return (
        <main className="min-h-screen bg-blue px-6 py-10 text-white">
            <h1 className="font-hero text-4xl">El Pibe, etapa por etapa</h1>

            <div className="mt-8 flex flex-col items-center gap-4 md:flex-row md:items-end">
                <PibeFigure fallen={state.fallen} className="w-[320px]" label="El Pibe" />
                <label className="flex w-full max-w-md flex-col gap-2 font-space-mono text-sm">
                    {fans.toLocaleString('es-CO')} registros · {state.fallen} rulos menos · faltan{' '}
                    {state.toNext}
                    <input
                        type="range"
                        min={0}
                        max={100_000}
                        step={250}
                        value={fans}
                        onChange={(e) => setFans(Number(e.target.value))}
                    />
                </label>
            </div>

            <div className="mt-12 grid grid-cols-2 gap-6 md:grid-cols-4">
                {STAGES.map((n) => (
                    <figure key={n} className="flex flex-col items-center gap-2">
                        <PibeFigure fallen={pibeState(n).fallen} className="w-full max-w-[220px]" />
                        <figcaption className="font-space-mono text-xs">
                            {n.toLocaleString('es-CO')}
                        </figcaption>
                    </figure>
                ))}
            </div>
        </main>
    );
}
