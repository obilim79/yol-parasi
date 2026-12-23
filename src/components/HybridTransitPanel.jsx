import React from 'react';
import {
  Car,
  Footprints,
  Bus,
  Train,
  Ship,
  Navigation,
  ParkingSquare,
  Sparkles,
  Clock,
  CreditCard,
  GraduationCap,
  TrendingDown,
  Bookmark
} from 'lucide-react';

const LEG1_MODES = [
  { id: 'car', label: 'Aracım + Park' },
  { id: 'walk', label: 'Yürü (0 ₺)' },
  { id: 'bus', label: 'Otobüs' },
  { id: 'minibus', label: 'Minibüs' },
  { id: 'taxi', label: 'Taksi' }
];

const LEG2_MODES = [
  { id: 'metro', label: 'Metro / Raylı', icon: Train },
  { id: 'bus', label: 'Otobüs', icon: Bus },
  { id: 'ferry', label: 'Vapur', icon: Ship },
  { id: 'minibus', label: 'Minibüs / Dolmuş', icon: Bus }
];

const LEG3_MODES = [
  { id: 'walk', label: 'Yürü (0 ₺)' },
  { id: 'bus', label: 'Otobüs Aktarma' },
  { id: 'minibus', label: 'Minibüs İndi-Bindi' },
  { id: 'taxi', label: 'Taksi' }
];

const HYBRID_QUICK_RECIPES = [
  {
    id: 'car_free_metro_walk',
    label: 'Araç (Ücretsiz Sokak) + Metro + Yürü',
    patch: { leg1Mode: 'car', parkingType: 'street_free', leg2Mode: 'metro', leg3Mode: 'walk' }
  },
  {
    id: 'car_pr_metro_bus',
    label: 'Araç (P+R Park) + Metro + Otobüs',
    patch: { leg1Mode: 'car', parkingType: 'pr_park', leg2Mode: 'metro', leg3Mode: 'bus' }
  },
  {
    id: 'car_free_metro_taxi',
    label: 'Araç (Ücretsiz Park) + Metro + Taksi',
    patch: { leg1Mode: 'car', parkingType: 'street_free', leg2Mode: 'metro', leg3Mode: 'taxi' }
  },
  {
    id: 'minibus_metro_walk',
    label: 'Minibüs İndi-Bindi + Metro + Yürü',
    patch: { leg1Mode: 'minibus', leg2Mode: 'metro', leg3Mode: 'walk' }
  },
  {
    id: 'bus_ferry_walk',
    label: 'Otobüs + Vapur + Yürü',
    patch: { leg1Mode: 'bus', leg2Mode: 'ferry', leg3Mode: 'walk' }
  }
];

export default function HybridTransitPanel({
  config,
  plan,
  fullCarTotalCost,
  darkMode,
  onChangeConfig,
  onStartHybridNavigation,
  onSaveHybridRoute
}) {
  const cardCls = darkMode
    ? 'bg-slate-950/80 border-slate-800'
    : 'bg-slate-50 border-slate-200';
  const btnIdle = darkMode
    ? 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'
    : 'bg-white border-slate-200 text-slate-700 hover:border-slate-400';

  const savingsVsCar = Math.max(0, (Number(fullCarTotalCost) || 0) - plan.totalCost);

  return (
    <div className="space-y-3">
      {/* ÜST BAŞLIK + KART TİPİ (TAM / ÖĞRENCİ) */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-black">Hibrit &amp; Aktarmalı Ulaşım</h2>
          <p className="text-[10px] opacity-65">
            {plan.cityDb.cardName} · {plan.cityDb.transferRule}
          </p>
        </div>

        <div className="flex rounded-xl border border-slate-700 overflow-hidden text-[10px] font-black shrink-0">
          <button
            type="button"
            onClick={() => onChangeConfig({ cardType: 'full' })}
            className={`px-2 py-1 flex items-center gap-1 ${
              config.cardType === 'full' ? 'bg-emerald-600 text-white' : 'bg-slate-900 text-slate-400'
            }`}
          >
            <CreditCard className="w-3 h-3" /> Tam
          </button>
          <button
            type="button"
            onClick={() => onChangeConfig({ cardType: 'student' })}
            className={`px-2 py-1 flex items-center gap-1 ${
              config.cardType === 'student' ? 'bg-sky-600 text-white' : 'bg-slate-900 text-slate-400'
            }`}
          >
            <GraduationCap className="w-3 h-3" /> Öğrenci
          </button>
        </div>
      </div>

      {/* TEK TIKLA HAZIR HİBRİT SENARYOLAR */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {HYBRID_QUICK_RECIPES.map((r) => (
          <button
            key={r.id}
            type="button"
            onClick={() => onChangeConfig(r.patch)}
            className={`px-2.5 py-1.5 rounded-xl border text-[10px] font-extrabold shrink-0 flex items-center gap-1 transition ${btnIdle}`}
          >
            <Sparkles className="w-3 h-3 text-emerald-400" />
            {r.label}
          </button>
        ))}
      </div>

      {/* ETAP 1: EVDEN İLK DURAĞA / İSTASYONA */}
      <div className={`p-3 rounded-2xl border space-y-2 ${cardCls}`}>
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-black text-orange-400">
            1. Etap — Evden / Kalkıştan İlk Durağa
          </span>
          <span className="text-[10px] font-bold tabular-nums opacity-75">{plan.legs[0].km} km</span>
        </div>

        <div className="grid grid-cols-5 gap-1">
          {LEG1_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onChangeConfig({ leg1Mode: m.id })}
              className={`py-1.5 px-1 rounded-xl border text-[10px] font-extrabold transition truncate ${
                config.leg1Mode === m.id
                  ? 'bg-orange-600 border-orange-500 text-white'
                  : btnIdle
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {/* Aracım + Park seçiliyse: Ücretsiz Sokak Parkı vs P+R vs Ücretli Otopark */}
        {config.leg1Mode === 'car' && (
          <div className="grid grid-cols-3 gap-1 pt-0.5">
            {[
              { id: 'street_free', label: 'Sokak Ücretsiz (0 ₺)' },
              { id: 'pr_park', label: `P+R Park (${plan.fares.prParkingFee} ₺)` },
              { id: 'paid_park', label: 'Ücretli Otopark' }
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onChangeConfig({ parkingType: p.id })}
                className={`py-1.5 px-1.5 rounded-lg border text-[10px] font-bold flex items-center justify-center gap-1 transition ${
                  config.parkingType === p.id
                    ? 'bg-emerald-600/20 border-emerald-500 text-emerald-300'
                    : btnIdle
                }`}
              >
                <ParkingSquare className="w-3 h-3 shrink-0" />
                <span className="truncate">{p.label}</span>
              </button>
            ))}
          </div>
        )}

        <div className="flex items-center gap-2 text-[10px]">
          <span className="opacity-65 shrink-0">İlk durak mesafesi:</span>
          <input
            type="range"
            min="0.3"
            max="10"
            step="0.1"
            value={config.leg1Km}
            onChange={(e) => onChangeConfig({ leg1Km: Number(e.target.value) })}
            className="flex-1 accent-orange-500 h-1"
          />
          <span className="font-black tabular-nums w-11 text-right">{config.leg1Km} km</span>
        </div>
      </div>

      {/* ETAP 2: ANA HAT (METRO / OTOBÜS / VAPUR / MİNİBÜS) */}
      <div className={`p-3 rounded-2xl border space-y-2 ${cardCls}`}>
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-black text-cyan-400">
            2. Etap — Ana Hat (Sefer &amp; Aktarma)
          </span>
          <span className="text-[10px] font-bold tabular-nums opacity-75">{plan.legs[1].km} km</span>
        </div>

        <div className="grid grid-cols-4 gap-1">
          {LEG2_MODES.map((m) => {
            const Icon = m.icon;
            const disabled = m.id === 'ferry' && plan.cityDb.ferryLines.length === 0;
            return (
              <button
                key={m.id}
                type="button"
                disabled={disabled}
                onClick={() => onChangeConfig({ leg2Mode: m.id, leg2LineCode: '' })}
                className={`py-1.5 px-1 rounded-xl border text-[10px] font-extrabold flex items-center justify-center gap-1 transition ${
                  disabled
                    ? 'opacity-35 cursor-not-allowed bg-slate-900 border-slate-800'
                    : config.leg2Mode === m.id
                    ? 'bg-cyan-600 border-cyan-500 text-white'
                    : btnIdle
                }`}
              >
                <Icon className="w-3 h-3 shrink-0" />
                <span className="truncate">{m.label}</span>
              </button>
            );
          })}
        </div>

        {/* Gerçek Hat Seçici + Sefer Sıklığı & Saatleri */}
        <select
          value={plan.selectedLine?.code || ''}
          onChange={(e) => onChangeConfig({ leg2LineCode: e.target.value })}
          className={`w-full px-2.5 py-2 rounded-xl text-xs font-bold border outline-none ${
            darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300'
          }`}
        >
          {plan.availableLeg2Lines.map((line) => (
            <option key={line.code} value={line.code}>
              {line.code} — {line.name} (Her {line.freqMin} dk · {line.fare ?? line.shortFare} ₺)
            </option>
          ))}
        </select>

        <div className="text-[10px] opacity-75 flex items-center justify-between">
          <span className="flex items-center gap-1">
            <Clock className="w-3 h-3 text-cyan-400" /> {plan.legs[1].freqText}
          </span>
          <span className="font-black text-cyan-400">{plan.legs[1].cost.toLocaleString('tr-TR')} ₺</span>
        </div>
      </div>

      {/* ETAP 3: İNDİKTEN SONRA HEDEFE / İŞE */}
      <div className={`p-3 rounded-2xl border space-y-2 ${cardCls}`}>
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-black text-emerald-400">
            3. Etap — İndikten Sonra İşe / Hedefe
          </span>
          <span className="text-[10px] font-bold tabular-nums opacity-75">{plan.legs[2].km} km</span>
        </div>

        <div className="grid grid-cols-4 gap-1">
          {LEG3_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onChangeConfig({ leg3Mode: m.id })}
              className={`py-1.5 px-1 rounded-xl border text-[10px] font-extrabold transition truncate ${
                config.leg3Mode === m.id
                  ? 'bg-emerald-600 border-emerald-500 text-white'
                  : btnIdle
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 text-[10px]">
          <span className="opacity-65 shrink-0">Son durak → hedef:</span>
          <input
            type="range"
            min="0.2"
            max="10"
            step="0.1"
            value={config.leg3Km}
            onChange={(e) => onChangeConfig({ leg3Km: Number(e.target.value) })}
            className="flex-1 accent-emerald-500 h-1"
          />
          <span className="font-black tabular-nums w-11 text-right">{config.leg3Km} km</span>
        </div>
      </div>

      {/* 3 ETAPLI CANLI ZAMAN ÇİZELGESİ & TOPLAM MALİYET KARTI */}
      <div className={`p-3.5 rounded-2xl border space-y-3 ${cardCls}`}>
        <div className="flex items-baseline justify-between gap-2">
          <div>
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-400">
              Hibrit Toplam Maliyet
            </div>
            <div className="text-2xl font-black tabular-nums text-emerald-400">
              {plan.totalCost.toLocaleString('tr-TR')} ₺
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs font-black tabular-nums">{plan.totalKm} km</div>
            <div className="text-[11px] opacity-70">{plan.totalDurationMin} dk toplam</div>
          </div>
        </div>

        {/* Tasarruf & Aktarma İndirimi Rozetleri */}
        <div className="flex flex-wrap gap-1.5 text-[10px] font-bold">
          {savingsVsCar > 0 && (
            <span className="px-2 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-400 flex items-center gap-1">
              <TrendingDown className="w-3 h-3" /> Tam Araca Göre {savingsVsCar.toLocaleString('tr-TR')} ₺ Tasarruf!
            </span>
          )}
          {plan.transferSavings > 0 && (
            <span className="px-2 py-0.5 rounded-lg bg-sky-500/15 text-sky-400">
              Aktarma İndirimi: -{plan.transferSavings} ₺
            </span>
          )}
        </div>

        {/* 3 Etap Dökümü */}
        <div className="space-y-1.5 border-t border-slate-800/70 pt-2.5">
          {plan.legs.map((leg) => (
            <div key={leg.id} className="flex items-start justify-between gap-2 text-[11px]">
              <div className="flex items-start gap-2 min-w-0">
                <span
                  style={{ backgroundColor: leg.color }}
                  className="w-5 h-5 rounded-full text-white text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5"
                >
                  {leg.stepNo}
                </span>
                <div className="min-w-0">
                  <div className="font-extrabold truncate">{leg.badge} · {leg.title}</div>
                  <div className="text-[10px] opacity-65 truncate">{leg.detail} · ~{leg.durationMin} dk</div>
                </div>
              </div>
              <span className="font-black tabular-nums shrink-0 text-emerald-400">
                {leg.cost.toLocaleString('tr-TR')} ₺
              </span>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-3 gap-1.5 pt-1">
          <button
            type="button"
            onClick={onStartHybridNavigation}
            className="col-span-2 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-md transition"
          >
            <Navigation className="w-4 h-4" /> Hibrit Navigasyonu Başlat
          </button>
          <button
            type="button"
            onClick={onSaveHybridRoute}
            className={`py-2.5 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-1 transition ${btnIdle}`}
            title="Bu hibrit rotayı kayıtlı güzergâhlara ekle"
          >
            <Bookmark className="w-3.5 h-3.5 text-emerald-400" /> Kaydet
          </button>
        </div>
      </div>
    </div>
  );
}
