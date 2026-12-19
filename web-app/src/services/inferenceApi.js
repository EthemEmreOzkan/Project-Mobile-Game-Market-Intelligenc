import { CATEGORIES } from '../data/projectData';

const STORAGE_KEY = 'gamepulse_api_config_v1';

export const DEFAULT_API_CONFIG = {
  mode: 'demo', // 'colab' | 'huggingface' | 'demo'
  colabUrl: '',
  hfModelId: '',
  hfToken: '',
};

export function loadApiConfig() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_API_CONFIG;
    return { ...DEFAULT_API_CONFIG, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_API_CONFIG;
  }
}

export function saveApiConfig(config) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // ignore storage errors
  }
}

/**
 * Normalize prediction output to:
 * {
 *   category: string,
 *   confidence: number (0..1),
 *   scores: Array<{ id: string, score: number }>,
 *   source: 'colab' | 'huggingface' | 'demo',
 *   latencyMs: number
 * }
 */
export async function analyzeReviewText(text, config) {
  const trimmed = text.trim();
  if (!trimmed) {
    throw new Error('Lütfen analiz edilecek bir yorum metni girin.');
  }

  const start = performance.now();

  if (config.mode === 'colab' && config.colabUrl.trim()) {
    const base = config.colabUrl.trim().replace(/\/+$/, '');
    const res = await fetch(`${base}/predict`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: trimmed }),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Colab API hatası (${res.status}): ${errText || res.statusText}`);
    }
    const data = await res.json();
    const latencyMs = Math.round(performance.now() - start);
    const scores = normalizeScores(data.scores || data.probabilities);
    const top = scores[0] || { id: data.category, score: data.confidence ?? 0 };
    return {
      category: data.category || top.id,
      confidence: typeof data.confidence === 'number' ? data.confidence : top.score,
      scores,
      source: 'colab',
      latencyMs,
    };
  }

  if (config.mode === 'huggingface' && config.hfModelId.trim()) {
    const modelId = config.hfModelId.trim();
    const headers = { 'Content-Type': 'application/json' };
    if (config.hfToken?.trim()) {
      headers.Authorization = `Bearer ${config.hfToken.trim()}`;
    }
    const res = await fetch(`https://router.huggingface.co/hf-inference/models/${modelId}`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ inputs: trimmed }),
    });
    if (!res.ok) {
      const errJson = await res.json().catch(() => null);
      const msg = errJson?.error || res.statusText;
      throw new Error(`Hugging Face API hatası (${res.status}): ${msg}`);
    }
    const data = await res.json();
    const latencyMs = Math.round(performance.now() - start);
    // HF text-classification returns [[{label, score}, ...]] or [{label, score}, ...]
    const rawList = Array.isArray(data?.[0]) ? data[0] : Array.isArray(data) ? data : [];
    const scores = normalizeScores(rawList);
    if (!scores.length) {
      throw new Error('Hugging Face yanıtı beklenen sınıflandırma formatında değil.');
    }
    return {
      category: scores[0].id,
      confidence: scores[0].score,
      scores,
      source: 'huggingface',
      latencyMs,
    };
  }

  // Fallback: fast client-side preview estimator when no live API is connected
  await new Promise((r) => setTimeout(r, 180));
  const scores = estimateDemoScores(trimmed);
  const latencyMs = Math.round(performance.now() - start);
  return {
    category: scores[0].id,
    confidence: scores[0].score,
    scores,
    source: 'demo',
    latencyMs,
  };
}

export async function testColabHealth(colabUrl) {
  const base = colabUrl.trim().replace(/\/+$/, '');
  if (!base) throw new Error('Önce geçerli bir Colab API URL girin.');
  const start = performance.now();
  const res = await fetch(`${base}/health`, { method: 'GET' });
  if (!res.ok) {
    throw new Error(`Bağlantı başarısız (${res.status})`);
  }
  const data = await res.json().catch(() => ({}));
  return {
    ok: true,
    latencyMs: Math.round(performance.now() - start),
    model: data.model || 'distilbert_best',
    device: data.device || 'cuda',
    totalReviews: data.total_reviews ?? null,
  };
}

export async function fetchDriveReviewsFromColab(colabUrl, offset = 0, limit = 50) {
  const base = colabUrl.trim().replace(/\/+$/, '');
  if (!base) {
    throw new Error('Drive verisi çekmek için Canlı Analiz (API) sekmesinden Colab URL bağlayın.');
  }
  const res = await fetch(`${base}/reviews?offset=${offset}&limit=${limit}`, { method: 'GET' });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Drive API hatası (${res.status}): ${errText || res.statusText}`);
  }
  const data = await res.json();
  return {
    total: data.total ?? 0,
    items: (data.items || []).map((row) => ({
      id: row.id || `drive-${offset}-${Math.random().toString(36).slice(2, 7)}`,
      app_name: row.app_name || 'Bilinmeyen Oyun',
      score: row.score ?? null,
      content: row.content || '',
      model_category: mapLabelName(row.model_category || row.pred_category),
      model_confidence: Number(row.model_confidence ?? row.pred_confidence ?? 0.8),
      model_probs: row.model_probs || null,
    })),
  };
}

function normalizeScores(raw) {
  if (!raw) return [];
  let list = [];
  if (Array.isArray(raw)) {
    list = raw.map((item) => ({
      id: mapLabelName(item.label || item.id),
      score: Number(item.score ?? item.probability ?? 0),
    }));
  } else if (typeof raw === 'object') {
    list = Object.entries(raw).map(([k, v]) => ({
      id: mapLabelName(k),
      score: Number(v),
    }));
  }
  const byId = new Map();
  for (const item of list) {
    if (item.id) byId.set(item.id, item.score);
  }
  return CATEGORIES.map((c) => ({
    id: c.id,
    score: byId.has(c.id) ? byId.get(c.id) : 0,
  })).sort((a, b) => b.score - a.score);
}

function mapLabelName(label) {
  if (!label) return 'Positive_Gameplay';
  const cleaned = String(label).trim();
  const exact = CATEGORIES.find((c) => c.id.toLowerCase() === cleaned.toLowerCase());
  if (exact) return exact.id;
  // Support LABEL_0..LABEL_4 sorted order from notebook 03
  const idxMatch = cleaned.match(/^LABEL_(\d)$/i);
  if (idxMatch) {
    const sorted = [
      'Ads_Monetization',
      'Content_Updates',
      'Difficulty_Balance',
      'Positive_Gameplay',
      'Technical_Bugs',
    ];
    return sorted[Number(idxMatch[1])] || 'Positive_Gameplay';
  }
  return cleaned;
}

function estimateDemoScores(text) {
  const t = text.toLowerCase();
  const rules = {
    Ads_Monetization: ['ad', 'ads', 'commercial', 'greedy', 'money', 'price', 'expensive', 'pay', 'purchase', 'microtransaction', 'reklam', 'para', 'pahalı', 'satın'],
    Technical_Bugs: ['crash', 'crashes', 'bug', 'bugs', 'freeze', 'freezing', 'lag', 'lagging', 'glitch', 'loading', 'screen', 'error', 'black screen', 'çök', 'donuyor', 'hata', 'kasıyor'],
    Difficulty_Balance: ['hard', 'impossible', 'unfair', 'level', 'boosters', 'moves', 'pay to win', 'p2w', 'rigged', 'stuck', 'lives', 'zor', 'geçilmiyor', 'adaletsiz'],
    Content_Updates: ['update', 'more levels', 'repetitive', 'boring', 'new', 'event', 'events', 'feature', 'add', 'content', 'expansion', 'güncelleme', 'yeni bölüm', 'tekrar', 'etkinlik'],
    Positive_Gameplay: ['fun', 'love', 'great', 'best', 'relaxing', 'awesome', 'graphics', 'enjoy', 'addictive', 'smooth', 'nice', 'good', 'harika', 'eğlenceli', 'güzel', 'süper'],
  };

  const logits = {};
  for (const cat of CATEGORIES) {
    let score = 0.25;
    for (const kw of rules[cat.id]) {
      if (t.includes(kw)) {
        score += kw.includes(' ') ? 2.4 : 1.5;
      }
    }
    logits[cat.id] = score;
  }

  // Softmax
  const maxL = Math.max(...Object.values(logits));
  const exps = Object.fromEntries(
    Object.entries(logits).map(([k, v]) => [k, Math.exp(v - maxL)])
  );
  const sumExp = Object.values(exps).reduce((a, b) => a + b, 0);

  return CATEGORIES.map((c) => ({
    id: c.id,
    score: Number((exps[c.id] / sumExp).toFixed(4)),
  })).sort((a, b) => b.score - a.score);
}
