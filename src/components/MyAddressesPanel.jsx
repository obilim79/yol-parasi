import React, { useState } from 'react';
import {
  Home,
  Briefcase,
  Star,
  MapPin,
  Plus,
  Pencil,
  Trash2,
  Check,
  X,
  Navigation,
  Bookmark,
  GraduationCap,
  HeartPulse,
  ShoppingBag,
  Coffee,
  ArrowRight
} from 'lucide-react';
import PlaceInput from './PlaceInput';
import { formatStreetPointLabel } from '../data/streetCatalog';

const ADDRESS_TYPES = [
  { id: 'home', label: 'Ev', icon: Home, color: 'text-emerald-400 bg-emerald-500/15' },
  { id: 'work', label: 'İş', icon: Briefcase, color: 'text-sky-400 bg-sky-500/15' },
  { id: 'star', label: 'Favori', icon: Star, color: 'text-amber-400 bg-amber-500/15' },
  { id: 'graduation', label: 'Okul', icon: GraduationCap, color: 'text-cyan-400 bg-cyan-500/15' },
  { id: 'hospital', label: 'Hastane', icon: HeartPulse, color: 'text-rose-400 bg-rose-500/15' },
  { id: 'shopping', label: 'AVM', icon: ShoppingBag, color: 'text-purple-400 bg-purple-500/15' },
  { id: 'coffee', label: 'Sosyal', icon: Coffee, color: 'text-orange-400 bg-orange-500/15' }
];

function AddressGlyph({ type, className = 'w-4 h-4' }) {
  const found = ADDRESS_TYPES.find((t) => t.id === type) || ADDRESS_TYPES[2];
  const Icon = found.icon;
  return <Icon className={className} />;
}

function getAddressTone(type) {
  const found = ADDRESS_TYPES.find((t) => t.id === type) || ADDRESS_TYPES[2];
  return found.color;
}

export default function MyAddressesPanel({
  addresses,
  fromPoint,
  toPoint,
  darkMode = true,
  onSaveAddress,
  onUpdateAddress,
  onDeleteAddress,
  onToggleFavorite,
  onUseAsOrigin,
  onUseAsDestination,
  onLaunchPairRoute,
  onAddPairToReadyRoutes
}) {
  const [filterMode, setFilterMode] = useState('all'); // 'all' | 'favorites'
  const [addingNew, setAddingNew] = useState(false);
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState('star');
  const [newIsFav, setNewIsFav] = useState(true);
  const [newPoint, setNewPoint] = useState(toPoint || fromPoint);

  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');
  const [editType, setEditType] = useState('star');
  const [editPoint, setEditPoint] = useState(null);

  const homeAddr = addresses.find((a) => a.id === 'addr_home');
  const workAddr = addresses.find((a) => a.id === 'addr_work');
  const otherAddresses = addresses.filter((a) => a.id !== 'addr_home' && a.id !== 'addr_work');
  const displayedOthers =
    filterMode === 'favorites' ? otherAddresses.filter((a) => a.isFavorite) : otherAddresses;

  const cardBg = darkMode
    ? 'bg-slate-950/80 border-slate-800 text-slate-100'
    : 'bg-white border-slate-200 text-slate-900';

  const startEdit = (addr) => {
    setEditingId(addr.id);
    setEditName(addr.name);
    setEditType(addr.type || 'star');
    setEditPoint({ ...addr.point });
  };

  const commitEdit = () => {
    if (!editingId || !editPoint) return;
    onUpdateAddress(editingId, {
      name: editName.trim() || 'Kayıtlı Adres',
      type: editType,
      point: editPoint
    });
    setEditingId(null);
    setEditPoint(null);
  };

  const handleAddSubmit = (e) => {
    e.preventDefault();
    if (!newPoint) return;
    const cleanName =
      newName.trim() || newPoint.street || newPoint.neighborhood || `${newPoint.district} Adresim`;
    onSaveAddress({
      id: `addr_${Date.now()}`,
      name: cleanName,
      type: newType,
      isFavorite: newIsFav,
      isPinned: false,
      point: { ...newPoint },
      createdAt: new Date().toISOString()
    });
    setNewName('');
    setNewType('star');
    setNewIsFav(true);
    setAddingNew(false);
  };

  const renderPinnedCard = (addr, defaultTitle, defaultType) => {
    if (!addr) return null;
    const isEditing = editingId === addr.id;

    return (
      <div
        key={addr.id}
        className={`p-3 rounded-2xl border space-y-2 ${cardBg}`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${getAddressTone(defaultType)}`}>
              <AddressGlyph type={defaultType} className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="text-xs font-black flex items-center gap-1.5">
                <span>{addr.name || defaultTitle}</span>
                <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 font-black">
                  Sabit
                </span>
              </div>
              <div className="text-[10px] opacity-70 truncate mt-0.5">
                {formatStreetPointLabel(addr.point)}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => (isEditing ? setEditingId(null) : startEdit(addr))}
            className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 shrink-0"
            title="Adresi Düzenle"
          >
            {isEditing ? <X className="w-3.5 h-3.5" /> : <Pencil className="w-3.5 h-3.5" />}
          </button>
        </div>

        {isEditing ? (
          <div className="space-y-2 pt-1 border-t border-slate-800">
            <PlaceInput
              side={defaultType === 'home' ? 'from' : 'to'}
              point={editPoint}
              valueLabel={formatStreetPointLabel(editPoint)}
              placeholder={`${defaultTitle} sokak, cadde, mahalle ara...`}
              darkMode={darkMode}
              onSelectPlace={(loc) => setEditPoint(loc)}
            />
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setEditPoint({ ...fromPoint })}
                className="flex-1 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-[10px] font-bold text-slate-300 hover:text-white"
              >
                Mevcut Kalkıştan Al
              </button>
              <button
                type="button"
                onClick={() => setEditPoint({ ...toPoint })}
                className="flex-1 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-[10px] font-bold text-slate-300 hover:text-white"
              >
                Mevcut Varıştan Al
              </button>
            </div>
            <button
              type="button"
              onClick={commitEdit}
              className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center justify-center gap-1.5"
            >
              <Check className="w-3.5 h-3.5" /> {defaultTitle} Güncelle (Ev→İş Otomatik Güncellenir)
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => onUseAsOrigin(addr)}
              className="py-1.5 px-2 rounded-xl bg-emerald-600/15 hover:bg-emerald-600 text-emerald-400 hover:text-white border border-emerald-500/30 text-[10px] font-black transition"
            >
              Kalkış (A) Yap
            </button>
            <button
              type="button"
              onClick={() => onUseAsDestination(addr)}
              className="py-1.5 px-2 rounded-xl bg-rose-600/15 hover:bg-rose-600 text-rose-400 hover:text-white border border-rose-500/30 text-[10px] font-black transition"
            >
              Varış (B) Yap
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-3">
      {/* ÜST BAŞLIK + YENİ ADRES EKLE */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-black flex items-center gap-1.5">
            <MapPin className="w-4 h-4 text-emerald-400" />
            <span>Adreslerim &amp; Favoriler</span>
          </h2>
          <p className="text-[10px] opacity-65">
            Ev, İş ve favori adresleriniz Hazır Rotalar ile otomatik senkronize olur
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setAddingNew((v) => !v);
            setNewPoint({ ...toPoint });
          }}
          className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black flex items-center gap-1 shrink-0"
        >
          {addingNew ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
          <span>{addingNew ? 'Vazgeç' : 'Yeni Adres'}</span>
        </button>
      </div>

      {/* EV ↔ İŞ HIZLI ROTA KISAYOLLARI */}
      {homeAddr && workAddr && (
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onLaunchPairRoute(homeAddr, workAddr, 'Ev → İş')}
            className="p-2.5 rounded-2xl bg-emerald-600/15 hover:bg-emerald-600/25 border border-emerald-500/40 text-left transition"
          >
            <div className="text-[11px] font-black text-emerald-400 flex items-center gap-1">
              <Navigation className="w-3.5 h-3.5" /> Ev → İş Başlat
            </div>
            <div className="text-[9px] opacity-75 truncate mt-0.5">
              {homeAddr.point.street || homeAddr.point.neighborhood} → {workAddr.point.street || workAddr.point.neighborhood}
            </div>
          </button>

          <button
            type="button"
            onClick={() => onLaunchPairRoute(workAddr, homeAddr, 'İş → Ev')}
            className="p-2.5 rounded-2xl bg-sky-600/15 hover:bg-sky-600/25 border border-sky-500/40 text-left transition"
          >
            <div className="text-[11px] font-black text-sky-400 flex items-center gap-1">
              <Navigation className="w-3.5 h-3.5" /> İş → Ev Başlat
            </div>
            <div className="text-[9px] opacity-75 truncate mt-0.5">
              {workAddr.point.street || workAddr.point.neighborhood} → {homeAddr.point.street || homeAddr.point.neighborhood}
            </div>
          </button>
        </div>
      )}

      {/* YENİ ADRES KAYDETME FORMU */}
      {addingNew && (
        <form
          onSubmit={handleAddSubmit}
          className={`p-3 rounded-2xl border space-y-2.5 ${cardBg}`}
        >
          <div className="text-[11px] font-black text-emerald-400">Yeni Adres Kaydet</div>

          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Adres adı (örn: Spor Salonu, Annemler, Ofis 2...)"
            className={`w-full px-3 py-2 rounded-xl border text-xs font-bold outline-none ${
              darkMode
                ? 'bg-slate-900 border-slate-700 text-white placeholder:text-slate-500'
                : 'bg-slate-50 border-slate-300 text-slate-900'
            }`}
          />

          <PlaceInput
            side="to"
            point={newPoint}
            valueLabel={formatStreetPointLabel(newPoint)}
            placeholder="Sokak, cadde, mahalle ara veya GPS seç..."
            darkMode={darkMode}
            onSelectPlace={(loc) => setNewPoint(loc)}
          />

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setNewPoint({ ...fromPoint })}
              className="flex-1 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-[10px] font-bold text-slate-300 hover:text-white"
            >
              Mevcut Kalkışı Al
            </button>
            <button
              type="button"
              onClick={() => setNewPoint({ ...toPoint })}
              className="flex-1 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-[10px] font-bold text-slate-300 hover:text-white"
            >
              Mevcut Varışı Al
            </button>
          </div>

          <div className="flex items-center gap-1 flex-wrap">
            {ADDRESS_TYPES.filter((t) => t.id !== 'home' && t.id !== 'work').map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setNewType(t.id)}
                  className={`px-2 py-1 rounded-lg border text-[10px] font-extrabold flex items-center gap-1 transition ${
                    newType === t.id
                      ? 'bg-emerald-600 border-emerald-500 text-white'
                      : 'bg-slate-900 border-slate-800 text-slate-300'
                  }`}
                >
                  <Icon className="w-3 h-3" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          <label className="flex items-center gap-2 text-[11px] font-bold cursor-pointer select-none">
            <input
              type="checkbox"
              checked={newIsFav}
              onChange={(e) => setNewIsFav(e.target.checked)}
              className="accent-amber-400 w-3.5 h-3.5"
            />
            <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
            <span>Favori Adres (Hazır Rotalarda görünsün)</span>
          </label>

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center justify-center gap-1.5"
          >
            <Check className="w-4 h-4" /> Adresi Kaydet
          </button>
        </form>
      )}

      {/* SABİT EV & İŞ ADRESLERİM */}
      <div className="space-y-2">
        {renderPinnedCard(homeAddr, 'Ev Adresim', 'home')}
        {renderPinnedCard(workAddr, 'İş Adresim', 'work')}
      </div>

      {/* KAYITLI & FAVORİ DİĞER ADRESLER */}
      <div className="space-y-2 pt-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-black uppercase tracking-wider opacity-75">
            Kayıtlı &amp; Favori Adresler ({otherAddresses.length})
          </span>
          <div className="flex items-center gap-1">
            {[
              { id: 'all', label: 'Tümü' },
              { id: 'favorites', label: 'Favoriler ⭐' }
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilterMode(f.id)}
                className={`px-2 py-1 rounded-lg text-[10px] font-extrabold border transition ${
                  filterMode === f.id
                    ? 'bg-amber-500 border-amber-400 text-slate-950'
                    : 'bg-slate-900 border-slate-800 text-slate-300'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {displayedOthers.length === 0 ? (
          <div className={`p-4 rounded-2xl border text-center text-[11px] opacity-70 ${cardBg}`}>
            Henüz ek adres kaydedilmedi. Yukarıdaki <b>+ Yeni Adres</b> butonuyla favori adreslerinizi ekleyebilirsiniz.
          </div>
        ) : (
          displayedOthers.map((addr) => {
            const isEditing = editingId === addr.id;
            return (
              <div key={addr.id} className={`p-3 rounded-2xl border space-y-2 ${cardBg}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${getAddressTone(addr.type)}`}>
                      <AddressGlyph type={addr.type} className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-black truncate">{addr.name}</div>
                      <div className="text-[10px] opacity-70 truncate">
                        {formatStreetPointLabel(addr.point)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(addr.id)}
                      title={addr.isFavorite ? 'Favoriden Çıkar' : 'Favorilere Ekle'}
                      className={`p-1.5 rounded-lg border transition ${
                        addr.isFavorite
                          ? 'bg-amber-500/20 border-amber-500/40 text-amber-400'
                          : 'bg-slate-900 border-slate-800 text-slate-500'
                      }`}
                    >
                      <Star className={`w-3.5 h-3.5 ${addr.isFavorite ? 'fill-amber-400' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={() => (isEditing ? setEditingId(null) : startEdit(addr))}
                      className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-300"
                      title="Düzenle"
                    >
                      {isEditing ? <X className="w-3.5 h-3.5" /> : <Pencil className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteAddress(addr.id)}
                      className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 text-rose-400 hover:bg-rose-600 hover:text-white"
                      title="Sil"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {isEditing ? (
                  <div className="space-y-2 pt-1 border-t border-slate-800">
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs font-bold text-white outline-none"
                    />
                    <PlaceInput
                      side="to"
                      point={editPoint}
                      valueLabel={formatStreetPointLabel(editPoint)}
                      darkMode={darkMode}
                      onSelectPlace={(loc) => setEditPoint(loc)}
                    />
                    <button
                      type="button"
                      onClick={commitEdit}
                      className="w-full py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-black flex items-center justify-center gap-1"
                    >
                      <Check className="w-3.5 h-3.5" /> Kaydet
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => onUseAsOrigin(addr)}
                      className="py-1.5 px-2 rounded-xl bg-emerald-600/15 hover:bg-emerald-600 text-emerald-400 hover:text-white border border-emerald-500/30 text-[10px] font-black transition"
                    >
                      Kalkış Yap
                    </button>
                    <button
                      type="button"
                      onClick={() => onUseAsDestination(addr)}
                      className="py-1.5 px-2 rounded-xl bg-rose-600/15 hover:bg-rose-600 text-rose-400 hover:text-white border border-rose-500/30 text-[10px] font-black transition"
                    >
                      Varış Yap
                    </button>
                    {homeAddr && (
                      <button
                        type="button"
                        onClick={() => onAddPairToReadyRoutes(homeAddr, addr)}
                        title="Ev Adresim → Bu Adres olarak Hazır Rotalara ekle"
                        className="py-1.5 px-2 rounded-xl bg-sky-600/15 hover:bg-sky-600 text-sky-400 hover:text-white border border-sky-500/30 text-[10px] font-black flex items-center justify-center gap-1 transition"
                      >
                        <Bookmark className="w-3 h-3" /> Rotaya Ekle
                      </button>
                    )}
                  </div>
                )}

                {!isEditing && homeAddr && (
                  <button
                    type="button"
                    onClick={() => onLaunchPairRoute(homeAddr, addr, `Ev → ${addr.name}`)}
                    className="w-full py-1.5 px-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[10px] font-extrabold text-slate-200 flex items-center justify-between"
                  >
                    <span>Ev&apos;den {addr.name} adresine rota aç</span>
                    <ArrowRight className="w-3 h-3 text-emerald-400" />
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
