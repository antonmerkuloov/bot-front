import { useEffect, useState, useMemo } from 'react';
import api from '../api';
import { ICONS } from '../icons';

export default function MagazineModal({ isOpen, onClose, target, items, allItems, charId, onApplied }) {
    const [slots, setSlots] = useState([]);
    const [ammoPool, setAmmoPool] = useState({});
    const [selectedAmmoId, setSelectedAmmoId] = useState('');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [recoveryTypeId, setRecoveryTypeId] = useState('');

    const isWeapon = !!target?.isWeapon;
    const isInternal = isWeapon && target?.isInternalMagazine;
    const isRemovable = isWeapon && !target?.isInternalMagazine;

    const charItem = target?.charItem;
    const initialTypeId = charItem?.loaded_ammo_id || null;
    const initialCount = charItem?.current_ammo || 0;
    const initialName = charItem?.loaded_ammo?.name || null;
    const initialShort = charItem?.loaded_ammo?.short_name || initialName;
    const needRecovery = initialCount > 0 && !initialTypeId;

    const hasCaliber = target?.caliberId !== null && target?.caliberId !== undefined;

    const ammoInInventory = useMemo(() => {
        if (isInternal) return [];
        return items.filter(ci =>
            ci.items?.consumable_type === 'ammo' &&
            (!hasCaliber || String(ci.items?.caliber_id) === String(target.caliberId)) &&
            (ci.quantity || 0) > 0
        );
    }, [items, target, isInternal, hasCaliber]);

    const ammoPoolFromInventory = useMemo(() => {
        const pool = {};
        ammoInInventory.forEach(ci => { pool[ci.item_id] = (pool[ci.item_id] || 0) + (ci.quantity || 0); });
        return pool;
    }, [ammoInInventory]);

    const ammoTypes = useMemo(() => {
        const map = new Map();
        const catalog = (allItems || []).filter(i =>
            i.consumable_type === 'ammo' &&
            (!hasCaliber || String(i.caliber_id) === String(target?.caliberId))
        );
        catalog.forEach(i => {
            map.set(i.id, {
                id: i.id,
                name: i.name,
                shortName: i.short_name || i.name,
                available: isInternal ? Infinity : (ammoPoolFromInventory[i.id] || 0),
            });
        });
        return Array.from(map.values());
    }, [allItems, target, isInternal, ammoPoolFromInventory, hasCaliber]);

    const catalogAmmo = useMemo(() => {
        if (!allItems) return [];
        return allItems.filter(i =>
            i.consumable_type === 'ammo' &&
            (!hasCaliber || String(i.caliber_id) === String(target?.caliberId))
        );
    }, [allItems, target, hasCaliber]);

    useEffect(() => {
        if (!isOpen || !target) return;
        setError('');
        if (needRecovery) { setRecoveryTypeId(''); return; }
        const cap = target.capacity || 0;
        const arr = Array(cap).fill(null);
        for (let i = 0; i < Math.min(initialCount, cap); i++) {
            arr[i] = { ammoId: initialTypeId, name: initialName || 'Патрон', shortName: initialShort || 'Патрон' };
        }
        setSlots(arr);
        setAmmoPool(ammoPoolFromInventory);
        setSelectedAmmoId(ammoTypes[0]?.id?.toString() || '');
        // eslint-disable-next-line
    }, [isOpen, target, needRecovery]);

    if (!isOpen || !target) return null;

    const capacity = target.capacity || 0;
    const selectedAmmo = ammoTypes.find(t => String(t.id) === selectedAmmoId);
    const filledCount = slots.filter(s => s !== null).length;
    const emptyCount = capacity - filledCount;

    // ===== Восстановление типа =====
    if (needRecovery) {
        const applyRecovery = async () => {
            if (!recoveryTypeId) { setError('Выберите тип патронов'); return; }
            setSaving(true); setError('');
            try {
                await api.put(`/characters/${charId}/items/${charItem.id}`, {
                    loaded_ammo_id: Number(recoveryTypeId),
                    current_ammo: initialCount,
                    durability_current: charItem.durability_current,
                    quantity: charItem.quantity,
                });
                onApplied?.(); onClose();
            } catch (err) {
                setError(err.response?.data?.error || 'Ошибка сохранения');
            } finally { setSaving(false); }
        };

        return (
            <div className="mag-modal-backdrop">
                <div className="mag-modal">
                    <div className="mag-modal-header">
                        <div>
                            <h2>{target.name}</h2>
                            <span className="mag-modal-sub">Восстановление типа • {initialCount}/{capacity}</span>
                        </div>
                        <button className="modal-close" onClick={onClose}>✖</button>
                    </div>
                    <div className="mag-modal-body">
                        <div className="mag-recovery-info">
                            <div className="mag-recovery-row"><span>Вместимость</span><strong>{capacity}</strong></div>
                            <div className="mag-recovery-row"><span>Заряжено</span><strong>{initialCount}</strong></div>
                            <div className="mag-recovery-row"><span>Калибр</span><strong>{target.caliberName || `ID ${target.caliberId ?? '—'}`}</strong></div>
                        </div>
                        {!hasCaliber && (
                            <div className="mag-recovery-warning">
                                ⚠️ Калибр не определён — показаны все патроны из каталога.
                            </div>
                        )}
                        <div className="mag-recovery-warning">
                            ⚠️ Тип заряженных патронов не записан. Укажите тип — количество сохранится.
                        </div>
                        <div className="form-row">
                            <label>Тип патронов</label>
                            <select value={recoveryTypeId} onChange={(e) => setRecoveryTypeId(e.target.value)}>
                                <option value="">-- Выберите тип --</option>
                                {catalogAmmo.map(a => (
                                    <option key={a.id} value={a.id}>{a.name}{a.short_name ? ` (${a.short_name})` : ''}</option>
                                ))}
                            </select>
                            {catalogAmmo.length === 0 && <small style={{ color: '#f28b82' }}>В каталоге нет патронов этого калибра.</small>}
                        </div>
                        {error && <p className="error-msg">{error}</p>}
                        <div className="mag-modal-footer">
                            <button className="btn-secondary" onClick={onClose} disabled={saving}>Отмена</button>
                            <button className="btn-success" onClick={applyRecovery} disabled={saving || !recoveryTypeId}>
                                {saving ? 'Сохранение...' : 'Применить'}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    // ===== Обычный режим =====
    const handleRowClick = (idx) => {
        if (slots[idx] === null) {
            if (!selectedAmmo) { setError('Выберите тип патрона'); return; }
            if (!isInternal && (ammoPool[selectedAmmo.id] || 0) <= 0) {
                setError(`Нет свободных патронов «${selectedAmmo.name}» в инвентаре`); return;
            }
            const next = [...slots];
            next[idx] = { ammoId: selectedAmmo.id, name: selectedAmmo.name, shortName: selectedAmmo.shortName };
            setSlots(next);
            if (!isInternal) setAmmoPool(prev => ({ ...prev, [selectedAmmo.id]: prev[selectedAmmo.id] - 1 }));
            setError('');
        } else {
            const s = slots[idx];
            const next = [...slots]; next[idx] = null;
            setSlots(next);
            if (!isInternal) setAmmoPool(prev => ({ ...prev, [s.ammoId]: (prev[s.ammoId] || 0) + 1 }));
            setError('');
        }
    };

    const handleLoadAll = () => {
        if (!selectedAmmo) { setError('Выберите тип патрона'); return; }
        let avail = isInternal ? Infinity : (ammoPool[selectedAmmo.id] || 0);
        if (!isInternal && avail <= 0) { setError('Нет свободных патронов в инвентаре'); return; }
        const next = [...slots]; let added = 0;
        for (let i = 0; i < next.length && avail > 0; i++) {
            if (next[i] === null) {
                next[i] = { ammoId: selectedAmmo.id, name: selectedAmmo.name, shortName: selectedAmmo.shortName };
                if (avail !== Infinity) avail--; added++;
            }
        }
        setSlots(next);
        if (!isInternal) setAmmoPool(prev => ({ ...prev, [selectedAmmo.id]: avail }));
        setError(added === 0 ? 'Магазин уже полон' : '');
    };

    const handleUnloadAll = () => {
        const next = Array(capacity).fill(null);
        const pool = { ...ammoPool };
        slots.forEach(s => { if (s && !isInternal) pool[s.ammoId] = (pool[s.ammoId] || 0) + 1; });
        setSlots(next);
        if (!isInternal) setAmmoPool(pool);
        setError('');
    };

    const handleApply = async () => {
        const counts = {};
        slots.forEach(s => { if (s) counts[s.ammoId] = (counts[s.ammoId] || 0) + 1; });
        const finalKeys = Object.keys(counts);
        if (finalKeys.length > 1) { setError('Магазин может хранить только один тип патронов.'); return; }
        const finalTypeId = finalKeys.length === 1 ? Number(finalKeys[0]) : null;
        const finalCount = finalTypeId ? counts[finalTypeId] : 0;

        if (finalTypeId === initialTypeId && finalCount === initialCount) { onClose(); return; }
        if (initialCount > 0 && !initialTypeId) { setError('В магазине есть патроны, но тип не определён.'); return; }

        setSaving(true); setError('');
        try {
            if (initialCount > 0 && initialTypeId) {
                await api.post(`/characters/${charId}/items`, { item_id: initialTypeId, slot: 'storage', quantity: initialCount });
            }
            if (!isInternal && finalCount > 0 && finalTypeId) {
                const ci = items.find(i =>
                    i.item_id === finalTypeId && i.slot === 'storage' && i.quick_slot === null && (i.quantity || 0) >= finalCount
                );
                if (!ci) throw new Error('В хранилище недостаточно патронов выбранного типа.');
                if (ci.quantity === finalCount) {
                    await api.delete(`/characters/${charId}/items/${ci.id}`);
                } else {
                    await api.put(`/characters/${charId}/items/${ci.id}`, {
                        quantity: ci.quantity - finalCount, current_ammo: ci.current_ammo, durability_current: ci.durability_current,
                    });
                }
            }
            await api.put(`/characters/${charId}/items/${target.charItem.id}`, {
                current_ammo: finalCount, loaded_ammo_id: finalTypeId,
                durability_current: target.charItem.durability_current, quantity: target.charItem.quantity,
            });
            onApplied?.(); onClose();
        } catch (err) {
            setError(err.response?.data?.error || err.message || 'Ошибка применения');
        } finally { setSaving(false); }
    };

    return (
        <div className="mag-modal-backdrop">
            <div className="mag-modal">
                <div className="mag-modal-header">
                    <div>
                        <h2>{target.name}</h2>
                        <span className="mag-modal-sub">
                            {isInternal ? 'Встроенный магазин' : isRemovable ? 'Съёмный магазин' : 'Магазин'} • {filledCount}/{capacity}
                        </span>
                    </div>
                    <button className="modal-close" onClick={onClose}>✖</button>
                </div>
                <div className="mag-modal-body">
                    {!hasCaliber && (
                        <div className="mag-recovery-warning" style={{ marginBottom: '10px' }}>
                            ⚠️ Калибр не определён — показаны все патроны из каталога.
                        </div>
                    )}
                    <div className="mag-controls">
                        <div className="form-row">
                            <label>Тип патронов</label>
                            <select value={selectedAmmoId} onChange={(e) => setSelectedAmmoId(e.target.value)}>
                                <option value="">-- Выберите --</option>
                                {ammoTypes.map(t => (
                                    <option key={t.id} value={t.id}>
                                        {t.name}{t.shortName && t.shortName !== t.name ? ` (${t.shortName})` : ''}
                                        {!isInternal ? ` — доступно: ${t.available}` : ''}
                                    </option>
                                ))}
                            </select>
                            {ammoTypes.length === 0 && (
                                <small style={{ color: '#f28b82' }}>
                                    В каталоге нет патронов для этого калибра. Создайте их в «Предметах».
                                </small>
                            )}
                        </div>
                        <div className="mag-buttons">
                            <button className="btn-primary" onClick={handleLoadAll} disabled={!selectedAmmo || emptyCount === 0}>⚡ Зарядить всё</button>
                            <button className="btn-secondary" onClick={handleUnloadAll} disabled={filledCount === 0}>🔄 Разрядить всё</button>
                        </div>
                    </div>
                    <div className="mag-slots">
                        {slots.map((s, idx) => (
                            <button key={idx} className={`mag-slot ${s ? 'filled' : 'empty'}`} onClick={() => handleRowClick(idx)} type="button">
                                <span className="mag-slot-num">{idx + 1}</span>
                                {s ? (
                                    <>
                                        <span className="mag-slot-icon" dangerouslySetInnerHTML={{ __html: ICONS.ammo }} />
                                        <span className="mag-slot-name">{s.shortName}</span>
                                    </>
                                ) : <span className="mag-slot-empty-text">пусто</span>}
                            </button>
                        ))}
                    </div>
                    {error && <p className="error-msg" style={{ marginTop: '12px' }}>{error}</p>}
                    <div className="mag-modal-footer">
                        <button className="btn-secondary" onClick={onClose} disabled={saving}>Отмена</button>
                        <button className="btn-success" onClick={handleApply} disabled={saving}>{saving ? 'Применение...' : 'Применить'}</button>
                    </div>
                </div>
            </div>
        </div>
    );
}