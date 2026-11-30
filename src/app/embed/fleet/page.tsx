import type { Metadata } from 'next';
import { FleetEmbedView } from './view';

export const metadata: Metadata = { title: 'The fleet card', robots: { index: false, follow: false } };

/* /embed/fleet: the /aircraft plane card alone, driven by the page that frames it (src/game/Showcase/FleetEmbed.tsx). */
export default function FleetEmbedRoute() { return <FleetEmbedView />; }
