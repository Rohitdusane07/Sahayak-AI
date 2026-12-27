import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';

type Expression = 'idle' | 'thinking' | 'responding' | 'waiting';

interface RobotMascotProps {
  size?: number;
  expression?: Expression;
  className?: string;
}

/** Original CSS/SVG robot mascot for Sahayak AI. White metallic body, blue glowing eyes, cyan chest core. */
export default function RobotMascot({ size = 320, expression = 'idle', className = '' }: RobotMascotProps) {
  const [blink, setBlink] = useState(false);

  useEffect(() => {
    const t = setInterval(() => {
      setBlink(true);
      setTimeout(() => setBlink(false), 160);
    }, 3800 + Math.random() * 2400);
    return () => clearInterval(t);
  }, []);

  const eyeSquish = blink ? 0.08 : expression === 'thinking' ? 0.55 : 1;
  const eyeTransition = { duration: blink ? 0.12 : 0.4, ease: 'easeOut' as const };

  return (
    <motion.div
      className={`relative ${className}`}
      style={{ width: size, height: size }}
      animate={{ y: [0, -14, 0] }}
      transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
    >
      {/* ambient glow */}
      <div
        className="absolute inset-0 rounded-full blur-3xl opacity-40"
        style={{
          background:
            'radial-gradient(circle at 50% 45%, rgba(59,130,246,0.5), rgba(34,211,238,0.25) 45%, transparent 70%)',
        }}
      />

      <svg viewBox="0 0 320 320" width="100%" height="100%" role="img" aria-label="Sahayak AI robot mascot">
        <defs>
          <linearGradient id="bodyGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FDFEFF" />
            <stop offset="55%" stopColor="#DDE7F5" />
            <stop offset="100%" stopColor="#AFC0D8" />
          </linearGradient>
          <linearGradient id="headGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="70%" stopColor="#E4ECF8" />
            <stop offset="100%" stopColor="#C3D2E6" />
          </linearGradient>
          <linearGradient id="visorGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0E1B33" />
            <stop offset="100%" stopColor="#16294D" />
          </linearGradient>
          <radialGradient id="coreGrad" cx="50%" cy="40%" r="70%">
            <stop offset="0%" stopColor="#9FF3FF" />
            <stop offset="55%" stopColor="#22D3EE" />
            <stop offset="100%" stopColor="#0E7490" />
          </radialGradient>
          <filter id="softGlow" x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="4" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* antenna */}
        <line x1="160" y1="34" x2="160" y2="58" stroke="#B9C9E0" strokeWidth="5" strokeLinecap="round" />
        <motion.circle
          cx="160" cy="30" r="9" fill="#22D3EE" filter="url(#softGlow)"
          animate={{ opacity: [0.5, 1, 0.5], scale: [0.9, 1.1, 0.9] }}
          transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
        />

        {/* head */}
        <motion.g
          animate={{ rotate: [-2.5, 2.5, -2.5] }}
          transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
          style={{ transformOrigin: '160px 120px' }}
        >
          <rect x="78" y="58" width="164" height="124" rx="42" fill="url(#headGrad)" stroke="#9FB4D0" strokeWidth="2" />
          {/* ears */}
          <rect x="64" y="100" width="16" height="40" rx="8" fill="#B9C9E0" />
          <rect x="240" y="100" width="16" height="40" rx="8" fill="#B9C9E0" />

          {/* visor */}
          <rect x="98" y="86" width="124" height="68" rx="30" fill="url(#visorGrad)" />
          <rect x="98" y="86" width="124" height="68" rx="30" fill="none" stroke="#22D3EE" strokeOpacity="0.45" strokeWidth="1.5" />

          {/* eyes */}
          <g filter="url(#softGlow)">
            <motion.rect
              x="120" y="108" width="18" height="24" rx="9" fill="#5CD9FF"
              animate={{ scaleY: eyeSquish }}
              transition={eyeTransition}
              style={{ transformOrigin: '129px 120px' }}
            />
            <motion.rect
              x="182" y="108" width="18" height="24" rx="9" fill="#5CD9FF"
              animate={{ scaleY: eyeSquish }}
              transition={eyeTransition}
              style={{ transformOrigin: '191px 120px' }}
            />
            {/* eye glints */}
            <circle cx="125" cy="114" r="3" fill="#EAFBFF" opacity={blink ? 0 : 0.9} />
            <circle cx="187" cy="114" r="3" fill="#EAFBFF" opacity={blink ? 0 : 0.9} />
          </g>

          {/* mouth: changes with expression */}
          {expression === 'responding' ? (
            <path d="M142 136 Q160 150 178 136" stroke="#5CD9FF" strokeWidth="5" strokeLinecap="round" fill="none" filter="url(#softGlow)" />
          ) : expression === 'thinking' ? (
            <rect x="148" y="134" width="24" height="5" rx="2.5" fill="#5CD9FF" filter="url(#softGlow)" />
          ) : (
            <path d="M144 136 Q160 146 176 136" stroke="#5CD9FF" strokeWidth="5" strokeLinecap="round" fill="none" filter="url(#softGlow)" />
          )}
        </motion.g>

        {/* neck */}
        <rect x="148" y="180" width="24" height="14" rx="6" fill="#9FB4D0" />

        {/* torso */}
        <motion.g
          animate={{ rotate: [-1, 1, -1] }}
          transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
          style={{ transformOrigin: '160px 200px' }}
        >
          <path
            d="M96 196 Q160 184 224 196 L230 258 Q160 274 90 258 Z"
            fill="url(#bodyGrad)" stroke="#9FB4D0" strokeWidth="2"
          />
          {/* chest core */}
          <circle cx="160" cy="224" r="22" fill="#0E1B33" opacity="0.85" />
          <motion.circle
            cx="160" cy="224" r="13" fill="url(#coreGrad)" filter="url(#softGlow)"
            animate={{ scale: [1, 1.15, 1], opacity: [0.85, 1, 0.85] }}
            transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
          />
          {/* shoulder joints */}
          <circle cx="92" cy="210" r="14" fill="#C3D2E6" stroke="#9FB4D0" strokeWidth="2" />
          <circle cx="228" cy="210" r="14" fill="#C3D2E6" stroke="#9FB4D0" strokeWidth="2" />
          {/* arms */}
          <rect x="66" y="216" width="20" height="52" rx="10" fill="url(#bodyGrad)" stroke="#9FB4D0" strokeWidth="2" transform="rotate(8 76 216)" />
          <rect x="234" y="216" width="20" height="52" rx="10" fill="url(#bodyGrad)" stroke="#9FB4D0" strokeWidth="2" transform="rotate(-8 244 216)" />
        </motion.g>
      </svg>

      {/* thinking dots */}
      {expression === 'thinking' && (
        <div className="absolute -right-2 top-16 flex gap-1 rounded-full bg-night-800/90 px-2.5 py-1.5 border border-accent-cyan/40">
          {[0, 1, 2].map((i) => (
            <motion.span
              key={i}
              className="h-1.5 w-1.5 rounded-full bg-accent-cyan"
              animate={{ opacity: [0.3, 1, 0.3] }}
              transition={{ duration: 1.1, repeat: Infinity, delay: i * 0.2 }}
            />
          ))}
        </div>
      )}
    </motion.div>
  );
}
