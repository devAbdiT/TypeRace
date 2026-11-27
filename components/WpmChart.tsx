'use client';

import React from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import type { WpmHistoryPoint } from '@/lib/stats';

interface WpmChartProps {
  data: WpmHistoryPoint[];
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    name: string;
    value: number;
    payload: WpmHistoryPoint;
  }>;
}

function ChartTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  const point = payload[0].payload;
  const formattedDate = new Date(point.date).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div className="p-3 rounded-xl bg-[#141414] border border-[#2A2A2A] shadow-2xl font-mono text-xs space-y-1">
      <p className="text-slate-400">{formattedDate}</p>
      <p className="text-blue-400 font-bold">WPM: {point.wpm}</p>
      <p className="text-emerald-400 font-semibold">Accuracy: {point.accuracy}%</p>
    </div>
  );
}

export default function WpmChart({ data }: WpmChartProps) {
  if (data.length === 0) return null;

  return (
    <div className="w-full h-[260px] sm:h-[300px]">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 10, right: 8, left: -16, bottom: 0 }}>
          <defs>
            <linearGradient id="accuracyFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#10B981" stopOpacity={0.25} />
              <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
            </linearGradient>
          </defs>

          <CartesianGrid stroke="#262626" strokeDasharray="3 3" vertical={false} />

          <XAxis
            dataKey="label"
            stroke="#64748B"
            tick={{ fill: '#64748B', fontSize: 11, fontFamily: 'monospace' }}
            tickLine={false}
            axisLine={{ stroke: '#2A2A2A' }}
            interval="preserveStartEnd"
          />

          <YAxis
            yAxisId="wpm"
            stroke="#3B82F6"
            tick={{ fill: '#60A5FA', fontSize: 11, fontFamily: 'monospace' }}
            tickLine={false}
            axisLine={false}
            domain={[0, 'auto']}
          />

          <YAxis
            yAxisId="acc"
            orientation="right"
            stroke="#10B981"
            tick={{ fill: '#34D399', fontSize: 11, fontFamily: 'monospace' }}
            tickLine={false}
            axisLine={false}
            domain={[50, 100]}
            hide={false}
          />

          <Tooltip content={<ChartTooltip />} />

          <Legend
            wrapperStyle={{ fontSize: '12px', fontFamily: 'monospace', paddingTop: '8px' }}
          />

          <Area
            yAxisId="acc"
            type="monotone"
            dataKey="accuracy"
            name="Accuracy (%)"
            stroke="#10B981"
            strokeWidth={2}
            fill="url(#accuracyFill)"
            dot={{ r: data.length === 1 ? 5 : 2, fill: '#10B981', strokeWidth: 0 }}
            activeDot={{ r: 5 }}
          />

          <Line
            yAxisId="wpm"
            type="monotone"
            dataKey="wpm"
            name="WPM"
            stroke="#3B82F6"
            strokeWidth={3}
            dot={{ r: data.length === 1 ? 6 : 3, fill: '#3B82F6', strokeWidth: 0 }}
            activeDot={{ r: 6 }}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
