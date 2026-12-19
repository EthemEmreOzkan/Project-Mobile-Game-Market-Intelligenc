import React, { useState } from 'react';
import {
  LayoutDashboard,
  Flame,
  TrendingUp,
  Cpu,
  Sparkles,
  CheckSquare,
  Gamepad2,
  Radio,
} from 'lucide-react';
import OverviewTab from './components/OverviewTab';
import CompetitorTab from './components/CompetitorTab';
import TrendsTab from './components/TrendsTab';
import ModelsTab from './components/ModelsTab';
import GoldStandardTab from './components/GoldStandardTab';
import LiveAnalyzerTab from './components/LiveAnalyzerTab';
import { loadApiConfig } from './services/inferenceApi';

const TABS = [
  { id: 'overview', label: 'Genel Bakış', icon: LayoutDashboard },
  { id: 'competitors', label: 'Rakip Isı Haritası', icon: Flame },
  { id: 'trends', label: 'Aylık Trendler', icon: TrendingUp },
  { id: 'models', label: 'Model Kıyaslama', icon: Cpu },
  { id: 'gold', label: 'Altın Veri (İnsan Testi)', icon: CheckSquare },
  { id: 'live', label: 'Canlı Analiz (API)', icon: Sparkles },
];

export default function App() {
  const [activeTab, setActiveTab] = useState('overview');
  const [apiConfig, setApiConfig] = useState(() => loadApiConfig());

  const isLiveConnected =
    (apiConfig.mode === 'colab' && Boolean(apiConfig.colabUrl.trim())) ||
    (apiConfig.mode === 'huggingface' && Boolean(apiConfig.hfModelId.trim()));

  return (
    <div className="min-h-screen bg-black text-zinc-100">
      {/* Top Navigation Header */}
      <header className="sticky top-0 z-30 border-b border-zinc-800 bg-black/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-black">
              <Gamepad2 className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-tight text-white">
                GAMEPULSE <span className="font-mono font-normal text-zinc-400">AI</span>
              </h1>
              <p className="text-[11px] text-zinc-500">
                Derin Öğrenme Tabanlı Mobil Oyun Pazar Fırsatı &amp; Şikayet Trendi Analizi
              </p>
            </div>
          </div>

          <button
            onClick={() => setActiveTab('live')}
            className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
              isLiveConnected
                ? 'border-white bg-white text-black'
                : 'border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-white hover:text-white'
            }`}
          >
            <Radio className={`h-3.5 w-3.5 ${isLiveConnected ? 'text-black animate-pulse' : 'text-zinc-400'}`} />
            {isLiveConnected ? 'Canlı DistilBERT API Bağlı' : 'API Bağla / Canlı Test'}
          </button>
        </div>

        {/* Tab Strip */}
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <nav className="-mb-px flex gap-1 overflow-x-auto pb-0">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex shrink-0 items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-medium transition ${
                    active
                      ? 'border-white text-white'
                      : 'border-transparent text-zinc-500 hover:border-zinc-700 hover:text-zinc-200'
                  }`}
                >
                  <Icon className={`h-3.5 w-3.5 ${active ? 'text-white' : 'text-zinc-600'}`} />
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {activeTab === 'overview' && <OverviewTab onNavigate={setActiveTab} />}
        {activeTab === 'competitors' && <CompetitorTab />}
        {activeTab === 'trends' && <TrendsTab />}
        {activeTab === 'models' && <ModelsTab />}
        {activeTab === 'gold' && <GoldStandardTab apiConfig={apiConfig} />}
        {activeTab === 'live' && (
          <LiveAnalyzerTab apiConfig={apiConfig} setApiConfig={setApiConfig} />
        )}
      </main>

      {/* Footer */}
      <footer className="mt-10 border-t border-zinc-900 py-5 text-center font-mono text-[11px] text-zinc-600">
        GAMEPULSE AI • 10 OYUN • 18.739 YORUM • DISTILBERT FINE-TUNED (ACC %91,20 / MACRO-F1 %82,78)
      </footer>
    </div>
  );
}
