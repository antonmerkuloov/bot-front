const express = require('express');
const router = express.Router();
const supabase = require('../config/supabase');

// 1. Получить текущие курсы
router.get('/rates', async (req, res) => {
    const { data, error } = await supabase
        .from('settings')
        .select('value')
        .eq('key', 'currency_rates')
        .single();

    if (error) return res.status(500).json({ error: error.message });
    res.json(data?.value || { gold_to_silver: 20, silver_to_copper: 10 });
});

// 2. Обновить курсы
router.put('/rates', async (req, res) => {
    const { gold_to_silver, silver_to_copper } = req.body;

    if (!gold_to_silver || !silver_to_copper) {
        return res.status(400).json({ error: 'Поля "gold_to_silver" и "silver_to_copper" обязательны' });
    }

    const newRates = { gold_to_silver: Number(gold_to_silver), silver_to_copper: Number(silver_to_copper) };

    const { error } = await supabase
        .from('settings')
        .update({ value: newRates })
        .eq('key', 'currency_rates');

    if (error) return res.status(500).json({ error: error.message });
    res.json(newRates);
});

// 3. Покупка предметов за средства персонажа
// body: { character_id: number, items: [{ item_id: number, quantity: number }] }
router.post('/purchase', async (req, res) => {
    const { character_id, items: purchaseItems } = req.body;

    if (!character_id || !Array.isArray(purchaseItems) || purchaseItems.length === 0) {
        return res.status(400).json({ error: 'character_id и items обязательны' });
    }

    try {
        // 1. Персонаж
        const { data: char, error: charErr } = await supabase
            .from('characters')
            .select('id, money, character_name')
            .eq('id', character_id)
            .single();

        if (charErr || !char) return res.status(404).json({ error: 'Персонаж не найден' });

        // 2. Предметы и цены
        const itemIds = [...new Set(purchaseItems.map(i => Number(i.item_id)))];
        const { data: itemDetails, error: itemErr } = await supabase
            .from('items')
            .select('id, name, price, max_durability')
            .in('id', itemIds);

        if (itemErr) return res.status(500).json({ error: itemErr.message });

        const itemMap = {};
        (itemDetails || []).forEach(i => { itemMap[i.id] = i; });

        // 3. Нормализация + подсчёт суммы
        const normalized = [];
        let total = 0;
        for (const pi of purchaseItems) {
            const item = itemMap[Number(pi.item_id)];
            if (!item) return res.status(400).json({ error: `Предмет ID ${pi.item_id} не найден` });
            const qty = Math.max(1, parseInt(pi.quantity, 10) || 1);
            total += (item.price || 0) * qty;
            normalized.push({ item, qty });
        }

        // 4. Проверка денег
        const currentMoney = char.money || 0;
        if (currentMoney < total) {
            return res.status(400).json({
                error: `Недостаточно средств: нужно ${total} меди, у персонажа ${currentMoney}`,
                need: total,
                have: currentMoney
            });
        }

        // 5. Списание денег
        const newMoney = currentMoney - total;
        const { error: moneyErr } = await supabase
            .from('characters')
            .update({ money: newMoney })
            .eq('id', character_id);

        if (moneyErr) return res.status(500).json({ error: moneyErr.message });

        // 6. Выдача предметов в storage (стакирование по item_id в storage с quick_slot = null)
        for (const { item, qty } of normalized) {
            const { data: existing } = await supabase
                .from('character_items')
                .select('id, quantity')
                .eq('character_id', character_id)
                .eq('item_id', item.id)
                .eq('slot', 'storage')
                .is('quick_slot', null)
                .limit(1);

            if (existing && existing.length > 0) {
                await supabase
                    .from('character_items')
                    .update({ quantity: existing[0].quantity + qty })
                    .eq('id', existing[0].id);
            } else {
                await supabase
                    .from('character_items')
                    .insert([{
                        character_id,
                        item_id: item.id,
                        slot: 'storage',
                        quick_slot: null,
                        quantity: qty,
                        durability_current: item.max_durability || 0,
                        current_ammo: 0
                    }]);
            }
        }

        res.json({
            success: true,
            total,
            new_money: newMoney,
            character_name: char.character_name
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;