import React from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
  CartesianGrid,
} from 'recharts';
import { Award, Cpu, Scale, CheckCircle2 } from 'lucide-react';
import {
  CATEGORY_MAP,
  DISTILBERT_CLASS_REPORT,
  MODEL_BENCHMARKS,
  PROJECT_SUMMARY,
} from '../data/projectData';

export default function ModelsTab() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {MODEL_BENCHMARKS.map((m) => (
          <div
            key={m.model}
            className={`rounded-xl border p-5 transition ${
              m.isBest
                ? 'border-white bg-zinc-900/60'
                : 'border-zinc-800 bg-zinc-950'
            }`}
          >
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-white">{m.model}</h3>
                  {m.isBest && (
                    <span className="inline-flex items-center gap-1 rounded bg-white px-2 py-0.5 text-[10px] font-bold text-black">
                      <Award className="h-3 w-3" /> ŞAMPİYON
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-zinc-400">{m.architecture}</p>
              </div>
              <span className="rounded border border-zinc-800 bg-black px-2 py-1 font-mono text-[11px] text-zinc-300">
                {m.epochs} Epoch
              </span>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 rounded-lg border border-zinc-800 bg-black p-3 text-center">
              <div>
                <div className="text-[10px] uppercase text-zinc-500">Accuracy</div>
                <div className="mt-0.5 font-mono text-sm font-bold text-white">
                  %{m.accuracy.toFixed(2).replace('.', ',')}
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase text-zinc-500">Macro-F1</div>
                <div
                  className={`mt-0.5 font-mono text-sm font-bold ${
                    m.isBest ? 'text-emerald-400' : 'text-white'
                  }`}
                >
                  %{m.macroF1.toFixed(2).replace('.', ',')}
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase text-zinc-500">Weighted</div>
                <div className="mt-0.5 font-mono text-sm font-bold text-zinc-300">
                  %{m.weightedF1.toFixed(2).replace('.', ',')}
                </div>
              </div>
            </div>

            <p className="mt-3 text-[11px] text-zinc-500">{m.params}</p>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-6">
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
              <Cpu className="h-4 w-4 text-zinc-300" />
              3 Derin Öğrenme Mimarisinin Test Seti Kıyaslaması (Çizelge 4.1)
            </h2>
            <p className="text-xs text-zinc-500">
              {PROJECT_SUMMARY.testCount.toLocaleString('tr-TR')} örneklik test seti • Ağırlıklı Cross-Entropy Loss
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded border border-zinc-700 bg-zinc-900 px-3 py-1 text-xs font-medium text-zinc-200">
            <CheckCircle2 className="h-3.5 w-3.5 text-white" />
            DistilBERT +9,81 (TextCNN) / +17,68 (BiLSTM) Macro-F1
          </span>
        </div>

        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={MODEL_BENCHMARKS} margin={{ top: 10, right: 20, left: -10, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
              <XAxis
                dataKey="model"
                tick={{ fill: '#ffffff', fontSize: 12, fontWeight: 600 }}
                axisLine={{ stroke: '#3f3f46' }}
                tickLine={false}
              />
              <YAxis
                domain={[50, 100]}
                tickFormatter={(v) => `%${v}`}
                tick={{ fill: '#71717a', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                formatter={(val) => [`%${Number(val).toFixed(2).replace('.', ',')}`, '']}
                contentStyle={{
                  backgroundColor: '#09090b',
                  border: '1px solid #3f3f46',
                  borderRadius: '8px',
                  color: '#ffffff',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
              <Bar dataKey="accuracy" name="Accuracy (%)" fill="#ffffff" radius={[4, 4, 0, 0]} />
              <Bar dataKey="macroF1" name="Macro F1 (%)" fill="#10b981" radius={[4, 4, 0, 0]} />
              <Bar dataKey="weightedF1" name="Weighted F1 (%)" fill="#38bdf8" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-6">
        <div className="mb-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
            <Scale className="h-4 w-4 text-zinc-300" />
            DistilBERT Sınıf Bazlı Performans &amp; Sınıf Ağırlıkları (Çizelge 4.2)
          </h2>
          <p className="text-xs text-zinc-500">
            Class-Weighted Cross-Entropy sayesinde yalnızca 46 test örnekli Technical_Bugs sınıfında %81,72 F1 elde edildi.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-zinc-800 text-zinc-500">
                <th className="py-2.5 pr-4 font-medium">Kategori</th>
                <th className="px-4 py-2.5 text-right font-medium">Ceza Ağırlığı</th>
                <th className="px-4 py-2.5 text-right font-medium">Precision</th>
                <th className="px-4 py-2.5 text-right font-medium">Recall</th>
                <th className="px-4 py-2.5 text-right font-medium">F1-Score</th>
                <th className="px-4 py-2.5 text-right font-medium">Support</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-900">
              {DISTILBERT_CLASS_REPORT.map((row) => {
                const cat = CATEGORY_MAP[row.id];
                return (
                  <tr key={row.id} className="hover:bg-zinc-900/60">
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-2 font-medium text-white">
                        <span
                          className="h-2.5 w-2.5 rounded-sm border border-zinc-700"
                          style={{ backgroundColor: cat?.color }}
                        />
                        {cat?.label}
                        <span className="font-mono text-[10px] text-zinc-500">({row.id})</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-zinc-400">
                      {row.weight.toFixed(3).replace('.', ',')}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-zinc-300">
                      %{row.precision.toFixed(2).replace('.', ',')}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-zinc-300">
                      %{row.recall.toFixed(2).replace('.', ',')}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-emerald-400">
                      %{row.f1.toFixed(2).replace('.', ',')}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-zinc-500">
                      {row.support.toLocaleString('tr-TR')}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
