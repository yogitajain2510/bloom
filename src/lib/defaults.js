export const KEYS = {
  settings: 'settings',
  periods: 'cycle-periods',
  cycleSettings: 'cycle-settings',
  cycleLogs: 'cycle-logs',
  meals: 'diet-meals',
  water: 'diet-water',
  dietGoals: 'diet-goals',
  workouts: 'fitness-logs',
  weekPlan: 'fitness-week-plan',
  meditation: 'meditation-sessions',
  journal: 'journal-entries',
  journalVault: 'journal-vault',
  driveFolder: 'drive-folder-bloomjournal',
  learnings: 'journal-learnings',
  events: 'journal-events',
  financeDocs: 'finance-documents',
  tasks: 'planner-tasks',
  goals: 'planner-goals',
  office: 'career-office',
  growth: 'career-growth',
  expenses: 'finance-expenses',
  earnings: 'finance-earnings',
  investments: 'finance-investments',
  paymentModes: 'finance-payment-modes',
  sheetsSync: 'sheets-sync',
};

export const EMPTY_OBJ = {};

export const DEFAULT_SETTINGS = { name: '', currency: 'INR' };

export const DEFAULT_DIET_GOALS = { calories: 1800, protein: 70, water: 8 };

export const DEFAULT_WEEK_PLAN = {
  Mon: { focus: 'Lower body', details: 'Squats 3×12\nHip thrusts 3×10\nWalking lunges 3×10 each\nCalf raises 3×15' },
  Tue: { focus: 'Cardio & core', details: '30 min incline walk\nPlank 3×45s\nDead bug 3×12\nBicycle crunches 3×20' },
  Wed: { focus: 'Upper body', details: 'Push-ups 3×10\nDumbbell rows 3×12\nShoulder press 3×10\nBicep curls 3×12' },
  Thu: { focus: 'Yoga & mobility', details: '45 min flow\nHip openers\nFoam rolling' },
  Fri: { focus: 'Glutes & hamstrings', details: 'Romanian deadlifts 3×10\nGlute bridges 3×15\nCable kickbacks 3×12\nStep-ups 3×10' },
  Sat: { focus: 'HIIT / Dance', details: '20 min HIIT or a dance class' },
  Sun: { focus: 'Rest day', details: 'Gentle walk, stretch & recover' },
};

export const PALETTE = [
  '#A25B68', '#D9A68A', '#B8736C', '#8E6C8A', '#6FA58C', '#E0A040', '#6F95B8',
  '#E8A6B0', '#B08968', '#9C7A8F', '#D4857A', '#7BA0A0', '#C98B6B', '#A78BB0',
  '#D6B25E', '#8FB287', '#E6B8A2', '#7E9CC0', '#B5A48B',
];

const withColors = (names) => names.map((value, i) => ({ value, label: value, color: PALETTE[i % PALETTE.length] }));

/**
 * Recorded as expenses but not counted as spending: card bills (the purchases are logged individually),
 * money moved into investments, and transfers between your own accounts or family.
 */
export const NON_SPEND_CATEGORIES = ['Credit card bills', 'Investments', 'Transfers'];
const NON_SPEND = new Set(NON_SPEND_CATEGORIES);
export const isSpend = (expense) => !NON_SPEND.has(expense.category);

export const EXPENSE_CATEGORIES = [
  ...withColors([
    'Food & dining', 'Groceries', 'Shopping', 'Beauty & self-care', 'Health', 'Fitness', 'Transport', 'Travel',
    'Bills & utilities', 'Rent', 'Home & household', 'Family', 'Entertainment', 'Education', 'Gifts',
    'Splits & shared', 'Taxes & fees', 'Credit card spends', 'Refunds & paybacks', 'Other',
  ]),
  ...NON_SPEND_CATEGORIES.map((value) => ({ value, label: value, color: '#9C8A8E' })),
];

export const INCOME_SOURCES = withColors([
  'Salary', 'Bonus', 'Freelance', 'Business', 'Interest & dividends', 'Investment gains', 'Gift', 'Other',
]);

export const INVESTMENT_TYPES = withColors([
  'Mutual funds', 'Stocks', 'US stocks', 'Fixed deposit', 'PPF / EPF', 'NPS', 'Gold', 'Silver', 'Real estate', 'Crypto', 'Other',
]);

/** Editable in Settings. Expenses paid with a `card: true` mode go to the "Expenses Credit Cards" sheet tab. */
export const DEFAULT_PAYMENT_MODES = [
  { name: 'UPI', card: false },
  { name: 'PhonePe', card: false },
  { name: 'Google Pay', card: false },
  { name: 'CRED', card: false },
  { name: 'Cash', card: false },
  { name: 'Debit Card', card: false },
  { name: 'Bank transfer', card: false },
  { name: 'Slice Credit Card', card: true },
  { name: 'AXIS Bank Credit Card', card: true },
];

export const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD', 'AUD', 'CAD'];

export const AFFIRMATIONS = [
  'You are allowed to bloom at your own pace.',
  'Small steps every day add up to big changes.',
  'Rest is productive. Your body is doing its best.',
  'You are capable of amazing things.',
  'Be gentle with yourself today.',
  'Your future self will thank you for today.',
  'Progress, not perfection.',
  'You deserve the love you keep trying to give everyone else.',
  'Grow through what you go through.',
  'Today is a fresh page. Write something beautiful.',
];
