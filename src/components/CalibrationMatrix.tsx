'use client';

import { useState, useMemo } from 'react';
import type { CalibrationData, CalibrationDisagreement, Verdict } from '@/lib/types';

interface CalibrationMatrixProps {
  data: CalibrationData;
  onResolve: (evaluationId: string) => void;
}

function agreedColor(rate: number): string {
  if (rate >= 80) return 'bg-pass/25 text-pass';
  if (rate >= 60) return 'bg-inconclusive/20 text-inconclusive';
  return 'bg-fail/20 text-fail';
}

function DisagreementCard({
  item,
  onResolve,
}: {
  item: CalibrationDisagreement;
  onResolve: (evaluationId: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="rounded-xl border border-border bg-card overflow-hidden transition-all hover:shadow-sm">
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex w-full items-start justify-between gap-3 p-4 text-left"
      >
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium leading-snug">{item.question_text}</p>
          <p className="mt-1 text-[10px] text-muted font-mono">{item.submission_id}</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {item.verdicts.map((v, i) => (
            <span
              key={i}
              className={`rounded-full border px-2 py-0.5 text-[10px] font-bold capitalize ${
                v.verdict === 'pass' ? 'text-pass bg-pass/10 border-pass/20' :
                v.verdict === 'fail' ? 'text-fail bg-fail/10 border-fail/20' :
                'text-inconclusive bg-inconclusive/10 border-inconclusive/20'
              }`}
            >
              {v.verdict}
            </span>
          ))}
          <span className="text-muted text-xs ml-1">{expanded ? '▲' : '▼'}</span>
        </div>
      </button>

      {expanded && (
        <div className="border-t border-border bg-background/50 p-4 space-y-3">
          {item.verdicts.map((v) => (
            <div key={v.evaluation_id} className="flex items-start gap-3">
              <span className={`mt-0.5 shrink-0 flex h-5 w-5 items-center justify-center rounded-full text-xs font-bold ${
                v.verdict === 'pass' ? 'bg-pass/15 text-pass' :
                v.verdict === 'fail' ? 'bg-fail/15 text-fail' :
                'bg-inconclusive/15 text-inconclusive'
              }`}>
                {v.verdict === 'pass' ? '✓' : v.verdict === 'fail' ? '✗' : '?'}
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold">{v.judge_name}</p>
                <p className="mt-0.5 text-xs text-muted leading-relaxed">{v.reasoning || 'No reasoning provided.'}</p>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onResolve(v.evaluation_id);
                }}
                className="shrink-0 rounded-lg border border-copper-border px-3 py-1.5 text-xs font-semibold text-copper transition-colors hover:bg-copper-bg hover:border-copper"
              >
                Override
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function CalibrationMatrix({ data, onResolve }: CalibrationMatrixProps) {
  const [showAllDisagreements, setShowAllDisagreements] = useState(false);
  const [hoveredCell, setHoveredCell] = useState<string | null>(null);

  const visibleDisagreements = showAllDisagreements
    ? data.disagreements
    : data.disagreements.slice(0, 5);

  // Build unique list of judges from pairs
  const judges = useMemo(() => {
    const set = new Map<string, string>();
    data.judge_pairs.forEach((p) => {
      set.set(p.judge_a.id, p.judge_a.name);
      set.set(p.judge_b.id, p.judge_b.name);
    });
    return Array.from(set.entries()).map(([id, name]) => ({ id, name }));
  }, [data.judge_pairs]);

  // Build lookup: pairKey -> agreement_rate
  const pairLookup = useMemo(() => {
    const map = new Map<string, { rate: number; shared: number; kappa: number }>();
    data.judge_pairs.forEach((p) => {
      map.set(`${p.judge_a.id}::${p.judge_b.id}`, { rate: p.agreement_rate, shared: p.total_shared, kappa: p.cohens_kappa });
      map.set(`${p.judge_b.id}::${p.judge_a.id}`, { rate: p.agreement_rate, shared: p.total_shared, kappa: p.cohens_kappa });
    });
    return map;
  }, [data.judge_pairs]);

  return (
    <div className="space-y-6">
      {/* Summary strip */}
      <div className="flex flex-wrap gap-6 items-center">
        <div className="flex items-center gap-3">
          <div className={`flex h-14 w-14 items-center justify-center rounded-2xl ${
            data.overall_agreement_rate >= 80 ? 'bg-pass/15' :
            data.overall_agreement_rate >= 60 ? 'bg-inconclusive/15' : 'bg-fail/15'
          }`}>
            <span className={`text-2xl font-bold ${
              data.overall_agreement_rate >= 80 ? 'text-pass' :
              data.overall_agreement_rate >= 60 ? 'text-inconclusive' : 'text-fail'
            }`}>
              {data.overall_agreement_rate}%
            </span>
          </div>
          <div>
            <p className="text-sm font-bold">Overall Agreement</p>
            <p className="text-xs text-muted">{data.total_multi_judge_pairs} answers evaluated by 2+ judges</p>
          </div>
        </div>
        <div className="flex gap-4 text-sm">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-pass" />
            <span className="text-muted">{data.agreement_count} agreed</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-fail" />
            <span className="text-muted">{data.disagreement_count} disagreed</span>
          </span>
        </div>
      </div>

      {/* Visual Heatmap Matrix */}
      {judges.length >= 2 && (
        <div>
          <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-muted">
            Judge Agreement Matrix
          </h4>
          <div className="overflow-x-auto overflow-y-visible">
            <div className="inline-block pb-10">
              {/* Column headers */}
              <div className="flex">
                <div className="w-36 shrink-0" /> {/* spacer for row labels */}
                {judges.map((j) => (
                  <div key={j.id} className="w-24 shrink-0 px-1 pb-2 text-center">
                    <p className="text-xs font-semibold truncate" title={j.name}>{j.name}</p>
                  </div>
                ))}
              </div>

              {/* Matrix rows */}
              {judges.map((rowJudge) => (
                <div key={rowJudge.id} className="flex">
                  {/* Row label */}
                  <div className="w-36 shrink-0 flex items-center pr-3">
                    <p className="text-xs font-semibold truncate" title={rowJudge.name}>{rowJudge.name}</p>
                  </div>

                  {/* Cells */}
                  {judges.map((colJudge) => {
                    const cellKey = `${rowJudge.id}::${colJudge.id}`;
                    const isDiagonal = rowJudge.id === colJudge.id;
                    const pair = pairLookup.get(cellKey);
                    const isHovered = hoveredCell === cellKey;

                    if (isDiagonal) {
                      return (
                        <div key={colJudge.id} className="w-24 h-20 shrink-0 p-1">
                          <div className="h-full rounded-xl bg-border/30 flex items-center justify-center">
                            <span className="text-xs text-muted">—</span>
                          </div>
                        </div>
                      );
                    }

                    if (!pair) {
                      return (
                        <div key={colJudge.id} className="w-24 h-20 shrink-0 p-1">
                          <div className="h-full rounded-xl border border-dashed border-border flex items-center justify-center">
                            <span className="text-[10px] text-muted">No data</span>
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div key={colJudge.id} className="w-24 h-20 shrink-0 p-1">
                        <div
                          onMouseEnter={() => setHoveredCell(cellKey)}
                          onMouseLeave={() => setHoveredCell(null)}
                          className={`relative h-full rounded-xl border-2 flex flex-col items-center justify-center cursor-default transition-all ${
                            pair.rate >= 80 ? 'border-pass/30 bg-pass/10' :
                            pair.rate >= 60 ? 'border-inconclusive/30 bg-inconclusive/10' :
                            'border-fail/30 bg-fail/10'
                          } ${isHovered ? 'scale-105 shadow-lg z-10' : ''}`}
                        >
                          <span className={`text-xl font-bold ${
                            pair.rate >= 80 ? 'text-pass' :
                            pair.rate >= 60 ? 'text-inconclusive' : 'text-fail'
                          }`}>
                            {pair.rate}%
                          </span>
                          <span className="text-[10px] text-muted mt-0.5">
                            {pair.shared} shared
                          </span>

                          {/* Hover tooltip — below the cell */}
                          {isHovered && (
                            <div className="absolute top-full mt-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-lg bg-foreground px-3 py-1.5 text-xs text-card shadow-xl z-20">
                              <div className="absolute bottom-full left-1/2 -translate-x-1/2 border-4 border-transparent border-b-foreground" />
                              {pair.rate}% agreement on {pair.shared} evals
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>

          {/* Legend */}
          <div className="mt-3 flex items-center gap-4 text-[10px] text-muted">
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-6 rounded bg-pass/20 border border-pass/30" /> 80%+ Strong
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-6 rounded bg-inconclusive/20 border border-inconclusive/30" /> 60-80% Moderate
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-6 rounded bg-fail/20 border border-fail/30" /> &lt;60% Weak
            </span>
          </div>
        </div>
      )}

      {/* Disagreements */}
      {data.disagreements.length > 0 && (
        <div>
          <div className="mb-3 flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-muted">
              Disagreements to Resolve ({data.disagreement_count})
            </h4>
            <p className="text-[10px] text-muted">Click to expand · Override to resolve</p>
          </div>
          <div className="space-y-2">
            {visibleDisagreements.map((item, i) => (
              <DisagreementCard key={i} item={item} onResolve={onResolve} />
            ))}
          </div>
          {data.disagreements.length > 5 && (
            <button
              onClick={() => setShowAllDisagreements(!showAllDisagreements)}
              className="mt-3 w-full rounded-xl border border-border py-2.5 text-sm font-semibold text-muted transition-all hover:border-copper hover:text-copper"
            >
              {showAllDisagreements
                ? '↑ Show fewer'
                : `↓ Show all ${data.disagreements.length} disagreements`}
            </button>
          )}
        </div>
      )}

      {data.total_multi_judge_pairs === 0 && (
        <div className="rounded-xl border-2 border-dashed border-border py-10 text-center text-muted">
          <p className="font-semibold">No multi-judge evaluations found</p>
          <p className="mt-1 text-sm">Assign 2+ judges to the same question to see calibration data.</p>
        </div>
      )}
    </div>
  );
}
