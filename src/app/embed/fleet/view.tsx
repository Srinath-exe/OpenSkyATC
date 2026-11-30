'use client';
import dynamic from 'next/dynamic';

export const FleetEmbedView = dynamic(() => import('@/game/Showcase/FleetEmbed').then((m) => m.FleetEmbed), { ssr: false });
