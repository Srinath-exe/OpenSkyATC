'use client';
import dynamic from 'next/dynamic';

const Showcase = dynamic(() => import('@/game/Showcase/Showcase').then((m) => m.Showcase), { ssr: false });

/* /lab/showcase: one aircraft shown as a scroll-driven sequence of posters (sandbox prototype). */
export default function ShowcasePage() { return <Showcase />; }
