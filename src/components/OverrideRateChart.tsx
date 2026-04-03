'use client';

interface OverrideRateData {
  judgeName: string;
  judgeId: string;
  totalEvals: number;
  overrideCount: number;
  overrideRate: number;
}

interface OverrideRateChartProps {
  data: OverrideRateData[];
  onJudgeClick: (judgeId: string) => void;
}

export function OverrideRateChart({ data, onJudgeClick }: OverrideRateChartProps) {
  if (data.length === 0) return null;

  const sorted = [...data].sort((a, b) => b.overrideRate - a.overrideRate);

  return (
    <div className="space-y-2">
      {sorted.map((judge) => {
        const color =
          judge.overrideRate <= 10 ? 'bg-pass' :
          judge.overrideRate <= 25 ? 'bg-inconclusive' :
          'bg-fail';
        const textColor =
          judge.overrideRate <= 10 ? 'text-pass' :
          judge.overrideRate <= 25 ? 'text-inconclusive' :
          'text-fail';

        return (
          <button
            key={judge.judgeId}
            onClick={() => onJudgeClick(judge.judgeId)}
            className="flex w-full items-center gap-3 rounded-xl border border-border bg-card p-3 text-left transition-all hover:border-copper-border hover:shadow-sm"
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-sm font-semibold truncate">{judge.judgeName}</span>
                <span className={`text-sm font-bold ${textColor}`}>
                  {judge.overrideRate}%
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-border">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${color}`}
                  style={{ width: `${Math.min(judge.overrideRate, 100)}%` }}
                />
              </div>
              <p className="mt-1 text-xs text-muted">
                {judge.overrideCount} of {judge.totalEvals} overridden
              </p>
            </div>
          </button>
        );
      })}
    </div>
  );
}
