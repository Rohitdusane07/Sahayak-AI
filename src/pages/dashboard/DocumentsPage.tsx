import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { FileText, Search, Trash2, RefreshCw, Download, Upload, Loader2, AlertCircle } from 'lucide-react';
import { PageHeader } from './PageHeader';
import { GlowCard, Badge, IconBadge } from '@/components/ui';
import { apiRequest, downloadProtectedFile, timeAgo } from '@/lib/api';

interface Doc {
  id: string;
  name: string;
  type: string;
  size: string;
  status: 'UPLOADED' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
  pages: number;
  uploadedAt: string;
  chunks: number;
  errorMessage?: string;
}

const statusTone = { COMPLETED: 'green', PROCESSING: 'amber', UPLOADED: 'blue', FAILED: 'red' } as const;
const statusLabel = { COMPLETED: 'Indexed', PROCESSING: 'Processing', UPLOADED: 'Uploaded', FAILED: 'Failed' } as const;

export default function DocumentsPage() {
  const [docs, setDocs] = useState<Doc[]>([]);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const loadDocs = useCallback(async () => {
    try {
      const params = new URLSearchParams({ limit: '50' });
      const statusMap: Record<string, string> = { Indexed: 'COMPLETED', Processing: 'PROCESSING', Uploaded: 'UPLOADED', Failed: 'FAILED' };
      if (filter !== 'All' && statusMap[filter]) params.set('status', statusMap[filter]);
      if (query.trim()) params.set('search', query.trim());
      const data = await apiRequest<{ items: Doc[] }>(`/documents?${params.toString()}`);
      setDocs(data.items);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [filter, query]);

  useEffect(() => {
    loadDocs();
  }, [loadDocs]);

  const handleUpload = async (file?: File) => {
    if (!file) return;
    setError('');
    setUploading(true);
    try {
      const form = new FormData();
      form.append('file', file);
      await apiRequest('/documents/upload', { method: 'POST', body: form });
      await loadDocs();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiRequest(`/documents/${id}`, { method: 'DELETE' });
      await loadDocs();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleReprocess = async (id: string) => {
    try {
      await apiRequest(`/documents/${id}/reprocess`, { method: 'POST' });
      await loadDocs();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Documents"
        subtitle="Manage every file powering your chatbot's answers."
        action={
          <>
            <input
              ref={inputRef}
              type="file"
              accept=".pdf,.docx,.txt,.md,.csv"
              className="hidden"
              onChange={(e) => {
                handleUpload(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <button onClick={() => inputRef.current?.click()} disabled={uploading} className="btn-primary">
              {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} Upload
            </button>
          </>
        }
      />

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          <AlertCircle className="h-4 w-4 shrink-0" /> {error}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex min-w-52 flex-1 items-center gap-2 rounded-xl border border-white/10 bg-night-800 px-3.5 py-2.5">
          <Search className="h-4 w-4 text-ink-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by file name…"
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

      <GlowCard className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b border-white/10 text-left text-xs uppercase tracking-wide text-ink-muted">
                <th className="px-6 py-4 font-semibold">Document</th>
                <th className="px-6 py-4 font-semibold">Status</th>
                <th className="px-6 py-4 font-semibold">Pages</th>
                <th className="px-6 py-4 font-semibold">Indexed chunks</th>
                <th className="px-6 py-4 font-semibold">Uploaded</th>
                <th className="px-6 py-4 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-ink-muted">
                    <Loader2 className="mr-2 inline h-4 w-4 animate-spin" /> Loading documents…
                  </td>
                </tr>
              ) : (
                <AnimatePresence initial={false}>
                  {docs.map((d) => (
                    <motion.tr
                      key={d.id}
                      layout
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="border-b border-white/5 transition-colors last:border-0 hover:bg-white/[0.03]"
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <IconBadge tone={d.type === 'PDF' ? 'red' : d.type === 'DOCX' ? 'blue' : 'cyan'}>
                            <FileText className="h-4 w-4" />
                          </IconBadge>
                          <div>
                            <p className="font-semibold">{d.name}</p>
                            <p className="text-xs text-ink-muted">{d.type} · {d.size}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <Badge tone={statusTone[d.status]}>{statusLabel[d.status]}</Badge>
                        {d.status === 'FAILED' && d.errorMessage && (
                          <p className="mt-1 max-w-[200px] truncate text-[11px] text-red-400" title={d.errorMessage}>
                            {d.errorMessage}
                          </p>
                        )}
                      </td>
                      <td className="px-6 py-4 text-ink-muted">{d.pages}</td>
                      <td className="px-6 py-4 text-ink-muted">{d.chunks > 0 ? d.chunks : '—'}</td>
                      <td className="px-6 py-4 text-ink-muted">{timeAgo(d.uploadedAt)}</td>
                      <td className="px-6 py-4">
                        <div className="flex justify-end gap-1">
                          <button
                            title="Download"
                            onClick={() => downloadProtectedFile(`/documents/${d.id}/download`, d.name).catch((e) => setError(e.message))}
                            className="rounded-lg p-2 text-ink-muted hover:bg-white/5 hover:text-accent-cyan"
                          >
                            <Download className="h-4 w-4" />
                          </button>
                          <button title="Re-process" onClick={() => handleReprocess(d.id)} className="rounded-lg p-2 text-ink-muted hover:bg-white/5 hover:text-primary-300">
                            <RefreshCw className="h-4 w-4" />
                          </button>
                          <button title="Delete" onClick={() => handleDelete(d.id)} className="rounded-lg p-2 text-ink-muted hover:bg-white/5 hover:text-red-400">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </motion.tr>
                  ))}
                </AnimatePresence>
              )}
            </tbody>
          </table>
        </div>
        {!loading && docs.length === 0 && (
          <div className="p-12 text-center text-sm text-ink-muted">
            No documents found. Adjust your search or upload a new file.
          </div>
        )}
      </GlowCard>
    </div>
  );
}
