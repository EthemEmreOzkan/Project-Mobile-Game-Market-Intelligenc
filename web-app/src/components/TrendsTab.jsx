import React, { useState } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { TrendingUp, TrendingDown, Calendar } from 'lucide-react';
import { CATEGORY_MAP, MONTHLY_TRENDS } from '../data/projectData';

const COMPLAINT_SERIES = [
  { key: 'Ads_Monetization', stroke: '#f59e0b' },
  { key: 'Content_Updates', stroke: '#8b5cf6' },
  { key: 'Difficulty_Balance', stroke: '#f43f5e' },
  { key: 'Technical_Bugs', stroke: '#06b6d4' },
];

export default function TrendsTab() {
  const [visible, setVisible] = useState(
    Object.fromEntries(COMPLAINT_SERIES.map((s) => [s.key, true]))
  );

  const toggleKey = (key) => {
    setVisible((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const first = MONTHLY_TRENDS[0];
  const last = MONTHLY_TRENDS[MONTHLY_TRENDS.length - 1];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {COMPLAINT_SERIES.map(({ key, stroke }) => {
          const cat = CATEGORY_MAP[key];
          const delta = last[key] - first[key];
          const isUp = delta > 0;
          return (
            <div key={key} className="rounded-xl border border-zinc-800 bg-zinc-950 p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-400">{cat.label}</span>
                <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: stroke }} />
              </div>
              <div className="mt-2 flex items-baseline justify-between">
                <span className="font-mono text-xl font-bold text-white">
                  %{last[key].toFixed(2).replace('.', ',')}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${
                    isUp
                      ? 'border-rose-500/40 bg-rose-500/10 text-rose-400'
                      : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400'
                  }`}
                >
                  {isUp ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                  {isUp ? '+' : ''}
                  {delta.toFixed(2).replace('.', ',')} puan
                </span>
              </div>
              <p className="mt-1 text-[11px] text-zinc-500">
                2026-07 (%{first[key].toFixed(2).replace('.', ',')}) → 2026-12
              </p>
            </div>
          );
        })}
      </div>

      <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-6">
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
              <Calendar className="h-4 w-4 text-zinc-300" />
              Aylık Oyuncu Şikayet Trendleri — Son 6 Dönem (Şekil 4.5)
            </h2>
            <p className="text-xs text-zinc-500">
              Aylık minimum 100 yorum eşiğiyle filtrelenmiş zaman serisi (2026-07 – 2026-12)
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {COMPLAINT_SERIES.map(({ key, stroke }) => {
              const cat = CATEGORY_MAP[key];
              const active = visible[key];
              return (
                <button
                  key={key}
                  onClick={() => toggleKey(key)}
                  className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                    active
                      ? 'border-zinc-500 bg-zinc-900 text-white'
                      : 'border-zinc-800 bg-black text-zinc-600'
                  }`}
                >
                  <span
                    className="h-2 w-2 rounded-sm"
                    style={{ backgroundColor: active ? stroke : '#3f3f46' }}
                  />
                  {cat.shortLabel}
                </button>
              );
            })}
          </div>
        </div>

        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={MONTHLY_TRENDS} margin={{ top: 10, right: 20, left: -10, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
              <XAxis
                dataKey="period"
                tick={{ fill: '#a1a1aa', fontSize: 12 }}
                axisLine={{ stroke: '#3f3f46' }}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(v) => `%${v}`}
                tick={{ fill: '#71717a', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                formatter={(val, name) => [
                  `%${Number(val).toFixed(2).replace('.', ',')}`,
                  CATEGORY_MAP[name]?.label || name,
                ]}
                contentStyle={{
                  backgroundColor: '#09090b',
                  border: '1px solid #3f3f46',
                  borderRadius: '8px',
                  color: '#ffffff',
                  fontSize: '12px',
                }}
              />
              {COMPLAINT_SERIES.map(
                ({ key, stroke }) =>
                  visible[key] && (
                    <Line
                      key={key}
                      type="monotone"
                      dataKey={key}
                      stroke={stroke}
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: stroke, stroke: '#000000', strokeWidth: 1.5 }}
                      activeDot={{ r: 6 }}
                    />
                  )
              )}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-6">
        <h3 className="mb-3 text-sm font-semibold text-white">
          Dönem Bazlı Şikayet Oranları Tablosu (Çizelge 4.4)
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-zinc-800 text-zinc-500">
                <th className="py-2.5 pr-4 font-medium">Dönem (Yıl-Ay)</th>
                {COMPLAINT_SERIES.map(({ key }) => (
                  <th key={key} className="px-4 py-2.5 text-right font-medium">
                    {CATEGORY_MAP[key].label} (%)
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-900 font-mono">
              {MONTHLY_TRENDS.map((row) => (
                <tr key={row.period} className="hover:bg-zinc-900/60">
                  <td className="py-2.5 pr-4 font-semibold text-white">{row.period}</td>
                  {COMPLAINT_SERIES.map(({ key }) => (
                    <td key={key} className="px-4 py-2.5 text-right text-zinc-300">
                      %{row[key].toFixed(2).replace('.', ',')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
