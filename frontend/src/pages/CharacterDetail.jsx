import { useEffect, useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../api';
import Modal from '../components/Modal';
import MagazineModal from '../components/MagazineModal';
import StripperClipModal from '../components/StripperClipModal';
import { ICONS } from '../icons';
import './CharacterDetail.css';

const SLOT_LABELS = { left_hand: 'Левая рука', right_hand: 'Правая рука', both_hands: 'Обе руки', belt: 'Пояс', quick_slot: 'Быстрый слот', storage: 'Хранилище' };
const SLOT_BADGE = { left_hand: 'badge-terracotta', right_hand: 'badge-terracotta', both_hands: 'badge-terracotta', belt: 'badge-amber', quick_slot: 'badge-teal', storage: 'badge-steel' };
const CATEGORY_LABELS = { base: 'Базовый', attack: 'Атака', magic: 'Магия', custom: 'Кастомный' };
const EQUIPPED_SLOTS = ['left_hand', 'right_hand', 'both_hands', 'belt'];
const VITALS = [
    { key: 'stamina', label: 'Выносливость', code: 'STM', icon: 'zap', colorClass: 'progress-amber', iconColor: '#fbbf24' },
    { key: 'manna', label: 'Мана', code: 'MP', icon: 'orb', colorClass: 'progress-violet', iconColor: '#a78bfa' },
    { key: 'blood', label: 'Кровь', code: 'HP', icon: 'heart', colorClass: 'progress-coral', iconColor: '#f87171' },
    { key: 'armor', label: 'Броня', code: 'ARM', icon: 'shield', colorClass: 'progress-cyan', iconColor: '#2dd4bf' },
];

const SLOT_PICK_EMOJI = {
    storage: '📦',
    belt: '🎽',
    handLeft: '⚔️',
    handRight: '🛡️',
    handsBoth: '🗡️',
    zap: '⚡',
};

function getInitials(name) { if (!name) return '??'; return name.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase(); }

function getItemIcon(item) {
    const type = item?.type, ct = item?.consumable_type;
    if (type === 'weapon') return 'sword';
    if (type === 'ranged') return 'revolver';
    if (type === 'magic_ranged' || type === 'staff') return 'orb';
    if (type === 'shield') return 'shield';
    if (type === 'magazine') return 'magazine';
    if (type === 'gear') return 'items';
    if (type === 'consumable') {
        if (ct === 'ammo') return 'ammo';
        if (ct === 'stripper_clip') return 'magazine';
        if (ct === 'mana_charge') return 'orb';
        if (ct === 'throwable' || ct === 'one_time_use') return 'knife';
        if (ct === 'food') return 'can';
        if (ct === 'medicine') return 'bandage';
        if (ct === 'mana') return 'flask';
        if (ct === 'repair') return 'surgicalKit';
        if (ct === 'combined') return 'flask';
    }
    return 'items';
}

function getItemIconClass(item) {
    if (!item) return 'item-icon gear';
    if (item.type === 'consumable') return 'item-icon consumable';
    return `item-icon ${item.type}`;
}

function getDurabilityColor(pct) {
    const p = Math.max(0, Math.min(100, pct));
    const stops = [{ p: 0, r: 239, g: 68, b: 68 }, { p: 25, r: 249, g: 115, b: 22 }, { p: 55, r: 234, g: 179, b: 8 }, { p: 80, r: 132, g: 204, b: 22 }, { p: 100, r: 16, g: 185, b: 129 }];
    let low = stops[0], high = stops[stops.length - 1];
    for (let i = 0; i < stops.length - 1; i++) if (p >= stops[i].p && p <= stops[i + 1].p) { low = stops[i]; high = stops[i + 1]; break; }
    const range = high.p - low.p || 1, t = (p - low.p) / range;
    const r = Math.round(low.r + (high.r - low.r) * t), g = Math.round(low.g + (high.g - low.g) * t), b = Math.round(low.b + (high.b - low.b) * t);
    return { hex: `rgb(${r}, ${g}, ${b})`, glow: `rgba(${r}, ${g}, ${b}, 0.5)` };
}

function StepperInput({ value, onCommit, min = 0, max, width = 44 }) {
    const [local, setLocal] = useState(String(value));
    useEffect(() => { setLocal(String(value)); }, [value]);

    const commit = () => {
        const num = Number(local);
        if (isNaN(num)) { setLocal(String(value)); return; }
        let v = num;
        if (min !== undefined) v = Math.max(min, v);
        if (max !== undefined && max !== null) v = Math.min(max, v);
        onCommit(v);
        setLocal(String(v));
    };

    return (
        <input
            className="stepper-input tabular-nums"
            value={local}
            onChange={(e) => setLocal(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); commit(); e.target.blur(); } }}
            style={{
                width,
                minWidth: 0,
                maxWidth: width,
                boxSizing: 'border-box',
                height: 28,
                lineHeight: '26px',
                padding: '0 4px',
                textAlign: 'center',
                fontSize: 14,
                fontWeight: 600,
                background: 'transparent',
                border: '1px solid var(--border-subtle, #2a2f3a)',
                borderRadius: 4,
                color: 'var(--text-primary, #e6e6e6)',
                outline: 'none',
                WebkitAppearance: 'none',
                appearance: 'none',
                MozAppearance: 'textfield',
            }}
            inputMode="numeric"
        />
    );
}

export default function CharacterDetail() {
    const { id } = useParams();
    const navigate = useNavigate();

    const [char, setChar] = useState(null);
    const [skills, setSkills] = useState([]);
    const [items, setItems] = useState([]);
    const [spells, setSpells] = useState([]);
    const [allSkills, setAllSkills] = useState([]);
    const [allItems, setAllItems] = useState([]);
    const [allSpells, setAllSpells] = useState([]);
    const [allCharacters, setAllCharacters] = useState([]);
    const [circles, setCircles] = useState([]);
    const [calibers, setCalibers] = useState([]);
    const [rates, setRates] = useState({ gold_to_silver: 20, silver_to_copper: 10 });

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [activeTab, setActiveTab] = useState('attributes');
    const [collapsedGroups, setCollapsedGroups] = useState({ equipped: false, quick: false, storage: false });

    const [magazineTarget, setMagazineTarget] = useState(null);
    const [stripperClipTarget, setStripperClipTarget] = useState(null);

    const [isItemModalOpen, setIsItemModalOpen] = useState(false);
    const [isSkillModalOpen, setIsSkillModalOpen] = useState(false);
    const [isSpellModalOpen, setIsSpellModalOpen] = useState(false);

    const [selectedItem, setSelectedItem] = useState(null);
    const [itemSlot, setItemSlot] = useState('storage');
    const [itemQuickSlot, setItemQuickSlot] = useState(1);
    const [itemQuantity, setItemQuantity] = useState(1);
    const [itemSearch, setItemSearch] = useState('');
    const [itemFilterType, setItemFilterType] = useState('all');
    const [giveToOthersEnabled, setGiveToOthersEnabled] = useState(false);
    const [giveToOthersSearch, setGiveToOthersSearch] = useState('');
    const [giveToOthers, setGiveToOthers] = useState([]);
    const [conflict, setConflict] = useState(null);
    const [massResult, setMassResult] = useState(null);

    const [selectedSkill, setSelectedSkill] = useState(null);
    const [skillExp, setSkillExp] = useState(0);
    const [modalSearch, setModalSearch] = useState('');
    const [modalCategory, setModalCategory] = useState('all');

    const [selectedSpell, setSelectedSpell] = useState(null);
    const [spellSearch, setSpellSearch] = useState('');
    const [spellFilterCircle, setSpellFilterCircle] = useState('all');
    const [spellPage, setSpellPage] = useState(1);
    const [spellPerPage, setSpellPerPage] = useState(10);

    const [charSkillSearch, setCharSkillSearch] = useState('');
    const [charSkillCategory, setCharSkillCategory] = useState('all');
    const [charSkillPage, setCharSkillPage] = useState(1);
    const [charSkillPerPage, setCharSkillPerPage] = useState(10);

    const [invSearch, setInvSearch] = useState('');
    const [invFilterType, setInvFilterType] = useState('all');
    const [invPerPage, setInvPerPage] = useState(10);
    const [equippedPage, setEquippedPage] = useState(1);
    const [quickPage, setQuickPage] = useState(1);
    const [storagePage, setStoragePage] = useState(1);

    const loadData = async () => {
        setLoading(true);
        try {
            const [charRes, skillsRes, itemsRes, spellsRes, allSkillsRes, allItemsRes, allSpellsRes, circlesRes, allCharsRes, ratesRes, calRes] = await Promise.all([
                api.get(`/characters/${id}`),
                api.get(`/characters/${id}/skills`),
                api.get(`/characters/${id}/items`),
                api.get(`/characters/${id}/spells`),
                api.get('/skills'),
                api.get('/items'),
                api.get('/spells'),
                api.get('/circles'),
                api.get('/characters'),
                api.get('/economy/rates').catch(() => ({ data: { gold_to_silver: 20, silver_to_copper: 10 } })),
                api.get('/calibers').catch(() => ({ data: [] })),
            ]);
            setChar(charRes.data);
            setSkills(skillsRes.data);
            setItems(itemsRes.data);
            setSpells(spellsRes.data);
            setAllSkills(allSkillsRes.data);
            setAllItems(allItemsRes.data);
            setAllSpells(allSpellsRes.data);
            setCircles(circlesRes.data);
            setAllCharacters(allCharsRes.data);
            setRates(ratesRes.data || { gold_to_silver: 20, silver_to_copper: 10 });
            setCalibers(calRes.data || []);
        } catch (err) {
            setError(err.response?.data?.error || 'Ошибка загрузки данных');
        } finally { setLoading(false); }
    };

    useEffect(() => { loadData(); }, [id]);

    const getCircleName = (circleId) => circles.find(c => c.id === circleId)?.name || '—';
    const getCaliberName = (calId) => calibers.find(c => c.id === calId)?.name || `ID ${calId ?? '—'}`;

    const formatCurrency = (amount) => {
        if (!amount || amount === 0) return '0 🥉';
        const g2c = (rates.gold_to_silver || 20) * (rates.silver_to_copper || 10);
        const gold = Math.floor(amount / g2c), rem = amount % g2c;
        const silver = Math.floor(rem / (rates.silver_to_copper || 10)), copper = rem % (rates.silver_to_copper || 10);
        const parts = [];
        if (gold > 0) parts.push(`${gold} 🥇`); if (silver > 0) parts.push(`${silver} 🥈`); if (copper > 0) parts.push(`${copper} 🥉`);
        return parts.join(' ') || '0 🥉';
    };

    const getMaxAmmo = (charItem) => {
        const it = charItem.items; if (!it) return 0;
        if (it.type === 'magazine') return it.magazine_capacity || 0;
        if (it.type === 'magic_ranged') {
            if (charItem.current_mag_capacity > 0) return charItem.current_mag_capacity;
            const crystals = allItems.filter(i => i.consumable_type === 'mana_charge');
            if (crystals.length > 0) { const m = Math.max(...crystals.map(c => c.effect_value || 0)); return m > 0 ? m : '?'; }
            return '?';
        }
        if (it.type === 'ranged') {
            if (it.is_internal_magazine) return it.magazine_capacity || 0;
            if (charItem.current_mag_capacity > 0) return charItem.current_mag_capacity;
            if (charItem.loaded_magazine?.items?.magazine_capacity) return charItem.loaded_magazine.items.magazine_capacity;
            if (charItem.current_ammo > 0) return charItem.current_ammo;
            const mags = allItems.filter(i => i.type === 'magazine' && String(i.caliber_id) === String(it.caliber_id));
            if (mags.length > 0) { const m = Math.max(...mags.map(x => x.magazine_capacity || 0)); return m > 0 ? m : '?'; }
            return '?';
        }
        return 0;
    };

    const mergedItems = useMemo(() => {
        const map = new Map();
        items.forEach(it => {
            const key = `${it.item_id}-${it.slot}-${it.quick_slot}-${it.current_ammo}-${it.durability_current}-${it.loaded_ammo_id || ''}`;
            if (map.has(key)) { map.get(key).quantity += it.quantity; map.get(key).allIds.push(it.id); }
            else map.set(key, { ...it, allIds: [it.id] });
        });
        return Array.from(map.values());
    }, [items]);

    const filteredInventory = useMemo(() => mergedItems.filter(it => {
        const itemName = it.items?.name || '', itemType = it.items?.type || '';
        return itemName.toLowerCase().includes(invSearch.toLowerCase()) && (invFilterType === 'all' || itemType === invFilterType);
    }), [mergedItems, invSearch, invFilterType]);

    const equippedItems = filteredInventory.filter(it => EQUIPPED_SLOTS.includes(it.slot));
    const quickItems = filteredInventory.filter(it => it.quick_slot !== null && it.quick_slot !== undefined);
    const storageItems = filteredInventory.filter(it => it.slot === 'storage' && (it.quick_slot === null || it.quick_slot === undefined));

    const equippedTotalPages = Math.max(1, Math.ceil(equippedItems.length / invPerPage));
    const quickTotalPages = Math.max(1, Math.ceil(quickItems.length / invPerPage));
    const storageTotalPages = Math.max(1, Math.ceil(storageItems.length / invPerPage));

    const currentEquipped = equippedItems.slice((equippedPage - 1) * invPerPage, equippedPage * invPerPage);
    const currentQuick = quickItems.slice((quickPage - 1) * invPerPage, quickPage * invPerPage);
    const currentStorage = storageItems.slice((storagePage - 1) * invPerPage, storagePage * invPerPage);

    useEffect(() => { setEquippedPage(1); setQuickPage(1); setStoragePage(1); }, [invSearch, invFilterType, invPerPage]);

    const filteredCharSkills = useMemo(() => skills.filter(s => {
        const name = s.skills?.name || '', cat = s.skills?.category || '';
        return name.toLowerCase().includes(charSkillSearch.toLowerCase()) && (charSkillCategory === 'all' || cat === charSkillCategory);
    }), [skills, charSkillSearch, charSkillCategory]);

    const filteredCharSpells = useMemo(() => spells.filter(s => {
        const name = s.spells?.name || '', circleName = getCircleName(s.spells?.circle_id);
        return name.toLowerCase().includes(spellSearch.toLowerCase()) && (spellFilterCircle === 'all' || circleName === spellFilterCircle);
    }), [spells, spellSearch, spellFilterCircle, circles]);

    const filteredItemsToGive = useMemo(() => allItems.filter(it => {
        return it.name.toLowerCase().includes(itemSearch.toLowerCase()) && (itemFilterType === 'all' || it.type === itemFilterType);
    }), [allItems, itemSearch, itemFilterType]);

    const otherCharacters = useMemo(() => allCharacters.filter(c => c.id !== Number(id)), [allCharacters, id]);
    const filteredOtherCharacters = useMemo(() => {
        const q = giveToOthersSearch.trim().toLowerCase();
        if (!q) return otherCharacters;
        return otherCharacters.filter(c => c.character_name.toLowerCase().includes(q) || c.character_id.toLowerCase().includes(q));
    }, [otherCharacters, giveToOthersSearch]);

    const filteredSkillsForModal = useMemo(() => {
        const available = allSkills.filter(s => !skills.some(cs => cs.skill_id === s.id));
        return available.filter(s => s.name.toLowerCase().includes(modalSearch.toLowerCase()) && (modalCategory === 'all' || s.category === modalCategory));
    }, [allSkills, skills, modalSearch, modalCategory]);

    const filteredSpellsForModal = useMemo(() => {
        const available = allSpells.filter(s => !spells.some(cs => cs.spell_id === s.id));
        return available.filter(s => s.name.toLowerCase().includes(modalSearch.toLowerCase()) && (modalCategory === 'all' || getCircleName(s.circle_id) === modalCategory));
    }, [allSpells, spells, modalSearch, modalCategory, circles]);

    const charSkillTotalPages = Math.ceil(filteredCharSkills.length / charSkillPerPage);
    const currentCharSkills = filteredCharSkills.slice((charSkillPage - 1) * charSkillPerPage, charSkillPage * charSkillPerPage);
    const spellTotalPages = Math.ceil(filteredCharSpells.length / spellPerPage);
    const currentCharSpells = filteredCharSpells.slice((spellPage - 1) * spellPerPage, spellPage * spellPerPage);

    useEffect(() => { setCharSkillPage(1); }, [charSkillSearch, charSkillCategory, charSkillPerPage]);
    useEffect(() => { setSpellPage(1); }, [spellSearch, spellFilterCircle, spellPerPage]);

    const toggleGroup = (key) => setCollapsedGroups(prev => ({ ...prev, [key]: !prev[key] }));

    const handleAttrChange = (field, value) => {
        setChar(prev => {
            const num = Math.max(0, Number(value) || 0);
            let updated = { ...prev, [field]: num };
            if (field.startsWith('max_')) {
                const baseField = field.replace('max_', '');
                if (updated[baseField] > num) updated[baseField] = num;
            } else if (['stamina', 'manna', 'blood', 'armor'].includes(field)) {
                const maxField = `max_${field}`;
                if (updated[maxField] !== undefined && num > updated[maxField]) updated[field] = updated[maxField];
            }
            return updated;
        });
    };
    const stepAttr = (field, delta) => handleAttrChange(field, (Number(char[field]) || 0) + delta);

    const saveAttributes = async () => {
        try {
            await api.put(`/characters/${id}`, {
                stamina: char.stamina, max_stamina: char.max_stamina, manna: char.manna, max_manna: char.max_manna,
                blood: char.blood, max_blood: char.max_blood, armor: char.armor, max_armor: char.max_armor,
                money: char.money, jc: char.jc,
            });
            alert('Атрибуты сохранены!');
        } catch (err) { alert('Ошибка сохранения атрибутов'); }
    };

    const handleUpdateItem = async (charItemId, field, value) => {
        const item = items.find(i => i.id === charItemId); if (!item) return;
        let num = Number(value); if (isNaN(num)) return;
        if (field === 'quantity') num = Math.max(1, num);
        else if (field === 'durability_current') num = Math.max(0, Math.min(num, item.items?.max_durability || 0));
        else if (field === 'current_ammo') { let m = getMaxAmmo(item); if (m === '?') m = 99; num = Math.max(0, Math.min(num, m)); }
        const payload = { current_ammo: item.current_ammo, durability_current: item.durability_current, quantity: item.quantity };
        payload[field] = num;
        try {
            await api.put(`/characters/${id}/items/${charItemId}`, payload);
            setItems(prev => prev.map(i => i.id === charItemId ? { ...i, [field]: num } : i));
        } catch (err) { alert('Ошибка обновления предмета'); }
    };
    const stepItemField = (charItemId, field, delta) => {
        const item = items.find(i => i.id === charItemId); if (!item) return;
        handleUpdateItem(charItemId, field, (Number(item[field]) || 0) + delta);
    };

    const openMagazineModal = (charItem) => {
        const it = charItem.items; if (!it) return;
        const caliberId = it.caliber_id ?? null;
        const caliberName = caliberId ? getCaliberName(caliberId) : 'не определён';
        if (it.type === 'magazine') {
            const cap = it.magazine_capacity || 0; if (cap <= 0) { alert('У магазина не указана вместимость.'); return; }
            setMagazineTarget({ charItem, capacity: cap, caliberId, caliberName, name: it.name, isWeapon: false, isInternalMagazine: false });
            return;
        }
        if (it.type === 'ranged' && it.is_internal_magazine) {
            const cap = it.magazine_capacity || charItem.current_mag_capacity || 0; if (cap <= 0) { alert('У оружия не указана вместимость внутреннего магазина.'); return; }
            setMagazineTarget({ charItem, capacity: cap, caliberId, caliberName, name: it.name, isWeapon: true, isInternalMagazine: true });
            return;
        }
        if (it.type === 'ranged' && !it.is_internal_magazine) {
            let cap = charItem.current_mag_capacity || 0;
            if (!cap && charItem.loaded_magazine?.items?.magazine_capacity) cap = charItem.loaded_magazine.items.magazine_capacity;
            if (!cap && charItem.current_ammo > 0) cap = charItem.current_ammo;
            if (!cap) {
                const anyMag = items.find(ci => ci.items?.type === 'magazine' && (caliberId == null || String(ci.items?.caliber_id) === String(caliberId)));
                if (anyMag?.items?.magazine_capacity) cap = anyMag.items.magazine_capacity;
            }
            if (!cap) { alert('Не удалось определить вместимость магазина. Вставьте магазин через бота или укажите вместимость в предмете.'); return; }
            setMagazineTarget({ charItem, capacity: cap, caliberId, caliberName, name: it.name, isWeapon: true, isInternalMagazine: false });
        }
    };

    const buildSlotPickerOptions = (charItems) => {
        const opts = [];
        opts.push({ slot: 'storage', quick: null, label: 'Хранилище', icon: 'storage', hint: 'без ограничений', occupied: null });
        const beltCount = charItems.filter(i => i.slot === 'belt').length;
        opts.push({ slot: 'belt', quick: null, label: 'Пояс', icon: 'belt', hint: `${beltCount}/4`, occupied: beltCount >= 4 ? 'Пояс полон' : null });
        const left = charItems.find(i => i.slot === 'left_hand');
        const right = charItems.find(i => i.slot === 'right_hand');
        const both = charItems.find(i => i.slot === 'both_hands');
        opts.push({ slot: 'left_hand', quick: null, label: 'Левая рука', icon: 'handLeft', hint: left ? left.items?.name : (both ? both.items?.name : 'свободно'), occupied: left || both ? (left?.items?.name || both?.items?.name) : null });
        opts.push({ slot: 'right_hand', quick: null, label: 'Правая рука', icon: 'handRight', hint: right ? right.items?.name : (both ? both.items?.name : 'свободно'), occupied: right || both ? (right?.items?.name || both?.items?.name) : null });
        opts.push({ slot: 'both_hands', quick: null, label: 'Обе руки', icon: 'handsBoth', hint: both ? both.items?.name : 'свободно', occupied: both ? both.items?.name : null });
        for (let n = 1; n <= 8; n++) {
            const q = charItems.find(i => i.slot === 'quick_slot' && i.quick_slot === n);
            opts.push({ slot: 'quick_slot', quick: n, label: `Быстрый слот ${n}`, icon: 'zap', hint: q ? `${q.items?.name} x${q.quantity}` : 'свободно', occupied: q ? q.items?.name : null });
        }
        return opts;
    };

    const moveItemToFreeSlot = async (charId, charItem) => {
        const targetItems = charId === Number(id) ? items : (await api.get(`/characters/${charId}/items`)).data;
        const beltCount = targetItems.filter(i => i.slot === 'belt').length;
        const dest = beltCount < 4 ? 'belt' : 'storage';
        await api.put(`/characters/${charId}/items/${charItem.id}`, {
            slot: dest, quick_slot: null,
            durability_current: charItem.durability_current, quantity: charItem.quantity, current_ammo: charItem.current_ammo,
        });
        return dest;
    };

    const doGive = async (charId, payload, onConflictCb) => {
        try {
            await api.post(`/characters/${charId}/items`, payload);
            return { ok: true };
        } catch (err) {
            if (err.response?.status === 409) {
                onConflictCb?.(err.response.data.conflict, charId, payload);
                return { ok: false, conflict: err.response.data.conflict };
            }
            return { ok: false, error: err.response?.data?.error || 'Ошибка' };
        }
    };

    const resetItemModal = () => {
        setSelectedItem(null); setItemQuantity(1); setGiveToOthers([]); setGiveToOthersEnabled(false);
        setGiveToOthersSearch(''); setItemSlot('storage'); setItemQuickSlot(1);
        setConflict(null); setMassResult(null);
    };
    const closeItemModal = () => { setIsItemModalOpen(false); resetItemModal(); };

    const handleAddItem = async (e) => {
        e.preventDefault();
        if (!selectedItem) return;
        const payload = {
            item_id: selectedItem.id, slot: itemSlot, quantity: itemQuantity,
            durability_current: selectedItem.max_durability || 0, current_ammo: 0,
        };
        if (itemSlot === 'quick_slot') payload.quick_slot = itemQuickSlot;

        const targets = [Number(id), ...(giveToOthersEnabled ? giveToOthers : [])];
        const successIds = [];
        const conflicts = [];
        for (const cid of targets) {
            const res = await doGive(cid, payload, (conf, cid2, pl) => conflicts.push({ charId: cid2, conflict: conf, payload: pl }));
            if (res.ok) successIds.push(cid);
        }

        if (conflicts.length === 0) {
            setIsItemModalOpen(false); resetItemModal(); loadData();
            return;
        }
        if (successIds.length === 0 && conflicts.length === 1 && conflicts[0].charId === Number(id)) {
            setConflict(conflicts[0]);
            return;
        }
        setMassResult({ successIds, conflicts });
        loadData();
    };

    const resolveConflictCurrent = async () => {
        if (!conflict) return;
        const conf = conflict.conflict;
        const payload = conflict.payload;
        try {
            for (const occ of (conf.occupied || [])) {
                const oldItem = items.find(i => i.id === occ.id);
                if (oldItem) await moveItemToFreeSlot(Number(id), oldItem);
            }
            await api.post(`/characters/${id}/items`, payload);
            resetItemModal(); loadData();
        } catch (err) { alert(err.response?.data?.error || 'Ошибка замены'); }
    };
    const resolveConflictToStorage = async () => {
        if (!conflict) return;
        try {
            await api.post(`/characters/${id}/items`, { ...conflict.payload, slot: 'storage', quick_slot: null });
            resetItemModal(); loadData();
        } catch (err) { alert(err.response?.data?.error || 'Ошибка выдачи в хранилище'); }
    };

    const resolveOtherConflict = async (charId, mode) => {
        const pending = massResult?.conflicts.find(c => c.charId === charId);
        if (!pending) return;
        try {
            if (mode === 'replace') {
                for (const occ of (pending.conflict.occupied || [])) {
                    const itemsRes = await api.get(`/characters/${charId}/items`);
                    const item = itemsRes.data.find(i => i.id === occ.id);
                    if (item) await moveItemToFreeSlot(charId, item);
                }
                await api.post(`/characters/${charId}/items`, pending.payload);
            } else {
                await api.post(`/characters/${charId}/items`, { ...pending.payload, slot: 'storage', quick_slot: null });
            }
            const newConflicts = massResult.conflicts.filter(c => c.charId !== charId);
            const newSuccess = [...massResult.successIds, charId];
            setMassResult({ successIds: newSuccess, conflicts: newConflicts });
            loadData();
        } catch (err) { alert(err.response?.data?.error || 'Ошибка'); }
    };

    const handleRemoveItem = async (charItemId, name) => {
        if (!window.confirm(`Забрать "${name}"?`)) return;
        await api.delete(`/characters/${id}/items/${charItemId}`);
        loadData();
    };

    const handleAddSkill = async () => {
        if (!selectedSkill) return;
        await api.post(`/characters/${id}/skills`, { skill_id: selectedSkill.id, experience: skillExp, is_absolute_allowed: null });
        setIsSkillModalOpen(false); setSelectedSkill(null); loadData();
    };
    const handleUpdateSkill = async (skillId, field, value) => {
        const skill = skills.find(s => s.skill_id === skillId);
        await api.put(`/characters/${id}/skills/${skillId}`, { experience: skill.experience, is_absolute_allowed: skill.is_absolute_allowed, [field]: value });
        setSkills(prev => prev.map(s => s.skill_id === skillId ? { ...s, [field]: value } : s));
    };
    const stepSkillExp = (skillId, delta) => {
        const skill = skills.find(s => s.skill_id === skillId); if (!skill) return;
        const max = skill.max_experience || 100;
        handleUpdateSkill(skillId, 'experience', Math.max(0, Math.min(max, (Number(skill.experience) || 0) + delta)));
    };
    const handleDeleteSkill = async (skillId, name) => {
        if (!window.confirm(`Забрать навык "${name}"?`)) return;
        await api.delete(`/characters/${id}/skills/${skillId}`); loadData();
    };
    const handleAddSpell = async () => {
        if (!selectedSpell) return;
        try { await api.post(`/characters/${id}/spells`, { spell_id: selectedSpell.id }); setIsSpellModalOpen(false); setSelectedSpell(null); loadData(); }
        catch (err) { alert(err.response?.data?.error || 'Ошибка выдачи заклинания'); }
    };
    const handleChangeSpellStatus = async (spellId, status) => {
        try { await api.put(`/characters/${id}/spells/${spellId}/status`, { status }); loadData(); }
        catch (err) { alert(err.response?.data?.error || 'Ошибка смены статуса'); }
    };
    const handleDeleteSpell = async (spellId, name) => {
        if (!window.confirm(`Забрать заклинание "${name}"?`)) return;
        await api.delete(`/characters/${id}/spells/${spellId}`); loadData();
    };

    if (loading) return <p style={{ padding: '32px' }}>Загрузка...</p>;
    if (error) return <p style={{ padding: '32px', color: '#f28b82' }}>{error}</p>;

    const renderItemRow = (item) => {
        const it = item.items || {};
        const hasDur = (it.max_durability || 0) > 0;
        const durPct = hasDur ? Math.max(0, Math.min(100, (item.durability_current / it.max_durability) * 100)) : 0;
        const durColor = hasDur ? getDurabilityColor(durPct) : null;
        const maxAmmo = getMaxAmmo(item);
        const maxAmmoNum = maxAmmo === '?' ? 99 : maxAmmo;
        const showAmmo = ['ranged', 'magazine', 'magic_ranged'].includes(it.type);
        const loadedAmmo = item.loaded_ammo;
        const showLoadedAmmo = loadedAmmo && (loadedAmmo.short_name || loadedAmmo.name);
        const magazineClickable = it.type === 'magazine' || (it.type === 'ranged' && it.is_internal_magazine) || (it.type === 'ranged' && !it.is_internal_magazine && (item.loaded_magazine || item.loaded_magazine_id !== null));
        const stripperClipClickable = it.consumable_type === 'stripper_clip';
        const anyClickable = magazineClickable || stripperClipClickable;
        const cellClick = (fn) => (e) => { e.stopPropagation(); fn(); };

        const clipAmmoType = it.consumable_type === 'stripper_clip' && it.ammo_type_id
            ? allItems.find(x => x.id === it.ammo_type_id)
            : null;
        const clipAmmoShort = clipAmmoType
            ? (clipAmmoType.short_name || (clipAmmoType.name ? clipAmmoType.name.slice(0, 4) : ''))
            : '';

        return (
            <div key={item.id} className={`data-row ${hasDur ? 'has-durability' : ''} inv-grid ${anyClickable ? 'clickable-row' : ''}`} style={{ padding: '10px 16px' }}
                onClick={() => {
                    if (stripperClipClickable) { setStripperClipTarget(item); return; }
                    if (magazineClickable) openMagazineModal(item);
                }}
            >
                <div className="inv-name-cell">
                    <span className={getItemIconClass(it)} dangerouslySetInnerHTML={{ __html: ICONS[getItemIcon(it)] }} />
                    <div className="inv-name-text">
                        <div className="inv-name-main">{it.name || '???'}</div>
                        <div className="inv-name-id">
                            ID: {it.id}
                            {magazineClickable ? ' • открыть магазин' : ''}
                            {stripperClipClickable ? (it.ammo_type_id ? ' • открыть обойму' : ' • ⚠️ тип патрона не указан') : ''}
                        </div>
                    </div>
                </div>
                <div><span className={`badge ${SLOT_BADGE[item.slot] || 'badge-steel'}`}>{SLOT_LABELS[item.slot] || item.slot}</span></div>
                <div>
                    <div className="stepper">
                        <button className="stepper-btn" onClick={cellClick(() => stepItemField(item.id, 'quantity', -1))}>−</button>
                        <StepperInput value={item.quantity} onCommit={(val) => handleUpdateItem(item.id, 'quantity', val)} min={1} width={44} />
                        <button className="stepper-btn" onClick={cellClick(() => stepItemField(item.id, 'quantity', 1))}>+</button>
                    </div>
                </div>
                <div>
                    {hasDur ? (
                        <div className="stepper">
                            <button className="stepper-btn" onClick={cellClick(() => stepItemField(item.id, 'durability_current', -1))}>−</button>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                <span className="dur-dot" style={{ background: durColor.hex }} />
                                <StepperInput value={item.durability_current} onCommit={(val) => handleUpdateItem(item.id, 'durability_current', val)} min={0} max={it.max_durability} width={44} />
                                <span>/ {it.max_durability}</span>
                            </span>
                            <button className="stepper-btn" onClick={cellClick(() => stepItemField(item.id, 'durability_current', 1))}>+</button>
                        </div>
                    ) : <span className="inv-dash">—</span>}
                </div>
                <div>
                    {showAmmo ? (
                        <div className="ammo-cell">
                            <div className="stepper">
                                <button className="stepper-btn" onClick={cellClick(() => stepItemField(item.id, 'current_ammo', -1))}>−</button>
                                <StepperInput value={item.current_ammo} onCommit={(val) => handleUpdateItem(item.id, 'current_ammo', val)} min={0} max={maxAmmoNum} width={44} />
                                <button className="stepper-btn" onClick={cellClick(() => stepItemField(item.id, 'current_ammo', 1))}>+</button>
                            </div>
                            <span className="ammo-max">/ {maxAmmo}</span>
                            {showLoadedAmmo && <span className="ammo-loaded" title={loadedAmmo.name}>{loadedAmmo.short_name || loadedAmmo.name}</span>}
                        </div>
                    ) : it.consumable_type === 'stripper_clip' ? (
                        <span className="ammo-note">
                            {it.effect_value} шт.{clipAmmoShort ? ` ${clipAmmoShort}` : ''}
                        </span>
                    ) : it.consumable_type === 'mana_charge' ? (
                        <span className="ammo-note">{it.effect_value} шт.</span>
                    ) : <span className="inv-dash">—</span>}
                </div>
                <div className="inv-action-cell">
                    <button className="btn-trash" title="Забрать" onClick={cellClick(() => handleRemoveItem(item.id, it.name))}>
                        <span dangerouslySetInnerHTML={{ __html: ICONS.trash }} />
                    </button>
                </div>
                {hasDur && (
                    <div className="durability-row-track">
                        <div className="durability-row-fill" style={{ width: `${durPct.toFixed(1)}%`, backgroundColor: durColor.hex, boxShadow: `0 0 8px ${durColor.glow}` }} />
                    </div>
                )}
            </div>
        );
    };

    const renderGroup = (key, label, itemsList, currentList, page, setPage, totalPages, emptyText) => {
        const isCollapsed = collapsedGroups[key];
        return (
            <>
                <button className="inv-group-header" onClick={() => toggleGroup(key)} type="button">
                    <span className={`inv-group-chevron ${isCollapsed ? 'collapsed' : ''}`} dangerouslySetInnerHTML={{ __html: ICONS.chevronDown }} />
                    <span>{label}</span>
                    <span className="inv-group-count">{itemsList.length}</span>
                </button>
                {!isCollapsed && (
                    <>
                        <div className="inv-head-row inv-grid"><div>Название</div><div>Слот</div><div>Кол-во</div><div>Прочность</div><div>Патроны</div><div className="inv-action-cell">Действия</div></div>
                        <div className="obsidian-panel inv-table">
                            {itemsList.length === 0 ? <div className="inv-empty">{emptyText}</div> : currentList.map(renderItemRow)}
                        </div>
                        {totalPages > 1 && (
                            <div className="pagination-footer" style={{ borderTop: 'none', paddingTop: '8px' }}>
                                <button disabled={page === 1} onClick={() => setPage(p => p - 1)}>◀ Назад</button>
                                <span>Страница {page} из {totalPages}</span>
                                <button disabled={page === totalPages} onClick={() => setPage(p => p + 1)}>Вперед ▶</button>
                            </div>
                        )}
                    </>
                )}
            </>
        );
    };

    const slotOptions = selectedItem ? buildSlotPickerOptions(items) : [];

    return (
        <div className="page-container">
            <div className="page-header-area">
                <div className="char-header-row">
                    <div className="char-identity">
                        <div className="char-avatar">{getInitials(char.character_name)}</div>
                        <div className="char-name-row">
                            <h1>{char.character_name}</h1>
                            <span className="char-tag">{char.character_id}</span>
                        </div>
                    </div>
                    <div className="char-header-actions">
                        {activeTab === 'attributes' && <button className="btn-success" onClick={saveAttributes}>Сохранить</button>}
                        <button className="btn-secondary" onClick={() => navigate('/characters')}>← Назад к списку</button>
                    </div>
                </div>
                <div className="tabs-bar">
                    <button className={activeTab === 'attributes' ? 'tab-btn active' : 'tab-btn'} onClick={() => setActiveTab('attributes')}>Атрибуты</button>
                    <button className={activeTab === 'inventory' ? 'tab-btn active' : 'tab-btn'} onClick={() => setActiveTab('inventory')}>Инвентарь</button>
                    <button className={activeTab === 'skills' ? 'tab-btn active' : 'tab-btn'} onClick={() => setActiveTab('skills')}>Навыки</button>
                    <button className={activeTab === 'spells' ? 'tab-btn active' : 'tab-btn'} onClick={() => setActiveTab('spells')}>Заклинания</button>
                </div>
            </div>

            <div className="table-scroll-area" style={{ padding: 0 }}>
                {activeTab === 'attributes' && (
                    <div className="char-tab-pad">
                        <section className="vitals-grid">
                            {VITALS.map(v => {
                                const cur = char[v.key] || 0, max = char[`max_${v.key}`] || 0;
                                const pct = max > 0 ? Math.min(100, Math.max(0, Math.round((cur / max) * 100))) : 0;
                                return (
                                    <div key={v.key} className="obsidian-card vitals-card">
                                        <div className="vitals-head">
                                            <div className="vitals-label">
                                                <span className="vitals-icon" style={{ color: v.iconColor }} dangerouslySetInnerHTML={{ __html: ICONS[v.icon] }} />
                                                <span>{v.label}</span>
                                            </div>
                                            <span className="vitals-code">{v.code}</span>
                                        </div>
                                        <div className="vitals-controls">
                                            <div className="stepper">
                                                <button className="stepper-btn" onClick={() => stepAttr(v.key, -5)}>−</button>
                                                <StepperInput value={cur} onCommit={(val) => handleAttrChange(v.key, val)} min={0} max={max} width={52} />
                                                <button className="stepper-btn" onClick={() => stepAttr(v.key, 5)}>+</button>
                                            </div>
                                            <span className="vitals-slash">/</span>
                                            <div className="stepper">
                                                <button className="stepper-btn" onClick={() => stepAttr(`max_${v.key}`, -5)}>−</button>
                                                <StepperInput value={max} onCommit={(val) => handleAttrChange(`max_${v.key}`, val)} min={0} width={52} />
                                                <button className="stepper-btn" onClick={() => stepAttr(`max_${v.key}`, 5)}>+</button>
                                            </div>
                                        </div>
                                        <div className="progress-track"><div className={`progress-fill ${v.colorClass}`} style={{ width: `${pct}%` }} /></div>
                                    </div>
                                );
                            })}
                        </section>
                        <section className="vitals-grid" style={{ marginTop: '16px' }}>
                            <div className="obsidian-card vitals-card">
                                <div className="vitals-head">
                                    <div className="vitals-label">
                                        <span className="vitals-icon" style={{ color: '#fbbf24' }} dangerouslySetInnerHTML={{ __html: ICONS.coin }} />
                                        <span>Деньги</span>
                                    </div>
                                    <span className="vitals-code">{formatCurrency(char.money)}</span>
                                </div>
                                <div className="vitals-controls">
                                    <div className="stepper">
                                        <button className="stepper-btn" onClick={() => stepAttr('money', -10)}>−</button>
                                        <StepperInput value={char.money} onCommit={(val) => handleAttrChange('money', val)} min={0} width={70} />
                                        <button className="stepper-btn" onClick={() => stepAttr('money', 10)}>+</button>
                                    </div>
                                    <span className="vitals-slash">🥉</span>
                                </div>
                            </div>
                            <div className="obsidian-card vitals-card">
                                <div className="vitals-head">
                                    <div className="vitals-label">
                                        <span className="vitals-icon" style={{ color: '#a371f7' }} dangerouslySetInnerHTML={{ __html: ICONS.crown }} />
                                        <span>Иудакоины</span>
                                    </div>
                                    <span className="vitals-code">JC</span>
                                </div>
                                <div className="vitals-controls">
                                    <div className="stepper">
                                        <button className="stepper-btn" onClick={() => stepAttr('jc', -1)}>−</button>
                                        <StepperInput value={char.jc} onCommit={(val) => handleAttrChange('jc', val)} min={0} width={52} />
                                        <button className="stepper-btn" onClick={() => stepAttr('jc', 1)}>+</button>
                                    </div>
                                </div>
                            </div>
                        </section>
                    </div>
                )}

                {activeTab === 'inventory' && (
                    <div className="char-tab-pad">
                        <div className="char-toolbar">
                            <input placeholder="🔍 Поиск..." value={invSearch} onChange={(e) => setInvSearch(e.target.value)} style={{ flex: 1 }} />
                            <select value={invFilterType} onChange={(e) => setInvFilterType(e.target.value)}>
                                <option value="all">Все типы</option>
                                <option value="weapon">Оружие</option>
                                <option value="ranged">Стрелковое</option>
                                <option value="magic_ranged">Маг. стрелковое</option>
                                <option value="staff">Посохи</option>
                                <option value="shield">Щиты</option>
                                <option value="magazine">Магазины</option>
                                <option value="consumable">Расходники</option>
                                <option value="gear">Снаряга</option>
                            </select>
                            <select value={invPerPage} onChange={(e) => setInvPerPage(Number(e.target.value))}>
                                <option value={5}>5</option><option value={10}>10</option><option value={15}>15</option>
                            </select>
                            <button className="btn-primary" onClick={() => { setIsItemModalOpen(true); resetItemModal(); }}>＋ Выдать</button>
                        </div>
                        {renderGroup('equipped', 'ЭКИПИРОВАНО', equippedItems, currentEquipped, equippedPage, setEquippedPage, equippedTotalPages, 'Нет экипированных предметов')}
                        <div style={{ marginTop: '20px' }} />
                        {renderGroup('quick', 'БЫСТРЫЙ СЛОТ', quickItems, currentQuick, quickPage, setQuickPage, quickTotalPages, 'Быстрый слот пуст')}
                        <div style={{ marginTop: '20px' }} />
                        {renderGroup('storage', 'ХРАНИЛИЩЕ', storageItems, currentStorage, storagePage, setStoragePage, storageTotalPages, 'Хранилище пусто')}
                    </div>
                )}

                {activeTab === 'skills' && (
                    <div className="char-tab-pad">
                        <div className="char-toolbar">
                            <input placeholder="🔍 Поиск..." value={charSkillSearch} onChange={(e) => setCharSkillSearch(e.target.value)} style={{ flex: 1 }} />
                            <select value={charSkillCategory} onChange={(e) => setCharSkillCategory(e.target.value)}>
                                <option value="all">Все категории</option><option value="base">Базовые</option><option value="attack">Атаки</option><option value="magic">Магия</option><option value="custom">Кастомные</option>
                            </select>
                            <select value={charSkillPerPage} onChange={(e) => setCharSkillPerPage(Number(e.target.value))}>
                                <option value={5}>5</option><option value={10}>10</option><option value={15}>15</option>
                            </select>
                            <button className="btn-primary" onClick={() => setIsSkillModalOpen(true)}>＋ Выдать</button>
                        </div>
                        <div className="skill-head-row skill-grid"><div>Навык</div><div>Категория</div><div>ОП</div><div>Абсолют</div><div className="inv-action-cell">Действия</div></div>
                        <div className="obsidian-panel inv-table">
                            {currentCharSkills.length === 0 ? <div className="inv-empty">Навыков нет</div> : currentCharSkills.map(s => {
                                const exp = s.experience || 0, maxExp = s.max_experience || 100;
                                const pct = maxExp > 0 ? Math.min(100, (exp / maxExp) * 100) : 0;
                                const isMagic = s.skills?.category === 'magic';
                                return (
                                    <div key={s.skill_id} className="data-row skill-grid" style={{ padding: '10px 16px' }}>
                                        <div className="inv-name-cell">
                                            <span className="item-icon skills" dangerouslySetInnerHTML={{ __html: ICONS[isMagic ? 'orb' : 'skills'] }} />
                                            <div className="inv-name-text">
                                                <div className="inv-name-main">{s.skills?.name}</div>
                                                {isMagic && <div className="inv-name-id">Круг: {getCircleName(s.skills?.magic_circle_id)}</div>}
                                            </div>
                                        </div>
                                        <div><span className={`badge ${isMagic ? 'badge-blue' : s.skills?.category === 'attack' ? 'badge-terracotta' : 'badge-teal'}`}>{CATEGORY_LABELS[s.skills?.category] || s.skills?.category}</span></div>
                                        <div className="skill-op-cell">
                                            <div className="stepper">
                                                <button className="stepper-btn" onClick={() => stepSkillExp(s.skill_id, -1)}>−</button>
                                                <StepperInput value={exp} onCommit={(val) => handleUpdateSkill(s.skill_id, 'experience', val)} min={0} max={maxExp} width={44} />
                                                <button className="stepper-btn" onClick={() => stepSkillExp(s.skill_id, 1)}>+</button>
                                            </div>
                                            <div className="progress-track" style={{ marginTop: '6px' }}><div className={`progress-fill ${isMagic ? 'progress-violet' : s.skills?.category === 'attack' ? 'progress-coral' : 'progress-cyan'}`} style={{ width: `${pct}%` }} /></div>
                                        </div>
                                        <div>{isMagic ? <span className="inv-dash">Н/Д</span> : (
                                            <select value={s.is_absolute_allowed === null ? 'default' : (s.is_absolute_allowed ? 'allow' : 'deny')}
                                                onChange={(e) => handleUpdateSkill(s.skill_id, 'is_absolute_allowed', e.target.value === 'default' ? null : e.target.value === 'allow')}
                                                className="obsidian-select">
                                                <option value="default">По умолч.</option><option value="allow">Разрешён</option><option value="deny">Запрещён</option>
                                            </select>
                                        )}</div>
                                        <div className="inv-action-cell">
                                            <button className="btn-trash" title="Забрать" onClick={() => handleDeleteSkill(s.skill_id, s.skills?.name)}>
                                                <span dangerouslySetInnerHTML={{ __html: ICONS.trash }} />
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                        {charSkillTotalPages > 1 && (
                            <div className="pagination-footer" style={{ borderTop: 'none', paddingTop: '10px' }}>
                                <button disabled={charSkillPage === 1} onClick={() => setCharSkillPage(p => p - 1)}>◀</button>
                                <span>{charSkillPage} / {charSkillTotalPages}</span>
                                <button disabled={charSkillPage === charSkillTotalPages} onClick={() => setCharSkillPage(p => p + 1)}>▶</button>
                            </div>
                        )}
                    </div>
                )}

                {activeTab === 'spells' && (
                    <div className="char-tab-pad">
                        <div className="char-toolbar">
                            <input placeholder="🔍 Поиск..." value={spellSearch} onChange={(e) => setSpellSearch(e.target.value)} style={{ flex: 1 }} />
                            <select value={spellFilterCircle} onChange={(e) => setSpellFilterCircle(e.target.value)}><option value="all">Все круги</option>{circles.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}</select>
                            <select value={spellPerPage} onChange={(e) => setSpellPerPage(Number(e.target.value))}><option value={5}>5</option><option value={10}>10</option><option value={15}>15</option></select>
                            <button className="btn-primary" onClick={() => setIsSpellModalOpen(true)}>＋ Выдать</button>
                        </div>
                        <div className="spell-head-row spell-grid"><div>Название</div><div>Круг</div><div>Статус</div><div className="inv-action-cell">Действия</div></div>
                        <div className="obsidian-panel inv-table">
                            {currentCharSpells.length === 0 ? <div className="inv-empty">Заклинаний нет</div> : currentCharSpells.map(s => {
                                const status = s.is_equipped ? 'equipped' : (s.is_phantom ? 'phantom' : 'memory');
                                return (
                                    <div key={s.spell_id} className="data-row spell-grid" style={{ padding: '10px 16px' }}>
                                        <div className="inv-name-cell">
                                            <span className="item-icon spells" dangerouslySetInnerHTML={{ __html: ICONS.orb }} />
                                            <div className="inv-name-main">{s.spells?.name}</div>
                                        </div>
                                        <div><span className="badge" style={{ background: 'rgba(163,113,247,0.18)', borderColor: 'rgba(163,113,247,0.35)', color: '#c4b5fd' }}>{getCircleName(s.spells?.circle_id)}</span></div>
                                        <div>
                                            <select value={status} onChange={(e) => handleChangeSpellStatus(s.spell_id, e.target.value)} className={`obsidian-select spell-status spell-status-${status}`}>
                                                <option value="equipped">Экипировано</option><option value="memory">В памяти</option><option value="phantom">Фантом</option>
                                            </select>
                                        </div>
                                        <div className="inv-action-cell">
                                            <button className="btn-trash" title="Забрать" onClick={() => handleDeleteSpell(s.spell_id, s.spells?.name)}>
                                                <span dangerouslySetInnerHTML={{ __html: ICONS.trash }} />
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                        {spellTotalPages > 1 && (
                            <div className="pagination-footer" style={{ borderTop: 'none', paddingTop: '10px' }}>
                                <button disabled={spellPage === 1} onClick={() => setSpellPage(p => p - 1)}>◀</button>
                                <span>{spellPage} / {spellTotalPages}</span>
                                <button disabled={spellPage === spellTotalPages} onClick={() => setSpellPage(p => p + 1)}>▶</button>
                            </div>
                        )}
                    </div>
                )}
            </div>

            <Modal isOpen={isItemModalOpen} onClose={closeItemModal} title="Выдать предмет">
                <div className="modal-form">
                    <div className="filters-bar" style={{ padding: '10px', background: 'var(--bg-recessed)', marginBottom: '10px', borderRadius: 'var(--radius-md)' }}>
                        <input placeholder="Поиск предмета..." value={itemSearch} onChange={(e) => setItemSearch(e.target.value)} className="search-input" />
                        <select value={itemFilterType} onChange={(e) => setItemFilterType(e.target.value)}>
                            <option value="all">Все</option><option value="weapon">Оружие</option><option value="ranged">Стрелковое</option><option value="magic_ranged">Маг. стрелк.</option><option value="staff">Посохи</option><option value="shield">Щиты</option><option value="magazine">Магазины</option><option value="consumable">Расходники</option><option value="gear">Снаряга</option>
                        </select>
                    </div>

                    <div className="modal-skill-list" style={{ maxHeight: '220px', overflowY: 'auto' }}>
                        {filteredItemsToGive.length === 0 ? <p style={{ textAlign: 'center', color: 'var(--text-muted)' }}>Ничего не найдено</p> : filteredItemsToGive.map(it => {
                            const isSelected = selectedItem?.id === it.id;
                            return (
                                <div key={it.id} className={`modal-skill-item ${isSelected ? 'selected' : ''}`} onClick={() => { setSelectedItem(it); setItemSlot('storage'); setItemQuantity(1); setConflict(null); setMassResult(null); }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                        <span className={getItemIconClass(it)} dangerouslySetInnerHTML={{ __html: ICONS[getItemIcon(it)] }} />
                                        <div>
                                            <div><strong>{it.name}</strong> <span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>({it.type})</span></div>
                                            <div style={{ fontSize: '11px', color: isSelected ? 'rgba(255,255,255,0.75)' : 'var(--text-muted)' }}>ID: {it.id}</div>
                                        </div>
                                    </div>
                                    <span>{isSelected ? '✅' : '➕'}</span>
                                </div>
                            );
                        })}
                    </div>

                    {selectedItem && (
                        <>
                            <div className="form-row">
                                <label>Слот для выдачи</label>
                                <div className="slot-picker">
                                    {slotOptions.map(opt => {
                                        const key = opt.slot === 'quick_slot' ? `qs_${opt.quick}` : opt.slot;
                                        const isSelected = itemSlot === opt.slot && (opt.slot !== 'quick_slot' || itemQuickSlot === opt.quick);
                                        return (
                                            <button key={key} type="button" className={`slot-pick-btn ${isSelected ? 'selected' : ''} ${opt.occupied ? 'occupied' : ''}`}
                                                onClick={() => { setItemSlot(opt.slot); if (opt.quick) setItemQuickSlot(opt.quick); setConflict(null); }}>
                                                <span className="slot-pick-icon">
                                                    {ICONS[opt.icon]
                                                        ? <span dangerouslySetInnerHTML={{ __html: ICONS[opt.icon] }} />
                                                        : SLOT_PICK_EMOJI[opt.icon] || '•'}
                                                </span>
                                                <span className="slot-pick-text">
                                                    <span className="slot-pick-name">{opt.label}</span>
                                                    <span className="slot-pick-hint">{opt.hint}</span>
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            <div className="form-row" style={{ maxWidth: '200px' }}>
                                <label>Количество</label>
                                <input type="number" min="1" value={itemQuantity} onChange={(e) => setItemQuantity(Math.max(1, Number(e.target.value)))} />
                            </div>

                            {otherCharacters.length > 0 && (
                                <div className="form-row">
                                    <label className="give-others-toggle">
                                        <input type="checkbox" checked={giveToOthersEnabled} onChange={(e) => { setGiveToOthersEnabled(e.target.checked); if (!e.target.checked) setGiveToOthers([]); }} />
                                        <span>Выдать также другим персонажам</span>
                                    </label>
                                    {giveToOthersEnabled && (
                                        <div className="give-others-box">
                                            <input type="text" placeholder="🔍 Поиск по имени или тегу..." value={giveToOthersSearch} onChange={(e) => setGiveToOthersSearch(e.target.value)} />
                                            <div className="give-others-list">
                                                {filteredOtherCharacters.length === 0 ? <div className="give-others-empty">Никого не найдено</div> : filteredOtherCharacters.map(c => (
                                                    <label key={c.id} className="give-others-item">
                                                        <input type="checkbox" checked={giveToOthers.includes(c.id)} onChange={(e) => {
                                                            if (e.target.checked) setGiveToOthers(prev => [...prev, c.id]);
                                                            else setGiveToOthers(prev => prev.filter(x => x !== c.id));
                                                        }} />
                                                        <span className="give-others-name">{c.character_name}</span>
                                                        <span className="give-others-tag">({c.character_id})</span>
                                                    </label>
                                                ))}
                                            </div>
                                            {giveToOthers.length > 0 && <div className="give-others-selected">Выбрано: {giveToOthers.length}</div>}
                                        </div>
                                    )}
                                </div>
                            )}

                            {conflict && (
                                <div className="conflict-panel">
                                    <div className="conflict-title">
                                        <span dangerouslySetInnerHTML={{ __html: ICONS.alertTriangle }} />
                                        <span>Слот «{SLOT_LABELS[conflict.conflict.slot] || conflict.conflict.slot}» занят</span>
                                    </div>
                                    <div className="conflict-occupied">
                                        {(conflict.conflict.occupied || []).map(o => <div key={o.id}><strong>{o.name}</strong></div>)}
                                    </div>
                                    <div className="conflict-actions">
                                        <button type="button" className="btn-primary" onClick={resolveConflictCurrent}>Заменить (старое → пояс/хранилище)</button>
                                        <button type="button" className="btn-secondary" onClick={resolveConflictToStorage}>Выдать в хранилище</button>
                                    </div>
                                </div>
                            )}

                            {massResult && (
                                <div className="mass-result">
                                    <div className="mass-result-row">✅ Выдано: <strong>{massResult.successIds.length}</strong></div>
                                    {massResult.conflicts.length > 0 && (
                                        <>
                                            <div className="mass-result-row">⚠️ Занято у: <strong>{massResult.conflicts.length}</strong></div>
                                            <div className="mass-result-conflicts">
                                                {massResult.conflicts.map(c => {
                                                    const t = allCharacters.find(x => x.id === c.charId);
                                                    return (
                                                        <button key={c.charId} type="button" className="mass-result-conflict-btn" onClick={() => {
                                                            if (window.confirm(`Заменить занятое у ${t?.character_name}? ОК — заменить, Отмена — выдать в хранилище`)) resolveOtherConflict(c.charId, 'replace');
                                                            else resolveOtherConflict(c.charId, 'storage');
                                                        }}>{t?.character_name || `ID ${c.charId}`}</button>
                                                    );
                                                })}
                                            </div>
                                        </>
                                    )}
                                </div>
                            )}

                            <div className="form-actions">
                                <button type="button" className="btn-success" onClick={handleAddItem} disabled={!selectedItem}>
                                    Выдать{giveToOthersEnabled && giveToOthers.length > 0 ? ` (${giveToOthers.length + 1})` : ''}
                                </button>
                            </div>
                        </>
                    )}
                </div>
            </Modal>

            <Modal isOpen={isSkillModalOpen} onClose={() => setIsSkillModalOpen(false)} title="Выдать навык">
                <div className="modal-form">
                    <div className="filters-bar" style={{ padding: '10px', background: 'var(--bg-recessed)', borderRadius: 'var(--radius-md)' }}>
                        <input placeholder="Поиск..." value={modalSearch} onChange={(e) => setModalSearch(e.target.value)} className="search-input" />
                        <select value={modalCategory} onChange={(e) => setModalCategory(e.target.value)}>
                            <option value="all">Все</option><option value="base">Базовые</option><option value="attack">Атаки</option><option value="magic">Магия</option><option value="custom">Кастомные</option>
                        </select>
                    </div>
                    <div className="modal-skill-list">
                        {filteredSkillsForModal.length === 0 ? <p style={{ textAlign: 'center', color: 'var(--text-muted)' }}>Нет доступных навыков</p> : filteredSkillsForModal.map(s => (
                            <div key={s.id} className={`modal-skill-item ${selectedSkill?.id === s.id ? 'selected' : ''}`} onClick={() => setSelectedSkill(s)}>
                                <div><strong>{s.name}</strong> <span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>({CATEGORY_LABELS[s.category] || s.category})</span></div>
                                <span>{selectedSkill?.id === s.id ? '✅' : '➕'}</span>
                            </div>
                        ))}
                    </div>
                    <div className="form-row"><label>Начальный ОП:</label><input type="number" value={skillExp} onChange={(e) => setSkillExp(Number(e.target.value))} /></div>
                    <div className="form-actions"><button className="btn-success" onClick={handleAddSkill} disabled={!selectedSkill}>Выдать</button></div>
                </div>
            </Modal>

            <Modal isOpen={isSpellModalOpen} onClose={() => setIsSpellModalOpen(false)} title="Выдать заклинание">
                <div className="modal-form">
                    <div className="filters-bar" style={{ padding: '10px', background: 'var(--bg-recessed)', borderRadius: 'var(--radius-md)' }}>
                        <input placeholder="Поиск..." value={modalSearch} onChange={(e) => setModalSearch(e.target.value)} className="search-input" />
                        <select value={modalCategory} onChange={(e) => setModalCategory(e.target.value)}>
                            <option value="all">Все круги</option>{circles.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
                        </select>
                    </div>
                    <div className="modal-skill-list">
                        {filteredSpellsForModal.length === 0 ? <p style={{ textAlign: 'center', color: 'var(--text-muted)' }}>Нет доступных заклинаний</p> : filteredSpellsForModal.map(s => (
                            <div key={s.id} className={`modal-skill-item ${selectedSpell?.id === s.id ? 'selected' : ''}`} onClick={() => setSelectedSpell(s)}>
                                <div><strong>{s.name}</strong> <span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>({getCircleName(s.circle_id)})</span></div>
                                <span>{selectedSpell?.id === s.id ? '✅' : '➕'}</span>
                            </div>
                        ))}
                    </div>
                    <div className="form-actions"><button className="btn-success" onClick={handleAddSpell} disabled={!selectedSpell}>Выдать</button></div>
                </div>
            </Modal>

            <MagazineModal
                isOpen={!!magazineTarget}
                onClose={() => setMagazineTarget(null)}
                target={magazineTarget}
                items={items}
                allItems={allItems}
                charId={id}
                onApplied={loadData}
            />

            <StripperClipModal
                isOpen={!!stripperClipTarget}
                onClose={() => setStripperClipTarget(null)}
                charItem={stripperClipTarget}
                allItems={allItems}
                onApplied={loadData}
            />
        </div>
    );
}