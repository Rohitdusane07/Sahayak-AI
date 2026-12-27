import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Sparkles, X, MessageCircle, FileUp, Users, ArrowRight } from 'lucide-react';
import RobotMascot from '@/components/RobotMascot';

const PAGE_TIPS: Record<string, { title: string; tip: string }> = {
  '/app': { title: 'Live AI Overview', tip: 'Metrics reflect real MongoDB conversations, leads, and document indexes.' },
  '/app/chat': { title: 'RAG-First Sandbox', tip: 'Test pricing, Hindi/Marathi questions, or trigger escalation to see source badges live.' },
  '/app/knowledge': { title: 'Teach Sahayak', tip: 'Upload PDF, DOCX, or TXT files — chunks and vector embeddings update automatically.' },
  '/app/documents': { title: 'Document Center', tip: 'Reprocess embeddings anytime or delete files to remove their vector chunks cleanly.' },
  '/app/leads': { title: 'Smart CRM', tip: 'Sahayak classifies HOT, WARM, and COLD leads automatically after asking customer consent.' },
  '/app/conversations': { title: 'Transcript Explorer', tip: 'Inspect answer sources and sentiment scores across every customer conversation.' },
  '/app/support': { title: 'Human Escalation', tip: 'Reply to urgent tickets here — messages sync straight back into the customer thread.' },
  '/app/analytics': { title: 'Business Insights', tip: 'Monitor autonomy rate, sentiment distribution, response speed, and language mix.' },
  '/app/settings': { title: 'Customize Sahayak', tip: 'Tune welcome message, fallback behavior, languages, and rebuild the vector index.' },
};

/** Compact animated robot assistant widget guiding users inside the dashboard. */
export default function AssistantWidget() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const tip = PAGE_TIPS[pathname] ?? PAGE_TIPS['/app'];

  return (
    <div className="fixed bottom-5 right-5 z-30 flex flex-col items-end gap-3">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="glass-card w-72 overflow-hidden border-accent-cyan/30 p-4 shadow-glow-cyan"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-accent-cyan" />
                <p className="font-display text-sm font-semibold">{tip.title}</p>
              </div>
              <button onClick={() => setOpen(false)} className="rounded-lg p-1 text-ink-muted hover:bg-white/5 hover:text-ink">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-ink-muted">{tip.tip}</p>
            <div className="mt-3 space-y-1.5 border-t border-white/10 pt-3">
              {[
                { label: 'Test AI Chatbot', icon: MessageCircle, to: '/app/chat' },
                { label: 'Upload Knowledge', icon: FileUp, to: '/app/knowledge' },
                { label: 'View Hot Leads', icon: Users, to: '/app/leads' },
              ].map((action) => (
                <button
                  key={action.to}
                  onClick={() => {
                    navigate(action.to);
                    setOpen(false);
                  }}
                  className="flex w-full items-center justify-between rounded-lg bg-white/[0.03] px-2.5 py-2 text-xs text-ink-muted transition-colors hover:bg-primary-500/15 hover:text-ink"
                >
                  <span className="flex items-center gap-2">
                    <action.icon className="h-3.5 w-3.5 text-accent-cyan" />
                    {action.label}
                  </span>
                  <ArrowRight className="h-3 w-3" />
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button
        type="button"
        onClick={() => setOpen((o) => !o)}
        whileHover={{ scale: 1.06 }}
        whileTap={{ scale: 0.95 }}
        aria-label="Open Sahayak Assistant Guide"
        className="group relative flex h-13 w-13 items-center justify-center overflow-hidden rounded-md border border-[#30323A] bg-[#101116] p-1 shadow-[0_0_24px_rgba(0,229,255,0.2)] transition-colors hover:border-[#00E5FF]"
      >
        <div className="-mt-0.5 scale-[1.2]">
          <RobotMascot size={42} expression={open ? 'responding' : 'idle'} />
        </div>
        <span className="absolute bottom-1 right-1 h-2.5 w-2.5 rounded-full bg-[#00E5FF] shadow-[0_0_8px_#00E5FF]" />
      </motion.button>
    </div>
  );
}
