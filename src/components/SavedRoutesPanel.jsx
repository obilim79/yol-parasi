import React, { useState } from 'react';
import {
  Home,
  Briefcase,
  ArrowLeftRight,
  GraduationCap,
  ShoppingBag,
  Plane,
  Sun,
  HeartPulse,
  Truck,
  Bus,
  Coffee,
  Star,
  Plus,
  Trash2,
  Pencil,
  Check,
  X,
  Navigation
} from 'lucide-react';
import { MAX_SAVED_ROUTES, ROUTE_ICONS } from '../utils/storage';

export function RouteIconGlyph({ iconId, className = 'w-4 h-4' }) {
  switch (iconId) {
    case 'home':
      return <Home className={className} />;
    case 'briefcase':
      return <Briefcase className={className} />;
    case 'home_work':
      return <ArrowLeftRight className={className} />;
    case 'graduation':
      return <GraduationCap className={className} />;
    case 'shopping':
      return <ShoppingBag className={className} />;
    case 'plane':
      return <Plane className={className} />;
    case 'sun':
      return <Sun className={className} />;
    case 'hospital':
      return <HeartPulse className={className} />;
    case 'truck':
      return <Truck className={className} />;
    case 'bus':
      return <Bus className={className} />;
    case 'coffee':
      return <Coffee className={className} />;
    default:
      return <Star className={className} />;
  }
}

export function getRouteIconBadgeClass(iconId) {
  const found = ROUTE_ICONS.find((i) => i.id === iconId);
  const c = found?.color || 'emerald';
  if (c === 'sky') return 'bg-sky-500/15 text-sky-400';
  if (c === 'teal') return 'bg-teal-500/15 text-teal-400';
  if (c === 'amber') return 'bg-amber-500/15 text-amber-400';
  if (c === 'rose') return 'bg-rose-500/15 text-rose-400';
  if (c === 'orange') return 'bg-orange-500/15 text-orange-400';
  if (c === 'yellow') return 'bg-yellow-500/15 text-yellow-400';
  return 'bg-emerald-500/15 text-emerald-400';
}

const QUICK_NAME_PRESETS = [
  { name: 'Ev → İş', icon: 'home_work' },
  { name: 'İş → Ev', icon: 'home' },
  { name: 'Okul', icon: 'graduation' },
  { name: 'Havalimanı', icon: 'plane' },
  { name: 'Lojistik Hattı', icon: 'truck' }
];

export default function SavedRoutesPanel({
  routes,
  savedAddresses = [],
  fromPoint,
  toPoint,
  activeModeId,
  darkMode,
  onSaveRoute,
  onLoadRoute,
  onLoadRouteReversed,
  onUpdateRoute,
  onDeleteRoute
}) {
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('home_work');
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');
  const [editIcon, setEditIcon] = useState('star');
  const [notice, setNotice] = useState('');
  const [quickFromAddrId, setQuickFromAddrId] = useState(savedAddresses[0]?.id || 'addr_home');
  const [quickToAddrId, setQuickToAddrId] = useState(savedAddresses[1]?.id || 'addr_work');

  const isFull = routes.length >= MAX_SAVED_ROUTES;

  const handleSaveFromAddresses = () => {
    if (isFull) {
      setNotice(`En fazla ${MAX_SAVED_ROUTES} güzergâh kaydedebilirsiniz. Yeni eklemek için birini silin.`);
      return;
    }
    const aFrom = savedAddresses.find((a) => a.id === quickFromAddrId) || savedAddresses[0];
    const aTo = savedAddresses.find((a) => a.id === quickToAddrId) || savedAddresses[1];
    if (!aFrom || !aTo || aFrom.id === aTo.id) {
      setNotice('Lütfen farklı iki kayıtlı adres seçin.');
      return;
    }
    const cleanName = `${aFrom.name.replace(' Adresim', '')} → ${aTo.name.replace(' Adresim', '')}`;
    onSaveRoute({
      id: `rt_addr_${Date.now()}`,
      name: cleanName,
      icon: aFrom.type === 'home' && aTo.type === 'work' ? 'home_work' : 'star',
      from: { ...aFrom.point },
      to: { ...aTo.point },
      preferredMode: activeModeId,
      createdAt: new Date().toISOString()
    });
    setNotice(`"${cleanName}" Adreslerimden Hazır Rotalara eklendi!`);
  };

  const handleSave = (e) => {
    e.preventDefault();
    if (isFull) {
      setNotice(`En fazla ${MAX_SAVED_ROUTES} güzergâh kaydedebilirsiniz. Yeni eklemek için birini silin.`);
      return;
    }
    const cleanName = name.trim() || `${fromPoint.province} → ${toPoint.province}`;
    onSaveRoute({
      id: `rt_${Date.now()}`,
      name: cleanName,
      icon,
      from: { ...fromPoint },
      to: { ...toPoint },
      preferredMode: activeModeId,
      createdAt: new Date().toISOString()
    });
    setName('');
    setNotice(`"${cleanName}" kaydedildi (${routes.length + 1}/${MAX_SAVED_ROUTES}).`);
  };

  const startEdit = (rt) => {
    setEditingId(rt.id);
    setEditName(rt.name);
    setEditIcon(rt.icon || 'star');
  };

  const commitEdit = (id) => {
    onUpdateRoute(id, {
      name: editName.trim() || 'Kayıtlı Rota',
      icon: editIcon
    });
    setEditingId(null);
  };

  return (
    <div className="space-y-4">
      {/* Üst Başlık & 10 Adet Sınır Göstergesi */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-black">Kayıtlı Güzergâhlarım</h2>
          <p className="text-[11px] opacity-65">Ev ↔ İş ve sık kullandığınız 10 rotayı tek tıkla açın</p>
        </div>
        <span
          className={`px-2.5 py-1 rounded-full text-[11px] font-black tabular-nums ${
            isFull ? 'bg-amber-500/20 text-amber-400' : 'bg-emerald-500/15 text-emerald-400'
          }`}
        >
          {routes.length} / {MAX_SAVED_ROUTES}
        </span>
      </div>

      {/* Adreslerimden Tek Tıkla Hazır Rota Oluştur */}
      {savedAddresses.length >= 2 && (
        <div
          className={`p-3 rounded-2xl border space-y-2 ${
            darkMode ? 'bg-slate-950/75 border-slate-800' : 'bg-slate-50 border-slate-200'
          }`}
        >
          <div className="text-[11px] font-extrabold text-sky-400">
            Adreslerimden Hazır Rota Ekle
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <select
              value={quickFromAddrId}
              onChange={(e) => setQuickFromAddrId(e.target.value)}
              className={`px-2 py-1.5 rounded-xl border text-[11px] font-bold outline-none ${
                darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
              }`}
            >
              {savedAddresses.map((a) => (
                <option key={a.id} value={a.id} className="bg-slate-900 text-white">
                  A: {a.name}
                </option>
              ))}
            </select>
            <select
              value={quickToAddrId}
              onChange={(e) => setQuickToAddrId(e.target.value)}
              className={`px-2 py-1.5 rounded-xl border text-[11px] font-bold outline-none ${
                darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
              }`}
            >
              {savedAddresses.map((a) => (
                <option key={a.id} value={a.id} className="bg-slate-900 text-white">
                  B: {a.name}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={handleSaveFromAddresses}
            className="w-full py-1.5 rounded-xl bg-sky-600/20 hover:bg-sky-600 text-sky-300 hover:text-white border border-sky-500/35 text-[11px] font-black transition"
          >
            + Seçili Adreslerden Hazır Rota Oluştur
          </button>
        </div>
      )}

      {/* Mevcut Rotayı İsimlendir & Simgeyle Kaydet */}
      <form
        onSubmit={handleSave}
        className={`p-3.5 rounded-2xl border space-y-3 ${
          darkMode ? 'bg-slate-950/75 border-slate-800' : 'bg-slate-50 border-slate-200'
        }`}
      >
        <div className="text-[11px] font-extrabold opacity-80 flex items-center justify-between">
          <span>Mevcut Rotayı Kaydet</span>
          <span className="text-[10px] font-bold text-emerald-400 truncate max-w-[190px]">
            {fromPoint.province} → {toPoint.province}
          </span>
        </div>

        {/* Hızlı İsim Etiketleri */}
        <div className="flex flex-wrap gap-1.5">
          {QUICK_NAME_PRESETS.map((p) => (
            <button
              key={p.name}
              type="button"
              onClick={() => {
                setName(p.name);
                setIcon(p.icon);
              }}
              className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition flex items-center gap-1 ${
                darkMode
                  ? 'bg-slate-900 border-slate-800 hover:border-slate-600 text-slate-300'
                  : 'bg-white border-slate-200 hover:border-slate-400 text-slate-700'
              }`}
            >
              <RouteIconGlyph iconId={p.icon} className="w-3 h-3" />
              {p.name}
            </button>
          ))}
        </div>

        <input
          type="text"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (notice) setNotice('');
          }}
          maxLength={40}
          placeholder={`Güzergâh adı (örn. Ev → İş)`}
          className={`w-full px-3 py-2 rounded-xl text-xs font-semibold border outline-none ${
            darkMode
              ? 'bg-slate-900 border-slate-700 text-white focus:border-emerald-500'
              : 'bg-white border-slate-300 text-slate-900 focus:border-emerald-500'
          }`}
        />

        {/* Simge Seçici (12 Simge) */}
        <div>
          <div className="text-[10px] font-bold opacity-65 mb-1.5">Simge Seç</div>
          <div className="grid grid-cols-6 gap-1.5">
            {ROUTE_ICONS.map((ic) => {
              const active = icon === ic.id;
              return (
                <button
                  key={ic.id}
                  type="button"
                  onClick={() => setIcon(ic.id)}
                  title={ic.label}
                  className={`p-2 rounded-xl border flex flex-col items-center justify-center gap-0.5 transition ${
                    active
                      ? 'bg-emerald-600 border-emerald-500 text-white shadow-sm'
                      : darkMode
                      ? 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'
                      : 'bg-white border-slate-200 text-slate-700 hover:border-slate-400'
                  }`}
                >
                  <RouteIconGlyph iconId={ic.id} className="w-4 h-4" />
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="submit"
          disabled={isFull}
          className={`w-full py-2.5 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition ${
            isFull
              ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
              : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm'
          }`}
        >
          <Plus className="w-4 h-4" />
          {isFull ? `10 / 10 Dolu — Önce Bir Rota Silin` : 'Güzergâhı Kaydet'}
        </button>

        {notice && (
          <div className="text-[11px] font-bold text-emerald-400">{notice}</div>
        )}
      </form>

      {/* Kayıtlı Güzergâh Listesi */}
      <div className="space-y-2">
        {routes.length === 0 ? (
          <div className="text-center py-6 text-xs opacity-60">
            Henüz kayıtlı güzergâh yok. Yukarıdan Ev → İş rotanızı kaydedebilirsiniz.
          </div>
        ) : (
          routes.map((rt) => {
            const isEditing = editingId === rt.id;
            return (
              <div
                key={rt.id}
                className={`p-3 rounded-2xl border transition ${
                  darkMode
                    ? 'bg-slate-900/90 border-slate-800 hover:border-slate-700'
                    : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                {isEditing ? (
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      maxLength={40}
                      className={`w-full px-2.5 py-1.5 rounded-lg text-xs font-bold border outline-none ${
                        darkMode ? 'bg-slate-950 border-slate-700 text-white' : 'bg-slate-50 border-slate-300'
                      }`}
                    />
                    <div className="grid grid-cols-6 gap-1">
                      {ROUTE_ICONS.map((ic) => (
                        <button
                          key={ic.id}
                          type="button"
                          onClick={() => setEditIcon(ic.id)}
                          title={ic.label}
                          className={`p-1.5 rounded-lg border flex items-center justify-center ${
                            editIcon === ic.id
                              ? 'bg-emerald-600 border-emerald-500 text-white'
                              : darkMode
                              ? 'bg-slate-950 border-slate-800 text-slate-400'
                              : 'bg-slate-50 border-slate-200 text-slate-600'
                          }`}
                        >
                          <RouteIconGlyph iconId={ic.id} className="w-3.5 h-3.5" />
                        </button>
                      ))}
                    </div>
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 text-[11px] font-bold flex items-center gap-1"
                      >
                        <X className="w-3 h-3" /> İptal
                      </button>
                      <button
                        type="button"
                        onClick={() => commitEdit(rt.id)}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold flex items-center gap-1"
                      >
                        <Check className="w-3 h-3" /> Kaydet
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start gap-2.5">
                    <button
                      type="button"
                      onClick={() => onLoadRoute(rt)}
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${getRouteIconBadgeClass(
                        rt.icon
                      )}`}
                      title="Bu rotayı haritada aç"
                    >
                      <RouteIconGlyph iconId={rt.icon} className="w-4 h-4" />
                    </button>

                    <div
                      className="flex-1 min-w-0 cursor-pointer"
                      onClick={() => onLoadRoute(rt)}
                    >
                      <div className="text-xs font-black truncate">{rt.name}</div>
                      <div className="text-[10px] opacity-65 truncate mt-0.5">
                        {rt.from.district}, {rt.from.province} → {rt.to.district}, {rt.to.province}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onLoadRoute(rt)}
                        title="Rotayı Yükle"
                        className="p-1.5 rounded-lg bg-emerald-600/15 hover:bg-emerald-600 text-emerald-400 hover:text-white transition"
                      >
                        <Navigation className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onLoadRouteReversed(rt)}
                        title="Ters Yönde Yükle (Dönüş)"
                        className={`p-1.5 rounded-lg transition ${
                          darkMode ? 'bg-slate-800 hover:bg-slate-700 text-slate-300' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                        }`}
                      >
                        <ArrowLeftRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => startEdit(rt)}
                        title="Ad / Simge Düzenle"
                        className={`p-1.5 rounded-lg transition ${
                          darkMode ? 'bg-slate-800 hover:bg-slate-700 text-slate-300' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                        }`}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteRoute(rt.id)}
                        title="Sil"
                        className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-600 text-rose-400 hover:text-white transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
