import React, { useState } from 'react';
import {
  Sparkles,
  Plug,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Send,
  Settings2,
  Cloud,
  Terminal,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { CATEGORY_MAP, SAMPLE_REVIEWS } from '../data/projectData';
import {
  analyzeReviewText,
  saveApiConfig,
  testColabHealth,
} from '../services/inferenceApi';

export default function LiveAnalyzerTab({ apiConfig, setApiConfig }) {
  const [text, setText] = useState(SAMPLE_REVIEWS[0].text);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);

  const [showSettings, setShowSettings] = useState(true);
  const [showGuide, setShowGuide] = useState(false);
  const [healthStatus, setHealthStatus] = useState(null);
  const [testingHealth, setTestingHealth] = useState(false);

  const updateConfig = (patch) => {
    const next = { ...apiConfig, ...patch };
    setApiConfig(next);
    saveApiConfig(next);
    setHealthStatus(null);
  };

  const handleAnalyze = async (inputText = text) => {
    setError('');
    setLoading(true);
    try {
      const res = await analyzeReviewText(inputText, apiConfig);
      setResult(res);
      setHistory((prev) => [
        {
          id: Date.now(),
          text: inputText.trim(),
          ...res,
        },
        ...prev.slice(0, 5),
      ]);
    } catch (err) {
      setError(err.message || 'Analiz sırasında bir hata oluştu.');
    } finally {
      setLoading(false);
    }
  };

  const handleTestColab = async () => {
    setTestingHealth(true);
    setHealthStatus(null);
    try {
      const info = await testColabHealth(apiConfig.colabUrl);
      setHealthStatus({
        ok: true,
        msg: `Bağlandı (${info.model} • ${info.device} • ${info.latencyMs}ms)`,
      });
    } catch (err) {
      setHealthStatus({ ok: false, msg: err.message });
    } finally {
      setTestingHealth(false);
    }
  };

  const modeBadge =
    apiConfig.mode === 'colab' && apiConfig.colabUrl.trim()
      ? { label: 'Colab DistilBERT API', cls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/40' }
      : apiConfig.mode === 'huggingface' && apiConfig.hfModelId.trim()
      ? { label: 'Hugging Face API', cls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/40' }
      : { label: 'Önizleme (Demo) Modu', cls: 'bg-amber-500/10 text-amber-400 border-amber-500/30' };

  const topCat = result ? CATEGORY_MAP[result.category] : null;

  return (
    <div className="space-y-6">
      {/* API Connection Panel */}
      <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-2.5 text-white">
              <Plug className="h-4 w-4" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-semibold text-white">
                  Canlı DistilBERT Model API Bağlantısı
                </h2>
                <span className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${modeBadge.cls}`}>
                  {modeBadge.label}
                </span>
              </div>
              <p className="text-xs text-zinc-500">
                Bilgisayarınıza model indirmeden doğrudan Colab GPU veya Hugging Face üzerinden canlı tahmin alın.
              </p>
            </div>
          </div>

          <button
            onClick={() => setShowSettings((s) => !s)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-black px-3 py-1.5 text-xs font-medium text-zinc-300 hover:border-zinc-600 hover:text-white"
          >
            <Settings2 className="h-3.5 w-3.5" />
            {showSettings ? 'Ayarları Gizle' : 'API Ayarları'}
          </button>
        </div>

        {showSettings && (
          <div className="mt-4 space-y-4 border-t border-zinc-800 pt-4">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {[
                {
                  id: 'colab',
                  title: '1. Colab FastAPI Tüneli',
                  desc: 'Drive’daki distilbert_best modelini anlık HTTPS API ile bağla',
                  icon: Terminal,
                },
                {
                  id: 'huggingface',
                  title: '2. Hugging Face Hub API',
                  desc: 'Colab kapalıyken bile çalışan kalıcı bulut API',
                  icon: Cloud,
                },
                {
                  id: 'demo',
                  title: '3. Önizleme (Demo) Modu',
                  desc: 'API bağlı değilken arayüzü anında test et',
                  icon: Sparkles,
                },
              ].map((m) => {
                const Icon = m.icon;
                const active = apiConfig.mode === m.id;
                return (
                  <button
                    key={m.id}
                    onClick={() => updateConfig({ mode: m.id })}
                    className={`rounded-lg border p-3 text-left transition ${
                      active
                        ? 'border-white bg-zinc-900'
                        : 'border-zinc-800 bg-black hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-xs font-semibold text-white">
                      <Icon className={`h-4 w-4 ${active ? 'text-white' : 'text-zinc-500'}`} />
                      {m.title}
                    </div>
                    <p className="mt-1 text-[11px] text-zinc-500">{m.desc}</p>
                  </button>
                );
              })}
            </div>

            {apiConfig.mode === 'colab' && (
              <div className="space-y-2 rounded-lg border border-zinc-800 bg-black p-4">
                <label className="block text-xs font-medium text-zinc-300">
                  Colab FastAPI Endpoint URL (05_colab_api_server.ipynb çıktısı)
                </label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="url"
                    value={apiConfig.colabUrl}
                    onChange={(e) => updateConfig({ colabUrl: e.target.value })}
                    placeholder="https://xxxx-xx-xx.trycloudflare.com"
                    className="flex-1 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 font-mono text-xs text-white placeholder-zinc-600 focus:border-white focus:outline-none"
                  />
                  <button
                    onClick={handleTestColab}
                    disabled={testingHealth || !apiConfig.colabUrl.trim()}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-white px-4 py-2 text-xs font-semibold text-black transition hover:bg-zinc-200 disabled:opacity-40"
                  >
                    {testingHealth ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    )}
                    Bağlantıyı Test Et
                  </button>
                </div>
                {healthStatus && (
                  <p className={`text-xs ${healthStatus.ok ? 'text-white' : 'text-zinc-400'}`}>
                    {healthStatus.msg}
                  </p>
                )}
              </div>
            )}

            {apiConfig.mode === 'huggingface' && (
              <div className="grid grid-cols-1 gap-3 rounded-lg border border-zinc-800 bg-black p-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-zinc-300">
                    Hugging Face Model ID
                  </label>
                  <input
                    type="text"
                    value={apiConfig.hfModelId}
                    onChange={(e) => updateConfig({ hfModelId: e.target.value })}
                    placeholder="kullanici-adin/distilbert-mobile-game-reviews"
                    className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 font-mono text-xs text-white placeholder-zinc-600 focus:border-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-300">
                    Hugging Face Access Token (hf_...)
                  </label>
                  <input
                    type="password"
                    value={apiConfig.hfToken}
                    onChange={(e) => updateConfig({ hfToken: e.target.value })}
                    placeholder="hf_xxxxxxxxxxxxxxxxxxxx"
                    className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 font-mono text-xs text-white placeholder-zinc-600 focus:border-white focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <button
                onClick={() => setShowGuide((g) => !g)}
                className="inline-flex items-center gap-1 text-xs font-medium text-zinc-400 hover:text-white"
              >
                {showGuide ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                Colab’daki eğitilmiş DistilBERT modelini 2 dakikada nasıl bağlarım?
              </button>
              {showGuide && (
                <div className="mt-2 space-y-2 rounded-lg border border-zinc-800 bg-black p-4 text-xs text-zinc-400">
                  <p>
                    <strong className="text-white">Yöntem A (En Hızlı — Colab Tüneli):</strong>{' '}
                    <code className="rounded bg-zinc-900 px-1.5 py-0.5 text-zinc-200">05_colab_api_server.ipynb</code>{' '}
                    defterini Google Colab’a yükleyip çalıştırın. Çıktıda verilen{' '}
                    <code className="rounded bg-zinc-900 px-1.5 py-0.5 text-white">https://...trycloudflare.com</code>{' '}
                    adresini yukarıdaki kutuya yapıştırın.
                  </p>
                  <p>
                    <strong className="text-white">Yöntem B (Kalıcı — Hugging Face):</strong> Aynı defterdeki 3. hücreyle{' '}
                    <code className="rounded bg-zinc-900 px-1.5 py-0.5 text-zinc-200">models/distilbert_best</code>{' '}
                    klasörünü Hugging Face hesabınıza yükleyin ve Model ID + Token girin.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Main Analyzer Split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-6 lg:col-span-6">
          <h3 className="text-sm font-semibold text-white">Oyuncu Yorumu Sınıflandır</h3>
          <p className="mt-0.5 text-xs text-zinc-500">
            İngilizce (veya test amaçlı Türkçe) bir Google Play yorumu yazın ya da örneklerden seçin.
          </p>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {SAMPLE_REVIEWS.map((s) => (
              <button
                key={s.game}
                onClick={() => {
                  setText(s.text);
                  handleAnalyze(s.text);
                }}
                className="rounded-md border border-zinc-800 bg-black px-2.5 py-1 text-[11px] font-medium text-zinc-300 transition hover:border-white hover:text-white"
              >
                {s.game}
              </button>
            ))}
          </div>

          <textarea
            rows={5}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Örn: Way too many unskippable ads after every single level..."
            className="mt-3 w-full rounded-lg border border-zinc-800 bg-black p-3.5 text-sm text-white placeholder-zinc-600 focus:border-white focus:outline-none"
          />

          {error && (
            <div className="mt-3 flex items-start gap-2 rounded-lg border border-zinc-600 bg-zinc-900 p-3 text-xs text-zinc-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="mt-4 flex items-center justify-between">
            <span className="font-mono text-[11px] text-zinc-500">
              {text.trim().split(/\s+/).filter(Boolean).length} kelime • Max 128 token
            </span>
            <button
              onClick={() => handleAnalyze(text)}
              disabled={loading || !text.trim()}
              className="inline-flex items-center gap-2 rounded-lg bg-white px-5 py-2.5 text-xs font-semibold text-black transition hover:bg-zinc-200 disabled:opacity-40"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Yorumu Analiz Et
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-6 lg:col-span-6">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">Tahmin Sonucu ve Olasılık Dağılımı</h3>
            {result && (
              <span className="font-mono text-[11px] text-zinc-500">
                {result.latencyMs} ms •{' '}
                {result.source === 'colab'
                  ? 'Canlı Colab'
                  : result.source === 'huggingface'
                  ? 'Canlı HF'
                  : 'Önizleme'}
              </span>
            )}
          </div>

          {!result ? (
            <div className="mt-10 flex flex-col items-center justify-center rounded-lg border border-dashed border-zinc-800 py-14 text-center">
              <Sparkles className="h-7 w-7 text-zinc-700" />
              <p className="mt-3 text-sm font-medium text-zinc-300">
                Henüz bir yorum analiz edilmedi
              </p>
              <p className="mt-1 max-w-xs text-xs text-zinc-500">
                Soldaki alana bir yorum yazıp &ldquo;Yorumu Analiz Et&rdquo; butonuna tıklayın.
              </p>
            </div>
          ) : (
            <div className="mt-4 space-y-5">
              <div
                className={`rounded-lg border p-4 ${topCat?.bgSoft || 'bg-zinc-900'} ${
                  topCat?.borderClass || 'border-zinc-700'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <span className="text-[10px] font-semibold uppercase tracking-widest text-zinc-400">
                      Baskın Pazar Kategorisi
                    </span>
                    <div className={`mt-1 text-lg font-bold ${topCat?.textClass || 'text-white'}`}>
                      {topCat?.label || result.category}
                    </div>
                    <p className="mt-0.5 text-xs text-zinc-300">{topCat?.description}</p>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-2xl font-extrabold text-white">
                      %{(result.confidence * 100).toFixed(1).replace('.', ',')}
                    </div>
                    <div className="text-[11px] text-zinc-400">Güven Skoru</div>
                  </div>
                </div>
              </div>

              <div className="space-y-2.5">
                {result.scores.map((s) => {
                  const cat = CATEGORY_MAP[s.id];
                  const pct = Math.max(0, Math.min(100, s.score * 100));
                  const isTop = s.id === result.category;
                  return (
                    <div key={s.id} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className={isTop ? 'font-semibold text-white' : 'text-zinc-400'}>
                          {cat?.label || s.id}
                        </span>
                        <span className="font-mono text-zinc-300">
                          %{pct.toFixed(1).replace('.', ',')}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-900">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: cat?.color || '#ffffff',
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {history.length > 0 && (
        <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-5">
          <h3 className="mb-3 text-[11px] font-semibold uppercase tracking-widest text-zinc-500">
            Son Analiz Geçmişi
          </h3>
          <div className="divide-y divide-zinc-900">
            {history.map((item) => {
              const cat = CATEGORY_MAP[item.category];
              return (
                <div
                  key={item.id}
                  className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <p className="line-clamp-1 text-xs text-zinc-300">&ldquo;{item.text}&rdquo;</p>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="rounded border border-zinc-700 bg-zinc-900 px-2.5 py-0.5 text-[11px] font-medium text-white">
                      {cat?.label}
                    </span>
                    <span className="font-mono text-xs text-zinc-400">
                      %{(item.confidence * 100).toFixed(1)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
