'use client';

import { useState } from 'react';
import { Modal } from './Modal';
import type { Verdict, EnrichedEvaluation, EvaluationOverrideRow } from '@/lib/types';

interface OverrideModalProps {
  evaluation: EnrichedEvaluation;
  existingOverride: EvaluationOverrideRow | null;
  onSubmit: (verdict: Verdict, reason: string) => Promise<void>;
  onRevert: () => Promise<void>;
  onClose: () => void;
}

const VERDICT_OPTIONS: { value: Verdict; label: string; color: string; bg: string; border: string }[] = [
  { value: 'pass', label: 'Pass', color: 'text-pass', bg: 'bg-pass/10', border: 'border-pass' },
  { value: 'fail', label: 'Fail', color: 'text-fail', bg: 'bg-fail/10', border: 'border-fail' },
  { value: 'inconclusive', label: 'Inconclusive', color: 'text-inconclusive', bg: 'bg-inconclusive/10', border: 'border-inconclusive' },
];

export function OverrideModal({ evaluation, existingOverride, onSubmit, onRevert, onClose }: OverrideModalProps) {
  const [selectedVerdict, setSelectedVerdict] = useState<Verdict | null>(
    existingOverride?.override_verdict || null
  );
  const [reason, setReason] = useState(existingOverride?.reason || '');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!selectedVerdict || !reason.trim()) return;
    setSubmitting(true);
    try {
      await onSubmit(selectedVerdict, reason);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevert = async () => {
    setSubmitting(true);
    try {
      await onRevert();
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal isOpen onClose={onClose} title="Override AI Verdict" size="lg">
      {/* Context */}
      <div className="mb-5 rounded-xl border border-border bg-background p-4">
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">Question</p>
            <p className="mt-1 font-medium">{evaluation.questions?.question_text || evaluation.template_id}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">Judge</p>
            <p className="mt-1">
              <span className="rounded-md bg-copper-bg px-2 py-0.5 text-xs font-semibold text-copper">
                {evaluation.judges?.name || 'Unknown'}
              </span>
              <span className="ml-2 text-xs text-muted">{evaluation.judges?.model}</span>
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">Submission</p>
            <p className="mt-1 font-mono text-xs">{evaluation.submission_id}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">AI Verdict</p>
            <p className="mt-1">
              <span className={`rounded-full border px-2 py-0.5 text-xs font-bold capitalize ${
                evaluation.verdict === 'pass' ? 'text-pass bg-pass/10 border-pass/20' :
                evaluation.verdict === 'fail' ? 'text-fail bg-fail/10 border-fail/20' :
                'text-inconclusive bg-inconclusive/10 border-inconclusive/20'
              }`}>
                {evaluation.verdict}
              </span>
            </p>
          </div>
        </div>
        {evaluation.reasoning && (
          <div className="mt-3 border-t border-border pt-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">AI Reasoning</p>
            <p className="mt-1 text-sm text-muted">{evaluation.reasoning}</p>
          </div>
        )}
      </div>

      {/* Verdict selector */}
      <div className="mb-4">
        <label className="mb-2 block text-sm font-semibold">Override Verdict</label>
        <div className="grid grid-cols-3 gap-3">
          {VERDICT_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => setSelectedVerdict(opt.value)}
              className={`rounded-xl border-2 px-4 py-3 text-center font-bold transition-all ${
                selectedVerdict === opt.value
                  ? `${opt.border} ${opt.bg} ${opt.color}`
                  : 'border-border hover:border-copper-border'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Reason */}
      <div className="mb-5">
        <label className="mb-2 block text-sm font-semibold">Reason for Override</label>
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Explain why the AI verdict is incorrect..."
          rows={3}
          className="w-full rounded-lg border border-border bg-background px-4 py-2.5 text-sm transition-colors focus:border-copper focus:outline-none resize-y"
        />
      </div>

      {/* Actions */}
      <div className="flex items-center justify-between">
        <div>
          {existingOverride && (
            <button
              onClick={handleRevert}
              disabled={submitting}
              className="rounded-lg border border-fail/30 px-4 py-2 text-sm font-semibold text-fail transition-colors hover:border-fail hover:bg-fail/10 disabled:opacity-50"
            >
              Revert to AI Verdict
            </button>
          )}
        </div>
        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="rounded-lg border border-border px-4 py-2 text-sm font-semibold transition-colors hover:border-copper"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={!selectedVerdict || !reason.trim() || submitting}
            className="rounded-lg bg-copper px-5 py-2 text-sm font-bold text-white transition-all hover:bg-copper-light disabled:opacity-50"
          >
            {submitting ? 'Saving...' : existingOverride ? 'Update Override' : 'Submit Override'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
