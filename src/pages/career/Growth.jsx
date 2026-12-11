import KanbanBoard from './KanbanBoard';
import { KEYS } from '../../lib/defaults';

const TAGS = ['Job search', 'Learning', 'Certification', 'Networking', 'Side project', 'Other'];

export default function Growth() {
  return (
    <KanbanBoard
      storageKey={KEYS.growth}
      eyebrow="Career"
      title="Growth & Upskilling"
      subtitle="Job applications, courses, networking and side projects: everything that grows you beyond the 9-to-5."
      tags={TAGS}
    />
  );
}
