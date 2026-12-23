import React, { useState, useMemo } from 'react';
import {
  Car,
  Truck,
  Bus,
  Plus,
  Trash2,
  CheckCircle2,
  Weight,
  Disc,
  Fuel,
  Save
} from 'lucide-react';
import {
  VEHICLE_DATABASE,
  VEHICLE_BRAND_CATEGORIES,
  TIRE_CATALOG
} from '../data/turkeyData';
import { createVehicleFromCatalog } from '../utils/storage';
import { computeVehicleTireAndOwnership } from '../utils/routeCalculator';

export default function GaragePanel({
  vehicles,
  activeVehicle,
  calculationResult,
  darkMode,
  onSelectVehicle,
  onAddVehicle,
  onUpdateActiveVehicle,
  onDeleteVehicle
}) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [catFilter, setCatFilter] = useState('car'); // 'car' | 'truck' | 'bus'
  const [brand, setBrand] = useState('Fiat');
  const [model, setModel] = useState('Egea Sedan');
  const [yearGroup, setYearGroup] = useState('2020–2026 (Makyajlı)');
  const [engineId, setEngineId] = useState('egea_13_mjet');
  const [nickname, setNickname] = useState('');
  const [customAxle, setCustomAxle] = useState(1);
  const [customTireSize, setCustomTireSize] = useState('205/55 R16');
  const [customTireCount, setCustomTireCount] = useState(4);
  const [customCargoTons, setCustomCargoTons] = useState(0);
  const [notice, setNotice] = useState('');

  const availableBrands = useMemo(() => {
    const all = Object.keys(VEHICLE_DATABASE);
    if (catFilter === 'truck') return VEHICLE_BRAND_CATEGORIES.truck;
    if (catFilter === 'bus') return VEHICLE_BRAND_CATEGORIES.bus;
    return all.filter(
      (b) =>
        !VEHICLE_BRAND_CATEGORIES.truck.includes(b) &&
        !VEHICLE_BRAND_CATEGORIES.bus.includes(b)
    );
  }, [catFilter]);

  const applyCatalogDefaults = (b, m, y, eId) => {
    const eng = VEHICLE_DATABASE[b]?.[m]?.[y]?.find((x) => x.id === eId) || VEHICLE_DATABASE[b]?.[m]?.[y]?.[0];
    if (!eng) return;
    setCustomAxle(eng.axleClass || 1);
    const vType = eng.vehicleType || 'car';
    const tirePreset =
      TIRE_CATALOG.find((t) => t.size === eng.tireSize) ||
      (vType === 'truck' ? TIRE_CATALOG[5] : vType === 'bus' ? TIRE_CATALOG[7] : TIRE_CATALOG[1]);
    setCustomTireSize(eng.tireSize || tirePreset.size);
    setCustomTireCount(eng.tireCount ?? tirePreset.count ?? 4);
    setCustomCargoTons(eng.defaultPayloadTons ?? 0);
  };

  const handleCategoryChange = (nextCat) => {
    setCatFilter(nextCat);
    const all = Object.keys(VEHICLE_DATABASE);
    const brands =
      nextCat === 'truck'
        ? VEHICLE_BRAND_CATEGORIES.truck
        : nextCat === 'bus'
        ? VEHICLE_BRAND_CATEGORIES.bus
        : all.filter(
            (b) =>
              !VEHICLE_BRAND_CATEGORIES.truck.includes(b) &&
              !VEHICLE_BRAND_CATEGORIES.bus.includes(b)
          );
    const b = brands[0];
    const m = Object.keys(VEHICLE_DATABASE[b])[0];
    const y = Object.keys(VEHICLE_DATABASE[b][m])[0];
    const eId = VEHICLE_DATABASE[b][m][y][0].id;
    setBrand(b);
    setModel(m);
    setYearGroup(y);
    setEngineId(eId);
    applyCatalogDefaults(b, m, y, eId);
  };

  const handleSaveNewVehicle = (e) => {
    e.preventDefault();
    const base = createVehicleFromCatalog(brand, model, yearGroup, engineId, nickname);
    const tirePreset = TIRE_CATALOG.find((t) => t.size === customTireSize);
    const finalVeh = {
      ...base,
      axleClass: Number(customAxle) || base.axleClass,
      tireSize: customTireSize || base.tireSize,
      tireCount: Number(customTireCount) || base.tireCount,
      tireUnitPrice: tirePreset ? tirePreset.unitPrice : base.tireUnitPrice,
      tireLifeKm: tirePreset ? tirePreset.lifeKm : base.tireLifeKm,
      cargoTons: Math.max(0, Number(customCargoTons) || 0)
    };
    onAddVehicle(finalVeh);
    setNickname('');
    setShowAddForm(false);
    setNotice(`"${finalVeh.nickname}" garajınıza kaydedildi ve aktif seçildi.`);
  };

  const activeOwnership = useMemo(
    () => computeVehicleTireAndOwnership(activeVehicle),
    [activeVehicle]
  );

  const modelsForBrand = Object.keys(VEHICLE_DATABASE[brand] || {});
  const yearsForModel = Object.keys(VEHICLE_DATABASE[brand]?.[model] || {});
  const enginesForYear = VEHICLE_DATABASE[brand]?.[model]?.[yearGroup] || [];

  const getVehicleIcon = (type) => {
    if (type === 'truck') return <Truck className="w-4 h-4 text-orange-400" />;
    if (type === 'bus') return <Bus className="w-4 h-4 text-sky-400" />;
    return <Car className="w-4 h-4 text-emerald-400" />;
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-black">Garajım (Kayıtlı Araçlar)</h2>
          <p className="text-[11px] opacity-65">Otomobil, Kamyon/TIR ve Otobüslerinizi kaydedin</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setShowAddForm((v) => !v);
            setNotice('');
          }}
          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold flex items-center gap-1 transition"
        >
          <Plus className="w-3.5 h-3.5" /> {showAddForm ? 'Kapat' : 'Araç Kaydet'}
        </button>
      </div>

      {notice && (
        <div className="px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[11px] font-bold">
          {notice}
        </div>
      )}

      {/* YENİ ARAÇ KAYDETME FORMU */}
      {showAddForm && (
        <form
          onSubmit={handleSaveNewVehicle}
          className={`p-3.5 rounded-2xl border space-y-3 ${
            darkMode ? 'bg-slate-950/85 border-slate-700' : 'bg-slate-50 border-slate-300'
          }`}
        >
          <div className="text-xs font-black text-emerald-400">Yeni Araç Ekle ve Kaydet</div>

          <div className="grid grid-cols-3 gap-1.5">
            {[
              { id: 'car', label: 'Otomobil', icon: Car },
              { id: 'truck', label: 'Kamyon/TIR', icon: Truck },
              { id: 'bus', label: 'Otobüs', icon: Bus }
            ].map((c) => {
              const Icon = c.icon;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => handleCategoryChange(c.id)}
                  className={`py-2 px-2 rounded-xl border text-[11px] font-extrabold flex items-center justify-center gap-1 transition ${
                    catFilter === c.id
                      ? 'bg-emerald-600 border-emerald-500 text-white'
                      : darkMode
                      ? 'bg-slate-900 border-slate-800 text-slate-300'
                      : 'bg-white border-slate-200 text-slate-700'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" /> {c.label}
                </button>
              );
            })}
          </div>

          <input
            type="text"
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            maxLength={36}
            placeholder="Araç takma adı (örn. Şahsi Egea, Şirket F-MAX)"
            className={`w-full px-3 py-2 rounded-xl text-xs font-semibold border outline-none ${
              darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300'
            }`}
          />

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] font-bold opacity-65 block mb-0.5">Marka</label>
              <select
                value={brand}
                onChange={(e) => {
                  const b = e.target.value;
                  const m = Object.keys(VEHICLE_DATABASE[b])[0];
                  const y = Object.keys(VEHICLE_DATABASE[b][m])[0];
                  const eId = VEHICLE_DATABASE[b][m][y][0].id;
                  setBrand(b);
                  setModel(m);
                  setYearGroup(y);
                  setEngineId(eId);
                  applyCatalogDefaults(b, m, y, eId);
                }}
                className={`w-full px-2 py-2 rounded-xl text-xs font-bold border ${
                  darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300'
                }`}
              >
                {availableBrands.map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[10px] font-bold opacity-65 block mb-0.5">Model</label>
              <select
                value={model}
                onChange={(e) => {
                  const m = e.target.value;
                  const y = Object.keys(VEHICLE_DATABASE[brand][m])[0];
                  const eId = VEHICLE_DATABASE[brand][m][y][0].id;
                  setModel(m);
                  setYearGroup(y);
                  setEngineId(eId);
                  applyCatalogDefaults(brand, m, y, eId);
                }}
                className={`w-full px-2 py-2 rounded-xl text-xs font-bold border ${
                  darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300'
                }`}
              >
                {modelsForBrand.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] font-bold opacity-65 block mb-0.5">Yıl</label>
              <select
                value={yearGroup}
                onChange={(e) => {
                  const y = e.target.value;
                  const eId = VEHICLE_DATABASE[brand][model][y][0].id;
                  setYearGroup(y);
                  setEngineId(eId);
                  applyCatalogDefaults(brand, model, y, eId);
                }}
                className={`w-full px-2 py-2 rounded-xl text-xs font-bold border ${
                  darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300'
                }`}
              >
                {yearsForModel.map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[10px] font-bold opacity-65 block mb-0.5">Motor</label>
              <select
                value={engineId}
                onChange={(e) => {
                  setEngineId(e.target.value);
                  applyCatalogDefaults(brand, model, yearGroup, e.target.value);
                }}
                className={`w-full px-2 py-2 rounded-xl text-xs font-bold border ${
                  darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300'
                }`}
              >
                {enginesForYear.map((eng) => (
                  <option key={eng.id} value={eng.id}>{eng.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="text-[10px] font-bold opacity-65 block mb-0.5">KGM Aks</label>
              <select
                value={customAxle}
                onChange={(e) => setCustomAxle(Number(e.target.value))}
                className={`w-full px-2 py-2 rounded-xl text-xs font-bold border ${
                  darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300'
                }`}
              >
                <option value={1}>1. Sınıf</option>
                <option value={2}>2. Sınıf</option>
                <option value={3}>3. Sınıf (Otobüs)</option>
                <option value={4}>4. Sınıf (Kamyon)</option>
                <option value={5}>5. Sınıf (TIR)</option>
                <option value={6}>6. Sınıf (Moto)</option>
              </select>
            </div>

            <div>
              <label className="text-[10px] font-bold opacity-65 block mb-0.5">Lastik Adet</label>
              <select
                value={customTireCount}
                onChange={(e) => setCustomTireCount(Number(e.target.value))}
                className={`w-full px-2 py-2 rounded-xl text-xs font-bold border ${
                  darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300'
                }`}
              >
                {[4, 6, 8, 10, 12].map((n) => (
                  <option key={n} value={n}>{n} Adet</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[10px] font-bold opacity-65 block mb-0.5">Yük (Ton)</label>
              <input
                type="number"
                min="0"
                max="40"
                step="0.5"
                value={customCargoTons}
                onChange={(e) => setCustomCargoTons(Number(e.target.value) || 0)}
                className={`w-full px-2 py-2 rounded-xl text-xs font-bold border ${
                  darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300'
                }`}
              />
            </div>
          </div>

          <div>
            <label className="text-[10px] font-bold opacity-65 block mb-0.5">Lastik Ebadı & Tipi</label>
            <select
              value={customTireSize}
              onChange={(e) => setCustomTireSize(e.target.value)}
              className={`w-full px-2 py-2 rounded-xl text-xs font-bold border ${
                darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300'
              }`}
            >
              {TIRE_CATALOG.map((t) => (
                <option key={t.size} value={t.size}>
                  {t.size} ({t.unitPrice.toLocaleString('tr-TR')} ₺/adet)
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center justify-center gap-1.5"
          >
            <Save className="w-4 h-4" /> Aracı Garaja Kaydet ve Seç
          </button>
        </form>
      )}

      {/* KAYITLI ARAÇLAR LİSTESİ */}
      <div className="space-y-2">
        {vehicles.map((v) => {
          const isAct = v.id === activeVehicle.id;
          return (
            <div
              key={v.id}
              onClick={() => onSelectVehicle(v.id)}
              className={`p-3 rounded-2xl border cursor-pointer transition flex items-start gap-2.5 ${
                isAct
                  ? 'bg-emerald-500/10 border-emerald-500/60'
                  : darkMode
                  ? 'bg-slate-900/90 border-slate-800 hover:border-slate-700'
                  : 'bg-white border-slate-200 hover:border-slate-300'
              }`}
            >
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  darkMode ? 'bg-slate-950' : 'bg-slate-100'
                }`}
              >
                {getVehicleIcon(v.vehicleType)}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-black truncate">{v.nickname}</span>
                  {isAct && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                </div>
                <div className="text-[10px] opacity-70 truncate mt-0.5">
                  {v.engineName} · {v.axleClass}. Sınıf · {v.tireCount} Lastik
                </div>
                <div className="flex flex-wrap gap-1.5 mt-1.5 text-[10px] font-bold">
                  <span className="px-1.5 py-0.5 rounded bg-slate-800/80 text-slate-200">
                    {v.cityCons}/{v.highwayCons} {v.fuel.includes('elektrik') ? 'kWh' : 'L'}
                  </span>
                  {v.cargoTons > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-orange-500/15 text-orange-400">
                      {v.cargoTons} ton yük
                    </span>
                  )}
                </div>
              </div>

              {vehicles.length > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteVehicle(v.id);
                  }}
                  title="Garajdan Sil"
                  className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-600 text-rose-400 hover:text-white transition shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* AKTİF ARAÇ YÜK (TON) & LASTİK CANLI HESAPLAYICI */}
      <div
        className={`p-3.5 rounded-2xl border space-y-3 ${
          darkMode ? 'bg-slate-950/75 border-slate-800' : 'bg-slate-50 border-slate-200'
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-black flex items-center gap-1.5 text-orange-400">
            <Weight className="w-4 h-4" /> Aktif Araç Yük &amp; Lastik Ayarı
          </span>
          <span className="text-xs font-black tabular-nums">
            {activeVehicle.cargoTons} / {activeVehicle.maxPayloadTons} Ton
          </span>
        </div>

        <input
          type="range"
          min="0"
          max={activeVehicle.maxPayloadTons}
          step={activeVehicle.maxPayloadTons > 5 ? '0.5' : '0.1'}
          value={activeVehicle.cargoTons}
          onChange={(e) => onUpdateActiveVehicle({ cargoTons: Number(e.target.value) })}
          className="w-full accent-orange-500"
        />

        <div className="grid grid-cols-3 gap-2 text-[11px]">
          <div className={`p-2 rounded-xl border ${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
            <div className="text-[10px] opacity-65 flex items-center gap-1">
              <Fuel className="w-3 h-3 text-emerald-400" /> Yüklü Yakıt
            </div>
            <div className="font-black text-emerald-400 tabular-nums mt-0.5">
              {calculationResult.fuelCost.toLocaleString('tr-TR')} ₺
            </div>
            {calculationResult.cargoFuelExtraCost > 0 && (
              <div className="text-[9px] text-orange-400">+{calculationResult.cargoFuelExtraCost.toLocaleString('tr-TR')} ₺ yük</div>
            )}
          </div>

          <div className={`p-2 rounded-xl border ${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
            <div className="text-[10px] opacity-65 flex items-center gap-1">
              <Disc className="w-3 h-3 text-amber-400" /> {activeOwnership.tireCount} Lastik
            </div>
            <div className="font-black text-amber-400 tabular-nums mt-0.5">
              {calculationResult.routeTireCost.toLocaleString('tr-TR')} ₺
            </div>
            <div className="text-[9px] opacity-65">{activeOwnership.tirePerKm} ₺/km</div>
          </div>

          <div className={`p-2 rounded-xl border ${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
            <div className="text-[10px] opacity-65">Ton Başı</div>
            <div className="font-black text-sky-400 tabular-nums mt-0.5">
              {activeVehicle.cargoTons > 0
                ? `${Math.round((calculationResult.options[0]?.totalCost || 0) / activeVehicle.cargoTons).toLocaleString('tr-TR')} ₺`
                : '—'}
            </div>
            <div className="text-[9px] opacity-65">₺ / ton</div>
          </div>
        </div>
      </div>
    </div>
  );
}
