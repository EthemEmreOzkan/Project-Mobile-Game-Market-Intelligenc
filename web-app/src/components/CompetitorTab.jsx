import React, { useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import { Flame, ShieldAlert, CheckCircle2, Info } from 'lucide-react';
import { CATEGORIES, CATEGORY_MAP, COMPETITOR_DATA } from '../data/projectData';

const HEATMAP_COLS = [
  { key: 'Ads_Monetization', label: 'Reklam & P2W', max: 30, hue: 'amber' },
  { key: 'Content_Updates', label: 'İçerik & Güncelleme', max: 25, hue: 'violet' },
  { key: 'Difficulty_Balance', label: 'Zorluk & Denge', max: 15, hue: 'rose' },
  { key: 'Technical_Bugs', label: 'Teknik Hata', max: 8, hue: 'cyan' },
  { key: 'Positive_Gameplay', label: 'Oynanış Memnuniyeti', max: 75, hue: 'emerald' },
];

function getHeatStyle(value, max, hue) {
  const ratio = Math.min(1, Math.max(0.08, value / max));
  const map = {
    amber: `rgba(245, 158, 11, ${(ratio * 0.62).toFixed(2)})`,
    violet: `rgba(139, 92, 246, ${(ratio * 0.62).toFixed(2)})`,
    rose: `rgba(244, 63, 94, ${(ratio * 0.62).toFixed(2)})`,
    cyan: `rgba(6, 182, 212, ${(ratio * 0.62).toFixed(2)})`,
    emerald: `rgba(16, 185, 129, ${(ratio * 0.48).toFixed(2)})`,
  };
  return {
    backgroundColor: map[hue] || 'rgba(255, 255, 255, 0.15)',
    color: '#ffffff',
  };
}

export default function CompetitorTab() {
  const [selectedApp, setSelectedApp] = useState(COMPETITOR_DATA[0].app);
  const [sortBy, setSortBy] = useState('Ads_Monetization');

  const sortedGames = [...COMPETITOR_DATA].sort((a, b) => b[sortBy] - a[sortBy]);
  const activeGame = COMPETITOR_DATA.find((g) => g.app === selectedApp) || COMPETITOR_DATA[0];

  const activeChartData = CATEGORIES.map((cat) => ({
    name: cat.shortLabel,
    fullName: cat.label,
    value: activeGame[cat.id],
    color: cat.color,
  }));

  const complaintSum = (
    activeGame.Ads_Monetization +
    activeGame.Content_Updates +
    activeGame.Difficulty_Balance +
    activeGame.Technical_Bugs
  ).toFixed(2);

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-6">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
              <Flame className="h-4 w-4 text-zinc-300" />
              Rakip Oyunlar Zayıf Nokta Isı Haritası (Çizelge 4.3)
            </h2>
            <p className="text-xs text-zinc-500">
              Açık/beyaz hücreler o kategorideki yüksek yoğunluğu gösterir. Detay için bir oyuna tıklayın.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[11px] text-zinc-500">Sırala:</span>
            {HEATMAP_COLS.map((col) => (
              <button
                key={col.key}
                onClick={() => setSortBy(col.key)}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                  sortBy === col.key
                    ? 'border-white bg-white text-black'
                    : 'border-zinc-800 bg-black text-zinc-400 hover:border-zinc-600 hover:text-white'
                }`}
              >
                {col.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-separate border-spacing-y-1.5 text-left text-xs">
            <thead>
              <tr className="text-zinc-500">
                <th className="px-3 py-2 font-medium">Oyun Adı</th>
                {HEATMAP_COLS.map((col) => (
                  <th key={col.key} className="px-3 py-2 text-center font-medium">
                    {col.label} (%)
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sortedGames.map((row) => {
                const isSelected = row.app === activeGame.app;
                return (
                  <tr
                    key={row.app}
                    onClick={() => setSelectedApp(row.app)}
                    className={`cursor-pointer transition ${
                      isSelected
                        ? 'bg-zinc-900 ring-1 ring-white'
                        : 'bg-black hover:bg-zinc-900/70'
                    }`}
                  >
                    <td className="rounded-l-lg border-y border-l border-zinc-800/80 px-3 py-2.5">
                      <div className="font-semibold text-white">{row.app}</div>
                      <div className="text-[11px] text-zinc-500">{row.genre}</div>
                    </td>
                    {HEATMAP_COLS.map((col, idx) => {
                      const val = row[col.key];
                      const isLast = idx === HEATMAP_COLS.length - 1;
                      return (
                        <td
                          key={col.key}
                          className={`border-y border-zinc-800/80 px-2 py-2 text-center ${
                            isLast ? 'rounded-r-lg border-r' : ''
                          }`}
                        >
                          <div
                            className="mx-auto flex h-9 w-24 items-center justify-center rounded-md border border-zinc-800/80 font-mono text-xs font-semibold"
                            style={getHeatStyle(val, col.max, col.hue)}
                          >
                            %{val.toFixed(2).replace('.', ',')}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Selected Competitor Deep Dive */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-6 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <span className="font-mono text-[11px] text-zinc-500">{activeGame.appId}</span>
              <h3 className="text-base font-bold text-white">{activeGame.app} — Kategori Profili</h3>
            </div>
            <span className="rounded border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-xs text-zinc-300">
              {activeGame.genre}
            </span>
          </div>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={activeChartData}
                layout="vertical"
                margin={{ top: 5, right: 24, left: 20, bottom: 5 }}
              >
                <XAxis
                  type="number"
                  domain={[0, 80]}
                  tickFormatter={(v) => `%${v}`}
                  tick={{ fill: '#71717a', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={90}
                  tick={{ fill: '#d4d4d8', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(v, _n, props) => [`%${Number(v).toFixed(2).replace('.', ',')}`, props.payload.fullName]}
                  contentStyle={{
                    backgroundColor: '#09090b',
                    border: '1px solid #3f3f46',
                    borderRadius: '8px',
                    color: '#ffffff',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="value" radius={[0, 4, 4, 0]} barSize={22}>
                  {activeChartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-zinc-800 bg-zinc-950 p-6 lg:col-span-5">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
              <ShieldAlert className="h-4 w-4 text-zinc-300" />
              Pazar Fırsatı Değerlendirmesi
            </h3>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-zinc-800 bg-black p-3.5">
                <div className="text-[11px] text-zinc-500">Oynanış Memnuniyeti</div>
                <div className="mt-1 font-mono text-xl font-bold text-emerald-400">
                  %{activeGame.Positive_Gameplay.toFixed(2).replace('.', ',')}
                </div>
              </div>
              <div className="rounded-lg border border-zinc-800 bg-black p-3.5">
                <div className="text-[11px] text-zinc-500">Toplam Şikayet Payı</div>
                <div className="mt-1 font-mono text-xl font-bold text-rose-400">
                  %{complaintSum.replace('.', ',')}
                </div>
              </div>
            </div>

            <div className="mt-4 rounded-lg border border-zinc-700 bg-zinc-900/70 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                <Info className="h-4 w-4" />
                En Baskın Zayıf Nokta: {CATEGORY_MAP[activeGame.topWeakness]?.label}
              </div>
              <p className="mt-2 text-xs leading-relaxed text-zinc-300">
                {activeGame.opportunityNote}
              </p>
            </div>
          </div>

          <div className="mt-4 flex items-center gap-2 rounded-lg border border-zinc-800 bg-black px-3.5 py-2.5 text-xs text-zinc-500">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-zinc-300" />
            Tüm yüzdeler `predicted_market_reviews.csv` (18.739 yorum) çıktısından alınmıştır.
          </div>
        </div>
      </div>
    </div>
  );
}
