import { Droplets, Moon, ShowerHead, Sun } from 'lucide-react';

export const SKINCARE = {
  id: 'skincare',
  title: 'Skincare',
  subtitle: 'Your AM and PM rituals, plus a shelf to track products and expiry dates.',
  stepsKey: 'skincare-steps',
  checksKey: 'skincare-checks',
  productsKey: 'skincare-products',
  routines: [
    { id: 'am', label: 'Morning', icon: Sun },
    { id: 'pm', label: 'Night', icon: Moon },
  ],
  defaultSteps: {
    am: [
      { id: 'am-1', name: 'Gentle cleanser' },
      { id: 'am-2', name: 'Toner / essence' },
      { id: 'am-3', name: 'Vitamin C serum' },
      { id: 'am-4', name: 'Moisturiser' },
      { id: 'am-5', name: 'Sunscreen SPF 50' },
    ],
    pm: [
      { id: 'pm-1', name: 'Makeup remover / oil cleanse' },
      { id: 'pm-2', name: 'Cleanser' },
      { id: 'pm-3', name: 'Treatment (retinol / AHA)' },
      { id: 'pm-4', name: 'Eye cream' },
      { id: 'pm-5', name: 'Night moisturiser' },
    ],
  },
  productTypes: ['Cleanser', 'Toner', 'Serum', 'Moisturiser', 'Sunscreen', 'Mask', 'Exfoliant', 'Eye care', 'Lip care', 'Other'],
  tips: [
    'Apply products from thinnest to thickest texture.',
    'Sunscreen every single morning, even indoors.',
    'Introduce one new active at a time and patch test.',
    'Don’t mix retinol and strong acids on the same night.',
  ],
};

export const HAIRCARE = {
  id: 'haircare',
  title: 'Haircare',
  subtitle: 'Wash-day rituals, daily care and the products that keep your hair happy.',
  stepsKey: 'haircare-steps',
  checksKey: 'haircare-checks',
  productsKey: 'haircare-products',
  routines: [
    { id: 'wash', label: 'Wash day', icon: ShowerHead },
    { id: 'daily', label: 'Daily care', icon: Droplets },
  ],
  defaultSteps: {
    wash: [
      { id: 'wash-1', name: 'Pre-wash oil massage' },
      { id: 'wash-2', name: 'Shampoo (scalp focus)' },
      { id: 'wash-3', name: 'Conditioner (lengths)' },
      { id: 'wash-4', name: 'Hair mask' },
      { id: 'wash-5', name: 'Leave-in / heat protectant' },
    ],
    daily: [
      { id: 'daily-1', name: 'Scalp massage (2 min)' },
      { id: 'daily-2', name: 'Gentle detangle' },
      { id: 'daily-3', name: 'Serum on ends' },
      { id: 'daily-4', name: 'Loose braid / silk scrunchie at night' },
    ],
  },
  productTypes: ['Shampoo', 'Conditioner', 'Mask', 'Oil', 'Serum', 'Leave-in', 'Styling', 'Heat protectant', 'Other'],
  tips: [
    'Wash with lukewarm water and finish with a cool rinse for shine.',
    'Pat dry with a microfibre towel or cotton tee.',
    'Always use heat protectant before styling.',
    'Get a trim every 8–12 weeks to keep split ends away.',
  ],
};
