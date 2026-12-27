import { motion } from 'framer-motion';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';

/** Animated sliding liquid-glass dark / light theme toggle. */
export default function ThemeToggle({ className = '' }: { className?: string }) {
  const { isDark, toggleTheme } = useTheme();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      role="switch"
      aria-checked={isDark}
      aria-label={`Switch to ${isDark ? 'light' : 'dark'} mode`}
      title={`Switch to ${isDark ? 'light' : 'dark'} mode`}
      className={`relative flex h-9 w-[68px] shrink-0 items-center rounded-full border p-1 transition-all duration-300 backdrop-blur-xl ${
        isDark
          ? 'border-white/15 bg-white/[0.08] shadow-[inset_0_1px_1px_rgba(255,255,255,0.12)]'
          : 'border-primary-500/25 bg-white/75 shadow-[0_4px_16px_rgba(37,99,235,0.12),inset_0_1px_1px_rgba(255,255,255,0.9)]'
      } ${className}`}
    >
      <div className="pointer-events-none flex w-full items-center justify-between px-1.5">
        <Sun className={`h-3.5 w-3.5 transition-opacity ${isDark ? 'text-amber-300/40' : 'text-amber-500 opacity-0'}`} />
        <Moon className={`h-3.5 w-3.5 transition-opacity ${isDark ? 'text-cyan-300 opacity-0' : 'text-slate-400/70'}`} />
      </div>
      <motion.span
        layout
        transition={{ type: 'spring', stiffness: 520, damping: 32 }}
        className={`absolute top-1 flex h-7 w-7 items-center justify-center rounded-full shadow-md ${
          isDark
            ? 'left-[35px] bg-gradient-to-br from-primary-500 to-accent-cyan text-slate-950 shadow-[0_0_14px_rgba(34,211,238,0.5)]'
            : 'left-1 bg-gradient-to-br from-amber-400 to-orange-400 text-white shadow-[0_0_12px_rgba(245,158,11,0.45)]'
        }`}
      >
        <motion.span
          key={isDark ? 'moon' : 'sun'}
          initial={{ rotate: -60, scale: 0.5, opacity: 0 }}
          animate={{ rotate: 0, scale: 1, opacity: 1 }}
          transition={{ duration: 0.28 }}
        >
          {isDark ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
        </motion.span>
      </motion.span>
    </button>
  );
}
