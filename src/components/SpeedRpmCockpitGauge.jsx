import React from 'react';
import { Fuel } from 'lucide-react';

// ============================================================================
// 4 MODLU DÖNGÜSEL HIZ · VİTES · MOTOR DEVRİ (RPM) KOKPİT GÖSTERGESİ
// Mod 0 (Varsayılan · Sağ Üst): Dijital Kompakt (Birleşik Cam Kokpit)
// Mod 1 (1. Tık · Sağ Üst):     Analog Kompakt (Fırçalanmış Metal Takometre)
// Mod 2 (2. Tık · Sol Alt):     Analog Büyük (Geniş Takometre + Dijital Merkez)
// Mod 3 (3. Tık · Sol Alt):     Dijital Büyük (Geniş Birleşik Cam Kokpit)
// 4. Tık -> Mod 0'a geri döner!
// ============================================================================

const MODE_LABELS = {
  0: 'Dijital Kompakt (Sağ Üst) — Tıkla: Analog Kompakt',
  1: 'Analog Kompakt (Sağ Üst) — Tıkla: Sol Alt Analog Büyük',
  2: 'Analog Büyük (Sol Alt) — Tıkla: Sol Alt Dijital Büyük',
  3: 'Dijital Büyük (Sol Alt) — Tıkla: Sağ Üst İlk Hal'
};

function MiniTachSvg({ className = 'w-3.5 h-3.5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M4.5 16.5a8.5 8.5 0 1 1 15 0"
        stroke="#94a3b8"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M17.2 9.5a8.5 8.5 0 0 1 2.3 7"
        stroke="#ef4444"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <line
        x1="12"
        y1="14.5"
        x2="15.8"
        y2="9.2"
        stroke="#f87171"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="12" cy="14.5" r="1.7" fill="#e2e8f0" />
    </svg>
  );
}

// Dairesel Fırçalanmış Metal Analog Devir Saati + Dijital Hız/Limit/Vites/Yakıt Merkezi
function AnalogTachometerGauge({
  large = false,
  speedVal,
  speedLimitKmh,
  isOverspeeding,
  physicsTelemetry,
  gradeOrTagText,
  tagToneClass,
  fuelInstantText,
  rpmText,
  gearLabel
}) {
  const maxRpm = 8000;
  const rawRpm = Math.max(0, Math.min(maxRpm, Number(physicsTelemetry?.rpm) || 0));
  // -135° (0 RPM) -> 0° (4000 RPM) -> +135° (8000 RPM)
  const needleDeg = -135 + (rawRpm / maxRpm) * 270;
  const isRedline = physicsTelemetry?.rpmZone === 'redline' || rawRpm >= 6200;

  // 0..8 arası ana ve ara çizgiler (41 çizgi: her 200 d/d)
  const ticks = [];
  for (let i = 0; i <= 40; i++) {
    const deg = -135 + (i / 40) * 270;
    const rad = ((deg - 90) * Math.PI) / 180;
    const isMajor = i % 5 === 0;
    const majorNum = i / 5;
    const isRed = i >= 32; // 6.400 - 8.000 d/d kırmızı bölge
    const rOuter = 104;
    const rInner = isMajor ? 90 : 96;
    const x1 = 130 + Math.cos(rad) * rOuter;
    const y1 = 130 + Math.sin(rad) * rOuter;
    const x2 = 130 + Math.cos(rad) * rInner;
    const y2 = 130 + Math.sin(rad) * rInner;
    ticks.push({ i, x1, y1, x2, y2, isMajor, majorNum, isRed, rad });
  }

  const sizeCls = large
    ? 'w-[152px] h-[152px] sm:w-[206px] sm:h-[206px]'
    : 'w-[116px] h-[116px] sm:w-[142px] sm:h-[142px]';

  const gradId = large ? 'ypBezelLg' : 'ypBezelSm';
  const dialId = large ? 'ypDialLg' : 'ypDialSm';
  const needleGlowId = large ? 'ypNeedleLg' : 'ypNeedleSm';

  return (
    <div
      className={`relative ${sizeCls} rounded-full select-none transition-all duration-300 ${
        isOverspeeding
          ? 'drop-shadow-[0_0_20px_rgba(244,63,94,0.68)]'
          : 'drop-shadow-[0_12px_28px_rgba(0,0,0,0.68)]'
      }`}
    >
      <svg viewBox="0 0 260 260" className="w-full h-full block overflow-visible">
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#64748b" />
            <stop offset="28%" stopColor="#334155" />
            <stop offset="55%" stopColor="#94a3b8" />
            <stop offset="82%" stopColor="#1e293b" />
            <stop offset="100%" stopColor="#475569" />
          </linearGradient>
          <radialGradient id={dialId} cx="50%" cy="46%" r="54%">
            <stop offset="0%" stopColor="#1e293b" />
            <stop offset="65%" stopColor="#0f172a" />
            <stop offset="100%" stopColor="#070d19" />
          </radialGradient>
          <filter id={needleGlowId} x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Dış Fırçalanmış Metal Çerçeve */}
        <circle cx="130" cy="130" r="127" fill={`url(#${gradId})`} stroke="#0f172a" strokeWidth="2.5" />
        <circle cx="130" cy="130" r="117" fill="#09111f" stroke="#475569" strokeWidth="1.5" />
        {/* İç Mavi/Kırmızı Işıklı Halka */}
        <circle
          cx="130"
          cy="130"
          r="112"
          fill={`url(#${dialId})`}
          stroke={isOverspeeding ? '#f43f5e' : '#38bdf8'}
          strokeWidth={isOverspeeding ? '3' : '2.2'}
          strokeOpacity="0.88"
        />

        {/* RPM 0-8 Çizgileri ve Rakamlar */}
        {ticks.map((tk) => (
          <g key={tk.i}>
            <line
              x1={tk.x1}
              y1={tk.y1}
              x2={tk.x2}
              y2={tk.y2}
              stroke={tk.isRed ? '#ef4444' : tk.isMajor ? '#f8fafc' : '#94a3b8'}
              strokeWidth={tk.isMajor ? 2.8 : 1.3}
              strokeLinecap="round"
              strokeOpacity={tk.isMajor ? 0.96 : 0.65}
            />
            {tk.isMajor && (
              <text
                x={130 + Math.cos(tk.rad) * 76}
                y={130 + Math.sin(tk.rad) * 76 + 5.5}
                textAnchor="middle"
                fill={tk.isRed ? '#f87171' : '#f1f5f9'}
                fontSize="16.5"
                fontWeight="900"
                fontFamily="system-ui, -apple-system, sans-serif"
              >
                {tk.majorNum}
              </text>
            )}
          </g>
        ))}

        {/* RPM x1000 etiketi */}
        <text
          x="130"
          y="70"
          textAnchor="middle"
          fill="#94a3b8"
          fontSize="7.5"
          fontWeight="800"
          letterSpacing="0.4"
        >
          RPM x1000
        </text>

        {/* Canlı Dönen Kırmızı Takometre İbresi */}
        <g
          style={{
            transform: `rotate(${needleDeg.toFixed(1)}deg)`,
            transformOrigin: '130px 130px',
            transition: 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)'
          }}
          filter={`url(#${needleGlowId})`}
        >
          <polygon points="130,26 126.5,95 133.5,95" fill={isRedline ? '#ff1e42' : '#fb4a36'} />
          <line x1="130" y1="28" x2="130" y2="90" stroke="#fecaca" strokeWidth="1.2" strokeOpacity="0.85" />
        </g>

        {/* İç Karanlık Merkez Çemberi */}
        <circle cx="130" cy="130" r="61" fill="#0b1526" stroke="#475569" strokeWidth="1.6" />
        <circle cx="130" cy="130" r="57" fill="#08101e" stroke="#1e293b" strokeWidth="1" />

        {/* Alt Vites & Yakıt Bölmesi (Trapezoid Çerçeve — Referans Görsel 3 ile Birebir!) */}
        <path
          d="M 62 212 L 98 166 Q 130 158 162 166 L 198 212 A 110 110 0 0 1 62 212 Z"
          fill="#0b1527"
          fillOpacity="0.96"
          stroke="#475569"
          strokeWidth="1.2"
        />

        {/* Üst Devir Çentik Kapsülü (2.549 d/d) */}
        <rect
          x="89"
          y="79"
          width="82"
          height="19"
          rx="9.5"
          fill="#15233b"
          stroke="#334155"
          strokeWidth="1.2"
        />
        <text
          x="130"
          y="92.5"
          textAnchor="middle"
          fill={isRedline ? '#fda4af' : '#e2e8f0'}
          fontSize="10.5"
          fontWeight="800"
          fontFamily="system-ui, -apple-system, sans-serif"
        >
          {rpmText}
        </text>

        {/* Merkez Büyük Hız (3 basamaklı hızda bile 140 levhasına ASLA değmez!) */}
        <text
          x={speedVal >= 100 ? '111' : '118'}
          y={speedVal >= 100 ? '137' : '139'}
          textAnchor="middle"
          fill={isOverspeeding ? '#fb7185' : '#ffffff'}
          fontSize={speedVal >= 100 ? '33' : '40'}
          fontWeight="900"
          fontFamily="system-ui, -apple-system, sans-serif"
        >
          {speedVal}
        </text>
        <text
          x={speedVal >= 100 ? '111' : '118'}
          y="153"
          textAnchor="middle"
          fill={isOverspeeding ? '#fda4af' : '#94a3b8'}
          fontSize="10"
          fontWeight="800"
          letterSpacing="0.9"
        >
          KM/S
        </text>

        {/* Hızın Sağında Türkiye Hız Limiti Levhası */}
        <g>
          {isOverspeeding && (
            <circle cx="176" cy="127" r="20.5" fill="none" stroke="#f43f5e" strokeWidth="2.4" strokeOpacity="0.7" />
          )}
          <circle cx="176" cy="127" r="16.5" fill="#ffffff" stroke="#dc2626" strokeWidth="4" />
          <text
            x="176"
            y="131.5"
            textAnchor="middle"
            fill="#0f172a"
            fontSize={speedLimitKmh >= 100 ? '11.5' : '13.5'}
            fontWeight="900"
            fontFamily="system-ui, -apple-system, sans-serif"
          >
            {speedLimitKmh}
          </text>
        </g>

        {/* Alt Vites Rozeti (Mor 2.V) */}
        <rect
          x="102"
          y="169"
          width="56"
          height="24"
          rx="8"
          fill="#4c1d95"
          fillOpacity="0.88"
          stroke="#a78bfa"
          strokeWidth="1.5"
        />
        <text
          x="130"
          y="186"
          textAnchor="middle"
          fill="#ede9fe"
          fontSize="14.5"
          fontWeight="900"
          fontFamily="system-ui, -apple-system, sans-serif"
        >
          {gearLabel}
        </text>

        {/* En Alt Satır: Yakıt Tüketimi & Eğim / Etiket */}
        <text
          x="102"
          y="211"
          textAnchor="middle"
          fill="#fbbf24"
          fontSize="12"
          fontWeight="900"
          fontFamily="system-ui, -apple-system, sans-serif"
        >
          ⛽ {fuelInstantText}
        </text>
        <rect
          x="134"
          y="198"
          width="54"
          height="18"
          rx="6"
          fill="#78350f"
          fillOpacity="0.7"
          stroke="#d97706"
          strokeOpacity="0.6"
          strokeWidth="1"
        />
        <text
          x="161"
          y="210.5"
          textAnchor="middle"
          fill="#fdba74"
          fontSize="10.5"
          fontWeight="900"
          fontFamily="system-ui, -apple-system, sans-serif"
        >
          {String(gradeOrTagText || '').slice(0, 8)}
        </text>
      </svg>

      {/* Gizli test/erişilebilirlik metni */}
      <span data-testid="live-physics-telemetry" className="sr-only">
        {gearLabel} {rpmText} {fuelInstantText} {gradeOrTagText}
      </span>
    </div>
  );
}

// Birleşik Cam Dijital Kokpit Kartı (Referans Görsel 2 ile Birebir!)
function DigitalUnifiedGauge({
  large = false,
  speedVal,
  speedLimitKmh,
  speedLimitSource,
  isOverspeeding,
  physicsTelemetry,
  gradeOrTagText,
  tagToneClass,
  fuelInstantText,
  rpmText,
  gearLabel
}) {
  return (
    <div
      className={`relative rounded-[20px] backdrop-blur-xl transition-all duration-300 select-none ${
        large ? 'w-[162px] sm:w-[216px] p-1.5' : 'w-[126px] sm:w-[146px] p-1'
      } ${
        isOverspeeding
          ? 'bg-gradient-to-b from-[#2f1020]/95 to-[#121629]/95 border-2 border-rose-500/90 shadow-[0_0_24px_rgba(244,63,94,0.52)]'
          : 'bg-gradient-to-b from-[#13253e]/95 via-[#0d1c32]/95 to-[#091426]/95 border border-sky-300/35 shadow-[0_12px_30px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(125,211,252,0.28)]'
      }`}
    >
      {/* Üst ince parıltı aksanı */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 h-[2px] rounded-full ${
          large ? 'w-16 sm:w-20' : 'w-10'
        } ${isOverspeeding ? 'bg-rose-400/90' : 'bg-sky-300/75'}`}
      />

      {/* ÜST HAZNE: HIZ (KM/S) + TÜRKİYE HIZ LİMİTİ LEVHASI */}
      <div
        className={`relative rounded-2xl border flex items-center justify-between gap-1 ${
          large ? 'px-2.5 py-2 sm:px-3.5 sm:py-2.5' : 'px-1.5 py-1'
        } ${
          isOverspeeding
            ? 'bg-rose-950/45 border-rose-400/35'
            : 'bg-[#172a45]/75 border-sky-200/15 shadow-[inset_0_1px_8px_rgba(56,189,248,0.12)]'
        }`}
      >
        <div className="flex-1 min-w-0 text-center leading-none">
          <div
            className={`font-black tabular-nums tracking-tight leading-none ${
              large ? 'text-[34px] sm:text-[48px]' : 'text-[24px] sm:text-[28px]'
            } ${
              isOverspeeding
                ? 'text-rose-400 drop-shadow-[0_0_10px_rgba(244,63,94,0.65)]'
                : 'text-white'
            }`}
          >
            {speedVal}
          </div>
          <div
            className={`font-extrabold uppercase tracking-wider mt-0.5 ${
              large ? 'text-[9.5px] sm:text-[11px]' : 'text-[7.5px]'
            } ${isOverspeeding ? 'text-rose-300' : 'text-slate-400'}`}
          >
            km/s
          </div>
        </div>

        {/* Türkiye Hız Sınırı Levhası */}
        <div className="relative flex items-center justify-center shrink-0">
          {isOverspeeding && (
            <>
              <span className="absolute -inset-1.5 rounded-full border-2 border-rose-500/60 animate-ping" />
              <span className="absolute -inset-1 rounded-full border border-rose-400/70" />
            </>
          )}
          <div
            title={`Anlık Hız Limiti: ${speedLimitKmh} km/s (${
              speedLimitSource === 'osm'
                ? 'OpenStreetMap canlı yol levhası'
                : 'Türkiye Karayolları yasal limiti'
            })`}
            className={`relative rounded-full bg-white border-red-600 text-slate-950 font-black tabular-nums flex items-center justify-center shadow-md ${
              large
                ? 'w-11 h-11 sm:w-15 sm:h-15 border-[4px] sm:border-[5px] text-base sm:text-2xl'
                : 'w-9 h-9 sm:w-11 sm:h-11 border-[3.5px] text-xs sm:text-base'
            }`}
          >
            {speedLimitKmh}
          </div>
        </div>
      </div>

      {/* ALT HAZNE: VİTES · MOTOR DEVRİ (d/d) · ANLIK TÜKETİM & EĞİM/DURUM */}
      {physicsTelemetry && (
        <div
          data-testid="live-physics-telemetry"
          className={`mt-1 rounded-xl bg-[#102038]/85 border border-sky-200/15 ${
            large ? 'px-2 py-1.5 sm:px-3 sm:py-2 space-y-1.5' : 'px-1.5 py-1 space-y-1'
          }`}
        >
          {/* Satır 1: Mor Vites Rozeti + Mini Takometre + Devir */}
          <div className="flex items-center justify-between gap-1 leading-none">
            <span
              className={`rounded-md bg-violet-500/30 border border-violet-400/50 text-violet-200 font-black tabular-nums shrink-0 ${
                large ? 'px-2 py-0.5 text-xs sm:text-sm' : 'px-1 py-0.5 text-[9px]'
              }`}
            >
              {gearLabel}
            </span>
            <span
              className={`inline-flex items-center gap-0.5 font-black tabular-nums whitespace-nowrap ${
                large ? 'text-xs sm:text-base gap-1' : 'text-[9px] sm:text-[10px]'
              } ${
                physicsTelemetry.rpmZone === 'redline'
                  ? 'text-rose-400'
                  : physicsTelemetry.rpmZone === 'high'
                  ? 'text-amber-300'
                  : 'text-white'
              }`}
            >
              <MiniTachSvg className={large ? 'w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0' : 'w-2.5 h-2.5 shrink-0'} />
              <span>{rpmText}</span>
            </span>
          </div>

          {/* Satır 2: Yakıt Pompası + Anlık L/100km & Eğim/Durum Rozeti */}
          <div
            className={`flex items-center justify-between gap-1 leading-none border-t border-white/10 ${
              large ? 'pt-1.5' : 'pt-1'
            }`}
          >
            <span
              className={`inline-flex items-center gap-0.5 font-black tabular-nums text-amber-300 truncate ${
                large ? 'text-xs sm:text-sm' : 'text-[9px] sm:text-[10px]'
              }`}
            >
              <Fuel className={large ? 'w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-400 shrink-0' : 'w-2.5 h-2.5 text-amber-400 shrink-0'} />
              <span className="truncate">{fuelInstantText}</span>
            </span>
            <span
              className={`rounded font-black truncate ${
                large ? 'px-1.5 py-0.5 text-[10px] sm:text-xs max-w-[74px]' : 'px-1 py-0.5 text-[8px] max-w-[50px]'
              } ${tagToneClass}`}
              title={physicsTelemetry.activeTag}
            >
              {gradeOrTagText}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

export default function SpeedRpmCockpitGauge({
  gaugeMode = 0, // 0: digital_compact (top-right) | 1: analog_compact (top-right) | 2: analog_large (bottom-left) | 3: digital_large (bottom-left)
  onCycleMode,
  speedVal = 0,
  speedLimitKmh = 50,
  speedLimitSource = 'legal',
  isOverspeeding = false,
  physicsTelemetry = null
}) {
  const gearLabel = physicsTelemetry?.gearLabel || 'N';
  const rpmText =
    physicsTelemetry && physicsTelemetry.rpm > 0
      ? `${physicsTelemetry.rpm.toLocaleString('tr-TR')} d/d`
      : 'Start-Stop';
  const fuelInstantText = physicsTelemetry
    ? physicsTelemetry.isIdle
      ? `${physicsTelemetry.idleUnitsPerHour} ${physicsTelemetry.isEv ? 'kW' : 'L/sa'}`
      : `${physicsTelemetry.instantUnitsPer100} ${physicsTelemetry.isEv ? 'kWh' : 'L'}`
    : '0.0 L';

  const gradeNum = Number(physicsTelemetry?.gradePct) || 0;
  const gradeOrTagText =
    Math.abs(gradeNum) >= 0.8
      ? `${gradeNum > 0 ? '↗+' : '↘'}%${Math.abs(gradeNum)}`
      : physicsTelemetry?.activeTag || 'Akıcı';

  const tagToneClass =
    Math.abs(gradeNum) >= 0.8
      ? gradeNum > 0
        ? 'bg-orange-500/25 border border-orange-400/40 text-orange-300'
        : 'bg-emerald-500/25 border border-emerald-400/40 text-emerald-300'
      : physicsTelemetry?.activeTag?.includes('Yokuş') ||
        physicsTelemetry?.activeTag?.includes('Dur-Kalk') ||
        physicsTelemetry?.activeTag?.includes('Yüksek')
      ? 'bg-amber-500/20 border border-amber-400/35 text-amber-300'
      : physicsTelemetry?.activeTag?.includes('İniş') ||
        physicsTelemetry?.activeTag === 'Ekonomik'
      ? 'bg-emerald-500/20 border border-emerald-400/35 text-emerald-300'
      : 'bg-sky-500/20 border border-sky-400/35 text-sky-300';

  const isAnalog = gaugeMode === 1 || gaugeMode === 2;
  const isLarge = gaugeMode === 2 || gaugeMode === 3;

  return (
    <button
      type="button"
      data-testid="live-speed-hud"
      data-gauge-mode={gaugeMode}
      data-overspeed={isOverspeeding ? 'true' : 'false'}
      onClick={onCycleMode}
      title={MODE_LABELS[gaugeMode] || MODE_LABELS[0]}
      aria-label={MODE_LABELS[gaugeMode] || 'Hız ve devir göstergesi görünümünü değiştir'}
      className="pointer-events-auto text-left cursor-pointer focus:outline-none active:scale-95 transition-transform"
    >
      {isAnalog ? (
        <AnalogTachometerGauge
          large={isLarge}
          speedVal={speedVal}
          speedLimitKmh={speedLimitKmh}
          isOverspeeding={isOverspeeding}
          physicsTelemetry={physicsTelemetry}
          gradeOrTagText={gradeOrTagText}
          tagToneClass={tagToneClass}
          fuelInstantText={fuelInstantText}
          rpmText={rpmText}
          gearLabel={gearLabel}
        />
      ) : (
        <DigitalUnifiedGauge
          large={isLarge}
          speedVal={speedVal}
          speedLimitKmh={speedLimitKmh}
          speedLimitSource={speedLimitSource}
          isOverspeeding={isOverspeeding}
          physicsTelemetry={physicsTelemetry}
          gradeOrTagText={gradeOrTagText}
          tagToneClass={tagToneClass}
          fuelInstantText={fuelInstantText}
          rpmText={rpmText}
          gearLabel={gearLabel}
        />
      )}
    </button>
  );
}
