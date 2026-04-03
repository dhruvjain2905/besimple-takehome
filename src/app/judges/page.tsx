'use client';

import { useState, useEffect, useCallback } from 'react';
import type { JudgeRow, Provider } from '@/lib/types';

interface ProvidersData {
  providers: Provider[];
  models: Record<string, string[]>;
}

export default function JudgesPage() {
  const [judges, setJudges] = useState<JudgeRow[]>([]);
  const [providersData, setProvidersData] = useState<ProvidersData | null>(null);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form state
  const [name, setName] = useState('');
  const [systemPrompt, setSystemPrompt] = useState('');
  const [provider, setProvider] = useState<Provider>('openai');
  const [model, setModel] = useState('');

  const loadJudges = useCallback(async () => {
    const res = await fetch('/api/judges');
    if (res.ok) setJudges(await res.json());
    setLoading(false);
  }, []);

  const loadProviders = useCallback(async () => {
    const res = await fetch('/api/providers');
    if (res.ok) {
      const data = await res.json();
      setProvidersData(data);
      if (data.providers.length > 0) {
        setProvider(data.providers[0]);
        setModel(data.models[data.providers[0]]?.[0] || '');
      }
    }
  }, []);

  useEffect(() => {
    loadJudges();
    loadProviders();
  }, [loadJudges, loadProviders]);

  const resetForm = () => {
    setName('');
    setSystemPrompt('');
    setProvider(providersData?.providers[0] || 'openai');
    setModel(providersData?.models[providersData?.providers[0] || 'openai']?.[0] || '');
    setEditingId(null);
    setShowForm(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = { name, system_prompt: systemPrompt, provider, model };

    if (editingId) {
      await fetch(`/api/judges/${editingId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    } else {
      await fetch('/api/judges', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    }

    resetForm();
    loadJudges();
  };

  const handleEdit = (judge: JudgeRow) => {
    setName(judge.name);
    setSystemPrompt(judge.system_prompt);
    setProvider(judge.provider);
    setModel(judge.model);
    setEditingId(judge.id);
    setShowForm(true);
  };

  const handleToggleActive = async (judge: JudgeRow) => {
    await fetch(`/api/judges/${judge.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ active: !judge.active }),
    });
    loadJudges();
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this judge? This cannot be undone.')) return;
    await fetch(`/api/judges/${id}`, { method: 'DELETE' });
    loadJudges();
  };

  const providerModels = providersData?.models[provider] || [];

  return (
    <div className="mx-auto max-w-4xl px-6 py-12">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-4xl font-bold" style={{ fontFamily: 'var(--font-display)' }}>
            AI Judges
          </h1>
          <p className="mt-1 text-muted">Create and manage evaluation judges with custom rubrics.</p>
        </div>
        <button
          onClick={() => { resetForm(); setShowForm(!showForm); }}
          className="rounded-xl bg-gradient-to-br from-copper to-copper-light px-5 py-2.5 font-bold text-white shadow-lg shadow-copper/25 transition-all hover:shadow-xl hover:-translate-y-0.5"
        >
          {showForm ? 'Cancel' : '+ New Judge'}
        </button>
      </div>

      {/* Create / Edit Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="mb-8 rounded-2xl border border-border bg-card p-8 shadow-sm animate-fade-in-up"
        >
          <h3 className="mb-6 text-lg font-bold">
            {editingId ? 'Edit Judge' : 'Create New Judge'}
          </h3>

          <div className="mb-4">
            <label className="mb-1.5 block text-sm font-semibold">Name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Strict Factual Checker"
              required
              className="w-full rounded-lg border border-border bg-background px-4 py-2.5 text-sm transition-colors focus:border-copper focus:outline-none"
            />
          </div>

          <div className="mb-4">
            <label className="mb-1.5 block text-sm font-semibold">System Prompt / Rubric</label>
            <textarea
              value={systemPrompt}
              onChange={(e) => setSystemPrompt(e.target.value)}
              placeholder="You are a strict evaluator. A 'pass' means the answer is factually correct and well-reasoned..."
              required
              rows={5}
              className="w-full rounded-lg border border-border bg-background px-4 py-2.5 text-sm transition-colors focus:border-copper focus:outline-none resize-y"
            />
          </div>

          <div className="mb-4 grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1.5 block text-sm font-semibold">Provider</label>
              <select
                value={provider}
                onChange={(e) => {
                  const p = e.target.value as Provider;
                  setProvider(p);
                  setModel(providersData?.models[p]?.[0] || '');
                }}
                className="w-full rounded-lg border border-border bg-background px-4 py-2.5 text-sm transition-colors focus:border-copper focus:outline-none"
              >
                {(providersData?.providers || []).map((p) => (
                  <option key={p} value={p}>
                    {p.charAt(0).toUpperCase() + p.slice(1)}
                  </option>
                ))}
              </select>
              {providersData?.providers.length === 0 && (
                <p className="mt-1 text-xs text-fail">No API keys configured. Set them in .env.local</p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold">Model</label>
              <select
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="w-full rounded-lg border border-border bg-background px-4 py-2.5 text-sm transition-colors focus:border-copper focus:outline-none"
              >
                {providerModels.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="submit"
            className="rounded-xl bg-gradient-to-br from-copper to-copper-light px-6 py-2.5 font-bold text-white shadow-lg shadow-copper/25 transition-all hover:shadow-xl hover:-translate-y-0.5"
          >
            {editingId ? 'Save Changes' : 'Create Judge'}
          </button>
        </form>
      )}

      {/* Judges List */}
      {loading ? (
        <div className="flex items-center justify-center py-16 text-muted">
          <span className="inline-block h-5 w-5 animate-spin rounded-full border-2 border-copper border-t-transparent mr-3" />
          Loading judges...
        </div>
      ) : judges.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-border bg-card py-16 text-center text-muted">
          <div className="mb-2 text-4xl">⚖️</div>
          <p className="font-semibold">No judges yet</p>
          <p className="text-sm">Create your first AI judge to start evaluating.</p>
        </div>
      ) : (
        <div className="grid gap-4">
          {judges.map((judge) => (
            <div
              key={judge.id}
              className={`rounded-2xl border bg-card p-6 shadow-sm transition-all ${
                judge.active ? 'border-border' : 'border-border opacity-60'
              }`}
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <h3 className="font-bold text-lg">{judge.name}</h3>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        judge.active
                          ? 'bg-pass/10 text-pass'
                          : 'bg-muted/10 text-muted'
                      }`}
                    >
                      {judge.active ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                  <p className="text-sm text-muted mb-3 line-clamp-2">
                    {judge.system_prompt}
                  </p>
                  <div className="flex gap-3 text-xs text-muted">
                    <span className="rounded-md bg-copper-bg px-2 py-1 font-semibold text-copper">
                      {judge.provider}
                    </span>
                    <span className="rounded-md bg-background px-2 py-1 border border-border">
                      {judge.model}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 ml-4">
                  <button
                    onClick={() => handleToggleActive(judge)}
                    className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold transition-colors hover:border-copper hover:text-copper"
                  >
                    {judge.active ? 'Deactivate' : 'Activate'}
                  </button>
                  <button
                    onClick={() => handleEdit(judge)}
                    className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold transition-colors hover:border-copper hover:text-copper"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => handleDelete(judge.id)}
                    className="rounded-lg border border-fail/30 px-3 py-1.5 text-xs font-semibold text-fail transition-colors hover:border-fail hover:bg-fail/10"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
