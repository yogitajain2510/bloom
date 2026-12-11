import {
  Briefcase, Building2, CalendarCheck, ChartPie, Coins, Droplet, Dumbbell, FolderOpen, Flower2, HeartPulse,
  ListTodo, NotebookPen, Receipt, Rocket, Salad, Sparkles, Sun, Target, TrendingUp, Wallet, Wind, Brain,
} from 'lucide-react';

export const categories = [
  {
    id: 'planner',
    path: '/planner',
    label: 'Planner',
    icon: CalendarCheck,
    description: 'Plan your days and dream big for the long run.',
    items: [
      { path: '/planner/daily', label: 'Daily planner', icon: ListTodo, description: 'Today’s to-dos, priorities and times.' },
      { path: '/planner/goals', label: 'Vision board', icon: Target, description: 'Dreams and big goals broken into steps.' },
    ],
  },
  {
    id: 'finance',
    path: '/finance',
    label: 'Finance',
    icon: Wallet,
    description: 'Know where your money comes from and goes.',
    items: [
      { path: '/finance/expenses', label: 'Expenses', icon: Receipt, description: 'Every rupee you spend, categorised.' },
      { path: '/finance/earnings', label: 'Earnings', icon: Coins, description: 'Salary, freelance and other income.' },
      { path: '/finance/investments', label: 'Investments', icon: TrendingUp, description: 'Your portfolio and returns.' },
      { path: '/finance/reports', label: 'Reports', icon: ChartPie, description: 'Trends, savings rate and insights.' },
      { path: '/finance/documents', label: 'Documents', icon: FolderOpen, description: 'Statements, invoices, tax papers and files.' },
    ],
  },
  {
    id: 'self-care',
    path: '/self-care',
    label: 'Self-care',
    icon: Sparkles,
    description: 'Glow routines for your skin and hair.',
    items: [
      { path: '/self-care/skincare', label: 'Skincare', icon: Sun, description: 'AM/PM routines and your product shelf.' },
      { path: '/self-care/haircare', label: 'Haircare', icon: Flower2, description: 'Wash days, treatments and products.' },
    ],
  },
  {
    id: 'career',
    path: '/career',
    label: 'Career',
    icon: Briefcase,
    description: 'Office work and your growth outside it.',
    items: [
      { path: '/career/office', label: 'Office tasks', icon: Building2, description: 'Meetings, projects and follow-ups.' },
      { path: '/career/growth', label: 'Growth & Upskilling', icon: Rocket, description: 'Job search, learning, certifications and side projects.' },
    ],
  },
  {
    id: 'health',
    path: '/health',
    label: 'Health',
    icon: HeartPulse,
    description: 'Your cycle, nutrition and movement in one place.',
    items: [
      { path: '/health/cycle', label: 'Cycle', icon: Droplet, description: 'Track periods, symptoms and predictions.' },
      { path: '/health/diet', label: 'Diet', icon: Salad, description: 'Log meals, calories and hydration.' },
      { path: '/health/fitness', label: 'Fitness', icon: Dumbbell, description: 'Your weekly gym plan and workouts.' },
    ],
  },
  {
    id: 'mind',
    path: '/mind',
    label: 'Mind',
    icon: Brain,
    description: 'Slow down, breathe and reflect.',
    items: [
      { path: '/mind/meditation', label: 'Meditation', icon: Wind, description: 'Guided breathing with a calming timer.' },
      { path: '/mind/journal', label: 'Journal', icon: NotebookPen, description: 'Diary, learnings log and important events.' },
    ],
  },
];

export function findRoute(pathname) {
  for (const c of categories) {
    if (pathname === c.path) return { category: c };
    const item = c.items.find((i) => pathname.startsWith(i.path));
    if (item) return { category: c, item };
  }
  return {};
}
