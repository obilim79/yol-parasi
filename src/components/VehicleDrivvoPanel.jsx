import React, { useState, useMemo } from 'react';
import {
  Calendar as CalendarIcon,
  Disc,
  Fuel,
  Bell,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Wrench,
  TrendingUp
} from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  computeVehicleDrivvoAnalytics
} from '../utils/storage';

const MONTH_NAMES_TR = [
  'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
  'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'
];
const WEEKDAYS_TR = ['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'];

function getCatMeta(catId) {
  return EXPENSE_CATEGORIES.find((c) => c.id === catId) || EXPENSE_CATEGORIES[0];
}

export default function VehicleDrivvoPanel({
  vehicle,
  darkMode,
  onUpdateVehicle
}) {
  const [subTab, setSubTab] = useState('overview'); // 'overview' | 'expenses' | 'calendar' | 'reminders'
  const [calCursor, setCalCursor] = useState(() => {
    const d = new Date();
    return { year: d.getFullYear(), month: d.getMonth() };
  });
  const [selectedDayIso, setSelectedDayIso] = useState(() => new Date().toISOString().slice(0, 10));

  // Yeni masraf formu
  const [expCat, setExpCat] = useState('fuel');
  const [expDate, setExpDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [expAmount, setExpAmount] = useState('');
  const [expOdo, setExpOdo] = useState(String(vehicle.odometerKm || 0));
  const [expLiters, setExpLiters] = useState('');
  const [expNote, setExpNote] = useState('');

  // Yeni hatırlatma formu
  const [remTitle, setRemTitle] = useState('');
  const [remDate, setRemDate] = useState('');
  const [remKm, setRemKm] = useState('');

  // Düzenlenebilir tüketim taslağı (iOS/Android virgüle ve silmeye uyumlu)
  const [cityDraft, setCityDraft] = useState(String(vehicle.cityCons ?? ''));
  const [hwyDraft, setHwyDraft] = useState(String(vehicle.highwayCons ?? ''));
  React.useEffect(() => {
    setCityDraft(String(vehicle.cityCons ?? ''));
    setHwyDraft(String(vehicle.highwayCons ?? ''));
  }, [vehicle.id, vehicle.cityCons, vehicle.highwayCons]);

  const commitDrivvoCons = () => {
    const c = parseFloat(String(cityDraft).trim().replace(',', '.'));
    const h = parseFloat(String(hwyDraft).trim().replace(',', '.'));
    const nextCity = Number.isFinite(c) && c > 0 ? Number(c.toFixed(2)) : Number(vehicle.cityCons) || 6.5;
    const nextHwy = Number.isFinite(h) && h > 0 ? Number(h.toFixed(2)) : Number(vehicle.highwayCons) || 4.8;
    setCityDraft(String(nextCity));
    setHwyDraft(String(nextHwy));
    onUpdateVehicle({ cityCons: nextCity, highwayCons: nextHwy, useRealFuelInNav: false });
  };

  const analytics = useMemo(() => computeVehicleDrivvoAnalytics(vehicle), [vehicle]);
  const { tireAging } = analytics;

  const handleAddExpense = (e) => {
    e.preventDefault();
    const amt = Number(expAmount);
    if (!amt || amt <= 0) return;
    const odoVal = Number(expOdo) || vehicle.odometerKm || 0;
    const newExp = {
      id: `exp_${Date.now()}`,
      date: expDate || new Date().toISOString().slice(0, 10),
      category: expCat,
      amount: Math.round(amt),
      odometerKm: odoVal,
      liters: expCat === 'fuel' ? Number(expLiters) || 0 : 0,
      note: expNote.trim() || getCatMeta(expCat).label
    };
    const nextOdo = Math.max(Number(vehicle.odometerKm) || 0, odoVal);
    const patch = {
      odometerKm: nextOdo,
      expenses: [newExp, ...(vehicle.expenses || [])]
    };
    // Eğer yeni Lastik masrafı girildiyse son lastik alış tarih/km/tutarını otomatik güncelle!
    if (expCat === 'tire') {
      patch.tireInfo = {
        ...vehicle.tireInfo,
        purchaseDate: newExp.date,
        purchaseKm: odoVal,
        purchaseTotal: newExp.amount
      };
    }
    onUpdateVehicle(patch);
    setExpAmount('');
    setExpLiters('');
    setExpNote('');
  };

  const handleDeleteExpense = (id) => {
    onUpdateVehicle({
      expenses: (vehicle.expenses || []).filter((x) => x.id !== id)
    });
  };

  const handleAddReminder = (e) => {
    e.preventDefault();
    if (!remTitle.trim()) return;
    const newRem = {
      id: `rem_${Date.now()}`,
      title: remTitle.trim(),
      dueDate: remDate || null,
      dueKm: remKm ? Number(remKm) : null,
      done: false
    };
    onUpdateVehicle({
      reminders: [newRem, ...(vehicle.reminders || [])]
    });
    setRemTitle('');
    setRemDate('');
    setRemKm('');
  };

  const handleToggleReminder = (id) => {
    onUpdateVehicle({
      reminders: (vehicle.reminders || []).map((r) =>
        r.id === id ? { ...r, done: !r.done } : r
      )
    });
  };

  const handleDeleteReminder = (id) => {
    onUpdateVehicle({
      reminders: (vehicle.reminders || []).filter((r) => r.id !== id)
    });
  };

  // Aylık Takvim Gridi Hesaplama
  const calendarDays = useMemo(() => {
    const first = new Date(calCursor.year, calCursor.month, 1);
    const daysInMonth = new Date(calCursor.year, calCursor.month + 1, 0).getDate();
    const startPad = (first.getDay() + 6) % 7; // Pazartesi=0
    const cells = [];
    for (let i = 0; i < startPad; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${calCursor.year}-${String(calCursor.month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const dayExpenses = (vehicle.expenses || []).filter((e) => e.date === iso);
      const dayReminders = analytics.reminders.filter((r) => r.dueDate === iso);
      cells.push({ day: d, iso, dayExpenses, dayReminders });
    }
    return cells;
  }, [calCursor, vehicle.expenses, analytics.reminders]);

  const selectedDayExpenses = (vehicle.expenses || []).filter((e) => e.date === selectedDayIso);
  const selectedDayReminders = analytics.reminders.filter((r) => r.dueDate === selectedDayIso);

  const cardCls = darkMode
    ? 'bg-slate-950/80 border-slate-800'
    : 'bg-slate-50 border-slate-200';
  const inputCls = darkMode
    ? 'bg-slate-900 border-slate-700 text-white'
    : 'bg-white border-slate-300 text-slate-900';

  return (
    <div className="space-y-3">
      {/* Alt Sekmeler: Özet & Lastik · Masraflar · Takvim · Hatırlatıcı */}
      <div className="grid grid-cols-4 gap-1">
        {[
          { id: 'overview', label: 'Analiz', icon: TrendingUp },
          { id: 'expenses', label: 'Masraflar', icon: Fuel },
          { id: 'calendar', label: 'Takvim', icon: CalendarIcon },
          {
            id: 'reminders',
            label: `Uyarı${analytics.urgentReminderCount > 0 ? ` (${analytics.urgentReminderCount})` : ''}`,
            icon: Bell
          }
        ].map((t) => {
          const Icon = t.icon;
          const act = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`py-1.5 px-1 rounded-xl text-[10px] font-extrabold border flex flex-col items-center gap-0.5 transition ${
                act
                  ? 'bg-emerald-600 border-emerald-500 text-white'
                  : darkMode
                  ? 'bg-slate-900 border-slate-800 text-slate-300'
                  : 'bg-white border-slate-200 text-slate-700'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span className="truncate">{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. ANALİZ & LASTİK ESKİME PAYI */}
      {subTab === 'overview' && (
        <div className="space-y-3">
          {/* Güncel Kilometre & Gerçek KM Maliyeti */}
          <div className={`p-3 rounded-2xl border space-y-2.5 ${cardCls}`}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-black text-emerald-400">Güncel Araç Kilometresi</span>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  value={vehicle.odometerKm}
                  onChange={(e) => onUpdateVehicle({ odometerKm: Number(e.target.value) || 0 })}
                  className={`w-24 px-2 py-1 rounded-lg text-xs font-black text-right tabular-nums border outline-none ${inputCls}`}
                />
                <span className="text-[10px] font-bold opacity-70">km</span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1.5 text-center">
              <div className={`p-2 rounded-xl border ${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
                <div className="text-[9px] opacity-65">Toplam Harcama</div>
                <div className="text-xs font-black text-emerald-400 tabular-nums mt-0.5">
                  {analytics.totalSpent.toLocaleString('tr-TR')} ₺
                </div>
              </div>
              <div className={`p-2 rounded-xl border ${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
                <div className="text-[9px] opacity-65">Gerçek Yakıt</div>
                <div className="text-xs font-black text-sky-400 tabular-nums mt-0.5">
                  {analytics.realLPer100 ? `${analytics.realLPer100} L/100` : `${vehicle.cityCons} L`}
                </div>
              </div>
              <div className={`p-2 rounded-xl border ${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
                <div className="text-[9px] opacity-65">Bakım+Lastik</div>
                <div className="text-xs font-black text-amber-400 tabular-nums mt-0.5">
                  {(tireAging.costPerKm + analytics.maintPerKm).toFixed(2)} ₺/km
                </div>
              </div>
            </div>

            {/* Gerçek Yakıt Tüketiminin Navigasyona Doğrudan Etkisi */}
            <div
              className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 text-[10px] ${
                vehicle.useRealFuelInNav && analytics.realLPer100
                  ? 'bg-emerald-500/10 border-emerald-500/40'
                  : darkMode
                  ? 'bg-slate-900/90 border-slate-800'
                  : 'bg-white border-slate-200'
              }`}
            >
              <div className="min-w-0">
                <div className="font-black text-sky-400">
                  Navigasyonda Gerçek Tüketim {vehicle.useRealFuelInNav && analytics.realLPer100 ? '(Aktif)' : '(Katalog)'}
                </div>
                <div className="opacity-70 leading-tight mt-0.5">
                  {analytics.realLPer100
                    ? `Yakıt fişlerinden ölçülen ${analytics.realLPer100} L/100km değerini rota ve canlı GPS hesabında kullan.`
                    : 'En az 2 yakıt dolumu girildiğinde gerçek ortalama otomatik hesaplanıp navigasyona aktarılabilir.'}
                </div>
              </div>
              <button
                type="button"
                disabled={!analytics.realLPer100}
                onClick={() => onUpdateVehicle({ useRealFuelInNav: !vehicle.useRealFuelInNav })}
                className={`px-2.5 py-1.5 rounded-lg text-[10px] font-black shrink-0 transition disabled:opacity-40 ${
                  vehicle.useRealFuelInNav && analytics.realLPer100
                    ? 'bg-emerald-600 text-white'
                    : 'bg-sky-600 hover:bg-sky-500 text-white'
                }`}
              >
                {vehicle.useRealFuelInNav && analytics.realLPer100 ? 'Aktif ✓' : 'Uygula'}
              </button>
            </div>

            {/* Düzenlenebilir Araç Yakıt Tüketimi (Şehir İçi / Uzun Yol) */}
            <div
              data-testid="drivvo-fuel-cons-editor"
              className={`p-2.5 rounded-xl border space-y-1.5 ${
                darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
              }`}
            >
              <div className="flex items-center justify-between text-[10px]">
                <span className="font-black text-emerald-400 flex items-center gap-1">
                  <Fuel className="w-3 h-3" /> Araç Tüketim Değerleri ({vehicle.fuel?.includes('elektrik') ? 'kWh' : 'L'}/100km)
                </span>
                <span className="opacity-65">Düzenlenebilir</span>
              </div>
              <div className="grid grid-cols-5 gap-1.5 items-end">
                <div className="col-span-2">
                  <label className="text-[9px] opacity-65 block mb-0.5">Şehir İçi</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    data-testid="drivvo-city-cons-input"
                    value={cityDraft}
                    onChange={(e) => setCityDraft(e.target.value)}
                    onBlur={commitDrivvoCons}
                    className={`w-full px-2 py-1 rounded-lg text-xs font-black tabular-nums border outline-none ${inputCls}`}
                  />
                </div>
                <div className="col-span-2">
                  <label className="text-[9px] opacity-65 block mb-0.5">Uzun Yol</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    data-testid="drivvo-hwy-cons-input"
                    value={hwyDraft}
                    onChange={(e) => setHwyDraft(e.target.value)}
                    onBlur={commitDrivvoCons}
                    className={`w-full px-2 py-1 rounded-lg text-xs font-black tabular-nums border outline-none ${inputCls}`}
                  />
                </div>
                <button
                  type="button"
                  data-testid="drivvo-save-cons-btn"
                  onClick={commitDrivvoCons}
                  className="py-1 px-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-black h-[28px] transition"
                >
                  Kaydet
                </button>
              </div>
            </div>
          </div>

          {/* SON LASTİK ALIŞ TARİHİ & ESKİME PAYI HESAPLAYICI */}
          <div className={`p-3 rounded-2xl border space-y-2.5 ${cardCls}`}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-amber-400 flex items-center gap-1.5">
                <Disc className="w-4 h-4" /> Lastik Eskime Payı ({vehicle.tireCount} Adet)
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-black tabular-nums ${
                  tireAging.effectiveWearPct >= 75
                    ? 'bg-rose-500/20 text-rose-400'
                    : tireAging.effectiveWearPct >= 45
                    ? 'bg-amber-500/20 text-amber-400'
                    : 'bg-emerald-500/15 text-emerald-400'
                }`}
              >
                %{tireAging.effectiveWearPct} Eskidi
              </span>
            </div>

            {/* Eskime İlerleme Çubuğu */}
            <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
              <div
                style={{ width: `${tireAging.effectiveWearPct}%` }}
                className={`h-full transition-all ${
                  tireAging.effectiveWearPct >= 75
                    ? 'bg-rose-500'
                    : tireAging.effectiveWearPct >= 45
                    ? 'bg-amber-500'
                    : 'bg-emerald-500'
                }`}
              />
            </div>

            <div className="grid grid-cols-2 gap-2 text-[10px]">
              <div>
                <label className="opacity-65 block mb-0.5">Son Lastik Alış Tarihi</label>
                <input
                  type="date"
                  value={vehicle.tireInfo?.purchaseDate || ''}
                  onChange={(e) =>
                    onUpdateVehicle({
                      tireInfo: { ...vehicle.tireInfo, purchaseDate: e.target.value }
                    })
                  }
                  className={`w-full px-2 py-1.5 rounded-lg text-[11px] font-bold border outline-none ${inputCls}`}
                />
              </div>
              <div>
                <label className="opacity-65 block mb-0.5">Alındığı Tutar (₺)</label>
                <input
                  type="number"
                  value={vehicle.tireInfo?.purchaseTotal ?? ''}
                  onChange={(e) =>
                    onUpdateVehicle({
                      tireInfo: { ...vehicle.tireInfo, purchaseTotal: Number(e.target.value) || 0 }
                    })
                  }
                  className={`w-full px-2 py-1.5 rounded-lg text-[11px] font-black tabular-nums border outline-none ${inputCls}`}
                />
              </div>
              <div>
                <label className="opacity-65 block mb-0.5">Alındığı KM</label>
                <input
                  type="number"
                  value={vehicle.tireInfo?.purchaseKm ?? ''}
                  onChange={(e) =>
                    onUpdateVehicle({
                      tireInfo: { ...vehicle.tireInfo, purchaseKm: Number(e.target.value) || 0 }
                    })
                  }
                  className={`w-full px-2 py-1.5 rounded-lg text-[11px] font-black tabular-nums border outline-none ${inputCls}`}
                />
              </div>
              <div>
                <label className="opacity-65 block mb-0.5">Ömür (KM / Yıl)</label>
                <div className="flex gap-1">
                  <input
                    type="number"
                    value={vehicle.tireInfo?.lifeKm ?? 45000}
                    onChange={(e) =>
                      onUpdateVehicle({
                        tireInfo: { ...vehicle.tireInfo, lifeKm: Number(e.target.value) || 45000 }
                      })
                    }
                    className={`w-2/3 px-1.5 py-1.5 rounded-lg text-[11px] font-bold border outline-none ${inputCls}`}
                  />
                  <input
                    type="number"
                    min="1"
                    max="10"
                    value={vehicle.tireInfo?.maxYears ?? 5}
                    onChange={(e) =>
                      onUpdateVehicle({
                        tireInfo: { ...vehicle.tireInfo, maxYears: Number(e.target.value) || 5 }
                      })
                    }
                    className={`w-1/3 px-1.5 py-1.5 rounded-lg text-[11px] font-bold border outline-none ${inputCls}`}
                    title="Maksimum raf/kauçuk ömrü (yıl)"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5 text-[10px] pt-1">
              <div className={`p-2 rounded-xl border ${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
                <span className="opacity-65 block">Kullanılan / Kalan KM</span>
                <b className="tabular-nums text-amber-400">
                  {tireAging.usedKm.toLocaleString('tr-TR')} / {tireAging.remainingKm.toLocaleString('tr-TR')} km
                </b>
              </div>
              <div className={`p-2 rounded-xl border ${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
                <span className="opacity-65 block">Eskime Payı / Kalan Değer</span>
                <b className="tabular-nums text-emerald-400">
                  -{tireAging.depreciatedAmount.toLocaleString('tr-TR')} ₺ · {tireAging.remainingValue.toLocaleString('tr-TR')} ₺
                </b>
              </div>
              <div className={`p-2 rounded-xl border ${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
                <span className="opacity-65 block">Yaş Eskimesi ({tireAging.ageYears}/{tireAging.maxYears} yıl)</span>
                <b className="tabular-nums">%{tireAging.ageWearPct} · {tireAging.monthlyDepreciation.toLocaleString('tr-TR')} ₺/ay</b>
              </div>
              <div className={`p-2 rounded-xl border ${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
                <span className="opacity-65 block">KM Başı Lastik Payı</span>
                <b className="tabular-nums text-sky-400">{tireAging.costPerKm.toFixed(2)} ₺/km</b>
              </div>
            </div>
          </div>

          {/* YAĞ / PERİYODİK BAKIM & ARAÇ DEĞER KAYBI (ROTA & NAVİGASYON YIPRANMA KAYNAĞI) */}
          {(() => {
            const mCost = Number(vehicle.maintenanceCost) || 11500;
            const mInterval = Math.max(3000, Number(vehicle.maintenanceIntervalKm) || 15000);
            const mPerKm = Number((mCost / mInterval).toFixed(2));
            const mktPrice = Number(vehicle.marketPrice) || 1400000;
            const depPct = Number.isFinite(Number(vehicle.annualDepreciationPct))
              ? Math.max(0, Math.min(35, Number(vehicle.annualDepreciationPct)))
              : 8;
            const annKm = Math.max(2000, Number(vehicle.annualKm) || 18000);
            const dPerKm = Number(((mktPrice * (depPct / 100)) / annKm).toFixed(2));
            const totalWearKm = Number((tireAging.costPerKm + mPerKm + dPerKm).toFixed(2));
            return (
              <div
                data-testid="garage-wear-settings-card"
                className={`p-3 rounded-2xl border space-y-2.5 ${cardCls}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black text-sky-400 flex items-center gap-1.5">
                    <Wrench className="w-3.5 h-3.5" /> Yağ/Bakım &amp; Araç Eskime Payı
                  </span>
                  <span className="px-2 py-0.5 rounded-lg text-[10px] font-black bg-sky-500/15 text-sky-300 tabular-nums">
                    Toplam {totalWearKm.toFixed(2)} ₺/km
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[10px]">
                  <div>
                    <label className="opacity-65 block mb-0.5">Yağ &amp; Periyodik Bakım (₺)</label>
                    <input
                      type="number"
                      data-testid="garage-maint-cost-input"
                      value={vehicle.maintenanceCost ?? 11500}
                      onChange={(e) => onUpdateVehicle({ maintenanceCost: Number(e.target.value) || 0 })}
                      className={`w-full px-2 py-1.5 rounded-lg text-[11px] font-black tabular-nums border outline-none ${inputCls}`}
                    />
                  </div>
                  <div>
                    <label className="opacity-65 block mb-0.5">Bakım Aralığı (km)</label>
                    <input
                      type="number"
                      data-testid="garage-maint-interval-input"
                      value={vehicle.maintenanceIntervalKm ?? 15000}
                      onChange={(e) =>
                        onUpdateVehicle({ maintenanceIntervalKm: Math.max(3000, Number(e.target.value) || 15000) })
                      }
                      className={`w-full px-2 py-1.5 rounded-lg text-[11px] font-black tabular-nums border outline-none ${inputCls}`}
                    />
                  </div>
                  <div>
                    <label className="opacity-65 block mb-0.5">Araç Piyasa Değeri (₺)</label>
                    <input
                      type="number"
                      data-testid="garage-market-price-input"
                      value={vehicle.marketPrice ?? 1400000}
                      onChange={(e) => onUpdateVehicle({ marketPrice: Number(e.target.value) || 0 })}
                      className={`w-full px-2 py-1.5 rounded-lg text-[11px] font-black tabular-nums border outline-none ${inputCls}`}
                    />
                  </div>
                  <div>
                    <label className="opacity-65 block mb-0.5">Yıllık Eskime (%) / KM</label>
                    <div className="flex gap-1">
                      <input
                        type="number"
                        min="0"
                        max="35"
                        step="0.5"
                        data-testid="garage-dep-pct-input"
                        value={vehicle.annualDepreciationPct ?? 8}
                        onChange={(e) =>
                          onUpdateVehicle({
                            annualDepreciationPct: Math.max(0, Math.min(35, Number(e.target.value) || 0))
                          })
                        }
                        className={`w-2/5 px-1.5 py-1.5 rounded-lg text-[11px] font-bold border outline-none ${inputCls}`}
                        title="Yıllık araç değer kaybı (%)"
                      />
                      <input
                        type="number"
                        data-testid="garage-annual-km-input"
                        value={vehicle.annualKm ?? 18000}
                        onChange={(e) =>
                          onUpdateVehicle({ annualKm: Math.max(2000, Number(e.target.value) || 18000) })
                        }
                        className={`w-3/5 px-1.5 py-1.5 rounded-lg text-[11px] font-bold border outline-none ${inputCls}`}
                        title="Yıllık ortalama yapılan km"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-1.5 text-[10px] text-center">
                  <div className={`p-1.5 rounded-xl border ${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
                    <span className="opacity-65 block text-[9px]">Lastik</span>
                    <b className="tabular-nums text-amber-400">{tireAging.costPerKm.toFixed(2)} ₺/km</b>
                  </div>
                  <div className={`p-1.5 rounded-xl border ${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
                    <span className="opacity-65 block text-[9px]">Yağ &amp; Bakım</span>
                    <b className="tabular-nums text-sky-400">{mPerKm.toFixed(2)} ₺/km</b>
                  </div>
                  <div className={`p-1.5 rounded-xl border ${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
                    <span className="opacity-65 block text-[9px]">Araç Eskime</span>
                    <b className="tabular-nums text-violet-400">{dPerKm.toFixed(2)} ₺/km</b>
                  </div>
                </div>

                <div className="text-[9.5px] opacity-75 leading-snug">
                  Buradaki lastik, yağ/bakım ve araç eskime değerleri <b>Rota tahmini</b>, <b>Canlı Navigasyon</b> ve <b>Yolculuk Özeti</b> hesabına bu araç için otomatik aktarılır.
                </div>
              </div>
            );
          })()}

          {/* KATEGORİ BAZLI HARCAMA DAĞILIMI (YAKIT ANALİZİ) */}
          <div className={`p-3 rounded-2xl border space-y-2 ${cardCls}`}>
            <div className="text-xs font-black flex items-center gap-1.5">
              <Wrench className="w-3.5 h-3.5 text-sky-400" /> Masraf &amp; Yakıt Analizi
            </div>
            {EXPENSE_CATEGORIES.filter((c) => analytics.byCategory[c.id] > 0).map((cat) => {
              const amt = analytics.byCategory[cat.id];
              const pct = analytics.totalSpent > 0 ? Math.round((amt / analytics.totalSpent) * 100) : 0;
              return (
                <div key={cat.id} className="space-y-0.5 text-[10px]">
                  <div className="flex justify-between font-bold">
                    <span>{cat.label}</span>
                    <span className="tabular-nums">
                      {amt.toLocaleString('tr-TR')} ₺ (%{pct})
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div style={{ width: `${pct}%` }} className="h-full bg-emerald-500" />
                  </div>
                </div>
              );
            })}
            {analytics.realFuelCostPerKm && (
              <div className="text-[10px] pt-1 text-emerald-400 font-bold">
                Son {analytics.fuelSpanKm.toLocaleString('tr-TR')} km gerçek ölçüm: {analytics.realLPer100} L/100km ({analytics.realFuelCostPerKm} ₺/km yakıt)
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. YAPILAN MASRAFLAR & YAKIT KAYDI EKLE */}
      {subTab === 'expenses' && (
        <div className="space-y-3">
          <form onSubmit={handleAddExpense} className={`p-3 rounded-2xl border space-y-2 ${cardCls}`}>
            <div className="text-xs font-black text-emerald-400">Masraf / Yakıt Alımı Ekle</div>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={expCat}
                onChange={(e) => setExpCat(e.target.value)}
                className={`px-2 py-1.5 rounded-xl text-xs font-bold border outline-none ${inputCls}`}
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </select>
              <input
                type="date"
                value={expDate}
                onChange={(e) => setExpDate(e.target.value)}
                className={`px-2 py-1.5 rounded-xl text-xs font-bold border outline-none ${inputCls}`}
              />
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              <input
                type="number"
                required
                placeholder="Tutar (₺)"
                value={expAmount}
                onChange={(e) => setExpAmount(e.target.value)}
                className={`px-2 py-1.5 rounded-xl text-xs font-bold border outline-none ${inputCls}`}
              />
              <input
                type="number"
                placeholder="KM"
                value={expOdo}
                onChange={(e) => setExpOdo(e.target.value)}
                className={`px-2 py-1.5 rounded-xl text-xs font-bold border outline-none ${inputCls}`}
              />
              {expCat === 'fuel' ? (
                <input
                  type="number"
                  step="0.1"
                  placeholder={vehicle.fuel?.includes('elektrik') ? 'kWh' : 'Litre'}
                  value={expLiters}
                  onChange={(e) => setExpLiters(e.target.value)}
                  className={`px-2 py-1.5 rounded-xl text-xs font-bold border outline-none ${inputCls}`}
                />
              ) : (
                <input
                  type="text"
                  placeholder="Not"
                  value={expNote}
                  onChange={(e) => setExpNote(e.target.value)}
                  className={`px-2 py-1.5 rounded-xl text-xs font-semibold border outline-none ${inputCls}`}
                />
              )}
            </div>

            {expCat === 'fuel' && (
              <input
                type="text"
                placeholder="İstasyon / Not (opsiyonel)"
                value={expNote}
                onChange={(e) => setExpNote(e.target.value)}
                className={`w-full px-2.5 py-1.5 rounded-xl text-xs border outline-none ${inputCls}`}
              />
            )}

            <button
              type="submit"
              className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center justify-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Kaydı Ekle
            </button>
          </form>

          <div className="space-y-1.5 max-h-56 overflow-y-auto">
            {(vehicle.expenses || []).map((ex) => (
              <div
                key={ex.id}
                className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs ${
                  darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="font-extrabold truncate">{ex.note || getCatMeta(ex.category).label}</div>
                  <div className="text-[10px] opacity-65">
                    {ex.date} · {getCatMeta(ex.category).label} · {Number(ex.odometerKm || 0).toLocaleString('tr-TR')} km
                    {ex.liters > 0 ? ` · ${ex.liters} ${vehicle.fuel?.includes('elektrik') ? 'kWh' : 'L'}` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="font-black text-emerald-400 tabular-nums">
                    {Number(ex.amount).toLocaleString('tr-TR')} ₺
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDeleteExpense(ex.id)}
                    className="p-1 rounded-lg bg-rose-500/10 text-rose-400 hover:bg-rose-600 hover:text-white"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. DRIVVO TARZI AYLIK MASRAF & BAKIM TAKVİMİ */}
      {subTab === 'calendar' && (
        <div className={`p-3 rounded-2xl border space-y-2.5 ${cardCls}`}>
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() =>
                setCalCursor((c) =>
                  c.month === 0 ? { year: c.year - 1, month: 11 } : { year: c.year, month: c.month - 1 }
                )
              }
              className="p-1.5 rounded-lg bg-slate-800 text-slate-300"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="text-xs font-black">
              {MONTH_NAMES_TR[calCursor.month]} {calCursor.year}
            </div>
            <button
              type="button"
              onClick={() =>
                setCalCursor((c) =>
                  c.month === 11 ? { year: c.year + 1, month: 0 } : { year: c.year, month: c.month + 1 }
                )
              }
              className="p-1.5 rounded-lg bg-slate-800 text-slate-300"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold opacity-60">
            {WEEKDAYS_TR.map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {calendarDays.map((cell, idx) => {
              if (!cell) return <div key={`empty_${idx}`} />;
              const isSel = cell.iso === selectedDayIso;
              const hasFuel = cell.dayExpenses.some((x) => x.category === 'fuel');
              const hasOther = cell.dayExpenses.some((x) => x.category !== 'fuel');
              const hasRem = cell.dayReminders.length > 0;
              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => setSelectedDayIso(cell.iso)}
                  className={`py-1.5 rounded-lg text-[11px] font-bold flex flex-col items-center gap-0.5 border transition ${
                    isSel
                      ? 'bg-emerald-600 border-emerald-500 text-white'
                      : darkMode
                      ? 'bg-slate-900 border-slate-800 hover:border-slate-600'
                      : 'bg-white border-slate-200 hover:border-slate-400'
                  }`}
                >
                  <span>{cell.day}</span>
                  <span className="flex gap-0.5 h-1.5">
                    {hasFuel && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />}
                    {hasOther && <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />}
                    {hasRem && <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="pt-2 border-t border-slate-800/60 space-y-1.5">
            <div className="text-[11px] font-black text-emerald-400">
              {selectedDayIso} Tarihli Kayıtlar
            </div>
            {selectedDayExpenses.length === 0 && selectedDayReminders.length === 0 ? (
              <div className="text-[10px] opacity-60">Bu günde masraf veya hatırlatma yok.</div>
            ) : (
              <>
                {selectedDayExpenses.map((e) => (
                  <div key={e.id} className="text-[11px] flex justify-between">
                    <span>• {e.note}</span>
                    <b className="text-emerald-400">{Number(e.amount).toLocaleString('tr-TR')} ₺</b>
                  </div>
                ))}
                {selectedDayReminders.map((r) => (
                  <div key={r.id} className="text-[11px] text-amber-400 font-bold">
                    🔔 Hatırlatma: {r.title}
                  </div>
                ))}
              </>
            )}
          </div>
        </div>
      )}

      {/* 4. HATIRLATMALAR (TARİH & KM BAZLI) */}
      {subTab === 'reminders' && (
        <div className="space-y-3">
          <form onSubmit={handleAddReminder} className={`p-3 rounded-2xl border space-y-2 ${cardCls}`}>
            <div className="text-xs font-black text-amber-400">Yeni Bakım / Sigorta Hatırlatması</div>
            <input
              type="text"
              required
              placeholder="Hatırlatma adı (örn. 100.000 km Yağ Bakımı, Kasko)"
              value={remTitle}
              onChange={(e) => setRemTitle(e.target.value)}
              className={`w-full px-2.5 py-1.5 rounded-xl text-xs font-semibold border outline-none ${inputCls}`}
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                value={remDate}
                onChange={(e) => setRemDate(e.target.value)}
                className={`px-2 py-1.5 rounded-xl text-xs font-bold border outline-none ${inputCls}`}
              />
              <input
                type="number"
                placeholder="Hedef KM (opsiyonel)"
                value={remKm}
                onChange={(e) => setRemKm(e.target.value)}
                className={`px-2 py-1.5 rounded-xl text-xs font-bold border outline-none ${inputCls}`}
              />
            </div>
            <button
              type="submit"
              className="w-full py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-black flex items-center justify-center gap-1"
            >
              <Bell className="w-3.5 h-3.5" /> Hatırlatma Ekle
            </button>
          </form>

          <div className="space-y-1.5">
            {analytics.reminders.map((r) => (
              <div
                key={r.id}
                className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs ${
                  r.overdue
                    ? 'bg-rose-500/10 border-rose-500/40'
                    : r.urgent
                    ? 'bg-amber-500/10 border-amber-500/40'
                    : darkMode
                    ? 'bg-slate-900 border-slate-800'
                    : 'bg-white border-slate-200'
                }`}
              >
                <div className="flex items-start gap-2 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => handleToggleReminder(r.id)}
                    className={`mt-0.5 shrink-0 ${r.done ? 'text-emerald-400' : 'opacity-45 hover:opacity-100'}`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                  </button>
                  <div className="min-w-0">
                    <div className={`font-extrabold truncate ${r.done ? 'line-through opacity-50' : ''}`}>
                      {r.title}
                    </div>
                    <div className="text-[10px] opacity-75 flex flex-wrap gap-2 mt-0.5">
                      {r.dueDate && (
                        <span className={r.overdue ? 'text-rose-400 font-bold' : r.urgent ? 'text-amber-400 font-bold' : ''}>
                          {r.daysLeft < 0 ? `${Math.abs(r.daysLeft)} gün geçti!` : `${r.daysLeft} gün kaldı`} ({r.dueDate})
                        </span>
                      )}
                      {r.dueKm && (
                        <span>
                          {r.kmLeft < 0 ? `${Math.abs(r.kmLeft).toLocaleString('tr-TR')} km geçti` : `${r.kmLeft.toLocaleString('tr-TR')} km kaldı`}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {(r.urgent || r.overdue) && !r.done && (
                    <AlertTriangle className={`w-3.5 h-3.5 ${r.overdue ? 'text-rose-400' : 'text-amber-400'}`} />
                  )}
                  <button
                    type="button"
                    onClick={() => handleDeleteReminder(r.id)}
                    className="p-1 rounded-lg bg-rose-500/10 text-rose-400 hover:bg-rose-600 hover:text-white"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
