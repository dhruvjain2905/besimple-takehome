'use client';

import { PieChart, Pie, Cell, ResponsiveContainer } from 'recharts';

interface Stats {
  passCount: number;
  failCount: number;
  inconclusiveCount: number;
}

const SLICES = [
  { key: 'Pass', color: '#22c55e' },
  { key: 'Fail', color: '#ef4444' },
  { key: 'Inconclusive', color: '#f59e0b' },
];

export function VerdictChart({ stats }: { stats: Stats }) {
  const values = [stats.passCount, stats.failCount, stats.inconclusiveCount];
  const total = values.reduce((a, b) => a + b, 0);

  const data = SLICES.map((s, i) => ({
    name: s.key,
    value: values[i],
    color: s.color,
    pct: total > 0 ? Math.round((values[i] / total) * 100) : 0,
  })).filter((d) => d.value > 0);

  if (total === 0) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-muted">
        No data
      </div>
    );
  }

  return (
    <div className="flex items-center gap-5">
      <div className="relative h-36 w-36 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              innerRadius={40}
              outerRadius={64}
              paddingAngle={3}
              dataKey="value"
              animationBegin={0}
              animationDuration={800}
              stroke="none"
            >
              {data.map((entry, i) => (
                <Cell key={i} fill={entry.color} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xl font-bold">{total}</span>
          <span className="text-[10px] text-muted">total</span>
        </div>
      </div>
      <div className="flex flex-col gap-2.5">
        {data.map((d) => (
          <div key={d.name} className="flex items-center gap-2">
            <div className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: d.color }} />
            <span className="text-sm font-bold">{d.value}</span>
            <span className="text-xs text-muted">
              {d.name} ({d.pct}%)
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
