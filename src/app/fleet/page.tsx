'use client';
import dynamic from 'next/dynamic';

const Fleet = dynamic(() => import('@/game/Fleet/Fleet').then((m) => m.Fleet), { ssr: false });

/* /fleet: every aircraft and livery in the game, by airline or by aircraft; each opens as a scroll story. */
export default function FleetPage() { return <Fleet />; }
