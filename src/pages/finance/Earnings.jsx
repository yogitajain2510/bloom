import LedgerPage from './LedgerPage';
import { INCOME_SOURCES, KEYS } from '../../lib/defaults';

const CONFIG = {
  storageKey: KEYS.earnings,
  kind: 'income',
  title: 'Earnings',
  subtitle: 'Salary, freelance gigs, bonuses: every source of income in one place.',
  categories: INCOME_SOURCES,
  addLabel: 'Add earning',
};

export default function Earnings() {
  return <LedgerPage config={CONFIG} />;
}
