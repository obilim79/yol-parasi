import React, { useState } from 'react';
import {
  Navigation,
  ShieldCheck,
  Ship,
  Plane,
  Train,
  ParkingSquare,
  Flag,
  CornerUpLeft,
  CornerUpRight,
  ArrowUp,
  RotateCcw,
  RefreshCw,
  Volume2,
  VolumeX,
  LocateFixed,
  Play,
  Pause,
  Film,
  X,
  Clock,
  Route,
  Compass,
  History
} from 'lucide-react';
import SpeedRpmCockpitGauge from './SpeedRpmCockpitGauge';

// ============================================================================
// GERÇEK TÜRKİYE TRAFİK LEVHALARI (SVG) & ŞERİT OKLARI
// ============================================================================
function ManeuverArrowIcon({ step, className = 'w-7 h-7' }) {
  if (!step) return <Navigation className={className} />;
  if (step.kind === 'toll') return <ShieldCheck className={className} />;
  if (step.kind === 'ferry') return <Ship className={className} />;
  if (step.kind === 'flight' || step.kind === 'airport') return <Plane className={className} />;
  if (step.kind === 'parking') return <ParkingSquare className={className} />;
  if (step.kind === 'arrive') return <Flag className={className} />;
  if (step.kind === 'transit' || step.kind === 'transfer') return <Train className={className} />;
  const mod = String(step.modifier || '').toLowerCase();
  if (mod.includes('uturn')) return <RotateCcw className={className} />;
  if (step.maneuverType === 'roundabout' || step.maneuverType === 'rotary') {
    return <RefreshCw className={className} />;
  }
  if (mod === 'slight left') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" className={className}>
        <path d="M14 20v-7.5a4 4 0 0 0-1.2-2.8L7 4" />
        <path d="M13 4H7v6" />
      </svg>
    );
  }
  if (mod === 'slight right') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" className={className}>
        <path d="M10 20v-7.5a4 4 0 0 1 1.2-2.8L17 4" />
        <path d="M11 4h6v6" />
      </svg>
    );
  }
  if (mod.includes('left')) return <CornerUpLeft className={className} />;
  if (mod.includes('right')) return <CornerUpRight className={className} />;
  return <ArrowUp className={className} />;
}

function LaneArrowSvg({ dir = 'straight', active = true, dark = false }) {
  const cls = dark
    ? `w-4 h-4 ${active ? 'text-slate-950' : 'text-slate-400'}`
    : `w-4 h-4 ${active ? 'text-white' : 'text-white/40'}`;
  if (dir === 'left' || dir === 'slight_left') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" className={cls}>
        <path d="M15 20v-8a3 3 0 0 0-3-3H6" />
        <path d="M10 5L6 9l4 4" />
      </svg>
    );
  }
  if (dir === 'right' || dir === 'slight_right') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" className={cls}>
        <path d="M9 20v-8a3 3 0 0 1 3-3h6" />
        <path d="M14 5l4 4-4 4" />
      </svg>
    );
  }
  if (dir === 'uturn') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" className={cls}>
        <path d="M17 20v-9a5 5 0 0 0-10 0v5" />
        <path d="M4 13l3 3 3-3" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" className={cls}>
      <path d="M12 20V5" />
      <path d="M7.5 9.5L12 5l4.5 4.5" />
    </svg>
  );
}

function TurkishTrafficSign({ sign }) {
  const title = sign.distM ? `${sign.label} (~${sign.distM} m)` : sign.label;
  const common = 'w-7 h-7 shrink-0 drop-shadow-[0_2px_6px_rgba(0,0,0,0.65)]';

  if (sign.kind === 'y_junction') {
    return (
      <svg viewBox="0 0 36 32" className={common} role="img" aria-label={title}>
        <title>{title}</title>
        <path d="M18 2 L34 30 H2 Z" fill="#ffffff" stroke="#dc2626" strokeWidth="3.2" strokeLinejoin="round" />
        <path d="M18 26 V17 M18 17 L13 12 M18 17 L23 12" stroke="#0f172a" strokeWidth="2.6" strokeLinecap="round" fill="none" />
      </svg>
    );
  }
  if (sign.kind === 'mandatory_left') {
    return (
      <svg viewBox="0 0 32 32" className={common} role="img" aria-label={title}>
        <title>{title}</title>
        <circle cx="16" cy="16" r="14.5" fill="#1d4ed8" stroke="#ffffff" strokeWidth="2" />
        <path d="M20 23 v-7 a3 3 0 0 0 -3 -3 h-6" stroke="#ffffff" strokeWidth="2.6" strokeLinecap="round" fill="none" />
        <path d="M14.5 9.5 L10.5 13 L14.5 16.5" stroke="#ffffff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </svg>
    );
  }
  if (sign.kind === 'mandatory_right') {
    return (
      <svg viewBox="0 0 32 32" className={common} role="img" aria-label={title}>
        <title>{title}</title>
        <circle cx="16" cy="16" r="14.5" fill="#1d4ed8" stroke="#ffffff" strokeWidth="2" />
        <path d="M12 23 v-7 a3 3 0 0 1 3 -3 h6" stroke="#ffffff" strokeWidth="2.6" strokeLinecap="round" fill="none" />
        <path d="M17.5 9.5 L21.5 13 L17.5 16.5" stroke="#ffffff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </svg>
    );
  }
  if (sign.kind === 'mandatory_straight') {
    return (
      <svg viewBox="0 0 32 32" className={common} role="img" aria-label={title}>
        <title>{title}</title>
        <circle cx="16" cy="16" r="14.5" fill="#1d4ed8" stroke="#ffffff" strokeWidth="2" />
        <path d="M16 24 V9 M11.5 13.5 L16 9 L20.5 13.5" stroke="#ffffff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </svg>
    );
  }
  if (sign.kind === 'roundabout') {
    return (
      <svg viewBox="0 0 32 32" className={common} role="img" aria-label={title}>
        <title>{title}</title>
        <circle cx="16" cy="16" r="14.5" fill="#1d4ed8" stroke="#ffffff" strokeWidth="2" />
        <circle cx="16" cy="16" r="6.5" stroke="#ffffff" strokeWidth="2.4" strokeDasharray="7 4" fill="none" />
        <path d="M19 9 L22.5 10.5 L20.5 13.5" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </svg>
    );
  }
  if (sign.kind === 'uturn') {
    return (
      <svg viewBox="0 0 32 32" className={common} role="img" aria-label={title}>
        <title>{title}</title>
        <circle cx="16" cy="16" r="14.5" fill="#1d4ed8" stroke="#ffffff" strokeWidth="2" />
        <path d="M20 23 V14 a4.5 4.5 0 0 0 -9 0 v6" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" fill="none" />
        <path d="M8.5 17.5 L11 20.5 L13.5 17.5" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </svg>
    );
  }
  if (sign.kind === 'stop') {
    return (
      <svg viewBox="0 0 32 32" className={common} role="img" aria-label={title}>
        <title>{title}</title>
        <polygon points="10,2 22,2 30,10 30,22 22,30 10,30 2,22 2,10" fill="#dc2626" stroke="#ffffff" strokeWidth="2" />
        <text x="16" y="19.5" textAnchor="middle" fill="#ffffff" fontSize="9.5" fontWeight="900">DUR</text>
      </svg>
    );
  }
  if (sign.kind === 'yield') {
    return (
      <svg viewBox="0 0 36 32" className={common} role="img" aria-label={title}>
        <title>{title}</title>
        <path d="M2 3 H34 L18 30 Z" fill="#ffffff" stroke="#dc2626" strokeWidth="3.2" strokeLinejoin="round" />
      </svg>
    );
  }
  if (sign.kind === 'traffic_light') {
    return (
      <svg viewBox="0 0 36 32" className={common} role="img" aria-label={title}>
        <title>{title}</title>
        <path d="M18 2 L34 30 H2 Z" fill="#ffffff" stroke="#dc2626" strokeWidth="3.2" strokeLinejoin="round" />
        <rect x="15" y="11" width="6" height="15" rx="2" fill="#0f172a" />
        <circle cx="18" cy="14" r="1.6" fill="#ef4444" />
        <circle cx="18" cy="18.5" r="1.6" fill="#f59e0b" />
        <circle cx="18" cy="23" r="1.6" fill="#22c55e" />
      </svg>
    );
  }
  if (sign.kind === 'eds') {
    return (
      <div
        title={title}
        className="h-7 px-2 rounded-lg bg-rose-600 border-2 border-white text-white text-[9px] font-black flex items-center gap-1 shadow-md"
      >
        <span>📷</span>
        <span>EDS</span>
      </div>
    );
  }
  if (sign.kind === 'bump') {
    return (
      <svg viewBox="0 0 36 32" className={common} role="img" aria-label={title}>
        <title>{title}</title>
        <path d="M18 2 L34 30 H2 Z" fill="#ffffff" stroke="#dc2626" strokeWidth="3.2" strokeLinejoin="round" />
        <path d="M9 25 H13 Q18 17 23 25 H27" stroke="#0f172a" strokeWidth="2.5" strokeLinecap="round" fill="none" />
      </svg>
    );
  }
  if (sign.kind === 'pedestrian') {
    return (
      <svg viewBox="0 0 36 32" className={common} role="img" aria-label={title}>
        <title>{title}</title>
        <path d="M18 2 L34 30 H2 Z" fill="#ffffff" stroke="#dc2626" strokeWidth="3.2" strokeLinejoin="round" />
        <circle cx="18" cy="13" r="2" fill="#0f172a" />
        <path d="M18 16 V22 M15 19 L18 17 L21 19 M15.5 26 L18 22 L20.5 26" stroke="#0f172a" strokeWidth="2" strokeLinecap="round" fill="none" />
      </svg>
    );
  }
  if (sign.kind === 'rail') {
    return (
      <svg viewBox="0 0 36 32" className={common} role="img" aria-label={title}>
        <title>{title}</title>
        <path d="M18 2 L34 30 H2 Z" fill="#ffffff" stroke="#dc2626" strokeWidth="3.2" strokeLinejoin="round" />
        <path d="M13 15 L23 25 M23 15 L13 25" stroke="#0f172a" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <div
      title={title}
      className="h-7 px-2 rounded-lg bg-amber-500 border-2 border-white text-slate-950 text-[9px] font-black flex items-center shadow-md"
    >
      HGS
    </div>
  );
}

function formatEtaClock(remainingMin) {
  const mins = Math.max(0, Math.round(Number(remainingMin) || 0));
  const eta = new Date(Date.now() + mins * 60 * 1000);
  const hh = String(eta.getHours()).padStart(2, '0');
  const mm = String(eta.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function formatElapsedTimeTr(totalSec) {
  const s = Math.max(0, Math.floor(Number(totalSec) || 0));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${hrs} sa ${String(mins).padStart(2, '0')} dk`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

// ============================================================================
// ANA CANLI NAVİGASYON HUD BİLEŞENİ (PRO COCKPIT ŞABLONU)
// ============================================================================
export default function LiveNavigationHud({
  isFreeDrive = false,
  isReplayMode = false,
  replayTrip = null,
  replayFrame = null,
  isReplayPlaying = false,
  replaySpeed = 1,
  onToggleReplayPlay,
  onChangeReplaySpeed,
  onScrubReplaySec,
  onRestartReplay,
  isRerouting = false,
  activeVehicleName = '',
  freeDriveElapsedMin = 0,
  elapsedNavSec = 0,
  freeDrivePerKmRate = 0,
  trafficReport = null,
  trafficAhead = null,
  showTrafficLayer = true,
  physicsTelemetry = null,
  bannerStep,
  nextAfterNextStep,
  distanceToNextEventKm,
  roadHud,
  liveSpeedKmh,
  liveCashTotal,
  liveFuelCost,
  liveFuelUnits = 0,
  fuelUnitSymbol = 'L',
  liveTollAndOtherCost,
  liveParkingCost = 0,
  liveWearBreakdown = null,
  includeWearInTotal = false,
  onToggleIncludeWear,
  plannedEstimateCost,
  effectiveDrivenKm,
  remainingKm,
  remainingMin,
  progressPct,
  currentKm,
  totalDistanceKm,
  isRealGpsTracking,
  gpsFixState = 'idle',
  gpsAccuracyM = null,
  isSimulating,
  simSpeed,
  voiceEnabled,
  checkpointToast,
  formatDistTr,
  formatDurationTr,
  onToggleVoice,
  onStopNavigation,
  onToggleRealGps,
  onToggleSimulate,
  onChangeSimSpeed,
  onScrubKm,
  onResetSim,
  onOpenAnimModal
}) {
  // 4 Modlu Döngüsel Hız/Devir Kokpit Göstergesi:
  // 0: Sağ Üst Dijital Kompakt -> 1: Sağ Üst Analog Kompakt -> 2: Sol Alt Analog Büyük -> 3: Sol Alt Dijital Büyük -> 0
  const [gaugeMode, setGaugeMode] = useState(0);
  const handleCycleGaugeMode = () => setGaugeMode((m) => (m + 1) % 4);
  const isGaugeBottomLeft = gaugeMode === 2 || gaugeMode === 3;

  const speedLimitKmh = Number(roadHud?.speedLimitKmh) || 50;
  const speedVal = Math.max(0, Math.round(Number(liveSpeedKmh) || 0));
  const isOverspeeding = speedVal > speedLimitKmh + 2;
  const etaClock = formatEtaClock(remainingMin);
  const formattedFuelUnits = (Number(liveFuelUnits) || 0).toLocaleString('tr-TR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
  const gpsBadgeLabel = !isRealGpsTracking
    ? 'GPS Bağla'
    : gpsFixState === 'locked'
    ? Number.isFinite(Number(gpsAccuracyM)) && Number(gpsAccuracyM) > 0
      ? `GPS ±${Math.round(Number(gpsAccuracyM))}m`
      : 'GPS Kilitli'
    : gpsFixState === 'weak'
    ? 'GPS Zayıf'
    : 'GPS Aranıyor...';
  const gpsBadgeToneClass = !isRealGpsTracking
    ? 'bg-sky-600/90 hover:bg-sky-500 border-sky-400/70 text-white'
    : gpsFixState === 'locked'
    ? 'bg-emerald-600/90 hover:bg-emerald-500 border-emerald-400/70 text-white'
    : 'bg-amber-600/90 hover:bg-amber-500 border-amber-300/70 text-white';
  const gpsDotClass = !isRealGpsTracking
    ? 'bg-slate-400'
    : gpsFixState === 'locked'
    ? 'bg-emerald-400 animate-pulse'
    : 'bg-amber-400 animate-pulse';
  const gantry = isFreeDrive || isReplayMode ? null : roadHud?.gantry;
  const signs = isReplayMode ? [] : Array.isArray(roadHud?.signs) ? roadHud.signs : [];
  const trafficSegments = Array.isArray(trafficReport?.segments) ? trafficReport.segments : [];
  const trafficDelayMin = Number(trafficReport?.totalDelayMin) || 0;
  const nextDistLabel =
    bannerStep && bannerStep.kind !== 'arrive' && Number.isFinite(distanceToNextEventKm)
      ? formatDistTr(distanceToNextEventKm)
      : Number.isFinite(distanceToNextEventKm) && distanceToNextEventKm > 0.02
      ? formatDistTr(distanceToNextEventKm)
      : '0 m';

  const gantryTheme = gantry?.theme || 'state';
  const gantryIsUrban = gantryTheme === 'urban';
  const gantryPlateClass =
    gantryTheme === 'motorway'
      ? 'bg-[#0d6e47] border-white/90 text-white'
      : gantryTheme === 'state'
      ? 'bg-[#13529c] border-white/90 text-white'
      : 'bg-slate-50 border-slate-900 text-slate-950';
  const gantryRefClass =
    gantryTheme === 'motorway'
      ? 'bg-[#095335] border-white/90 text-white'
      : 'bg-[#0d3b75] border-white/90 text-white';

  return (
    <>
      {/* 1. ÜST PRO COCKPIT HUD: SOL MANEVRA (VEYA SERBEST / KAYIT OYNATMA) | SAĞ 4 MODLU HIZ & DEVİR GÖSTERGESİ */}
      <div className="fixed top-3 left-3 right-3 z-[950] pointer-events-none max-w-3xl mx-auto">
        <div className="flex items-start justify-between gap-2 sm:gap-3">
          {/* SOL BLOK: Geniş esnek alan (Hız 100+ olsa bile ASLA daralmaz!) */}
          <div className="pointer-events-auto flex flex-col gap-1.5 flex-1 min-w-0 max-w-[420px]">
            {isReplayMode ? (
              /* 1A-REPLAY. Defter Seyahat Kaydı Yeniden Oynatma Üst Kartı */
              <div
                data-testid="live-replay-card"
                className="rounded-2xl bg-[#141432]/95 border border-violet-400/45 text-white shadow-[0_12px_32px_rgba(0,0,0,0.55)] backdrop-blur-xl overflow-hidden"
              >
                <div className="px-3 py-2 flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-violet-500/25 border border-violet-400/50 text-violet-300 flex items-center justify-center shrink-0">
                    <History className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1 overflow-hidden">
                    <div className="flex items-center gap-1 min-w-0 overflow-hidden">
                      <span className="px-1.5 py-0.5 rounded-md bg-violet-500/30 border border-violet-400/50 text-violet-200 text-[9px] font-black uppercase tracking-wider shrink-0">
                        Kayıt Oynatma
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-black shrink-0 ${
                          replayFrame?.idle
                            ? 'bg-amber-500/25 text-amber-300'
                            : 'bg-emerald-500/25 text-emerald-300'
                        }`}
                      >
                        {replayFrame?.idle ? 'Durdu / Rölanti' : `${speedVal} km/s`}
                      </span>
                    </div>
                    <div className="text-xs sm:text-sm font-black text-white truncate mt-0.5 leading-tight">
                      {replayTrip?.from || 'Başlangıç'} → {replayTrip?.to || 'Bitiş'}
                    </div>
                  </div>
                </div>
                <div className="bg-[#0b0d22]/95 border-t border-white/10 px-3 py-1.5 flex items-center justify-between gap-2 text-[10.5px] font-bold text-violet-200/90">
                  <span className="truncate">
                    {replayTrip?.date} {replayTrip?.time || ''} · {activeVehicleName || 'Araç'}
                  </span>
                  <span className="text-[10px] font-black text-emerald-300 shrink-0 tabular-nums">
                    {replayTrip?.recordedViaGps ? 'Gerçek GPS Logu' : 'Kayıt Yeniden Oynatma'}
                  </span>
                </div>
              </div>
            ) : isFreeDrive ? (
              /* 1A-SERBEST. Serbest Navigasyon Üst Kartı (Rota Olmadan Seçili Araçla Canlı Sürüş) */
              <div
                data-testid="live-freedrive-card"
                className="rounded-2xl bg-[#0e1e38]/95 border border-emerald-400/35 text-white shadow-[0_12px_32px_rgba(0,0,0,0.55)] backdrop-blur-xl overflow-hidden"
              >
                <div className="px-3 py-2 flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-400/45 text-emerald-300 flex items-center justify-center shrink-0">
                    <Compass className="w-5 h-5" />
                  </div>

                  <div className="min-w-0 flex-1 overflow-hidden">
                    <div className="flex items-center gap-1 min-w-0 overflow-hidden">
                      <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/25 border border-emerald-400/50 text-emerald-300 text-[9px] font-black uppercase tracking-wider shrink-0">
                        Serbest
                      </span>
                      {roadHud?.roadRef && (
                        <span className="px-1.5 py-0.5 rounded bg-sky-600/80 text-white text-[9px] font-black truncate">
                          {roadHud.roadRef}
                        </span>
                      )}
                    </div>
                    <div className="text-sm sm:text-base font-black text-white truncate mt-0.5 leading-tight">
                      {roadHud?.roadName && roadHud.roadName !== 'Ana Yol'
                        ? roadHud.roadName
                        : 'Serbest Navigasyon'}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={onToggleVoice}
                    title={voiceEnabled ? 'Sesi Kapat' : 'Türkçe Sesli Bildirim'}
                    className={`p-1.5 rounded-xl border transition shrink-0 ${
                      voiceEnabled
                        ? 'bg-emerald-600 border-emerald-400 text-white'
                        : 'bg-slate-900/70 border-white/15 text-slate-300 hover:text-white'
                    }`}
                  >
                    {voiceEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                  </button>
                </div>

                {/* Seçili Araç & Anlık km Maliyet Şeridi */}
                <div className="bg-[#081326]/95 border-t border-white/10 px-3 py-1.5 flex items-center justify-between gap-2 text-[11px] font-bold text-emerald-200/90">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${gpsDotClass}`} />
                    <span className="truncate text-white/95">
                      {activeVehicleName || 'Seçili Araç'}
                    </span>
                  </div>
                  <span className="text-[10px] font-black text-emerald-300 tabular-nums shrink-0">
                    ~{(Number(freeDrivePerKmRate) || 0).toFixed(2).replace('.', ',')} ₺/km
                  </span>
                </div>
              </div>
            ) : (
              /* 1A. Birincil Manevra Kartı */
              <div
                data-testid="live-maneuver-card"
                className="rounded-2xl bg-[#0e1e38]/95 border border-sky-300/25 text-white shadow-[0_12px_32px_rgba(0,0,0,0.55)] backdrop-blur-xl overflow-hidden"
              >
                <div className="px-3 py-2 flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-sky-500/20 border border-sky-400/35 text-white flex items-center justify-center shrink-0">
                    <ManeuverArrowIcon step={bannerStep} className="w-6 h-6" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="text-xl sm:text-2xl font-black tabular-nums tracking-tight leading-none text-white">
                      {nextDistLabel}
                    </div>
                    <div className="text-[11px] font-bold text-sky-200/90 truncate mt-0.5">
                      {bannerStep?.title || 'Düz Devam Edin'}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={onToggleVoice}
                    title={voiceEnabled ? 'Sesi Kapat' : 'Türkçe Sesli Tarif'}
                    className={`p-1.5 rounded-xl border transition shrink-0 ${
                      voiceEnabled
                        ? 'bg-emerald-600 border-emerald-400 text-white'
                        : 'bg-slate-900/70 border-white/15 text-slate-300 hover:text-white'
                    }`}
                  >
                    {voiceEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                  </button>
                </div>

                {/* "sonra" Alt Şeridi */}
                <div className="bg-[#081326]/95 border-t border-white/10 px-3 py-1.5 flex items-center gap-1.5 text-[11px] font-bold text-sky-200/90">
                  {isRealGpsTracking && (
                    <span
                      data-testid="live-top-gps-pill"
                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-[9px] font-black shrink-0 ${
                        gpsFixState === 'locked'
                          ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                          : 'bg-amber-500/20 border-amber-400/40 text-amber-300'
                      }`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${gpsDotClass}`} />
                      {gpsFixState === 'locked'
                        ? Number.isFinite(Number(gpsAccuracyM)) && Number(gpsAccuracyM) > 0
                          ? `±${Math.round(Number(gpsAccuracyM))}m`
                          : 'GPS'
                        : gpsFixState === 'weak'
                        ? 'Zayıf'
                        : 'Aranıyor'}
                    </span>
                  )}
                  <span className="text-sky-300/80 shrink-0">sonra</span>
                  <ManeuverArrowIcon
                    step={nextAfterNextStep || bannerStep}
                    className="w-3.5 h-3.5 text-white shrink-0"
                  />
                  <span className="truncate text-white/90">
                    {nextAfterNextStep?.roadOrLine ||
                      nextAfterNextStep?.title ||
                      bannerStep?.roadOrLine ||
                      roadHud?.roadName ||
                      'Ana Yol'}
                  </span>
                </div>
              </div>
            )}

            {/* Rota Dışına Çıkıldığında Anlık Yeniden Rota Çizimi Göstergesi */}
            {!isFreeDrive && !isReplayMode && isRerouting && (
              <div
                data-testid="live-rerouting-pill"
                className="px-3 py-1.5 rounded-xl bg-sky-600/95 border border-sky-300/60 text-white text-[11px] font-black flex items-center gap-2 shadow-lg backdrop-blur-md w-fit"
              >
                <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
                <span>Hedefe yeni rota çiziliyor...</span>
              </div>
            )}

            {/* İleride Sıkışma / Bekleme Uyarısı (Yaklaşınca görünür!) */}
            {!isFreeDrive && !isReplayMode && showTrafficLayer && trafficAhead && !isRerouting && (
              <div
                data-testid="live-traffic-alert"
                className={`px-2.5 py-1 rounded-xl border text-[10px] font-black flex items-center gap-1.5 shadow-lg backdrop-blur-md w-fit max-w-full ${
                  trafficAhead.severity === 'jam' || trafficAhead.severity === 'heavy'
                    ? 'bg-red-950/90 border-red-400/60 text-red-200'
                    : 'bg-amber-950/90 border-yellow-400/60 text-yellow-200'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0 animate-pulse"
                  style={{ backgroundColor: trafficAhead.color }}
                />
                <span className="truncate">
                  {trafficAhead.inSegment
                    ? `${trafficAhead.label}`
                    : `${formatDistTr(trafficAhead.distKm)} sonra ${
                        trafficAhead.level === 'jam'
                          ? 'dur-kalk'
                          : trafficAhead.level === 'heavy'
                          ? 'sıkışık'
                          : 'yoğun'
                      }`}{' '}
                  · +{trafficAhead.delayMin} dk
                </span>
              </div>
            )}
          </div>

          {/* SAĞ ÜST BLOK: Mod 0 (Dijital Kompakt) ve Mod 1 (Analog Kompakt) — Tıklayınca Sol Alt Büyük Modlara Geçer! */}
          {!isGaugeBottomLeft && (
            <div className="pointer-events-auto flex flex-col items-end shrink-0">
              <SpeedRpmCockpitGauge
                gaugeMode={gaugeMode}
                onCycleMode={handleCycleGaugeMode}
                speedVal={speedVal}
                speedLimitKmh={speedLimitKmh}
                speedLimitSource={roadHud?.speedLimitSource}
                isOverspeeding={isOverspeeding}
                physicsTelemetry={physicsTelemetry}
              />
            </div>
          )}
        </div>

        {/* 1B. TAM GENİŞLİKLİ ORTALI TÜRKİYE ÜST YÖN & ŞERİT TABELASI (Yaklaşınca açılır, geçince kapanır!)
            (Otoyol: YEŞİL · Devlet Yolu/Bulvar: MAVİ · Şehir İçi Cadde/Sokak: BEYAZ tek şerit dönüş!) */}
        {gantry && (
          <div
            data-testid="live-gantry-sign"
            data-theme={gantry.theme}
            className="pointer-events-auto w-full mt-1.5 rounded-xl bg-[#0b1629]/90 border border-white/15 p-1.5 shadow-xl backdrop-blur-lg"
          >
            <div
              className={`rounded-lg border px-3 py-1.5 flex flex-col items-center text-center gap-1 ${gantryPlateClass}`}
            >
              <div className="flex items-center justify-center flex-wrap gap-1.5 min-w-0 w-full">
                {gantry.roadRef && (
                  <span
                    className={`px-1.5 py-0.5 rounded border text-[9px] font-black leading-none shrink-0 ${gantryRefClass}`}
                  >
                    {gantry.roadRef}
                  </span>
                )}
                <span className="text-xs font-black uppercase tracking-wide truncate max-w-[75%] leading-tight">
                  {gantry.primaryTitle}
                </span>
                <span
                  className={`text-[8px] font-black uppercase px-1.5 py-0.5 rounded shrink-0 ${
                    gantryIsUrban
                      ? 'bg-slate-200 text-slate-700'
                      : 'bg-black/25 text-white/90'
                  }`}
                >
                  {gantry.badgeLabel}
                </span>
              </div>

              {gantry.secondaryLabel && (
                <div
                  className={`text-[10px] font-bold truncate max-w-full leading-tight ${
                    gantryIsUrban ? 'text-slate-600' : 'text-white/85'
                  }`}
                >
                  {gantry.secondaryLabel}
                </div>
              )}

              <div
                className={`w-full flex items-center justify-center pt-1 mt-0.5 border-t ${
                  (gantry.lanes || []).length > 1
                    ? gantryIsUrban
                      ? 'border-slate-300 divide-x divide-slate-300'
                      : 'border-white/25 divide-x divide-white/30'
                    : gantryIsUrban
                    ? 'border-slate-300'
                    : 'border-white/25'
                }`}
              >
                {(gantry.lanes || []).map((lane) => (
                  <div key={lane.id} className="flex-1 flex justify-center">
                    <LaneArrowSvg dir={lane.dir} active={lane.active} dark={gantryIsUrban} />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 1C. Yalnızca Doğrulanmış Gerçek Trafik Levhaları (OSM EDS/DUR/Işık/Kasis veya HGS Gişesi) */}
        {signs.length > 0 && (
          <div data-testid="live-real-signs" className="pointer-events-auto mt-1.5 flex items-center justify-center gap-1.5">
            {signs.map((sign) => (
              <TurkishTrafficSign key={sign.kind} sign={sign} />
            ))}
          </div>
        )}

        {/* Gişe / Köprü / Aktarma Geçiş Bildirimi (3.2 sn sonra kesin kapanır!) */}
        {checkpointToast && (
          <div
            data-testid="live-checkpoint-toast"
            className="pointer-events-auto mt-2 mx-auto w-fit px-4 py-2 rounded-xl bg-amber-500 text-slate-950 font-black text-xs shadow-xl flex items-center gap-2"
          >
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>{checkpointToast.title}</span>
            <span className="shrink-0">+{(Number(checkpointToast.amount) || 0).toLocaleString('tr-TR')} ₺</span>
          </div>
        )}
      </div>

      {/* 2. ALT YIĞIN: ÜSTTE SOL ALT BÜYÜK KOKPİT GÖSTERGESİ (Mod 2 & 3 — HİÇBİR ZAMAN ALT BARA BİNMEZ!) + ALTTA TAKSİMETRE HUD'U */}
      <div className="fixed bottom-3 left-3 right-3 z-[950] max-w-2xl mx-auto flex flex-col gap-2 pointer-events-none">
        {isGaugeBottomLeft && (
          <div
            data-testid="live-bottom-left-gauge-slot"
            className="self-start pointer-events-auto transition-all duration-300"
          >
            <SpeedRpmCockpitGauge
              gaugeMode={gaugeMode}
              onCycleMode={handleCycleGaugeMode}
              speedVal={speedVal}
              speedLimitKmh={speedLimitKmh}
              speedLimitSource={roadHud?.speedLimitSource}
              isOverspeeding={isOverspeeding}
              physicsTelemetry={physicsTelemetry}
            />
          </div>
        )}

        <div
          data-testid="live-bottom-hud"
          className="pointer-events-auto rounded-2xl bg-[#0c192c]/95 border border-white/15 text-white shadow-[0_14px_40px_rgba(0,0,0,0.65)] backdrop-blur-xl px-3.5 py-2 space-y-1.5"
        >
          {isReplayMode ? (
            /* DEFTER KAYDI GERÇEK ZAMANLI YENİDEN OYNATMA OYNATICISI */
            <>
              <div className="relative flex items-center">
                <div
                  className="relative w-full h-1.5 rounded-full bg-white/15 overflow-hidden"
                  role="progressbar"
                  aria-label="Seyahat Oynatma Zaman Çubuğu"
                  aria-valuenow={Math.round(Number(replayFrame?.progressPct) || 0)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-violet-400 via-sky-400 to-emerald-400 transition-all duration-150"
                    style={{ width: `${Math.min(100, Math.max(0, Number(replayFrame?.progressPct) || 0))}%` }}
                  />
                </div>
                <input
                  type="range"
                  data-testid="replay-scrub-slider"
                  min="0"
                  max={Math.max(1, Number(replayFrame?.totalSec) || 60)}
                  step="1"
                  value={Math.round(Number(replayFrame?.t) || 0)}
                  onChange={(e) => onScrubReplaySec && onScrubReplaySec(Number(e.target.value))}
                  aria-label="Seyahat Zaman Kaydırıcısı"
                  className="absolute inset-0 w-full h-4 -top-1 opacity-0 cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div
                    data-testid="live-cash-total"
                    className="inline-flex items-baseline gap-1 whitespace-nowrap text-[22px] sm:text-3xl font-black tabular-nums text-emerald-400 leading-none"
                  >
                    <span>
                      {(Number(liveCashTotal) || 0).toLocaleString('tr-TR', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2
                      })}
                    </span>
                    <span className="text-lg sm:text-2xl">₺</span>
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] font-bold leading-tight">
                    <span data-testid="live-fuel-amount-badge" className="text-slate-300 tabular-nums whitespace-nowrap">
                      Yakıt:{' '}
                      <b className="text-emerald-300">
                        {Math.round(Number(liveFuelCost) || 0).toLocaleString('tr-TR')} ₺
                      </b>{' '}
                      <span className="text-amber-300 font-black">
                        ({formattedFuelUnits} {fuelUnitSymbol})
                      </span>
                    </span>
                    {Number(liveTollAndOtherCost) > 0 && (
                      <span className="text-amber-300 whitespace-nowrap">
                        Gişe: <b>{Math.round(Number(liveTollAndOtherCost) || 0)} ₺</b>
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="text-right">
                    <div className="flex items-center justify-end gap-1 text-base sm:text-xl font-black tabular-nums text-white leading-none whitespace-nowrap">
                      <History className="w-3.5 h-3.5 text-violet-400 shrink-0" />
                      <span data-testid="live-driven-km">{formatDistTr(Number(effectiveDrivenKm) || 0)}</span>
                    </div>
                    <div className="mt-0.5 flex items-center justify-end gap-1 text-[10.5px] font-bold text-slate-300 tabular-nums whitespace-nowrap">
                      <Clock className="w-3 h-3 text-violet-400" />
                      <span data-testid="live-elapsed-time">
                        {formatElapsedTimeTr(replayFrame?.t || 0)} / {formatElapsedTimeTr(replayFrame?.totalSec || 0)}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={onStopNavigation}
                    title="Oynatmayı Bitir ve Deftere Dön"
                    aria-label="Bitir"
                    className="w-9 h-9 rounded-full bg-white/10 hover:bg-rose-600 border border-white/15 text-slate-200 hover:text-white flex items-center justify-center transition shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="pt-1.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-1.5">
                <span className="text-[10px] font-bold text-violet-200/90 truncate">
                  {replayFrame?.idle ? '⏸ Araç durdu / rölanti' : `▶ ${speedVal} km/s · ${replayFrame?.gear || 'N'}`}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="replay-play-toggle-btn"
                    onClick={onToggleReplayPlay}
                    className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 ${
                      isReplayPlaying ? 'bg-amber-500 text-slate-950' : 'bg-violet-600 text-white'
                    }`}
                  >
                    {isReplayPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    {isReplayPlaying ? 'Duraklat' : 'Oynat'}
                  </button>

                  <select
                    data-testid="replay-speed-select"
                    value={replaySpeed}
                    onChange={(e) => onChangeReplaySpeed && onChangeReplaySpeed(Number(e.target.value))}
                    aria-label="Oynatma Hızı"
                    className="px-2 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs font-black text-violet-200 outline-none"
                  >
                    <option value={1}>1x (Gerçek)</option>
                    <option value={2}>2x</option>
                    <option value={5}>5x</option>
                    <option value={10}>10x</option>
                    <option value={20}>20x</option>
                    <option value={40}>40x</option>
                  </select>

                  <button
                    type="button"
                    onClick={onRestartReplay}
                    title="Başa Sar"
                    className="p-1.5 rounded-xl bg-slate-900 border border-slate-700 text-slate-300 hover:text-white"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </>
          ) : isFreeDrive ? (
            /* SERBEST NAVİGASYON ALT TAKSİMETRE ÇUBUĞU (ROTA OLMADAN CANLI MALİYET & KM) */
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div
                  data-testid="live-cash-total"
                  className="inline-flex items-baseline gap-1 whitespace-nowrap text-[22px] sm:text-3xl font-black tabular-nums text-emerald-400 leading-none"
                >
                  <span>
                    {((Number(liveCashTotal) || 0) + (includeWearInTotal ? Number(liveWearBreakdown?.total) || 0 : 0)).toLocaleString('tr-TR', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2
                    })}
                  </span>
                  <span className="text-lg sm:text-2xl">₺</span>
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] font-bold">
                  <span data-testid="live-fuel-amount-badge" className="text-slate-300 tabular-nums whitespace-nowrap">
                    Yakıt:{' '}
                    <b className="text-emerald-300">
                      {Math.round(Number(liveFuelCost) || 0).toLocaleString('tr-TR')} ₺
                    </b>{' '}
                    <span className="text-amber-300 font-black">
                      ({formattedFuelUnits} {fuelUnitSymbol})
                    </span>
                  </span>
                  {Number(liveTollAndOtherCost) > 0 && (
                    <span className="text-amber-300 whitespace-nowrap">
                      Gişe: <b>{Math.round(Number(liveTollAndOtherCost) || 0)} ₺</b>
                    </span>
                  )}
                  {liveWearBreakdown && liveWearBreakdown.perKm > 0 && (
                    <button
                      type="button"
                      data-testid="live-wear-toggle-btn"
                      onClick={onToggleIncludeWear}
                      title={`Garajım Yıpranma (${liveWearBreakdown.perKm.toFixed(2)} ₺/km) · Lastik: ${liveWearBreakdown.tire.toFixed(2)} ₺ · Yağ/Bakım: ${liveWearBreakdown.maint.toFixed(2)} ₺ · Araç Eskime: ${liveWearBreakdown.dep.toFixed(2)} ₺ — Toplama eklemek için dokun`}
                      className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full border text-[9px] font-black tabular-nums transition whitespace-nowrap ${
                        includeWearInTotal
                          ? 'bg-sky-500/25 border-sky-400/70 text-sky-200'
                          : 'bg-slate-800/80 border-slate-700 text-sky-300 hover:border-sky-400/60'
                      }`}
                    >
                      {includeWearInTotal ? '✓ Yıpranma:' : '+Yıpranma:'}{' '}
                      {liveWearBreakdown.total.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₺
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid="live-gps-status-btn"
                    onClick={onToggleRealGps}
                    title={isRealGpsTracking ? 'Canlı GPS Takibini Durdur' : 'Canlı GPS Bağla'}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[9px] font-black transition whitespace-nowrap ${gpsBadgeToneClass}`}
                  >
                    <LocateFixed className="w-2.5 h-2.5" />
                    {gpsBadgeLabel}
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div className="text-right">
                  <div className="flex items-center justify-end gap-1 text-base sm:text-xl font-black tabular-nums text-white leading-none whitespace-nowrap">
                    <Compass className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span data-testid="live-driven-km">{formatDistTr(Number(effectiveDrivenKm) || 0)}</span>
                  </div>
                  <div className="mt-0.5 flex items-center justify-end gap-1 text-[10.5px] font-bold text-slate-300 tabular-nums whitespace-nowrap">
                    <Clock className="w-3 h-3 text-emerald-400" />
                    <span data-testid="live-elapsed-time">Geçen {formatElapsedTimeTr(elapsedNavSec)}</span>
                    <span className="text-emerald-300/90">· Serbest</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onStopNavigation}
                  title="Serbest Navigasyonu Bitir"
                  aria-label="Bitir"
                  className="w-9 h-9 rounded-full bg-white/10 hover:bg-rose-600 border border-white/15 text-slate-200 hover:text-white flex items-center justify-center transition shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Üst Yol Çizelge Doğrusu (Trafik Katmanı Açıkken Mavi/Yeşil/Sarı/Kırmızı Gerçek Trafik Şeridi!) */}
              <div className="relative flex items-center">
                <div
                  className="relative w-full h-1.5 rounded-full bg-white/15 overflow-hidden flex"
                  role="progressbar"
                  aria-label="Yol Çizelge Doğrusu"
                  aria-valuenow={Math.round(Number(progressPct) || 0)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  {showTrafficLayer && trafficSegments.length > 0 ? (
                    <>
                      {trafficSegments.map((seg) => (
                        <div
                          key={seg.id}
                          style={{
                            width: `${Math.max(2, seg.endPct - seg.startPct)}%`,
                            backgroundColor: seg.color
                          }}
                          className="h-full"
                        />
                      ))}
                      {/* Kat edilen kısmı hafif koyulaştır + mevcut araç konumu beyaz işaretçi */}
                      <div
                        className="absolute inset-y-0 left-0 bg-slate-950/55 pointer-events-none transition-all duration-300"
                        style={{ width: `${Math.min(100, Math.max(0, Number(progressPct) || 0))}%` }}
                      />
                      <div
                        className="absolute top-0 bottom-0 w-1.5 rounded-full bg-white shadow-[0_0_8px_#fff] pointer-events-none transition-all duration-300"
                        style={{
                          left: `calc(${Math.min(98, Math.max(0, Number(progressPct) || 0))}% - 2px)`
                        }}
                      />
                    </>
                  ) : (
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-lime-400 to-amber-400 transition-all duration-300"
                      style={{ width: `${Math.min(100, Math.max(0, Number(progressPct) || 0))}%` }}
                    />
                  )}
                </div>

                {!isRealGpsTracking && (
                  <input
                    type="range"
                    min="0"
                    max={Math.max(0.1, Number(totalDistanceKm) || 1)}
                    step="0.1"
                    value={currentKm}
                    onChange={(e) => onScrubKm(Number(e.target.value))}
                    aria-label="Rota İlerleme Kaydırıcısı"
                    className="absolute inset-0 w-full h-4 -top-1 opacity-0 cursor-pointer"
                  />
                )}
              </div>

              {/* Ana Satır: Sol Gerçekleşen (₺ YANINDA!) & Tahmin | Sağ Kalan km, Geçen Süre (canlı artar), Varış Saati | Çıkış X */}
              <div className="flex items-center justify-between gap-2.5">
                <div className="min-w-0 shrink">
                  <div
                    data-testid="live-cash-total"
                    className="inline-flex items-baseline gap-1 whitespace-nowrap text-[21px] sm:text-3xl font-black tabular-nums text-emerald-400 leading-none"
                  >
                    <span>
                      {((Number(liveCashTotal) || 0) + (includeWearInTotal ? Number(liveWearBreakdown?.total) || 0 : 0)).toLocaleString('tr-TR', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2
                      })}
                    </span>
                    <span className="text-base sm:text-2xl">₺</span>
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] sm:text-[10.5px] font-bold leading-tight">
                    <span className="text-slate-300 whitespace-nowrap">
                      {includeWearInTotal ? 'Tam Maliyet' : 'Gerçekleşen'}
                    </span>
                    <span className="text-slate-400 whitespace-nowrap">
                      Tahmin: {(Number(plannedEstimateCost) || 0).toLocaleString('tr-TR')} ₺
                    </span>
                    {isRealGpsTracking && (
                      <>
                        <span
                          data-testid="live-fuel-amount-badge"
                          className="text-amber-300 font-black tabular-nums whitespace-nowrap"
                        >
                          · {formattedFuelUnits} {fuelUnitSymbol}
                        </span>
                        <span
                          data-testid="live-driven-km"
                          className="text-emerald-300 font-black tabular-nums whitespace-nowrap"
                        >
                          · {formatDistTr(Number(effectiveDrivenKm) || 0)}
                        </span>
                        {liveWearBreakdown && liveWearBreakdown.perKm > 0 && (
                          <button
                            type="button"
                            data-testid="live-wear-toggle-btn"
                            onClick={onToggleIncludeWear}
                            title={`Garajım Yıpranma (${liveWearBreakdown.perKm.toFixed(2)} ₺/km) · Lastik: ${liveWearBreakdown.tire.toFixed(2)} ₺ · Yağ/Bakım: ${liveWearBreakdown.maint.toFixed(2)} ₺ · Araç Eskime: ${liveWearBreakdown.dep.toFixed(2)} ₺ — Toplama eklemek için dokun`}
                            className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full border text-[9px] font-black tabular-nums transition whitespace-nowrap ${
                              includeWearInTotal
                                ? 'bg-sky-500/25 border-sky-400/70 text-sky-200'
                                : 'bg-slate-800/80 border-slate-700 text-sky-300'
                            }`}
                          >
                            {includeWearInTotal ? '✓ Yıp:' : '+Yıp:'}{' '}
                            {liveWearBreakdown.total.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₺
                          </button>
                        )}
                        {Number(liveParkingCost) > 0 && (
                          <span className="text-sky-300 font-black tabular-nums whitespace-nowrap">
                            · Otopark: +{Math.round(Number(liveParkingCost)).toLocaleString('tr-TR')} ₺
                          </span>
                        )}
                        <button
                          type="button"
                          data-testid="live-gps-status-btn"
                          onClick={onToggleRealGps}
                          title="Canlı GPS Takibini Durdur"
                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full border text-[9px] font-black transition whitespace-nowrap ${gpsBadgeToneClass}`}
                        >
                          <LocateFixed className="w-2.5 h-2.5" />
                          {gpsBadgeLabel}
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                  <div className="text-right">
                    <div className="flex items-center justify-end gap-1 text-[15px] sm:text-xl font-black tabular-nums text-white leading-none whitespace-nowrap">
                      <Route className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{formatDistTr(Number(remainingKm) || 0)}</span>
                      <span className="text-[10.5px] sm:text-[11px] font-extrabold text-sky-300">
                        · {formatDurationTr(Number(remainingMin) || 0)}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center justify-end gap-1 text-[9.5px] sm:text-[10.5px] font-bold text-slate-300 tabular-nums whitespace-nowrap">
                      <span
                        data-testid="live-elapsed-time"
                        className="inline-flex items-center gap-0.5 text-emerald-300"
                        title="Yolculukta geçen süre (canlı sayar)"
                      >
                        <Clock className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-emerald-400" />
                        Geçen {formatElapsedTimeTr(elapsedNavSec)}
                      </span>
                      <span
                        data-testid="live-eta-clock"
                        className="text-slate-400"
                        title="Tahmini Varış Saati"
                      >
                        Varış {etaClock}
                      </span>
                      {showTrafficLayer && trafficDelayMin > 0 && (
                        <span
                          className={`px-1 py-0.5 rounded text-[9px] font-black leading-none ${
                            trafficDelayMin >= 6
                              ? 'bg-red-500/25 text-red-300'
                              : 'bg-yellow-500/25 text-yellow-300'
                          }`}
                          title="Tahmini trafik gecikmesi ve bekleme"
                        >
                          +{trafficDelayMin} dk
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={onStopNavigation}
                    title="Navigasyonu Bitir"
                    aria-label="Bitir"
                    className="w-9 h-9 rounded-full bg-white/10 hover:bg-rose-600 border border-white/15 text-slate-200 hover:text-white flex items-center justify-center transition shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Simülasyon Kontrolleri: Yalnızca Gerçek GPS KAPALIYKEN görünür (Hiçbir özellik kaldırılmaz!) */}
              {!isRealGpsTracking && (
                <div className="pt-1.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex flex-wrap items-center gap-1 text-[9.5px] sm:text-[10.5px] font-bold">
                    <span
                      data-testid="live-fuel-amount-badge"
                      className="px-1.5 py-0.5 rounded-lg bg-slate-900/90 border border-slate-800 tabular-nums whitespace-nowrap"
                    >
                      Yakıt:{' '}
                      <b className="text-emerald-400">
                        {Math.round(Number(liveFuelCost) || 0).toLocaleString('tr-TR')} ₺
                      </b>
                      <span className="text-slate-500 mx-0.5">·</span>
                      <b className="text-amber-300">
                        {formattedFuelUnits} {fuelUnitSymbol}
                      </b>
                    </span>
                    <span className="px-1.5 py-0.5 rounded-lg bg-slate-900/90 border border-slate-800 tabular-nums whitespace-nowrap">
                      Gişe:{' '}
                      <b className="text-amber-400">
                        {Math.round(
                          Math.max(0, (Number(liveTollAndOtherCost) || 0) - (Number(liveParkingCost) || 0))
                        ).toLocaleString('tr-TR')}{' '}
                        ₺
                      </b>
                    </span>
                    {Number(liveParkingCost) > 0 && (
                      <span className="px-1.5 py-0.5 rounded-lg bg-sky-950/90 border border-sky-700/70 tabular-nums whitespace-nowrap text-sky-200">
                        Park:{' '}
                        <b className="text-sky-300">
                          {Math.round(Number(liveParkingCost)).toLocaleString('tr-TR')} ₺
                        </b>
                      </span>
                    )}
                    {liveWearBreakdown && liveWearBreakdown.perKm > 0 && (
                      <button
                        type="button"
                        data-testid="live-wear-toggle-btn"
                        onClick={onToggleIncludeWear}
                        title={`Garajım Yıpranma (${liveWearBreakdown.perKm.toFixed(2)} ₺/km) · Lastik: ${liveWearBreakdown.tire.toFixed(2)} ₺ · Yağ/Bakım: ${liveWearBreakdown.maint.toFixed(2)} ₺ · Araç Eskime: ${liveWearBreakdown.dep.toFixed(2)} ₺ — Toplama eklemek için dokun`}
                        className={`px-1.5 py-0.5 rounded-lg border tabular-nums whitespace-nowrap transition ${
                          includeWearInTotal
                            ? 'bg-sky-500/25 border-sky-400/70 text-sky-200'
                            : 'bg-slate-900/90 border-slate-800 text-sky-300 hover:border-sky-400/60'
                        }`}
                      >
                        {includeWearInTotal ? '✓ Yıp:' : 'Yıp:'}{' '}
                        <b>
                          +{liveWearBreakdown.total.toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} ₺
                        </b>
                      </button>
                    )}
                    <span className="px-1.5 py-0.5 rounded-lg bg-slate-900/90 border border-slate-800 tabular-nums text-orange-300 whitespace-nowrap">
                      {formatDistTr(Number(effectiveDrivenKm) || 0)}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={onToggleSimulate}
                      className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 ${
                        isSimulating ? 'bg-amber-500 text-slate-950' : 'bg-emerald-600 text-white'
                      }`}
                    >
                      {isSimulating ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      {isSimulating ? 'Duraklat' : 'Sür'}
                    </button>

                    <button
                      type="button"
                      onClick={onToggleRealGps}
                      className="px-2.5 py-1.5 rounded-xl text-xs font-black flex items-center gap-1 border bg-slate-900 border-slate-700 text-sky-400 hover:border-sky-400"
                    >
                      <LocateFixed className="w-3.5 h-3.5" />
                      Gerçek GPS
                    </button>

                    <select
                      value={simSpeed}
                      onChange={(e) => onChangeSimSpeed(Number(e.target.value))}
                      aria-label="Simülasyon Hızı"
                      className="px-2 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs font-black text-slate-200 outline-none"
                    >
                      <option value={1}>1x</option>
                      <option value={10}>10x</option>
                      <option value={30}>30x</option>
                      <option value={80}>80x</option>
                    </select>

                    <button
                      type="button"
                      onClick={onResetSim}
                      title="Sıfırla"
                      className="p-1.5 rounded-xl bg-slate-900 border border-slate-700 text-slate-300 hover:text-white"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={onOpenAnimModal}
                      title="Animasyon / GIF"
                      className="p-1.5 rounded-xl bg-orange-600/20 border border-orange-500/40 text-orange-400 hover:bg-orange-600 hover:text-white"
                    >
                      <Film className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
}
