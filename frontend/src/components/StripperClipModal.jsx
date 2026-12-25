import { useEffect, useState, useMemo } from 'react';
import api from '../api';

export default function StripperClipModal({ isOpen, onClose, charItem, allItems, onApplied }) {
    const [selectedTypeId, setSelectedTypeId] = useState('');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    const itemDef = useMemo(() => {
        if (!charItem || !allItems) return null;
        return allItems.find(i => i.id === charItem.item_id) || null;
    }, [charItem, allItems]);

    const caliberId = itemDef?.caliber_id ?? null;

    const ammoTypes = useMemo(() => {
        if (!allItems) return [];
        return allItems.filter(i =>
            i.consumable_type === 'ammo' &&
            (caliberId === null || String(i.caliber_id) === String(caliberId))
        );
    }, [allItems, caliberId]);

    useEffect(() => {
        if (!isOpen || !itemDef) return;
        setSelectedTypeId(itemDef.ammo_type_id ? String(itemDef.ammo_type_id) : '');
        setError('');
    }, [isOpen, itemDef]);

    if (!isOpen || !charItem || !itemDef) return null;

    const currentType = itemDef.ammo_type_id
        ? ammoTypes.find(t => t.id === itemDef.ammo_type_id)
        : null;

    const handleApply = async () => {
        setSaving(true); setError('');
        try {
            // Отправляем только ammo_type_id — чтобы не тащить вложенные джойны (calibers и т.п.)
            await api.put(`/items/${itemDef.id}`, {
                ammo_type_id: selectedTypeId ? Number(selectedTypeId) : null,
            });
            onApplied?.();
            onClose();
        } catch (err) {
            setError(err.response?.data?.error || 'Ошибка сохранения');
        } finally { setSaving(false); }
    };

    return (
        <div className="mag-modal-backdrop">
            <div className="mag-modal">
                <div className="mag-modal-header">
                    <div>
                        <h2>{itemDef.name}</h2>
                        <span className="mag-modal-sub">Обойма / лента • {itemDef.effect_value} патронов</span>
                    </div>
                    <button className="modal-close" onClick={onClose}>✖</button>
                </div>
                <div className="mag-modal-body">
                    <div className="mag-recovery-info">
                        <div className="mag-recovery-row"><span>Калибр</span><strong>{caliberId ?? '—'}</strong></div>
                        <div className="mag-recovery-row"><span>Патронов в обойме</span><strong>{itemDef.effect_value}</strong></div>
                        <div className="mag-recovery-row">
                            <span>Тип патронов</span>
                            <strong>{currentType ? (currentType.short_name || currentType.name) : '⚠️ не указан'}</strong>
                        </div>
                    </div>

                    {caliberId === null && (
                        <div className="mag-recovery-warning">
                            ⚠️ Калибр обоймы не определён — показаны все патроны каталога.
                        </div>
                    )}

                    <div className="form-row">
                        <label>Тип патронов в обойме</label>
                        <select value={selectedTypeId} onChange={(e) => setSelectedTypeId(e.target.value)}>
                            <option value="">-- Не указан --</option>
                            {ammoTypes.map(a => (
                                <option key={a.id} value={a.id}>
                                    {a.name}{a.short_name ? ` (${a.short_name})` : ''}
                                </option>
                            ))}
                        </select>
                        {ammoTypes.length === 0 && (
                            <small style={{ color: '#f28b82' }}>
                                В каталоге нет патронов для этого калибра. Создайте их в «Предметах».
                            </small>
                        )}
                        <small style={{ color: 'var(--text-muted)' }}>
                            Бот запишет этот тип в оружие при зарядке обоймой.
                        </small>
                    </div>

                    {error && <p className="error-msg">{error}</p>}

                    <div className="mag-modal-footer">
                        <button className="btn-secondary" onClick={onClose} disabled={saving}>Отмена</button>
                        <button className="btn-success" onClick={handleApply} disabled={saving}>
                            {saving ? 'Сохранение...' : 'Применить'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}