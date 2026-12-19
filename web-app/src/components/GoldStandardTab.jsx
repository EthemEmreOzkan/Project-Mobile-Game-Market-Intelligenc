import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  X,
  Upload,
  Download,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  RotateCcw,
  Plus,
  CheckCircle2,
  XCircle,
  CloudDownload,
  Loader2,
  Sliders,
  Save,
} from 'lucide-react';
import {
  CATEGORIES,
  CATEGORY_MAP,
} from '../data/projectData';
import {
  GOLD_200_ITEMS,
  GOLD_200_DRAFT_LABELS,
} from '../data/gold200Data';
import {
  analyzeReviewText,
  fetchDriveReviewsFromColab,
} from '../services/inferenceApi';

const STORAGE_ITEMS_KEY = 'gamepulse_gold_items_v3_200';
const STORAGE_LABELS_KEY = 'gamepulse_gold_soft_labels_v3_200';

function makeEmptyWeights() {
  return Object.fromEntries(CATEGORIES.map((c) => [c.id, 0]));
}

function getModelProbs(item) {
  if (item?.model_probs) return item.model_probs;
  // Fallback if CSV only had top category + confidence
  const confPct = Math.round((item?.model_confidence ?? 0.85) * 100);
  const rem = Math.max(0, 100 - confPct);
  const otherShare = Math.floor(rem / (CATEGORIES.length - 1));
  const probs = {};
  for (const cat of CATEGORIES) {
    probs[cat.id] = cat.id === item?.model_category ? confPct : otherShare;
  }
  return probs;
}

function getTopCategory(weights) {
  let bestId = CATEGORIES[0].id;
  let bestVal = -1;
  for (const cat of CATEGORIES) {
    const v = Number(weights[cat.id] || 0);
    if (v > bestVal) {
      bestVal = v;
      bestId = cat.id;
    }
  }
  return bestId;
}

/** Distribution Overlap: 1 - 0.5 * sum(|p_i - q_i|) in [0, 100] */
function computeDistributionOverlap(modelProbs, humanWeights) {
  let diffSum = 0;
  for (const cat of CATEGORIES) {
    const p = (Number(modelProbs[cat.id]) || 0) / 100;
    const q = (Number(humanWeights[cat.id]) || 0) / 100;
    diffSum += Math.abs(p - q);
  }
  return Math.max(0, Math.min(100, (1 - 0.5 * diffSum) * 100));
}

function parseCsvLine(line) {
  const result = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  result.push(cur);
  return result;
}

function parseCsvText(csvText) {
  const lines = csvText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];
  const headers = parseCsvLine(lines[0]).map((h) => h.trim().toLowerCase());

  const idxContent = headers.findIndex((h) => ['content', 'text', 'review'].includes(h));
  const idxApp = headers.findIndex((h) => ['app_name', 'app', 'game'].includes(h));
  const idxScore = headers.findIndex((h) => ['score', 'rating', 'stars'].includes(h));
  const idxPred = headers.findIndex((h) =>
    ['pred_category', 'model_category', 'category', 'label'].includes(h)
  );
  const idxConf = headers.findIndex((h) =>
    ['pred_confidence', 'model_confidence', 'label_confidence', 'confidence'].includes(h)
  );

  if (idxContent === -1) return [];

  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const content = (cols[idxContent] || '').trim();
    if (!content) continue;
    const rawPred = idxPred !== -1 ? (cols[idxPred] || '').trim() : 'Positive_Gameplay';
    const validPred = CATEGORY_MAP[rawPred] ? rawPred : 'Positive_Gameplay';
    rows.push({
      id: `csv-${i}-${Date.now()}`,
      app_name: idxApp !== -1 ? (cols[idxApp] || 'Bilinmeyen Oyun').trim() : 'CSV Yorumu',
      score: idxScore !== -1 ? Number(cols[idxScore]) || null : null,
      content,
      model_category: validPred,
      model_confidence: idxConf !== -1 ? Number(cols[idxConf]) || 0.8 : 0.8,
      model_probs: null,
    });
  }
  return rows;
}

function computeCohensKappa(pairs) {
  const n = pairs.length;
  if (n === 0) return null;
  let agree = 0;
  const modelCounts = {};
  const humanCounts = {};
  for (const cat of CATEGORIES) {
    modelCounts[cat.id] = 0;
    humanCounts[cat.id] = 0;
  }
  for (const { model, humanTop } of pairs) {
    if (model === humanTop) agree++;
    if (modelCounts[model] !== undefined) modelCounts[model]++;
    if (humanCounts[humanTop] !== undefined) humanCounts[humanTop]++;
  }
  const po = agree / n;
  let pe = 0;
  for (const cat of CATEGORIES) {
    pe += (modelCounts[cat.id] / n) * (humanCounts[cat.id] / n);
  }
  if (1 - pe === 0) return po === 1 ? 1 : 0;
  return (po - pe) / (1 - pe);
}

export default function GoldStandardTab({ apiConfig }) {
  const [items, setItems] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_ITEMS_KEY);
      return saved ? JSON.parse(saved) : GOLD_200_ITEMS;
    } catch {
      return GOLD_200_ITEMS;
    }
  });

  // Map: itemId -> { Positive_Gameplay: 15, Ads_Monetization: 85, ... }
  const [humanLabels, setHumanLabels] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_LABELS_KEY);
      return saved ? JSON.parse(saved) : GOLD_200_DRAFT_LABELS;
    } catch {
      return GOLD_200_DRAFT_LABELS;
    }
  });

  const [currentIndex, setCurrentIndex] = useState(0);
  const [draftWeights, setDraftWeights] = useState(() => makeEmptyWeights());
  const [blindMode, setBlindMode] = useState(false);
  const [tableFilter, setTableFilter] = useState('all');
  const [statusMsg, setStatusMsg] = useState('');
  const [loadingDrive, setLoadingDrive] = useState(false);
  const [driveOffset, setDriveOffset] = useState(0);

  const [showAddForm, setShowAddForm] = useState(false);
  const [newReviewText, setNewReviewText] = useState('');
  const [newReviewApp, setNewReviewApp] = useState('Royal Match');
  const [addingReview, setAddingReview] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_ITEMS_KEY, JSON.stringify(items));
    } catch {
      // ignore
    }
  }, [items]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_LABELS_KEY, JSON.stringify(humanLabels));
    } catch {
      // ignore
    }
  }, [humanLabels]);

  const safeIndex = Math.min(currentIndex, Math.max(0, items.length - 1));
  const currentItem = items[safeIndex];
  const savedHumanWeights = currentItem ? humanLabels[currentItem.id] : null;

  // Sync draft sliders when navigating between items
  useEffect(() => {
    if (!currentItem) return;
    if (humanLabels[currentItem.id]) {
      setDraftWeights({ ...makeEmptyWeights(), ...humanLabels[currentItem.id] });
    } else {
      setDraftWeights(makeEmptyWeights());
    }
  }, [currentItem?.id]);

  const draftSum = Object.values(draftWeights).reduce((acc, v) => acc + Number(v || 0), 0);
  const remaining = 100 - draftSum;

  const setCategoryWeight = (catId, rawVal) => {
    const val = Math.max(0, Math.min(100, Number(rawVal) || 0));
    setDraftWeights((prev) => {
      const otherSum = Object.entries(prev).reduce(
        (acc, [k, v]) => (k === catId ? acc : acc + Number(v || 0)),
        0
      );
      const clamped = Math.min(val, 100 - otherSum);
      return { ...prev, [catId]: clamped };
    });
  };

  const handleAssignRemaining = (catId) => {
    if (remaining <= 0) return;
    setDraftWeights((prev) => ({
      ...prev,
      [catId]: Math.min(100, (prev[catId] || 0) + remaining),
    }));
  };

  const handlePure100 = (catId) => {
    const next = makeEmptyWeights();
    next[catId] = 100;
    setDraftWeights(next);
  };

  const handleSaveCurrent = (autoNext = true) => {
    if (!currentItem || draftSum !== 100) return;
    setHumanLabels((prev) => ({
      ...prev,
      [currentItem.id]: { ...draftWeights },
    }));
    if (autoNext && safeIndex < items.length - 1) {
      setTimeout(() => {
        setCurrentIndex((idx) => Math.min(items.length - 1, idx + 1));
      }, 140);
    }
  };

  const stats = useMemo(() => {
    const labeled = items
      .filter((it) => humanLabels[it.id])
      .map((it) => {
        const hWeights = humanLabels[it.id];
        const mProbs = getModelProbs(it);
        const humanTop = getTopCategory(hWeights);
        const isMatch = it.model_category === humanTop;
        const overlap = computeDistributionOverlap(mProbs, hWeights);
        return {
          item: it,
          model: it.model_category,
          modelProbs: mProbs,
          humanWeights: hWeights,
          humanTop,
          isMatch,
          overlap,
        };
      });
    const totalLabeled = labeled.length;
    const matches = labeled.filter((x) => x.isMatch).length;
    const mismatches = totalLabeled - matches;
    const top1Accuracy = totalLabeled > 0 ? (matches / totalLabeled) * 100 : null;
    const avgOverlap =
      totalLabeled > 0
        ? labeled.reduce((acc, r) => acc + r.overlap, 0) / totalLabeled
        : null;
    const kappa = computeCohensKappa(labeled);
    return { labeled, totalLabeled, matches, mismatches, top1Accuracy, avgOverlap, kappa };
  }, [items, humanLabels]);

  const filteredTableRows = useMemo(() => {
    if (tableFilter === 'mismatch') return stats.labeled.filter((r) => !r.isMatch);
    if (tableFilter === 'match') return stats.labeled.filter((r) => r.isMatch);
    return stats.labeled;
  }, [stats.labeled, tableFilter]);

  const handlePullFromDrive = async () => {
    setLoadingDrive(true);
    setStatusMsg('');
    try {
      const { items: fetched, total } = await fetchDriveReviewsFromColab(
        apiConfig.colabUrl,
        driveOffset,
        50
      );
      if (!fetched.length) {
        setStatusMsg('Drive dosyasından yeni yorum dönmedi.');
        return;
      }
      setItems((prev) => {
        const existingIds = new Set(prev.map((p) => p.id));
        const uniqueNew = fetched.filter((f) => !existingIds.has(f.id));
        return [...prev, ...uniqueNew];
      });
      setDriveOffset((o) => o + fetched.length);
      setStatusMsg(
        `Google Drive'dan +${fetched.length} yeni yorum çekildi (Toplam havuz: ${total.toLocaleString('tr-TR')} yorum).`
      );
    } catch (err) {
      setStatusMsg(err.message);
    } finally {
      setLoadingDrive(false);
    }
  };

  const handleCsvUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseCsvText(String(reader.result || ''));
      if (!parsed.length) {
        setStatusMsg('CSV içinde geçerli "content" sütunu bulunamadı.');
        return;
      }
      let finalRows = parsed;
      let note = `${parsed.length} yorum yüklendi.`;
      if (parsed.length > 250) {
        const byCat = {};
        for (const r of parsed) {
          byCat[r.model_category] = byCat[r.model_category] || [];
          byCat[r.model_category].push(r);
        }
        finalRows = [];
        for (const cat of CATEGORIES) {
          const arr = byCat[cat.id] || [];
          const shuffled = [...arr].sort(() => Math.random() - 0.5);
          finalRows.push(...shuffled.slice(0, 40));
        }
        finalRows.sort(() => Math.random() - 0.5);
        note = `${parsed.length.toLocaleString('tr-TR')} satırdan sınıf dengeli ${finalRows.length} altın örneklem çekildi.`;
      }
      setItems(finalRows);
      setHumanLabels({});
      setCurrentIndex(0);
      setStatusMsg(note);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleExportCsv = () => {
    const header = [
      'id',
      'app_name',
      'score',
      'content',
      'model_top_category',
      'human_top_category',
      'top1_match',
      'distribution_overlap_pct',
      ...CATEGORIES.map((c) => `human_${c.id}_pct`),
    ];
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = stats.labeled.map((r) =>
      [
        r.item.id,
        r.item.app_name,
        r.item.score ?? '',
        r.item.content,
        r.model,
        r.humanTop,
        r.isMatch ? 1 : 0,
        r.overlap.toFixed(1),
        ...CATEGORIES.map((c) => r.humanWeights[c.id] ?? 0),
      ]
        .map(esc)
        .join(',')
    );
    const csv = [header.join(','), ...rows].join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gold_standard_soft_labeled_${stats.totalLabeled}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAddSingleReview = async (e) => {
    e.preventDefault();
    if (!newReviewText.trim()) return;
    setAddingReview(true);
    try {
      const pred = await analyzeReviewText(newReviewText.trim(), apiConfig);
      const probs = Object.fromEntries(
        pred.scores.map((s) => [s.id, Math.round(s.score * 100)])
      );
      const newItem = {
        id: `custom-${Date.now()}`,
        app_name: newReviewApp.trim() || 'Manuel Yorum',
        score: null,
        content: newReviewText.trim(),
        model_category: pred.category,
        model_confidence: Number(pred.confidence.toFixed(4)),
        model_probs: probs,
      };
      setItems((prev) => [newItem, ...prev]);
      setCurrentIndex(0);
      setNewReviewText('');
      setShowAddForm(false);
    } finally {
      setAddingReview(false);
    }
  };

  const handleResetDemo = () => {
    setItems(GOLD_200_ITEMS);
    setHumanLabels(GOLD_200_DRAFT_LABELS);
    setCurrentIndex(0);
    setDriveOffset(0);
    setStatusMsg('Drive’dan çekilen 200 örneklik Altın Veri taslağı geri yüklendi.');
  };

  const currentModelProbs = currentItem ? getModelProbs(currentItem) : null;
  const showModelNow = !blindMode || Boolean(savedHumanWeights);
  const currentLiveOverlap =
    currentModelProbs && draftSum === 100
      ? computeDistributionOverlap(currentModelProbs, draftWeights)
      : null;

  return (
    <div className="space-y-6">
      {/* Live KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-4">
          <div className="text-[11px] uppercase tracking-widest text-zinc-500">
            İşaretlenen Altın Veri
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-white">
            {stats.totalLabeled}{' '}
            <span className="text-sm font-normal text-zinc-500">/ {items.length}</span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-900">
            <div
              className="h-full bg-white transition-all duration-300"
              style={{
                width: `${items.length ? (stats.totalLabeled / items.length) * 100 : 0}%`,
              }}
            />
          </div>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-4">
          <div className="text-[11px] uppercase tracking-widest text-zinc-500">
            Baskın Sınıf Doğruluğu
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-emerald-400">
            {stats.top1Accuracy !== null
              ? `%${stats.top1Accuracy.toFixed(1).replace('.', ',')}`
              : '—'}
          </div>
          <p className="mt-1 text-xs text-zinc-500">
            {stats.totalLabeled > 0 ? (
              <>
                <span className="text-emerald-400">{stats.matches} eşleşen</span> •{' '}
                <span className="text-rose-400">{stats.mismatches} uyuşmayan</span>
              </>
            ) : (
              'İlk etiketi kaydedince hesaplanır'
            )}
          </p>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-4">
          <div className="text-[11px] uppercase tracking-widest text-zinc-500">
            Yüzdelik Dağılım Örtüşmesi
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-white">
            {stats.avgOverlap !== null
              ? `%${stats.avgOverlap.toFixed(1).replace('.', ',')}`
              : '—'}
          </div>
          <p className="mt-1 text-xs text-zinc-500">
            Cohen&apos;s κ:{' '}
            <span className="font-mono text-zinc-300">
              {stats.kappa !== null ? stats.kappa.toFixed(3).replace('.', ',') : '—'}
            </span>
          </p>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-zinc-800 bg-zinc-950 p-4">
          <div className="text-[11px] uppercase tracking-widest text-zinc-500">
            Sonsuz Veri Akışı
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <button
              onClick={handlePullFromDrive}
              disabled={loadingDrive}
              className="inline-flex items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-40"
              title="Colab API bağlıyken Drive'daki predicted_market_reviews.csv dosyasından +50 yeni yorum çeker"
            >
              {loadingDrive ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <CloudDownload className="h-3 w-3" />
              )}
              Drive +50
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv"
              onChange={handleCsvUpload}
              className="hidden"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1.5 text-[11px] font-medium text-white hover:border-white"
              title="Yerel CSV yükle"
            >
              <Upload className="h-3 w-3" /> CSV
            </button>
            <button
              onClick={handleExportCsv}
              disabled={stats.totalLabeled === 0}
              className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-1.5 text-[11px] font-semibold text-black hover:bg-zinc-200 disabled:opacity-35"
              title="Altın veriyi indir"
            >
              <Download className="h-3 w-3" />
            </button>
            <button
              onClick={() => setShowAddForm((v) => !v)}
              className="inline-flex items-center rounded-md border border-zinc-800 bg-black px-2 py-1.5 text-[11px] text-zinc-300 hover:border-zinc-600"
              title="Tekil yorum ekle"
            >
              <Plus className="h-3 w-3" />
            </button>
            <button
              onClick={handleResetDemo}
              className="inline-flex items-center rounded-md border border-zinc-800 bg-black px-2 py-1.5 text-[11px] text-zinc-500 hover:border-zinc-600 hover:text-white"
              title="Sıfırla"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
          </div>
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-lg border border-zinc-700 bg-zinc-950 px-4 py-2.5 text-xs text-zinc-300">
          {statusMsg}
        </div>
      )}

      {showAddForm && (
        <form
          onSubmit={handleAddSingleReview}
          className="space-y-3 rounded-xl border border-zinc-700 bg-zinc-950 p-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
              Altın Veri Havuzuna Yeni Yorum Ekle
            </h3>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="text-xs text-zinc-500 hover:text-white"
            >
              Kapat
            </button>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
            <input
              type="text"
              value={newReviewApp}
              onChange={(e) => setNewReviewApp(e.target.value)}
              placeholder="Oyun adı"
              className="rounded-lg border border-zinc-800 bg-black px-3 py-2 text-xs text-white focus:border-white focus:outline-none"
            />
            <input
              type="text"
              value={newReviewText}
              onChange={(e) => setNewReviewText(e.target.value)}
              placeholder="Yorum metnini yazın (model otomatik olasılık hesaplayıp sıraya ekler)..."
              className="rounded-lg border border-zinc-800 bg-black px-3 py-2 text-xs text-white focus:border-white focus:outline-none sm:col-span-2"
            />
            <button
              type="submit"
              disabled={addingReview || !newReviewText.trim()}
              className="rounded-lg bg-white px-4 py-2 text-xs font-semibold text-black hover:bg-zinc-200 disabled:opacity-40"
            >
              {addingReview ? 'Tahminleniyor...' : 'Tahminle & Ekle'}
            </button>
          </div>
        </form>
      )}

      {/* Main Percentage Labeling Workspace */}
      {currentItem && (
        <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-6">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-4">
            <div className="flex items-center gap-2.5">
              <span className="rounded bg-white px-2 py-0.5 font-mono text-xs font-bold text-black">
                #{safeIndex + 1} / {items.length}
              </span>
              <span className="text-sm font-semibold text-white">{currentItem.app_name}</span>
              {currentItem.score && (
                <span className="font-mono text-xs text-amber-400">
                  {'★'.repeat(currentItem.score)}
                  <span className="text-zinc-700">{'☆'.repeat(Math.max(0, 5 - currentItem.score))}</span>
                </span>
              )}
              {savedHumanWeights && (
                <span className="rounded border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-400">
                  Kaydedildi
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setBlindMode((b) => !b)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                  blindMode
                    ? 'border-white bg-white text-black'
                    : 'border-zinc-800 bg-black text-zinc-400 hover:border-zinc-600 hover:text-white'
                }`}
              >
                {blindMode ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                {blindMode ? 'Kör Mod Açık' : 'Kör Mod Kapalı'}
              </button>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                  disabled={safeIndex === 0}
                  className="rounded-lg border border-zinc-800 bg-black p-1.5 text-zinc-300 hover:border-white disabled:opacity-30"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setCurrentIndex((i) => Math.min(items.length - 1, i + 1))}
                  disabled={safeIndex >= items.length - 1}
                  className="rounded-lg border border-zinc-800 bg-black p-1.5 text-zinc-300 hover:border-white disabled:opacity-30"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Review Quote */}
          <blockquote className="my-5 rounded-lg border border-zinc-800 bg-black p-5 text-base leading-relaxed text-white">
            &ldquo;{currentItem.content}&rdquo;
          </blockquote>

          {/* TOP LAYER: Model's 5-Class Probability Distribution */}
          <div className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10px] font-semibold uppercase tracking-widest text-zinc-400">
                Üst Katman — Modelin Yüzdelik Eşleştirmesi (DistilBERT)
              </span>
              {currentLiveOverlap !== null && showModelNow && (
                <span className="rounded border border-zinc-700 bg-black px-2.5 py-0.5 font-mono text-[11px] text-zinc-200">
                  Dağılım Örtüşmesi:{' '}
                  <strong className="text-emerald-400">
                    %{currentLiveOverlap.toFixed(1).replace('.', ',')}
                  </strong>
                </span>
              )}
            </div>

            {showModelNow ? (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                {CATEGORIES.map((cat) => {
                  const pct = currentModelProbs[cat.id] ?? 0;
                  const isTop = cat.id === currentItem.model_category;
                  return (
                    <div
                      key={cat.id}
                      className={`rounded-md border p-2.5 ${
                        isTop ? 'border-zinc-500 bg-black' : 'border-zinc-800/80 bg-black/50'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="truncate font-medium text-zinc-300">{cat.shortLabel}</span>
                        <span className="font-mono font-bold text-white">%{pct}</span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${pct}%`, backgroundColor: cat.color }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="py-2 text-xs italic text-zinc-500">
                Kör mod aktif — aşağıdan yüzdelerinizi kaydedince modelin dağılımı açılır.
              </div>
            )}
          </div>

          {/* BOTTOM LAYER: Human Percentage Sliders (Soft Labeling) */}
          <div className="mt-5 rounded-lg border border-zinc-800 bg-black p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-zinc-400">
                  <Sliders className="h-3.5 w-3.5 text-white" />
                  Alt Katman — Senin Yüzdelik Eşleştirmen (Toplam %100)
                </span>
                <p className="mt-0.5 text-xs text-zinc-500">
                  Örn: Hibrit bir yorumda %15 Oynanış + %85 Reklam şeklinde paylaştırın veya tek kategoride %100 seçin.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span
                  className={`rounded-md border px-3 py-1 font-mono text-xs font-bold ${
                    draftSum === 100
                      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-400'
                      : 'border-amber-500/40 bg-amber-500/10 text-amber-400'
                  }`}
                >
                  Toplam: %{draftSum} {remaining > 0 ? `(Kalan: %${remaining})` : '✓'}
                </span>
                <button
                  type="button"
                  onClick={() => setDraftWeights(makeEmptyWeights())}
                  className="rounded-md border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-[11px] text-zinc-400 hover:border-zinc-600 hover:text-white"
                >
                  Temizle
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {CATEGORIES.map((cat) => {
                const val = draftWeights[cat.id] || 0;
                return (
                  <div
                    key={cat.id}
                    className="grid grid-cols-1 items-center gap-2 rounded-lg border border-zinc-900 bg-zinc-950/70 px-3.5 py-2.5 sm:grid-cols-12"
                  >
                    <div className="flex items-center gap-2 sm:col-span-3">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: cat.color }}
                      />
                      <span className="text-xs font-semibold text-zinc-200">{cat.label}</span>
                    </div>

                    <div className="flex items-center gap-3 sm:col-span-6">
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        value={val}
                        onChange={(e) => setCategoryWeight(cat.id, e.target.value)}
                        className="h-1.5 flex-1 cursor-pointer appearance-none rounded-lg bg-zinc-800 accent-white"
                      />
                      <div className="flex w-16 items-center justify-end gap-0.5">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={val}
                          onChange={(e) => setCategoryWeight(cat.id, e.target.value)}
                          className="w-12 rounded border border-zinc-800 bg-black px-1.5 py-1 text-right font-mono text-xs text-white focus:border-white focus:outline-none"
                        />
                        <span className="font-mono text-xs text-zinc-500">%</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-1.5 sm:col-span-3">
                      {remaining > 0 && (
                        <button
                          type="button"
                          onClick={() => handleAssignRemaining(cat.id)}
                          className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-[10px] font-medium text-zinc-300 hover:border-white hover:text-white"
                        >
                          +Kalan (%{remaining})
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handlePure100(cat.id)}
                        className={`rounded border px-2 py-1 text-[10px] font-semibold transition ${
                          val === 100
                            ? 'border-white bg-white text-black'
                            : 'border-zinc-800 bg-black text-zinc-400 hover:border-zinc-500 hover:text-white'
                        }`}
                      >
                        %100
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Save Bar */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-900 pt-4">
              <div className="text-xs text-zinc-500">
                {draftSum === 100 ? (
                  <span>
                    Baskın seçimin:{' '}
                    <strong className="text-white">
                      {CATEGORY_MAP[getTopCategory(draftWeights)]?.label}
                    </strong>
                  </span>
                ) : (
                  <span>Kaydetmek için toplam oran %100 olmalıdır (Kalan: %{remaining}).</span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleSaveCurrent(false)}
                  disabled={draftSum !== 100}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2 text-xs font-medium text-white hover:border-white disabled:opacity-35"
                >
                  <Save className="h-3.5 w-3.5" /> Kaydet
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveCurrent(true)}
                  disabled={draftSum !== 100}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white px-5 py-2 text-xs font-semibold text-black hover:bg-zinc-200 disabled:opacity-35"
                >
                  <Check className="h-3.5 w-3.5" /> Kaydet &amp; Sonraki
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Comparison & Error Analysis Table */}
      <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-white">
              Yüzdelikli Model vs. İnsan Karşılaştırma Tablosu
            </h3>
            <p className="text-xs text-zinc-500">
              Her satırda hem modelin hem senin yüzdelik dağılımın ve örtüşme oranı saklanır.
            </p>
          </div>
          <div className="flex gap-1.5">
            {[
              { id: 'all', label: `Tümü (${stats.totalLabeled})` },
              { id: 'match', label: `Eşleşen (${stats.matches})` },
              { id: 'mismatch', label: `Uyuşmayan (${stats.mismatches})` },
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setTableFilter(f.id)}
                className={`rounded-md border px-2.5 py-1 text-xs font-medium transition ${
                  tableFilter === f.id
                    ? 'border-white bg-white text-black'
                    : 'border-zinc-800 bg-black text-zinc-400 hover:border-zinc-600 hover:text-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {filteredTableRows.length === 0 ? (
          <div className="rounded-lg border border-dashed border-zinc-800 py-10 text-center text-xs text-zinc-500">
            Henüz bu filtrede kaydedilmiş altın veri yok. Yukarıdan yüzdeleri %100 yapıp Kaydet&apos;e basın.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-zinc-800 text-zinc-500">
                  <th className="py-2.5 pr-4 font-medium">Oyun &amp; Yorum</th>
                  <th className="px-3 py-2.5 font-medium">Model (Baskın)</th>
                  <th className="px-3 py-2.5 font-medium">Senin Yüzdelik Dağılımın</th>
                  <th className="px-3 py-2.5 text-right font-medium">Örtüşme</th>
                  <th className="pl-3 py-2.5 text-right font-medium">Top-1</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-900">
                {filteredTableRows.map((row) => {
                  const idxInList = items.findIndex((it) => it.id === row.item.id);
                  const activeParts = CATEGORIES.filter(
                    (c) => (row.humanWeights[c.id] || 0) > 0
                  ).sort((a, b) => (row.humanWeights[b.id] || 0) - (row.humanWeights[a.id] || 0));

                  return (
                    <tr
                      key={row.item.id}
                      onClick={() => idxInList !== -1 && setCurrentIndex(idxInList)}
                      className="cursor-pointer hover:bg-zinc-900/60"
                    >
                      <td className="max-w-sm py-3 pr-4">
                        <div className="font-semibold text-zinc-300">{row.item.app_name}</div>
                        <div className="line-clamp-2 text-zinc-400">{row.item.content}</div>
                      </td>
                      <td className="px-3 py-3 text-zinc-300">
                        {CATEGORY_MAP[row.model]?.shortLabel}{' '}
                        <span className="font-mono text-zinc-500">
                          (%{row.modelProbs[row.model]})
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex flex-wrap gap-1">
                          {activeParts.map((c) => (
                            <span
                              key={c.id}
                              className="inline-flex items-center gap-1 rounded border border-zinc-800 bg-black px-2 py-0.5 font-mono text-[11px] text-zinc-200"
                            >
                              <span
                                className="h-2 w-2 rounded-full"
                                style={{ backgroundColor: c.color }}
                              />
                              {c.shortLabel} %{row.humanWeights[c.id]}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right font-mono font-semibold text-white">
                        %{row.overlap.toFixed(1).replace('.', ',')}
                      </td>
                      <td className="pl-3 py-3 text-right">
                        {row.isMatch ? (
                          <span className="inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-400">
                            <CheckCircle2 className="h-3 w-3" /> Eşleşti
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded border border-rose-500/40 bg-rose-500/15 px-2 py-0.5 text-[11px] font-semibold text-rose-400">
                            <XCircle className="h-3 w-3" /> Farklı
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
