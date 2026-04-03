'use client';

import { Modal } from './Modal';
import type { EnrichedEvaluation, Verdict } from '@/lib/types';

interface EvaluationDetailModalProps {
  evaluation: EnrichedEvaluation;
  onClose: () => void;
  onOverride: () => void;
}

function VerdictBadge({ verdict, size = 'sm' }: { verdict: Verdict; size?: 'sm' | 'lg' }) {
  const base = verdict === 'pass'
    ? 'text-pass bg-pass/10 border-pass/20'
    : verdict === 'fail'
    ? 'text-fail bg-fail/10 border-fail/20'
    : 'text-inconclusive bg-inconclusive/10 border-inconclusive/20';

  const sizeClass = size === 'lg' ? 'px-3 py-1 text-sm' : 'px-2 py-0.5 text-xs';
  return (
    <span className={`rounded-full border font-bold capitalize ${base} ${sizeClass}`}>
      {verdict}
    </span>
  );
}

export function EvaluationDetailModal({ evaluation, onClose, onOverride }: EvaluationDetailModalProps) {
  const hasOverride = !!evaluation.override;

  return (
    <Modal isOpen onClose={onClose} title="Evaluation Detail" size="lg">
      <div className="space-y-5">
        {/* Verdicts */}
        <div className="flex items-center gap-4">
          <div className="flex-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted mb-1">
              {hasOverride ? 'Original AI Verdict' : 'AI Verdict'}
            </p>
            <div className="flex items-center gap-2">
              <VerdictBadge verdict={evaluation.verdict} size="lg" />
              {hasOverride && (
                <span className="text-xs text-muted line-through">(overridden)</span>
              )}
            </div>
          </div>
          {hasOverride && (
            <div className="flex-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted mb-1">Human Override</p>
              <VerdictBadge verdict={evaluation.effective_verdict} size="lg" />
            </div>
          )}
        </div>

        {/* Details Grid */}
        <div className="grid grid-cols-2 gap-4 rounded-xl border border-border bg-background p-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">Question</p>
            <p className="mt-1 text-sm font-medium">{evaluation.questions?.question_text || evaluation.template_id}</p>
            <p className="mt-0.5 text-xs text-muted capitalize">
              {evaluation.questions?.question_type?.replace(/_/g, ' ') || ''}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">Judge</p>
            <p className="mt-1">
              <span className="rounded-md bg-copper-bg px-2 py-0.5 text-xs font-semibold text-copper">
                {evaluation.judges?.name || 'Unknown'}
              </span>
            </p>
            <p className="mt-1 text-xs text-muted">
              {evaluation.judges?.provider} / {evaluation.judges?.model}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">Submission</p>
            <p className="mt-1 font-mono text-xs">{evaluation.submission_id}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">Evaluated</p>
            <p className="mt-1 text-sm">
              {new Date(evaluation.created_at).toLocaleDateString('en-US', {
                month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit',
              })}
            </p>
          </div>
        </div>

        {/* Reasoning */}
        <div className="rounded-xl border border-border bg-background p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">AI Reasoning</p>
          <p className="mt-2 text-sm leading-relaxed">
            {evaluation.reasoning || 'No reasoning provided.'}
          </p>
        </div>

        {/* Override reason */}
        {hasOverride && evaluation.override && (
          <div className="rounded-xl border border-copper-border bg-copper-bg/30 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-copper">Override Reason</p>
            <p className="mt-2 text-sm leading-relaxed">{evaluation.override.reason}</p>
            <p className="mt-2 text-xs text-muted">
              Overridden by {evaluation.override.overridden_by} on{' '}
              {new Date(evaluation.override.created_at).toLocaleDateString()}
            </p>
          </div>
        )}

        {/* Actions */}
        <div className="flex justify-end gap-3 pt-2 border-t border-border">
          <button
            onClick={onClose}
            className="rounded-lg border border-border px-4 py-2 text-sm font-semibold transition-colors hover:border-copper"
          >
            Close
          </button>
          <button
            onClick={onOverride}
            className="rounded-lg bg-copper px-5 py-2 text-sm font-bold text-white transition-all hover:bg-copper-light"
          >
            {hasOverride ? 'Edit Override' : 'Override Verdict'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
