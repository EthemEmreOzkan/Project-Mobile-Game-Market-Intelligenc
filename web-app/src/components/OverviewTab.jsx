import React from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
  PieChart,
  Pie,
} from 'recharts';
import {
  Database,
  Brain,
  AlertTriangle,
  Target,
  Layers,
  ArrowUpRight,
} from 'lucide-react';
import {
  CATEGORY_MAP,
  MARKET_DISTRIBUTION,
  PROJECT_SUMMARY,
  STAR_DISTRIBUTION,
  STRATEGIC_INSIGHTS,
} from '../data/projectData';

export default function OverviewTab({ onNavigate }) {
  const pieData = MARKET_DISTRIBUTION.map((item) => ({
    ...item,
    name: CATEGORY_MAP[item.id]?.label || item.id,
    color: CATEGORY_MAP[item.id]?.color || '#ffffff',
  }));

  const kpis = [
    {
      label: 'Temizlenen Pazar Verisi',
      value: PROJECT_SUMMARY.cleanedReviews.toLocaleString('tr-TR'),
      sub: `${PROJECT_SUMMARY.rawReviews.toLocaleString('tr-TR')} ham yorumdan • ${PROJECT_SUMMARY.gameCount} oyun`,
      icon: Database,
    },
    {
      label: 'En İyi Model (DistilBERT)',
      value: `%${PROJECT_SUMMARY.bestAccuracy.toFixed(2).replace('.', ',')}`,
      sub: `Macro-F1: %${PROJECT_SUMMARY.bestMacroF1.toFixed(2).replace('.', ',')} • Test: ${PROJECT_SUMMARY.testCount.toLocaleString('tr-TR')}`,
      icon: Brain,
    },
    {
      label: 'Toplam Şikayet Oranı',
      value: '%38,43',
      sub: '7.201 aksiyon alınabilir pazar sinyali',
      icon: AlertTriangle,
    },
    {
      label: 'En Büyük Pazar Fırsatı',
      value: '%29,70',
      sub: 'Water Sort Puzzle — Reklam Baskısı',
      icon: Target,
    },
  ];

  return (
    <div className="space-y-6">
      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="rounded-xl border border-zinc-800 bg-zinc-950 p-5 transition hover:border-zinc-600"
            >
              <div className="flex items-start justify-between">
                <span className="text-[11px] font-medium uppercase tracking-widest text-zinc-500">
                  {kpi.label}
                </span>
                <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-2">
                  <Icon className="h-4 w-4 text-zinc-200" />
                </div>
              </div>
              <div className="mt-3 font-mono text-2xl font-bold tracking-tight text-white">
                {kpi.value}
              </div>
              <p className="mt-1 text-xs text-zinc-400">{kpi.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-6 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold tracking-tight text-white">
                Genel Pazar Kategori Dağılımı (18.739 Yorum)
              </h2>
              <p className="text-xs text-zinc-500">
                Fine-tuned DistilBERT çıkarımı • {PROJECT_SUMMARY.dateRange}
              </p>
            </div>
            <button
              onClick={() => onNavigate('competitors')}
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-white hover:text-white"
            >
              Rakip Haritası <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 items-center gap-4 md:grid-cols-12">
            <div className="h-60 md:col-span-5">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="count"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={86}
                    paddingAngle={2}
                    stroke="#000000"
                    strokeWidth={2}
                  >
                    {pieData.map((entry) => (
                      <Cell key={entry.id} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val, name) => [`${Number(val).toLocaleString('tr-TR')} yorum`, name]}
                    contentStyle={{
                      backgroundColor: '#09090b',
                      border: '1px solid #3f3f46',
                      borderRadius: '8px',
                      color: '#ffffff',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="space-y-3.5 md:col-span-7">
              {pieData.map((item) => (
                <div key={item.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 font-medium text-zinc-200">
                      <span
                        className="h-2.5 w-2.5 rounded-sm border border-zinc-700"
                        style={{ backgroundColor: item.color }}
                      />
                      {item.name}
                    </span>
                    <span className="font-mono text-zinc-300">
                      {item.count.toLocaleString('tr-TR')}{' '}
                      <span className="text-zinc-500">
                        (%{item.share.toFixed(2).replace('.', ',')})
                      </span>
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-900">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${item.share}%`, backgroundColor: item.color }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Star Distribution */}
        <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-6 lg:col-span-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold tracking-tight text-white">
              Yıldız Puanı Dağılımı (Bimodal Yapı)
            </h2>
            <p className="text-xs text-zinc-500">
              Oyuncular ağırlıklı olarak 5★ (9.748) veya 1★ (4.773) uçlarında toplanıyor
            </p>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={STAR_DISTRIBUTION} margin={{ top: 10, right: 8, left: -12, bottom: 0 }}>
                <XAxis
                  dataKey="star"
                  tick={{ fill: '#a1a1aa', fontSize: 11 }}
                  axisLine={{ stroke: '#27272a' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#71717a', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(val) => [`${Number(val).toLocaleString('tr-TR')} yorum`, 'Adet']}
                  contentStyle={{
                    backgroundColor: '#09090b',
                    border: '1px solid #3f3f46',
                    borderRadius: '8px',
                    color: '#ffffff',
                    fontSize: '12px',
                  }}
                  cursor={{ fill: 'rgba(255, 255, 255, 0.05)' }}
                />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  {STAR_DISTRIBUTION.map((entry) => (
                    <Cell key={entry.star} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Strategic Market Gap Insights */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-300">
            Stratejik Pazar ve Ürün Fırsatları
          </h2>
          <button
            onClick={() => onNavigate('gold')}
            className="text-xs font-medium text-zinc-300 underline decoration-zinc-600 underline-offset-4 hover:text-white"
          >
            Altın Veri Doğrulamasına Geç →
          </button>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {STRATEGIC_INSIGHTS.map((insight) => (
            <div
              key={insight.title}
              className="rounded-xl border border-zinc-800 bg-zinc-950 p-5 transition hover:border-zinc-600"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="inline-block rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-zinc-300">
                    {insight.badge}
                  </span>
                  <h3 className="mt-2 text-sm font-semibold text-white">{insight.title}</h3>
                </div>
                <div className="text-right">
                  <div className="font-mono text-xl font-bold text-white">{insight.metric}</div>
                  <div className="text-[11px] text-zinc-500">{insight.metricLabel}</div>
                </div>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-zinc-400">{insight.summary}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Pipeline Summary Strip */}
      <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-5">
        <div className="mb-3 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-zinc-500">
          <Layers className="h-3.5 w-3.5 text-zinc-300" />
          Uçtan Uca Derin Öğrenme Boru Hattı
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { step: '01', title: 'Veri Toplama', desc: '10 rakip oyun • 35.000 ham → 18.739 temiz yorum' },
            { step: '02', title: 'Weak Supervision', desc: 'DeBERTa-v3 Zero-Shot • 13.021 yüksek güvenli etiket' },
            { step: '03', title: 'Model Kıyaslama', desc: 'TextCNN vs BiLSTM vs DistilBERT (Macro-F1: 0,8278)' },
            { step: '04', title: 'Pazar & Altın Test', desc: 'Rakip haritası, trendler, canlı API & insan doğrulaması' },
          ].map((s) => (
            <div key={s.step} className="rounded-lg border border-zinc-800/80 bg-black p-3.5">
              <span className="font-mono text-[11px] font-bold text-zinc-400">ADIM {s.step}</span>
              <div className="mt-1 text-sm font-semibold text-white">{s.title}</div>
              <p className="mt-1 text-xs text-zinc-500">{s.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
