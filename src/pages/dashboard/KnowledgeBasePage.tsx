import { useCallback, useEffect, useRef, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { AnimatePresence, motion } from 'framer-motion';
import { CloudUpload, FileText, Search, Trash2, RefreshCw, Eye, Info, Files, Loader2, AlertCircle, ArrowRight, Layers, Cpu, Sparkles, Database, ShieldCheck } from 'lucide-react';
import { PageHeader } from './PageHeader';
import { GlowCard, StatCard, Badge, IconBadge } from '@/components/ui';
import { apiRequest, timeAgo } from '@/lib/api';

interface Doc {
  id: string;
  name: string;
  type: string;
  size: string;
  status: 'UPLOADED' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
  pages: number;
  chunks: number;
  excerpt: string;
  embeddingModel: string;
  errorMessage?: string;
  uploadedAt: string;
}

const statusTone = { COMPLETED: 'green', PROCESSING: 'amber', UPLOADED: 'blue', FAILED: 'red' } as const;
const statusLabel = { COMPLETED: 'Indexed', PROCESSING: 'Processing', UPLOADED: 'Uploaded', FAILED: 'Failed' } as const;

export default function KnowledgeBasePage() {
  const [docs, setDocs] = useState<Doc[]>([]);
  const [counts, setCounts] = useState({ total: 0, completed: 0, processing: 0, uploaded: 0, failed: 0 });
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('All');
  const [selected, setSelected] = useState<Doc | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadDocs = useCallback(async () => {
    try {
      const params = new URLSearchParams({ limit: '50' });
      if (filter !== 'All') {
        const statusMap: Record<string, string> = { Indexed: 'COMPLETED', Processing: 'PROCESSING', Uploaded: 'UPLOADED', Failed: 'FAILED' };
        if (statusMap[filter]) params.set('status', statusMap[filter]);
      }
      if (query.trim()) params.set('search', query.trim());
      const data = await apiRequest<{ items: Doc[]; counts: typeof counts }>(`/knowledge-base?${params.toString()}`);
      setDocs(data.items);
      setCounts(data.counts);
      setSelected((prev) => {
        if (!prev) return data.items[0] ?? null;
        return data.items.find((d) => d.id === prev.id) ?? data.items[0] ?? null;
      });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [filter, query]);

  useEffect(() => {
    loadDocs();
  }, [loadDocs]);

  const uploadFiles = async (files: File[]) => {
    if (!files.length) return;
    setError('');
    setUploading(true);
    try {
      for (const file of files) {
        const form = new FormData();
        form.append('file', file);
        const created = await apiRequest<Doc>('/knowledge-base/upload', {
          method: 'POST',
          body: form,
        });
        setSelected(created);
      }
      await loadDocs();
    } catch (err) {
      setError((err as Error).message || 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: uploadFiles,
    accept: {
      'application/pdf': ['.pdf'],
      'application/x-pdf': ['.pdf'],
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
      'text/plain': ['.txt'],
      'text/markdown': ['.md'],
      'text/csv': ['.csv'],
    },
  });

  const remove = async (id: string) => {
    try {
      await apiRequest(`/knowledge-base/${id}`, { method: 'DELETE' });
      await loadDocs();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const reprocess = async (id: string) => {
    try {
      setError('');
      await apiRequest(`/knowledge-base/${id}/reprocess`, { method: 'POST' });
      await loadDocs();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Knowledge Base"
        subtitle="Everything Sahayak knows about your business lives here."
        action={
          <>
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              accept=".pdf,.docx,.txt,.md,.csv"
              multiple
              onChange={(e) => {
                if (e.target.files) uploadFiles(Array.from(e.target.files));
                e.target.value = '';
              }}
            />
            <button onClick={() => fileInputRef.current?.click()} disabled={uploading} className="btn-primary">
              {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Files className="h-4 w-4" />} Upload documents
            </button>
          </>
        }
      />

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          <AlertCircle className="h-4 w-4 shrink-0" /> {error}
        </div>
      )}

      <div className="glass-card overflow-hidden border-accent-cyan/20 p-5">
        <div className="mb-4 flex items-center justify-between gap-2">
          <p className="flex items-center gap-2 font-display text-sm font-semibold">
            <Info className="h-4 w-4 text-accent-cyan" /> How Sahayak AI Learns From Your Documents
          </p>
          <span className="font-mono text-[10px] uppercase tracking-widest text-accent-cyan">RAG-First Pipeline</span>
        </div>
        <div className="grid gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { icon: FileText, label: 'Document', sub: 'PDF / DOCX / TXT', tone: 'blue' as const },
            { icon: Layers, label: 'Extraction', sub: 'Clean text', tone: 'cyan' as const },
            { icon: Cpu, label: 'Chunking', sub: 'Context windows', tone: 'purple' as const },
            { icon: Sparkles, label: 'Embeddings', sub: 'Semantic vectors', tone: 'cyan' as const },
            { icon: Database, label: 'Vector DB', sub: 'Isolated index', tone: 'blue' as const },
            { icon: ShieldCheck, label: 'AI Knowledge', sub: 'Grounded replies', tone: 'green' as const },
          ].map((stage, idx, arr) => (
            <div key={stage.label} className="relative flex items-center gap-2 rounded-xl border border-white/[0.06] bg-night-900/60 p-3">
              <IconBadge tone={stage.tone}><stage.icon className="h-4 w-4" /></IconBadge>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold">{stage.label}</p>
                <p className="truncate text-[10px] text-ink-muted">{stage.sub}</p>
              </div>
              {idx < arr.length - 1 && (
                <ArrowRight className="hidden lg:block absolute -right-2.5 z-10 h-3.5 w-3.5 text-accent-cyan/70" />
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Documents in knowledge base" value={String(counts.total)} icon={<Files className="h-5 w-5" />} tone="cyan" />
        <StatCard label="Fully indexed" value={String(counts.completed)} icon={<FileText className="h-5 w-5" />} tone="green" />
        <StatCard label="Processing / Uploaded" value={String(counts.processing + counts.uploaded)} icon={<RefreshCw className="h-5 w-5" />} tone="amber" />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <div {...getRootProps()} className={`cursor-pointer rounded-2xl border-2 border-dashed p-10 text-center transition-all duration-300 ${
            isDragActive ? 'border-accent-cyan bg-accent-cyan/10 shadow-glow-cyan' : 'border-white/15 bg-night-800/40 hover:border-primary-500/50 hover:bg-night-800/70'
          }`}>
            <input {...getInputProps()} />
            <motion.div animate={{ y: isDragActive ? -6 : 0 }} className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-primary-500/20 to-accent-cyan/20">
              {uploading ? <Loader2 className="h-7 w-7 animate-spin text-accent-cyan" /> : <CloudUpload className={`h-7 w-7 ${isDragActive ? 'text-accent-cyan' : 'text-primary-300'}`} />}
            </motion.div>
            <p className="mt-4 font-display text-lg font-semibold">
              {uploading ? 'Extracting, chunking & generating embeddings…' : isDragActive ? 'Drop to upload' : 'Drag & drop documents here'}
            </p>
            <p className="mt-1 text-sm text-ink-muted">or click to browse — PDF, DOCX, TXT, MD, CSV up to 10 MB</p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex min-w-52 flex-1 items-center gap-2 rounded-xl border border-white/10 bg-night-800 px-3.5 py-2.5">
              <Search className="h-4 w-4 text-ink-muted" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search documents…"
                className="w-full bg-transparent text-sm outline-none placeholder:text-ink-muted/60"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {['All', 'Indexed', 'Processing', 'Uploaded', 'Failed'].map((f) => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  className={`rounded-lg px-3 py-2 text-xs font-semibold transition-all ${
                    filter === f ? 'border border-primary-500/40 bg-primary-500/20 text-primary-300' : 'border border-white/10 text-ink-muted hover:text-ink'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            {loading ? (
              <div className="flex items-center justify-center p-10 text-sm text-ink-muted">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading knowledge base…
              </div>
            ) : (
              <AnimatePresence initial={false}>
                {docs.map((d) => (
                  <motion.div
                    key={d.id}
                    layout
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: -24 }}
                    onClick={() => setSelected(d)}
                    className={`flex cursor-pointer items-center gap-4 rounded-xl border p-4 transition-all ${
                      selected?.id === d.id ? 'border-primary-500/50 bg-primary-500/5' : 'border-white/5 bg-night-800/50 hover:border-white/15'
                    }`}
                  >
                    <IconBadge tone={d.type === 'PDF' ? 'red' : d.type === 'DOCX' ? 'blue' : 'cyan'}>
                      <FileText className="h-5 w-5" />
                    </IconBadge>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{d.name}</p>
                      <p className="text-xs text-ink-muted">{d.type} · {d.size} · {d.pages} pages · {timeAgo(d.uploadedAt)}</p>
                      {d.status === 'FAILED' && d.errorMessage && (
                        <p className="mt-0.5 truncate text-[11px] text-red-400" title={d.errorMessage}>{d.errorMessage}</p>
                      )}
                    </div>
                    {d.status === 'PROCESSING' && <RefreshCw className="h-4 w-4 animate-spin text-warn" />}
                    <Badge tone={statusTone[d.status]}>{statusLabel[d.status]}</Badge>
                    <div className="flex gap-1">
                      <button title="Preview" onClick={(e) => { e.stopPropagation(); setSelected(d); }} className="rounded-lg p-2 text-ink-muted hover:bg-white/5 hover:text-accent-cyan"><Eye className="h-4 w-4" /></button>
                      <button title="Reprocess embeddings" onClick={(e) => { e.stopPropagation(); reprocess(d.id); }} className="rounded-lg p-2 text-ink-muted hover:bg-white/5 hover:text-primary-300"><RefreshCw className="h-4 w-4" /></button>
                      <button title="Delete" onClick={(e) => { e.stopPropagation(); remove(d.id); }} className="rounded-lg p-2 text-ink-muted hover:bg-white/5 hover:text-red-400"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            )}
            {!loading && docs.length === 0 && (
              <div className="rounded-2xl border border-dashed border-white/10 p-10 text-center text-sm text-ink-muted">
                Your knowledge base is empty. Upload your first document to get started.
              </div>
            )}
          </div>
        </div>

        <div className="xl:col-span-1">
          <GlowCard className="sticky top-24 p-6">
            <h3 className="font-display text-lg font-semibold">Document Preview</h3>
            {selected ? (
              <div className="mt-4">
                <div className="flex items-center gap-3 rounded-xl bg-night-900/70 p-4">
                  <IconBadge tone="cyan"><FileText className="h-6 w-6" /></IconBadge>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{selected.name}</p>
                    <p className="text-xs text-ink-muted">{selected.type} · {selected.size}</p>
                  </div>
                </div>
                <dl className="mt-4 space-y-3 text-sm">
                  {[
                    ['Status', statusLabel[selected.status]],
                    ['Pages', String(selected.pages)],
                    ['Uploaded', timeAgo(selected.uploadedAt)],
                    ['Indexed chunks', selected.chunks > 0 ? String(selected.chunks) : '—'],
                    ['Embeddings', selected.embeddingModel || '—'],
                  ].map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-2 border-b border-white/5 pb-2">
                      <dt className="text-ink-muted">{k}</dt>
                      <dd className="truncate font-medium">{v}</dd>
                    </div>
                  ))}
                </dl>
                <div className="mt-5 rounded-xl bg-night-900/70 p-4">
                  <p className="text-xs font-semibold text-accent-cyan">EXCERPT</p>
                  <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-ink-muted">
                    {selected.excerpt || selected.errorMessage || 'No text preview available yet.'}
                  </p>
                </div>
                <div className="mt-5 flex gap-2">
                  <button onClick={() => reprocess(selected.id)} className="btn-secondary flex-1 !px-3"><RefreshCw className="h-4 w-4" /> Reprocess</button>
                  <button onClick={() => remove(selected.id)} className="btn-secondary flex-1 !px-3 !text-red-400 hover:!border-red-400/40"><Trash2 className="h-4 w-4" /> Delete</button>
                </div>
              </div>
            ) : (
              <p className="mt-4 text-sm text-ink-muted">Select a document to preview its details and indexed content.</p>
            )}
          </GlowCard>
        </div>
      </div>
    </div>
  );
}
