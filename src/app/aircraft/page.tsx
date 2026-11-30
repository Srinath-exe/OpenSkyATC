import type { Metadata } from 'next';
import { AircraftView } from './view';

export const metadata: Metadata = { title: 'The fleet', description: 'Every aircraft in OpenATC in its own colours: scroll to play one, roll the dice for another.', alternates: { canonical: '/aircraft' } };

/* /aircraft: the plane card (plays as you scroll, a die rolls another livery); /fleet is the full browser. */
export default function AircraftRoute() { return <AircraftView />; }
