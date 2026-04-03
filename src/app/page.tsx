'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';

interface UploadResult {
  message: string;
  queues: string[];
  submissionCount: number;
}

interface QueueItem {
  id: string;
  name: string;
  created_at: string;
  submissions: { count: number }[];
}

function UploadZone({
  onSuccess,
}: {
  onSuccess: () => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState<UploadResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFile = (f: File) => {
    if (f.type === 'application/json' || f.name.endsWith('.json')) {
      setFile(f);
      setError(null);
      setResult(null);
    } else {
      setError('Please upload a JSON file.');
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const dropped = e.dataTransfer.files[0];
    if (dropped) handleFile(dropped);
  };

  const handleUpload = async () => {
    if (!file) return;
    setUploading(true);
    setError(null);
    setResult(null);

    try {
      const text = await file.text();
      const json = JSON.parse(text);

      const res = await fetch('/api/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(json),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');

      setResult(data);
      setFile(null);
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="mt-6 animate-fade-in-up">
      {/* Drop zone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        className={`relative flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-10 transition-all duration-200 ${
          dragOver
            ? 'border-copper bg-copper-bg scale-[1.01]'
            : file
            ? 'border-copper bg-copper-bg/40'
            : 'border-copper-border hover:border-copper hover:bg-copper-bg/30'
        }`}
      >
        <input
          type="file"
          accept=".json,application/json"
          className="absolute inset-0 cursor-pointer opacity-0"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleFile(f);
          }}
        />

        {file ? (
          <>
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-copper/15 text-2xl">
              📄
            </div>
            <p className="font-bold text-copper">{file.name}</p>
            <p className="mt-1 text-sm text-muted">{(file.size / 1024).toFixed(1)} KB · ready to import</p>
          </>
        ) : (
          <>
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-copper-bg text-2xl">
              📁
            </div>
            <p className="font-semibold">Drop your JSON file here</p>
            <p className="mt-1 text-sm text-muted">or click anywhere to browse</p>
          </>
        )}
      </div>

      {/* Upload button */}
      {file && (
        <button
          onClick={handleUpload}
          disabled={uploading}
          className="mt-4 w-full rounded-xl bg-gradient-to-br from-copper to-copper-light px-6 py-3 font-bold text-white shadow-lg shadow-copper/25 transition-all hover:shadow-xl hover:shadow-copper/35 hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {uploading ? (
            <span className="flex items-center justify-center gap-2">
              <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
              Importing...
            </span>
          ) : (
            'Upload & Import'
          )}
        </button>
      )}

      {error && (
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-fail/30 bg-fail/8 p-4 text-sm text-fail">
          <span className="mt-0.5 shrink-0">✕</span>
          {error}
        </div>
      )}

      {result && (
        <div className="mt-4 rounded-xl border border-pass/30 bg-pass/8 p-4 text-sm text-pass">
          <p className="font-semibold">{result.message}</p>
          {result.queues?.length > 0 && (
            <p className="mt-1 text-pass/80">
              Queues created: {result.queues.join(', ')}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function QueueCard({ queue }: { queue: QueueItem }) {
  const submissionCount = queue.submissions[0]?.count ?? 0;
  const createdDate = new Date(queue.created_at).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <Link
      href={`/queues/${queue.id}`}
      className="group flex flex-col rounded-2xl border border-border bg-card p-6 shadow-sm transition-all duration-200 hover:border-copper hover:shadow-lg hover:-translate-y-1"
    >
      {/* Card header */}
      <div className="mb-4 flex items-start justify-between">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-copper-bg text-lg">
          ⚖️
        </div>
        <span className="text-muted transition-colors group-hover:text-copper">→</span>
      </div>

      {/* Queue name */}
      <h3
        className="mb-1 text-xl font-bold leading-tight transition-colors group-hover:text-copper"
        style={{ fontFamily: 'var(--font-display)' }}
      >
        {queue.name}
      </h3>

      {/* Created date */}
      <p className="mb-4 text-xs text-muted">{createdDate}</p>

      {/* Stats row */}
      <div className="mt-auto flex items-center gap-3">
        <span className="inline-flex items-center gap-1 rounded-lg bg-copper-bg px-2.5 py-1 text-xs font-semibold text-copper">
          <span>📋</span>
          {submissionCount} submission{submissionCount !== 1 ? 's' : ''}
        </span>
      </div>
    </Link>
  );
}

export default function HomePage() {
  const [queues, setQueues] = useState<QueueItem[]>([]);
  const [queuesLoaded, setQueuesLoaded] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const uploadRef = useRef<HTMLDivElement>(null);

  const loadQueues = useCallback(async () => {
    try {
      const res = await fetch('/api/queues');
      if (res.ok) {
        const data = await res.json();
        setQueues(data);
      }
    } finally {
      setQueuesLoaded(true);
    }
  }, []);

  useEffect(() => {
    loadQueues();
  }, [loadQueues]);

  const handleImportSuccess = () => {
    loadQueues();
    // Keep import open so user can see the success message
  };

  const toggleImport = () => {
    const next = !importOpen;
    setImportOpen(next);
    if (next) {
      // Scroll to upload area after animation
      setTimeout(() => {
        uploadRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 100);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-6 py-12">

      {/* ─── Hero ─── */}
      <div className="mb-10 animate-fade-in-up">
        <div className="flex flex-col items-start gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1
              className="text-6xl font-bold leading-none text-copper"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              AI Judge
            </h1>
            <p className="mt-2 max-w-md text-muted">
              Upload annotation submissions, assign AI judges, and evaluate answers automatically.
            </p>
          </div>

          <button
            onClick={toggleImport}
            className={`shrink-0 rounded-xl px-6 py-3 font-bold shadow-lg transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl ${
              importOpen
                ? 'bg-copper-bg border-2 border-copper text-copper shadow-copper/10 hover:shadow-copper/20'
                : 'bg-gradient-to-br from-copper to-copper-light text-white shadow-copper/25 hover:shadow-copper/35'
            }`}
          >
            {importOpen ? '✕ Close Import' : '+ Import Data'}
          </button>
        </div>

        {/* ─── Collapsible upload section ─── */}
        <div
          ref={uploadRef}
          className={`overflow-hidden transition-all duration-300 ease-in-out ${
            importOpen ? 'max-h-[600px] opacity-100 mt-6' : 'max-h-0 opacity-0'
          }`}
        >
          <div className="rounded-2xl border border-copper-border bg-card p-6 shadow-sm">
            <div className="mb-1 flex items-center gap-2">
              <span className="text-lg">📥</span>
              <h2 className="text-lg font-bold">Import Submissions</h2>
            </div>
            <p className="text-sm text-muted">
              Upload a JSON file following the submission format. New queues will be created automatically.
            </p>
            <UploadZone onSuccess={handleImportSuccess} />
          </div>
        </div>
      </div>

      {/* ─── Queues section ─── */}
      <div className="animate-fade-in-up" style={{ animationDelay: '0.1s', animationFillMode: 'both' }}>
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold" style={{ fontFamily: 'var(--font-display)' }}>
              Evaluation Queues
            </h2>
            <p className="text-sm text-muted">
              {queuesLoaded
                ? queues.length === 0
                  ? 'No queues yet — import data to get started'
                  : `${queues.length} queue${queues.length !== 1 ? 's' : ''} available`
                : 'Loading...'}
            </p>
          </div>
        </div>

        {/* Loading skeleton */}
        {!queuesLoaded && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-44 rounded-2xl border border-border bg-card shadow-sm"
                style={{ opacity: 1 - i * 0.2 }}
              >
                <div className="animate-pulse p-6">
                  <div className="mb-4 h-10 w-10 rounded-xl bg-border" />
                  <div className="mb-2 h-5 w-3/4 rounded bg-border" />
                  <div className="mb-4 h-3 w-1/2 rounded bg-border" />
                  <div className="h-6 w-24 rounded-lg bg-border" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Empty state */}
        {queuesLoaded && queues.length === 0 && (
          <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-copper-border bg-card py-20 text-center">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-copper-bg text-3xl">
              📭
            </div>
            <p className="text-lg font-bold">No queues yet</p>
            <p className="mt-1 text-sm text-muted">Import a JSON file to create your first evaluation queue.</p>
            <button
              onClick={toggleImport}
              className="mt-6 rounded-xl bg-gradient-to-br from-copper to-copper-light px-6 py-2.5 text-sm font-bold text-white shadow-lg shadow-copper/25 transition-all hover:-translate-y-0.5 hover:shadow-xl hover:shadow-copper/35"
            >
              + Import Data
            </button>
          </div>
        )}

        {/* Queue grid */}
        {queuesLoaded && queues.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {queues.map((queue, i) => (
              <div
                key={queue.id}
                className="animate-fade-in-up"
                style={{ animationDelay: `${i * 0.06}s`, animationFillMode: 'both' }}
              >
                <QueueCard queue={queue} />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
