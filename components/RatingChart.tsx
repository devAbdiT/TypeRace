'use client';

import React from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';

export interface RatingHistoryPoint {
  id: string;
  label: string;
  date: string;
  before: number;
  after: number;
  delta: number;
}

interface RatingTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload: RatingHistoryPoint;
  }>;
}

function RatingTooltip({ active, payload }: RatingTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const pt = payload[0].payload;

  return (
    <div className="p-3 rounded-xl bg-[#141414] border border-[#2A2A2A] shadow-2xl font-mono text-xs space-y-1">
      <p className="text-slate-400">
        {new Date(pt.date).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
        })}
      </p>
      <p className="text-white font-bold">Rating: {pt.after}</p>
      <p className={pt.delta >= 0 ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
        {pt.delta >= 0 ? `+${pt.delta}` : pt.delta}
      </p>
    </div>
  );
}

export default function RatingChart({ data }: { data: RatingHistoryPoint[] }) {
  if (data.length === 0) return null;

  return (
    <div className="w-full h-[220px] sm:h-[260px]">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
          <defs>
            <linearGradient id="ratingFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#A855F7" stopOpacity={0.3} />
              <stop offset="95%" stopColor="#A855F7" stopOpacity={0} />
            </linearGradient>
          </defs>

          <CartesianGrid stroke="#262626" strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="label"
            stroke="#64748B"
            tick={{ fill: '#64748B', fontSize: 11, fontFamily: 'monospace' }}
            tickLine={false}
            axisLine={{ stroke: '#2A2A2A' }}
          />
          <YAxis
            stroke="#A855F7"
            tick={{ fill: '#C084FC', fontSize: 11, fontFamily: 'monospace' }}
            tickLine={false}
            axisLine={false}
            domain={['dataMin - 40', 'dataMax + 40']}
          />
          <Tooltip content={<RatingTooltip />} />
          <Area
            type="monotone"
            dataKey="after"
            stroke="#A855F7"
            strokeWidth={3}
            fill="url(#ratingFill)"
            dot={{ r: data.length === 1 ? 6 : 3, fill: '#A855F7', strokeWidth: 0 }}
            activeDot={{ r: 6 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
