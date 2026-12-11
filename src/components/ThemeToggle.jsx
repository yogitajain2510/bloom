import { Moon, Sun } from 'lucide-react';
import { IconButton } from './ui';
import { useTheme } from '../lib/theme';

/** Switches between the light and dark themes; the choice is remembered on this device. */
export default function ThemeToggle() {
  const [theme, setTheme] = useTheme();
  const dark = theme === 'dark';
  return (
    <IconButton
      icon={dark ? Sun : Moon}
      label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
      onClick={() => setTheme(dark ? 'light' : 'dark')}
      size={17}
    />
  );
}
