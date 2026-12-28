import React, { useMemo, useState } from 'react';
import {
  Car,
  Train,
  Bus,
  Ship,
  Footprints,
  Navigation,
  Bookmark,
  Clock,
  ArrowRight,
  CheckCircle2,
  MapPin,
  Sparkles,
  ParkingSquare,
  TrendingDown
} from 'lucide-react';
import { getCurrentClockHHMM } from '../utils/alternativeTransitEngine';
import { formatShortStreetLabel } from '../data/streetCatalog';

function StepTypeIcon({ type, className = 'w-3.5 h-3.5' }) {
  if (type === 'walk') return <Footprints className={className} />;
  if (type === 'bus') return <Bus className={className} />;
  if (type === 'metro') return <Train className={className} />;
  if (type === 'ferry') return <Ship className={className} />;
  if (type === 'minibus') return <Bus className={className} />;
  if (type === 'taxi') return <Car className={className} />;
  if (type === 'car') return <Car className={className} />;
  if (type === 'park') return <ParkingSquare className={className} />;
  return <MapPin className={className} />;
}

export default function AlternativeRoutesPanel({
  darkMode = true,
  fromPoint,
  toPoint,
  plan,
  selectedAltId,
  onSelectAltId,
  departureTime,
  onChangeDepartureTime,
  cardType,
  onChangeCardType,
  parkRideParkType,
  onChangeParkRideParkType,
  parkRideLastMile,
  onChangeParkRideLastMile,
  nearbyLoading = false,
  onStartAlternativeNav,
  onSaveAlternativeRoute
}) {
  const [sortBy, setSortBy] = useState('smart'); // 'smart' | 'cheapest' | 'fastest'

  const cardBg = darkMode
    ? 'bg-slate-950/80 border-slate-800 text-slate-100'
    : 'bg-white border-slate-200 text-slate-900';
  const mutedText = darkMode ? 'text-slate-400' : 'text-slate-600';

  const sortedAlternatives = useMemo(() => {
    const list = [...(plan?.alternatives || [])];
    if (sortBy === 'cheapest') {
      return list.sort((a, b) => a.totalCost - b.totalCost || a.totalDurationMin - b.totalDurationMin);
    }
    if (sortBy === 'fastest') {
      return list.sort((a, b) => a.totalDurationMin - b.totalDurationMin || a.totalCost - b.totalCost);
    }
    return list;
  }, [plan, sortBy]);

  const selectedAlt =
    sortedAlternatives.find((a) => a.id === selectedAltId) || sortedAlternatives[0];

  const carRef = (plan?.alternatives || []).find((a) => a.id === 'own_car_direct');
  const oa = plan?.originAnalysis;

  const badgeTone = (color) => {
    if (color === 'emerald') return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30';
    if (color === 'cyan') return 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30';
    if (color === 'blue') return 'bg-blue-500/20 text-blue-300 border-blue-500/30';
    if (color === 'sky') return 'bg-sky-500/20 text-sky-300 border-sky-500/30';
    if (color === 'orange') return 'bg-orange-500/20 text-orange-300 border-orange-500/30';
    if (color === 'amber') return 'bg-amber-500/20 text-amber-300 border-amber-500/30';
    return 'bg-slate-800 text-slate-300 border-slate-700';
  };

  const legChipBg = (type) => {
    if (type === 'walk') return 'bg-emerald-500/15 text-emerald-300';
    if (type === 'bus') return 'bg-blue-500/20 text-blue-300';
    if (type === 'metro') return 'bg-cyan-500/20 text-cyan-300';
    if (type === 'minibus') return 'bg-amber-500/20 text-amber-300';
    if (type === 'ferry') return 'bg-sky-500/20 text-sky-300';
    if (type === 'car') return 'bg-orange-500/20 text-orange-300';
    if (type === 'taxi') return 'bg-yellow-500/20 text-yellow-300';
    return 'bg-slate-800 text-slate-300';
  };

  return (
    <div className="space-y-3">
      {/* ÜST BAŞLIK, KALKIŞ SAATİ & KART SEÇİMİ */}
      <div className={`p-3 rounded-2xl border space-y-2.5 ${cardBg}`}>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-black flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Alternatif Yolculuklar (Adım Adım Saatli)</span>
            </div>
            <div className="text-[10px] opacity-70 truncate mt-0.5">
              {formatShortStreetLabel(fromPoint)} → {formatShortStreetLabel(toPoint)}
            </div>
          </div>

          <div className="flex items-center gap-1 p-0.5 rounded-xl bg-slate-900 border border-slate-800 shrink-0">
            {[
              { id: 'full', label: 'Tam' },
              { id: 'student', label: 'Öğrenci' }
            ].map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => onChangeCardType(c.id)}
                className={`px-2 py-1 rounded-lg text-[10px] font-black transition ${
                  cardType === c.id ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>

        {/* Kalkış Saati + Sıralama */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-sky-400" />
            <span className="text-[10px] font-extrabold opacity-75">Kalkış:</span>
            <input
              type="time"
              value={departureTime}
              onChange={(e) => onChangeDepartureTime(e.target.value)}
              aria-label="Kalkış Saati"
              className={`px-2 py-1 rounded-lg border text-[11px] font-black outline-none ${
                darkMode
                  ? 'bg-slate-900 border-slate-700 text-white'
                  : 'bg-slate-50 border-slate-300 text-slate-900'
              }`}
            />
            <button
              type="button"
              onClick={() => onChangeDepartureTime(getCurrentClockHHMM())}
              className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-slate-200"
            >
              Şimdi
            </button>
          </div>

          <div className="flex items-center gap-1">
            {[
              { id: 'smart', label: 'Önerilen' },
              { id: 'cheapest', label: 'En Ucuz' },
              { id: 'fastest', label: 'En Hızlı' }
            ].map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSortBy(s.id)}
                className={`px-2 py-1 rounded-lg text-[10px] font-extrabold border transition ${
                  sortBy === s.id
                    ? 'bg-sky-600 border-sky-500 text-white'
                    : darkMode
                    ? 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                    : 'bg-slate-100 border-slate-200 text-slate-700'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <div className="text-[10px] text-sky-400 font-semibold">
          {plan?.cityDb?.cardName} · {plan?.cityDb?.transferRule}
        </div>
      </div>

      {/* ÇIKIŞ SOKAĞI ÇEVRE ANALİZİ ("ÇIKIŞ NOKTANDA NELER VAR?") */}
      {oa && (
        <div className={`p-2.5 rounded-2xl border space-y-2 ${cardBg}`}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400">
              Çıkış Sokağında Yakın Duraklar &amp; Hatlar ({oa.streetLabel.split(',')[0]})
            </span>
            {nearbyLoading ? (
              <span className="text-[9px] text-sky-400 animate-pulse shrink-0">Duraklar taranıyor...</span>
            ) : oa.isLiveOsm ? (
              <span className="text-[8px] px-1.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-black shrink-0">
                Canlı OSM
              </span>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-1.5">
            {/* En Yakın Otobüs Durağı */}
            <div className="px-2.5 py-1.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Bus className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[11px] font-extrabold truncate">
                      {oa.busStop.name}
                      {oa.busStop.isLiveOsm && (
                        <span className="ml-1 text-[8px] px-1 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                          OSM
                        </span>
                      )}
                    </div>
                    <div className="text-[9px] text-slate-400 truncate">
                      Hatlar:{' '}
                      <span className="text-blue-300 font-bold">
                        {(oa.busStop.lines || []).join(', ')}
                      </span>{' '}
                      · Sonraki:{' '}
                      <span className="text-white font-bold">
                        {oa.busStop.nextClock} ({oa.busStop.nextInMin} dk)
                      </span>
                    </div>
                  </div>
                </div>
                <span className="text-[10px] font-black text-emerald-400 shrink-0">
                  {oa.busStop.walkMeters} m ({oa.busStop.walkMin} dk)
                </span>
              </div>

              {/* Yakındaki Diğer Otobüs Durakları & Geçen Hatlar */}
              {Array.isArray(oa.nearbyBusStops) && oa.nearbyBusStops.length > 1 && (
                <div className="pt-1 border-t border-slate-800/80 space-y-1">
                  {oa.nearbyBusStops.slice(1, 4).map((st, idx) => (
                    <div
                      key={`${st.name}_${idx}`}
                      className="flex items-center justify-between gap-2 text-[9px] text-slate-300"
                    >
                      <span className="truncate">
                        • <b className="text-slate-200">{st.name}</b>
                        {st.lines?.length > 0 && (
                          <span className="text-blue-300 ml-1">({st.lines.slice(0, 5).join(', ')})</span>
                        )}
                      </span>
                      <span className="text-slate-400 font-bold shrink-0">
                        {st.walkMeters} m ({st.walkMin} dk)
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* En Yakın Metro / Raylı */}
            {oa.metroStation && (
              <div className="px-2.5 py-1.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Train className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-[11px] font-extrabold truncate">
                        {oa.metroStation.name}
                        {oa.metroStation.isLiveOsm && (
                          <span className="ml-1 text-[8px] px-1 py-0.5 rounded bg-cyan-500/20 text-cyan-300">
                            OSM
                          </span>
                        )}
                      </div>
                      <div className="text-[9px] text-slate-400 truncate">
                        Hat:{' '}
                        <span className="text-cyan-300 font-bold">
                          {(oa.metroStation.lines && oa.metroStation.lines.length > 0
                            ? oa.metroStation.lines
                            : [oa.metroStation.lineCode]
                          ).join(', ')}
                        </span>{' '}
                        · Sonraki:{' '}
                        <span className="text-white font-bold">
                          {oa.metroStation.nextClock} ({oa.metroStation.nextInMin} dk)
                        </span>
                      </div>
                    </div>
                  </div>
                  <span className="text-[10px] font-black text-cyan-300 shrink-0">
                    {oa.metroStation.walkMeters >= 1000
                      ? `${(oa.metroStation.walkMeters / 1000).toFixed(1)} km`
                      : `${oa.metroStation.walkMeters} m`}{' '}
                    ({oa.metroStation.walkMin} dk)
                  </span>
                </div>

                {/* Yakındaki Diğer Metro / Tramvay İstasyonları */}
                {Array.isArray(oa.nearbyMetroStations) && oa.nearbyMetroStations.length > 1 && (
                  <div className="pt-1 border-t border-slate-800/80 space-y-1">
                    {oa.nearbyMetroStations.slice(1, 3).map((st, idx) => (
                      <div
                        key={`${st.name}_${idx}`}
                        className="flex items-center justify-between gap-2 text-[9px] text-slate-300"
                      >
                        <span className="truncate">
                          • <b className="text-slate-200">{st.name}</b>
                          <span className="text-cyan-300 ml-1">
                            ({(st.lines?.length ? st.lines : [st.lineCode]).filter(Boolean).join(', ')})
                          </span>
                        </span>
                        <span className="text-slate-400 font-bold shrink-0">
                          {st.walkMeters >= 1000
                            ? `${(st.walkMeters / 1000).toFixed(1)} km`
                            : `${st.walkMeters} m`}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Yakın Duraklardan Geçen Hat Kodları Rozetleri */}
            {Array.isArray(oa.passingLines) && oa.passingLines.length > 0 && (
              <div className="px-2.5 py-1.5 rounded-xl bg-slate-900/75 border border-slate-800/80 flex flex-wrap items-center gap-1">
                <span className="text-[9px] font-black text-slate-400 mr-1">Geçen Hatlar:</span>
                {oa.passingLines.slice(0, 10).map((code) => (
                  <span
                    key={code}
                    className="px-1.5 py-0.5 rounded-md bg-sky-500/15 border border-sky-500/30 text-sky-300 text-[9px] font-black"
                  >
                    {code}
                  </span>
                ))}
              </div>
            )}

            {/* En Yakın Minibüs & Vapur */}
            <div className="px-2.5 py-1.5 rounded-xl bg-slate-900/90 border border-slate-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Bus className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <div className="min-w-0">
                  <div className="text-[11px] font-extrabold truncate">{oa.minibusStop.lineName}</div>
                  <div className="text-[9px] text-slate-400 truncate">
                    Her {oa.minibusStop.freqMin} dk · İndi-Bindi
                    {oa.ferryPier ? ` · Vapur: ${oa.ferryPier.name} (${oa.ferryPier.walkMin} dk)` : ''}
                  </div>
                </div>
              </div>
              <span className="text-[10px] font-black text-amber-300 shrink-0">
                {oa.minibusStop.walkMeters} m ({oa.minibusStop.walkMin} dk)
              </span>
            </div>
          </div>
        </div>
      )}

      {/* ALTERNATİF YOLCULUK KARTLARI (TIKLA → ADIM ADIM SAATLİ DETAY + HARİTA) */}
      <div className="space-y-2">
        {sortedAlternatives.map((alt) => {
          const isSelected = selectedAlt?.id === alt.id;
          const savingsVsCar =
            carRef && alt.id !== 'own_car_direct' ? Math.round(carRef.totalCost - alt.totalCost) : 0;

          return (
            <div
              key={alt.id}
              className={`rounded-2xl border transition overflow-hidden ${
                isSelected
                  ? 'border-emerald-500 bg-slate-950/95 ring-1 ring-emerald-500/40 shadow-lg'
                  : darkMode
                  ? 'border-slate-800 bg-slate-950/70 hover:border-slate-600'
                  : 'border-slate-200 bg-white hover:border-slate-400'
              }`}
            >
              {/* Kart Özet Başlığı */}
              <button
                type="button"
                onClick={() => onSelectAltId(alt.id)}
                className="w-full text-left p-3 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`text-[9px] font-black px-1.5 py-0.5 rounded-md border ${badgeTone(
                          alt.badgeColor
                        )}`}
                      >
                        {alt.badge}
                      </span>
                      {alt.isCheapest && (
                        <span className="text-[9px] font-black px-1.5 py-0.5 rounded-md bg-emerald-500 text-slate-950">
                          En Ucuz
                        </span>
                      )}
                      {alt.isFastest && (
                        <span className="text-[9px] font-black px-1.5 py-0.5 rounded-md bg-sky-500 text-slate-950">
                          En Hızlı
                        </span>
                      )}
                      {alt.transferDiscount > 0 && (
                        <span className="text-[9px] font-black px-1.5 py-0.5 rounded-md bg-cyan-500/20 text-cyan-300">
                          -{alt.transferDiscount} ₺ Aktarma
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-black mt-1 leading-snug">{alt.title}</div>
                    <div className={`text-[10px] truncate ${mutedText}`}>{alt.subtitle}</div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-lg font-black tabular-nums text-emerald-400 leading-none">
                      {alt.totalCost.toLocaleString('tr-TR')} ₺
                    </div>
                    <div className="text-[11px] font-black text-white mt-1 tabular-nums">
                      {alt.departClock} → {alt.arriveClock}
                    </div>
                    <div className="text-[10px] text-slate-400 font-bold">
                      {alt.totalDurationMin} dk ·{' '}
                      {alt.transferCount === 0 ? 'Aktarmasız' : `${alt.transferCount} Aktarma`}
                    </div>
                  </div>
                </div>

                {/* Mini Etap Zinciri */}
                <div className="flex items-center gap-1 flex-wrap">
                  {alt.legChain.map((lc, idx) => (
                    <React.Fragment key={`${alt.id}_lc_${idx}`}>
                      <span
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[9px] font-black ${legChipBg(
                          lc.type
                        )}`}
                      >
                        <StepTypeIcon type={lc.type} className="w-2.5 h-2.5" />
                        <span>{lc.text}</span>
                      </span>
                      {idx < alt.legChain.length - 1 && (
                        <ArrowRight className="w-2.5 h-2.5 text-slate-500" />
                      )}
                    </React.Fragment>
                  ))}

                  {savingsVsCar > 0 && (
                    <span className="ml-auto inline-flex items-center gap-0.5 text-[9px] font-black text-emerald-400">
                      <TrendingDown className="w-2.5 h-2.5" /> Araca göre {savingsVsCar} ₺ kâr
                    </span>
                  )}
                </div>
              </button>

              {/* SEÇİLİ ALTERNATİFİN ADIM ADIM SAATLİ DETAYI */}
              {isSelected && (
                <div className="px-3 pb-3 pt-1 border-t border-slate-800/80 space-y-2.5">
                  {/* Park Et + Metro Seçiliyse Hızlı Park & Son Etap Seçimi */}
                  {alt.isParkAndRide && (
                    <div className="p-2 rounded-xl bg-slate-900 border border-slate-800 space-y-1.5">
                      <div className="text-[10px] font-black text-orange-300">
                        Aracını Nereye Bırakacaksın &amp; Metrodan Sonra Nasıl Gideceksin?
                      </div>
                      <div className="grid grid-cols-3 gap-1">
                        {[
                          { id: 'free_street', label: 'Sokak Ücretsiz (0 ₺)' },
                          { id: 'pr_lot', label: `P+R (${plan.fares.prParkingFee} ₺)` },
                          { id: 'paid_lot', label: 'Ücretli Otopark' }
                        ].map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => onChangeParkRideParkType(p.id)}
                            className={`py-1 px-1.5 rounded-lg text-[9px] font-extrabold border truncate ${
                              parkRideParkType === p.id
                                ? 'bg-emerald-600 border-emerald-500 text-white'
                                : 'bg-slate-950 border-slate-800 text-slate-300'
                            }`}
                          >
                            {p.label}
                          </button>
                        ))}
                      </div>
                      <div className="grid grid-cols-4 gap-1">
                        {[
                          { id: 'walk', label: 'Yürü (0 ₺)' },
                          { id: 'bus', label: 'Otobüs' },
                          { id: 'minibus', label: 'Minibüs' },
                          { id: 'taxi', label: 'Taksi' }
                        ].map((lm) => (
                          <button
                            key={lm.id}
                            type="button"
                            onClick={() => onChangeParkRideLastMile(lm.id)}
                            className={`py-1 px-1.5 rounded-lg text-[9px] font-extrabold border truncate ${
                              parkRideLastMile === lm.id
                                ? 'bg-cyan-600 border-cyan-500 text-white'
                                : 'bg-slate-950 border-slate-800 text-slate-300'
                            }`}
                          >
                            {lm.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Adım Adım Saatli Zaman Çizelgesi */}
                  <div className="space-y-1.5">
                    {alt.steps.map((st, idx) => (
                      <div
                        key={st.id}
                        className="flex items-start gap-2.5 p-2 rounded-xl bg-slate-900/90 border border-slate-800/90"
                      >
                        <div className="flex flex-col items-center shrink-0 w-10">
                          <span className="text-[10px] font-black tabular-nums text-white">
                            {st.clockStart}
                          </span>
                          <span
                            className="w-5 h-5 rounded-full text-white flex items-center justify-center my-0.5"
                            style={{ backgroundColor: st.color }}
                          >
                            <StepTypeIcon type={st.type} className="w-3 h-3" />
                          </span>
                          <span className="text-[9px] font-bold tabular-nums text-slate-400">
                            {st.clockEnd}
                          </span>
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-black text-white leading-snug">
                              {idx + 1}. {st.title}
                            </span>
                            <span className="text-[11px] font-black text-emerald-400 tabular-nums shrink-0">
                              {st.cost === 0 ? '0 ₺' : `${st.cost} ₺`}
                            </span>
                          </div>
                          <div className="text-[10px] text-slate-300 mt-0.5 leading-snug">
                            {st.detail}
                          </div>
                          <div className="text-[9px] text-sky-400 font-bold mt-0.5">
                            {st.fareNote} · {st.durationMin} dk
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Aksiyon Butonları */}
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onStartAlternativeNav(alt)}
                      className="flex-1 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-lg shadow-emerald-600/20"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      Bu Alternatifle Navigasyonu Başlat
                    </button>
                    <button
                      type="button"
                      onClick={() => onSaveAlternativeRoute(alt)}
                      className="px-3 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-extrabold flex items-center gap-1"
                    >
                      <Bookmark className="w-3.5 h-3.5 text-emerald-400" />
                      Kaydet
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Alt Bilgi */}
      <div className="text-[10px] text-slate-400 flex items-center gap-1.5 px-1">
        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
        <span>
          Her alternatif sokak koordinatından en yakın durak, sefer saati ve aktarma indirimiyle hesaplanır.
        </span>
      </div>
    </div>
  );
}
