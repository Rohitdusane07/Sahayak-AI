import { motion, useMotionValue, useSpring } from 'framer-motion';
import { useEffect } from 'react';
import { useTheme } from '@/context/ThemeContext';

interface AmbientBackgroundProps {
  intensity?: 'hero' | 'subtle';
  className?: string;
}

/** Minimalist black technical grid environment with restrained RGB edge glow and cursor-following spotlight. */
export default function AmbientBackground({ intensity = 'subtle', className = '' }: AmbientBackgroundProps) {
  const { isDark } = useTheme();
  const mouseX = useMotionValue(typeof window !== 'undefined' ? window.innerWidth * 0.6 : 720);
  const mouseY = useMotionValue(typeof window !== 'undefined' ? window.innerHeight * 0.35 : 320);
  const smoothX = useSpring(mouseX, { stiffness: 70, damping: 28 });
  const smoothY = useSpring(mouseY, { stiffness: 70, damping: 28 });

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      mouseX.set(e.clientX);
      mouseY.set(e.clientY);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [mouseX, mouseY]);

  return (
    <div aria-hidden className={`pointer-events-none fixed inset-0 -z-10 overflow-hidden transition-colors duration-300 ${className}`}>
      <div className="absolute inset-0 bg-night-950" />

      {/* Thin technical geometric grid */}
      <div
        className="grid-overlay absolute inset-0"
        style={{
          opacity: isDark ? (intensity === 'hero' ? 0.55 : 0.32) : 0.45,
        }}
      />

      {/* Restrained RGB corner/edge illumination (keeps overall surface predominantly black) */}
      {intensity === 'hero' && (
        <>
          <div
            className="absolute right-[8%] top-[14%] h-[420px] w-[420px] rounded-full blur-[150px]"
            style={{ background: isDark ? 'rgba(0,229,255,0.11)' : 'rgba(0,180,216,0.12)' }}
          />
          <div
            className="absolute right-[24%] top-[34%] h-[360px] w-[360px] rounded-full blur-[150px]"
            style={{ background: isDark ? 'rgba(168,85,247,0.11)' : 'rgba(168,85,247,0.1)' }}
          />
        </>
      )}

      {/* Subtle cursor spotlight */}
      <motion.div
        className="absolute h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-[110px]"
        style={{
          left: smoothX,
          top: smoothY,
          background: isDark
            ? 'radial-gradient(circle, rgba(0,229,255,0.08), rgba(168,85,247,0.04) 45%, transparent 72%)'
            : 'radial-gradient(circle, rgba(59,130,246,0.09), transparent 70%)',
        }}
      />
    </div>
  );
}
