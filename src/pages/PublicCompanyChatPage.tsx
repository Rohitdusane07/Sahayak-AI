import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Bot, Building2, ExternalLink, Loader2, ShieldCheck } from 'lucide-react';
import AmbientBackground from '@/components/AmbientBackground';
import ChatDemo from '@/components/ChatDemo';
import LazyRobot3D from '@/components/LazyRobot3D';
import ThemeToggle from '@/components/ThemeToggle';
import type { RobotState } from '@/components/Robot3D';
import { apiRequest } from '@/lib/api';

interface PublicStartupInfo {
  name: string;
  slug: string;
  industry?: string;
  description?: string;
  websiteUrl?: string;
  assistantName: string;
  availabilityStatus?: string;
}

export default function PublicCompanyChatPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const [info, setInfo] = useState<PublicStartupInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [robotState, setRobotState] = useState<RobotState>('idle');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    apiRequest<PublicStartupInfo>(`/startups/public/${encodeURIComponent(slug)}`, { skipAuth: true })
      .then((data) => {
        if (!active) return;
        setInfo(data);
      })
      .catch((err) => {
        if (!active) return;
        setError((err as Error).message || 'This company chatbot page was not found.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  return (
    <div className="relative min-h-screen px-4 py-6 sm:px-8">
      <AmbientBackground intensity="subtle" />

      <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between gap-4 border-b border-night-700 pb-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-night-700 bg-night-900">
            <Building2 className="h-5 w-5 text-accent-cyan" />
          </div>
          <div className="min-w-0">
            <h1 className="truncate font-display text-lg font-bold tracking-tight">
              {info?.name || slug || 'Company Assistant'}
            </h1>
            <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
              <span>{info?.industry || 'AI Support'}</span>
              <span className="text-night-700">|</span>
              <span className="inline-flex items-center gap-1 text-ok">
                <ShieldCheck className="h-3 w-3" /> Isolated Knowledge Base
              </span>
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          {info?.websiteUrl && (
            <a
              href={info.websiteUrl.startsWith('http') ? info.websiteUrl : `https://${info.websiteUrl}`}
              target="_blank"
              rel="noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-night-700 bg-night-900/70 px-3 py-1.5 text-xs text-ink-muted transition-colors hover:text-ink"
            >
              Website <ExternalLink className="h-3 w-3" />
            </a>
          )}
          <ThemeToggle />
          <Link to="/login" className="btn-secondary !px-3 !py-1.5 !text-xs">
            Sign In
          </Link>
        </div>
      </header>

      <main className="relative z-10 mx-auto mt-8 max-w-6xl">
        {loading ? (
          <div className="glass-card flex items-center justify-center p-16 text-sm text-ink-muted">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-accent-cyan" />
            Loading company assistant…
          </div>
        ) : error || !info ? (
          <div className="glass-card mx-auto max-w-lg p-10 text-center">
            <Bot className="mx-auto h-10 w-10 text-ink-muted" />
            <h2 className="mt-4 font-display text-xl font-bold">Company page not found</h2>
            <p className="mt-2 text-sm text-ink-muted">{error || 'This public chatbot link is unavailable or disabled.'}</p>
            <Link to="/" className="btn-primary mt-6 inline-flex">
              <ArrowLeft className="h-4 w-4" /> Back to Sahayak AI
            </Link>
          </div>
        ) : (
          <div className="grid items-start gap-8 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-4">
              <div className="glass-card flowing-border p-4">
                <div className="mb-1 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.16em]">
                  <span className="text-ink-muted">{info.assistantName}</span>
                  <span className="text-[#00E5FF]">● {robotState}</span>
                </div>
                <LazyRobot3D state={robotState} height={260} scale={0.9} interactive />
              </div>

              <div className="glass-card p-5 text-sm">
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-accent-cyan">About {info.name}</p>
                <p className="mt-2 leading-relaxed text-ink-muted">
                  {info.description ||
                    `Ask anything about ${info.name}'s products, pricing, FAQs, or policies. Answers are grounded strictly in ${info.name}'s uploaded documents.`}
                </p>
                <p className="mt-4 border-t border-night-700 pt-3 font-mono text-[10px] text-ink-muted/80">
                  Powered by <Link to="/" className="text-accent-cyan hover:underline">Sahayak AI</Link> · Slug: {info.slug}
                </p>
              </div>
            </div>

            <div className="lg:col-span-8">
              <ChatDemo
                mode="public"
                startupSlug={info.slug}
                autoSpeakGreeting={true}
                onRobotStateChange={setRobotState}
              />
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
