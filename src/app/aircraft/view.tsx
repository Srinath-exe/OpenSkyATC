'use client';
import dynamic from 'next/dynamic';

export const AircraftView = dynamic(() => import('@/game/Showcase/ShowcasePage').then((m) => m.ShowcasePage), { ssr: false });
