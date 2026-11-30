'use client';
import dynamic from 'next/dynamic';

const Loaders = dynamic(() => import('./Loaders').then((m) => m.Loaders), { ssr: false });

/* /lab/loaders: ten first-load screens to choose from (sandbox). */
export default function LoadersPage() { return <Loaders />; }
