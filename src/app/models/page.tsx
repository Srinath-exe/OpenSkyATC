import type { Metadata } from 'next';
import { ModelsPage } from '@/game/Story/ModelsPage';

export const metadata: Metadata = { title: 'The models', description: 'The small models that hear, read, check and speak in OpenATC: how they were trained, what they score, and what is still wrong.', alternates: { canonical: '/models' } };

export default function ModelsRoute() { return <ModelsPage />; }
