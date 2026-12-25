import { useEffect, useState, useMemo } from 'react';
import api from '../api';
import { ICONS } from '../icons';
import './Economy.css';

export default function Economy() {
    const [activeTab, setActiveTab] = useState('rates');

    const [rates, setRates] = useState({ gold_to_silver: 20, silver_to_copper: 10 });
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');

    const [items, setItems] = useState([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [cart, setCart] = useState([]);

    const [characters, setCharacters] = useState([]);
    const [selectedCharId, setSelectedCharId] = useState('');
    const [charSearch, setCharSearch] = useState('');
    const [buying, setBuying] = useState(false);
    const [buyError, setBuyError] = useState('');
    const [buySuccess, setBuySuccess] = useState('');

    const [cg, setCg] = useState({ gold: 0, silver: 0, copper: 0 });
    const [ccInput, setCcInput] = useState('');

    useEffect(() => {
        const loadData = async () => {
            try {
                const [ratesRes, itemsRes, charsRes] = await Promise.all([
                    api.get('/economy/rates'),
                    api.get('/items'),
                    api.get('/characters')
                ]);
                setRates(ratesRes.data);
                setItems(itemsRes.data);
                setCharacters(charsRes.data);
            } catch (err) {
                setError(err.response?.data?.error || 'Ошибка загрузки');
            }
        };
        loadData();
    }, []);

    const formatCurrency = (amount) => {
        if (!amount || amount === 0) return '0 🥉';
        const g2c = (rates.gold_to_silver || 20) * (rates.silver_to_copper || 10);
        const gold = Math.floor(amount / g2c);
        const remainder = amount % g2c;
        const silver = Math.floor(remainder / (rates.silver_to_copper || 10));
        const copper = remainder % (rates.silver_to_copper || 10);
        const parts = [];
        if (gold > 0) parts.push(`${gold} 🥇`);
        if (silver > 0) parts.push(`${silver} 🥈`);
        if (copper > 0) parts.push(`${copper} 🥉`);
        return parts.join(' ') || '0 🥉';
    };

    const handleSaveRates = async (e) => {
        e.preventDefault();
        setSaving(true);
        setMessage('');
        setError('');
        try {
            await api.put('/economy/rates', rates);
            setMessage('✅ Курсы сохранены');
            setTimeout(() => setMessage(''), 3000);
        } catch (err) {
            setError(err.response?.data?.error || 'Ошибка сохранения');
        } finally {
            setSaving(false);
        }
    };

    const filteredItems = useMemo(() => {
        return items.filter(i => i.name.toLowerCase().includes(searchTerm.toLowerCase()));
    }, [items, searchTerm]);

    const addToCart = (item) => {
        const existing = cart.find(c => c.item.id === item.id);
        if (existing) {
            setCart(cart.map(c => c.item.id === item.id ? { ...c, quantity: c.quantity + 1 } : c));
        } else {
            setCart([...cart, { item, quantity: 1 }]);
        }
        setBuyError('');
        setBuySuccess('');
    };

    const removeFromCart = (itemId) => {
        setCart(cart.filter(c => c.item.id !== itemId));
    };

    const updateQuantity = (itemId, qty) => {
        const q = Math.max(1, Number(qty) || 1);
        setCart(cart.map(c => c.item.id === itemId ? { ...c, quantity: q } : c));
    };

    const totalPrice = cart.reduce((sum, c) => sum + (c.item.price * c.quantity), 0);

    const selectedChar = characters.find(c => c.id === Number(selectedCharId));

    const filteredCharacters = useMemo(() => {
        const q = charSearch.trim().toLowerCase();
        if (!q) return characters;
        return characters.filter(c =>
            c.character_name.toLowerCase().includes(q) ||
            c.character_id.toLowerCase().includes(q)
        );
    }, [characters, charSearch]);

    const canBuy = selectedCharId && cart.length > 0 && selectedChar && selectedChar.money >= totalPrice;

    const handlePurchase = async () => {
        if (!canBuy) return;
        setBuying(true);
        setBuyError('');
        setBuySuccess('');
        try {
            const payload = {
                character_id: Number(selectedCharId),
                items: cart.map(c => ({ item_id: c.item.id, quantity: c.quantity }))
            };
            const res = await api.post('/economy/purchase', payload);
            setBuySuccess(`✅ Куплено на ${formatCurrency(res.data.total)}. Осталось: ${formatCurrency(res.data.new_money)}`);
            setCart([]);
            const charsRes = await api.get('/characters');
            setCharacters(charsRes.data);
            setTimeout(() => setBuySuccess(''), 6000);
        } catch (err) {
            setBuyError(err.response?.data?.error || 'Ошибка покупки');
        } finally {
            setBuying(false);
        }
    };

    const gToC = (rates.gold_to_silver || 20) * (rates.silver_to_copper || 10);

    const totalCopperFromInputs =
        (Number(cg.gold) || 0) * gToC +
        (Number(cg.silver) || 0) * (rates.silver_to_copper || 10) +
        (Number(cg.copper) || 0);

    const reverseParts = useMemo(() => {
        const amount = Math.max(0, Number(ccInput) || 0);
        const g = Math.floor(amount / gToC);
        const rem = amount % gToC;
        const s = Math.floor(rem / (rates.silver_to_copper || 10));
        const c = rem % (rates.silver_to_copper || 10);
        return { gold: g, silver: s, copper: c };
    }, [ccInput, gToC, rates.silver_to_copper]);

    return (
        <div className="economy-page page-container">
            <div className="page-header-area">
                <div className="header-top">
                    <h1 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ display: 'inline-flex' }} dangerouslySetInnerHTML={{ __html: ICONS.economy }} />
                        Экономика
                    </h1>
                </div>
                <div className="tabs-bar">
                    <button className={activeTab === 'rates' ? 'tab-btn active' : 'tab-btn'} onClick={() => setActiveTab('rates')}>
                        ⚖️ Курсы валют
                    </button>
                    <button className={activeTab === 'calc' ? 'tab-btn active' : 'tab-btn'} onClick={() => setActiveTab('calc')}>
                        🧮 Калькулятор и Прайс-лист
                    </button>
                    <button className={activeTab === 'currency' ? 'tab-btn active' : 'tab-btn'} onClick={() => setActiveTab('currency')}>
                        💱 Конвертер валют
                    </button>
                </div>
            </div>

            <div className="table-scroll-area">
                {activeTab === 'rates' && (
                    <div className="economy-card">
                        <h2>Курсы валют</h2>
                        <p className="economy-hint">Определите, сколько единиц младшей валюты содержится в одной единице старшей.</p>

                        <form onSubmit={handleSaveRates} className="economy-form">
                            <div className="form-row">
                                <label>🥇 1 Золото = ? 🥈 Серебра</label>
                                <input type="number" min="1" value={rates.gold_to_silver} onChange={(e) => setRates({ ...rates, gold_to_silver: Number(e.target.value) })} required />
                            </div>
                            <div className="form-row">
                                <label>🥈 1 Серебро = ? 🥉 Меди</label>
                                <input type="number" min="1" value={rates.silver_to_copper} onChange={(e) => setRates({ ...rates, silver_to_copper: Number(e.target.value) })} required />
                            </div>
                            <div className="form-row">
                                <label>🥇 1 Золото = ? 🥉 Меди (вычислено)</label>
                                <input type="text" value={rates.gold_to_silver * rates.silver_to_copper} disabled />
                            </div>
                            {message && <p className="success-msg">{message}</p>}
                            {error && <p className="error-msg">{error}</p>}
                            <div className="form-actions">
                                <button type="submit" className="btn-success" disabled={saving}>{saving ? 'Сохранение...' : '💾 Сохранить курсы'}</button>
                            </div>
                        </form>
                    </div>
                )}

                {activeTab === 'calc' && (
                    <div className="calc-layout">
                        <div className="calc-items">
                            <h2>Прайс-лист предметов</h2>
                            <input
                                placeholder="🔍 Поиск предмета..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                style={{ marginBottom: '16px' }}
                            />
                            <table className="data-table">
                                <thead>
                                    <tr>
                                        <th>Предмет</th>
                                        <th>Стоимость</th>
                                        <th>Действие</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredItems.map(item => (
                                        <tr key={item.id}>
                                            <td>
                                                <div>{item.name}</div>
                                                <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>ID: {item.id}</div>
                                            </td>
                                            <td>{formatCurrency(item.price)}</td>
                                            <td>
                                                <button className="btn-primary small" onClick={() => addToCart(item)}>➕</button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        <div className="calc-cart">
                            <h2>Корзина</h2>

                            <div className="form-row" style={{ marginBottom: '12px' }}>
                                <label>Персонаж-покупатель</label>
                                <input
                                    type="text"
                                    placeholder="🔍 Поиск по имени или тегу..."
                                    value={charSearch}
                                    onChange={(e) => setCharSearch(e.target.value)}
                                    style={{ marginBottom: '6px' }}
                                />
                                <select value={selectedCharId} onChange={(e) => setSelectedCharId(e.target.value)}>
                                    <option value="">-- Выберите персонажа --</option>
                                    {filteredCharacters.map(c => (
                                        <option key={c.id} value={c.id}>
                                            {c.character_name} ({c.character_id}) — {formatCurrency(c.money)}
                                        </option>
                                    ))}
                                </select>
                                {selectedChar && (
                                    <small style={{ color: 'var(--text-muted)' }}>
                                        💰 В кошельке: {formatCurrency(selectedChar.money)} ({selectedChar.money} 🥉)
                                    </small>
                                )}
                            </div>

                            {cart.length === 0 ? (
                                <p style={{ color: 'var(--text-muted)' }}>Добавьте предметы для расчёта.</p>
                            ) : (
                                <div className="cart-list">
                                    {cart.map(c => (
                                        <div key={c.item.id} className="cart-item">
                                            <div style={{ flex: 1 }}>{c.item.name}</div>
                                            <input
                                                type="number"
                                                min="1"
                                                value={c.quantity}
                                                onChange={(e) => updateQuantity(c.item.id, e.target.value)}
                                                style={{ width: '60px', padding: '4px', marginRight: '10px' }}
                                            />
                                            <div style={{ width: '100px', textAlign: 'right', marginRight: '10px' }}>
                                                {formatCurrency(c.item.price * c.quantity)}
                                            </div>
                                            <button className="btn-danger small" onClick={() => removeFromCart(c.item.id)}>✖</button>
                                        </div>
                                    ))}
                                    <div className="cart-total">
                                        <strong>Итого: {formatCurrency(totalPrice)}</strong>
                                        <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '4px' }}>
                                            (Всего в меди: {totalPrice} 🥉)
                                        </div>
                                    </div>
                                </div>
                            )}

                            {selectedChar && cart.length > 0 && selectedChar.money < totalPrice && (
                                <p className="error-msg" style={{ marginTop: '10px' }}>
                                    ❌ Не хватает {formatCurrency(totalPrice - selectedChar.money)}
                                </p>
                            )}
                            {buyError && <p className="error-msg" style={{ marginTop: '10px' }}>{buyError}</p>}
                            {buySuccess && <p className="success-msg" style={{ marginTop: '10px' }}>{buySuccess}</p>}

                            <div className="form-actions" style={{ marginTop: '12px' }}>
                                <button
                                    type="button"
                                    className="btn-success"
                                    onClick={handlePurchase}
                                    disabled={!canBuy || buying}
                                >
                                    {buying ? 'Покупка...' : '💳 Купить'}
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {activeTab === 'currency' && (
                    <div className="economy-card">
                        <h2>Конвертер валют</h2>
                        <p className="economy-hint">Отдельный калькулятор для РП-моментов. Не привязан к персонажу, использует текущие курсы.</p>

                        <div className="converter-section">
                            <h3>→ В медь</h3>
                            <div className="form-row-split">
                                <div className="form-row">
                                    <label>🥇 Золото</label>
                                    <input type="number" min="0" value={cg.gold} onChange={(e) => setCg({ ...cg, gold: Math.max(0, Number(e.target.value) || 0) })} />
                                </div>
                                <div className="form-row">
                                    <label>🥈 Серебро</label>
                                    <input type="number" min="0" value={cg.silver} onChange={(e) => setCg({ ...cg, silver: Math.max(0, Number(e.target.value) || 0) })} />
                                </div>
                                <div className="form-row">
                                    <label>🥉 Медь</label>
                                    <input type="number" min="0" value={cg.copper} onChange={(e) => setCg({ ...cg, copper: Math.max(0, Number(e.target.value) || 0) })} />
                                </div>
                            </div>
                            <div className="converter-result">
                                <strong>Итого: {totalCopperFromInputs} 🥉</strong>
                            </div>
                        </div>

                        <div className="converter-section">
                            <h3>← Из меди</h3>
                            <div className="form-row">
                                <label>🥉 Медь (ввод)</label>
                                <input type="number" min="0" value={ccInput} onChange={(e) => setCcInput(e.target.value)} placeholder="Например: 7900" />
                            </div>
                            <div className="converter-result">
                                <strong>
                                    {reverseParts.gold} 🥇 {reverseParts.silver} 🥈 {reverseParts.copper} 🥉
                                </strong>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}