import KanbanBoard from './KanbanBoard';
import { KEYS } from '../../lib/defaults';

const TAGS = ['Project', 'Meeting', 'Follow-up', 'Review', 'Admin', 'Other'];

export default function Office() {
  return (
    <KanbanBoard
      storageKey={KEYS.office}
      eyebrow="Career"
      title="Office tasks"
      subtitle="Meetings, deliverables and follow-ups. Move cards across as you make progress."
      tags={TAGS}
    />
  );
}
