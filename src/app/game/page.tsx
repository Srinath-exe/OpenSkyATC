import type { Metadata } from 'next';
import { GamePage } from '@/game/Story/GamePage';

export const metadata: Metadata = { title: 'The game', description: 'What OpenATC is, what it runs by itself, how one spoken call travels, the phone app, and what it is built with.', alternates: { canonical: '/game' } };

export default function GameRoute() { return <GamePage />; }
