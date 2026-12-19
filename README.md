# Mobil Oyun Kullanıcı Yorumlarından Derin Öğrenme Tabanlı Pazar Fırsatı ve Şikayet Trendi Analizi

**Afyon Kocatepe Üniversitesi — Mühendislik Fakültesi — Bilgisayar Mühendisliği Bölümü**  
**Ders:** Derin Öğrenme (Dr. Öğr. Üyesi Kerem GENCER)  
**Hazırlayan:** Ethem Emre ÖZKAN (212923062)

---

## Proje Özeti

Bu çalışma, Google Play Store üzerindeki 10 popüler bulmaca ve hibrit-gündelik (*hybrid-casual*) mobil oyuna ait **35.000 ham** (temizleme sonrası **18.739**) kullanıcı yorumunu derin öğrenme yöntemleriyle analiz ederek rakip zayıf noktalarını, aylık şikayet trendlerini ve pazar fırsatlarını ortaya koyan uçtan uca bir karar destek sistemidir.

### Temel Bulgular

| Model | Eğitim Yaklaşımı | Öğretmen Uyumu (Acc, &ge; 0,45) | Macro F1 | Weighted F1 |
| :--- | :--- | :---: | :---: | :---: |
| **TextCNN** | 1B Evrişimli Ağ (Sıfırdan Gömme) | 0,8562 | 0,7297 | 0,8639 |
| **BiLSTM** | Çift Yönlü RNN (Sıfırdan Gömme) | 0,8066 | 0,6510 | 0,8260 |
| **DistilBERT** | **Ön Eğitimli Transformer (İnce Ayar)** | **0,9120** | **0,8278** | **0,9136** |

* **Altın Standart İnsan Doğrulaması (200 Dengeli Yorum, 40×5):**
  * **DistilBERT (Öğrenci):** Top-1 Doğruluk **%69,00** (%95 GA: [%62,3–%75,0]), Pazar-Ağırlıklı Doğruluk **%72,20**, Macro F1 **%68,27**, Ortalama Yüzdelik Dağılım Örtüşmesi **%67,23**, Cohen's Kappa **$\kappa = 0,6125$** (*Güçlü Uyum*).
  * **DeBERTa-v3-base (Öğretmen):** Top-1 Doğruluk **%60,50**, Macro F1 **%58,86**, Cohen's Kappa **$\kappa = 0,5026$** (*Orta Uyum*). Güven eşikli bilgi damıtma ile öğrenci model kendi öğretmenini **+9,41 Macro F1** puanı geçmiştir.
* **Öne Çıkan Pazar Sinyalleri:** *Water Sort Puzzle* (%29,70 reklam şikayeti), *Township* (%24,20 içerik/güncelleme talebi), *Fishdom* (%7,14 teknik hata).

---

## Görseller

### Model Karşılaştırması ve Karmaşıklık Matrisi
![Model Karşılaştırması](figures/fig5_model_comparison.png)
![DistilBERT Karmaşıklık Matrisi](figures/fig6_confusion_matrix_distilbert.png)

### Rakip Zayıf Nokta Isı Haritası ve Aylık Trendler
![Rakip Zayıf Nokta Isı Haritası](figures/fig7_competitor_weakness_heatmap.png)
![Aylık Şikayet Trendleri](figures/fig8_monthly_complaint_trends.png)

### GamePulse AI Karar Destek Web Uygulaması
![GamePulse AI Genel Bakış](screenshots/resim_4_1_genel_bakis.png)
![Canlı DistilBERT API Çıkarımı](screenshots/resim_4_6_canli_analiz_api.png)

---

## Proje Dizin Yapısı

```text
Project-Mobile-Game-Market-Intelligence/
├── notebooks/
│   ├── 01_data_collection.ipynb            # 10 oyundan 35.000 yorum çekme ve temizleme
│   ├── 02_weak_labeling.ipynb              # DeBERTa-v3-base sıfır-atışlı otomatik etiketleme
│   ├── 03_model_training_and_eval.ipynb    # TextCNN, BiLSTM ve DistilBERT eğitimi ve değerlendirmesi
│   ├── 04_market_trend_analysis.ipynb      # 18.739 yorum çıkarımı, ısı haritası ve trend analizi
│   └── 05_colab_api_server.ipynb           # FastAPI + Cloudflare tüneli canlı çıkarım sunucusu
├── data/
│   ├── predicted_market_reviews.csv        # 18.739 temiz ve tahminli pazar yorumu
│   ├── gold_standard_200_draft.csv         # 200 dengeli yorumluk yüzdelikli Altın Standart seti
│   ├── model_results.csv                   # 3 modelin özet test metrikleri
│   └── sample_reviews.csv                  # 50 satırlık örnek veri
├── figures/                                # 300 dpi deneysel ve analitik grafikler (fig1–fig8)
├── screenshots/                            # Web uygulaması ve canlı API ekran görüntüleri (resim_4_1–4_8)
└── web-app/                                # React 19 + Vite 6 + Tailwind CSS 4 karar destek arayüzü
```

---

## Kurulum ve Çalıştırma

### 1. Deney Defterleri (Google Colab)
`notebooks/` klasöründeki `01` – `05` numaralı defterleri Google Colab (GPU) ortamında sırasıyla çalıştırabilirsiniz.

### 2. Web Karar Destek Uygulaması (`web-app/`)
```bash
cd web-app
npm install
npm run dev
```
Uygulama yerel olarak `http://localhost:5173` adresinde açılır. Canlı DistilBERT çıkarımı için `notebooks/05_colab_api_server.ipynb` defterini Colab'da çalıştırıp üretilen HTTPS uç noktasını uygulamanın **Canlı Analiz (API)** sekmesine yapıştırmanız yeterlidir.
