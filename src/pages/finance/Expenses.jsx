import LedgerPage from './LedgerPage';
import { EXPENSE_CATEGORIES, KEYS } from '../../lib/defaults';

const CONFIG = {
  storageKey: KEYS.expenses,
  kind: 'expense',
  title: 'Expenses',
  subtitle: 'Track every spend, from groceries to that well-deserved treat.',
  categories: EXPENSE_CATEGORIES,
  addLabel: 'Add expense',
};

export default function Expenses() {
  return <LedgerPage config={CONFIG} />;
}
