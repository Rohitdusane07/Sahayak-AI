import { motion, useInView } from 'framer-motion';
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';

/** Minimal geometric corner crosshair marks inspired by futuristic technical grids. */
export function TechCorners({ className = '' }: { className?: string }) {
  return (
    <div aria-hidden className={`pointer-events-none absolute inset-0 ${className}`}>
      <span className="absolute -left-px -top-px h-2 w-2 border-l border-t border-[#00E5FF]/60" />
      <span className="absolute -right-px -top-px h-2 w-2 border-r border-t border-[#A855F7]/60" />
      <span className="absolute -bottom-px -left-px h-2 w-2 border-b border-l border-[#FF4FD8]/60" />
      <span className="absolute -bottom-px -right-px h-2 w-2 border-b border-r border-[#FFE66D]/60" />
    </div>
  );
}

/** Crisp technical charcoal card with subtle spotlight hover & optional 3D tilt. */
export function GlowCard({
  children,
  className = '',
  tilt = false,
  corners = false,
}: {
  children: ReactNode;
  className?: string;
  tilt?: boolean;
  corners?: boolean;
}) {
  const handleMove = (e: MouseEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    el.style.setProperty('--mx', `${x}px`);
    el.style.setProperty('--my', `${y}px`);
    if (tilt && rect.width > 0 && rect.height > 0) {
      const rx = ((y / rect.height) - 0.5) * -3.5;
      const ry = ((x / rect.width) - 0.5) * 3.5;
      el.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
    }
  };

  const handleLeave = (e: MouseEvent<HTMLDivElement>) => {
    if (tilt) {
      e.currentTarget.style.transform = 'perspective(900px) rotateX(0deg) rotateY(0deg)';
    }
  };

  return (
    <div
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      style={{ transition: 'transform 0.22s ease-out, border-color 0.25s ease, box-shadow 0.25s ease' }}
      className={`glass-card glass-card-hover spotlight-card ${className}`}
    >
      {corners && <TechCorners />}
      {children}
    </div>
  );
}

export function SkeletonCard({ className = '' }: { className?: string }) {
  return <div className={`glass-card skeleton h-28 ${className}`} />;
}

export function SectionHeading({
  eyebrow,
  title,
  subtitle,
  align = 'left',
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  align?: 'left' | 'center';
}) {
  return (
    <div className={align === 'center' ? 'mx-auto max-w-2xl text-center' : 'max-w-2xl'}>
      {eyebrow && (
        <span className="inline-flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.2em] text-ink-muted">
          <span className="h-1.5 w-1.5 rounded-full bg-[#00E5FF] shadow-[0_0_8px_#00E5FF]" />
          {eyebrow}
        </span>
      )}
      <h2 className="mt-3 font-display text-3xl font-bold tracking-tight sm:text-4xl lg:text-[2.75rem] lg:leading-[1.08]">
        {title}
      </h2>
      {subtitle && <p className="mt-3 text-base leading-relaxed text-ink-muted">{subtitle}</p>}
    </div>
  );
}

export function Reveal({ children, delay = 0, className = '' }: { children: ReactNode; delay?: number; className?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.48, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function AnimatedCounter({ value }: { value: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const match = /^([^\d.-]*)(-?[\d,]+(?:\.\d+)?)(.*)$/.exec(value.trim());
  const target = match ? Number(match[2].replace(/,/g, '')) : NaN;
  const decimals = match && match[2].includes('.') ? match[2].split('.')[1].length : 0;
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    if (!inView || !match || Number.isNaN(target)) {
      setDisplay(value);
      return;
    }
    const start = performance.now();
    const duration = 700;
    let raf = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = target * eased;
      const formatted = decimals > 0 ? current.toFixed(decimals) : Math.round(current).toLocaleString();
      setDisplay(`${match[1]}${formatted}${match[3]}`);
      if (progress < 1) raf = requestAnimationFrame(tick);
      else setDisplay(value);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, value, target, decimals]);

  return <span ref={ref}>{display}</span>;
}

type StatTone = 'blue' | 'cyan' | 'purple' | 'green' | 'amber' | 'red';
const toneStyles: Record<StatTone, string> = {
  blue: 'bg-[#3B82F6]/12 text-primary-400 border border-[#3B82F6]/30',
  cyan: 'bg-[#00E5FF]/12 text-accent-cyan border border-[#00E5FF]/30',
  purple: 'bg-[#A855F7]/12 text-accent-purple border border-[#A855F7]/30',
  green: 'bg-[#22C55E]/12 text-ok border border-[#22C55E]/30',
  amber: 'bg-[#FFE66D]/12 text-amber-400 border border-[#FFE66D]/30',
  red: 'bg-[#FF4FD8]/12 text-pink-400 border border-[#FF4FD8]/30',
};

const barToneStyles: Record<StatTone, string> = {
  blue: 'from-[#3B82F6] to-[#00E5FF]',
  cyan: 'from-[#00E5FF] to-[#3B82F6]',
  purple: 'from-[#A855F7] to-[#FF4FD8]',
  green: 'from-[#22C55E] to-[#00E5FF]',
  amber: 'from-[#FFE66D] to-[#FF4FD8]',
  red: 'from-[#FF4FD8] to-[#A855F7]',
};

export function IconBadge({ tone = 'blue', children }: { tone?: StatTone; children: ReactNode }) {
  return <div className={`inline-flex h-9 w-9 items-center justify-center rounded ${toneStyles[tone]}`}>{children}</div>;
}

export function StatCard({
  label,
  value,
  delta,
  icon,
  tone = 'blue',
}: {
  label: string;
  value: string;
  delta?: string;
  icon: ReactNode;
  tone?: StatTone;
}) {
  const up = delta?.startsWith('+');
  return (
    <GlowCard corners className="p-5">
      <div className={`absolute inset-x-0 top-0 h-[1.5px] bg-gradient-to-r ${barToneStyles[tone]}`} />
      <div className="flex items-start justify-between">
        <IconBadge tone={tone}>{icon}</IconBadge>
        {delta && (
          <span className={`font-mono text-[11px] font-medium ${up ? 'text-ok' : 'text-pink-400'}`}>
            {delta}
          </span>
        )}
      </div>
      <p className="mt-4 font-display text-3xl font-bold tracking-tight">
        <AnimatedCounter value={value} />
      </p>
      <p className="mt-1 font-mono text-[11px] uppercase tracking-wider text-ink-muted">{label}</p>
    </GlowCard>
  );
}

export function Badge({ tone, children }: { tone: StatTone; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider ${toneStyles[tone]}`}>
      {children}
    </span>
  );
}
