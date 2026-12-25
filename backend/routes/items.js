const express = require('express');
const router = express.Router();
const supabase = require('../config/supabase');

router.get('/', async (req, res) => {
    const { data, error } = await supabase
        .from('items')
        .select('*, skills(name), calibers(name)')
        .order('id');
    if (error) return res.status(500).json({ error: error.message });
    res.json(data);
});

router.post('/', async (req, res) => {
    const itemData = req.body;
    if (!itemData.name || !itemData.type) return res.status(400).json({ error: 'Поля "name" и "type" обязательны' });

    const isDamageItem = ['weapon', 'ranged', 'magic_ranged', 'magic_weapon', 'staff', 'shield'].includes(itemData.type) ||
                         (itemData.type === 'consumable' && ['throwable', 'one_time_use', 'ammo'].includes(itemData.consumable_type));

    if (!isDamageItem) {
        itemData.damage_dice = 0;
        itemData.guaranteed_damage = 0;
    }

    if (!['weapon', 'ranged', 'magic_ranged', 'magic_weapon', 'staff', 'shield'].includes(itemData.type)) {
        itemData.skill_id = null;
        itemData.is_two_handed = false;
        itemData.rune_slots_max = 0;
        itemData.is_firearm = false;
    }

    if (!['ranged', 'magazine'].includes(itemData.type) && !(itemData.type === 'consumable' && ['ammo', 'stripper_clip'].includes(itemData.consumable_type))) {
        itemData.caliber_id = null;
        itemData.magazine_capacity = 0;
        itemData.is_internal_magazine = true;
    }

    if (itemData.type === 'magic_ranged') {
        itemData.caliber_id = null;
        itemData.magazine_capacity = 0;
        itemData.is_internal_magazine = true;
        itemData.is_firearm = false;
    }
    if (itemData.type === 'staff') {
        itemData.rune_slots_max = 0;
        itemData.caliber_id = null;
        itemData.magazine_capacity = 0;
        itemData.is_firearm = false;
    }
    if (itemData.type === 'shield') {
        itemData.is_two_handed = false;
        itemData.rune_slots_max = 0;
        itemData.caliber_id = null;
        itemData.magazine_capacity = 0;
        itemData.is_firearm = false;
        itemData.is_internal_magazine = true;
    }
    if (itemData.type === 'ranged') {
        if (!itemData.is_internal_magazine) {
            itemData.magazine_capacity = 0;
        }
    }
    if (itemData.type === 'gear') {
        itemData.skill_id = null;
        itemData.is_two_handed = false;
        itemData.rune_slots_max = 0;
        itemData.is_firearm = false;
        itemData.caliber_id = null;
        itemData.magazine_capacity = 0;
        itemData.is_internal_magazine = true;
    }

    if (itemData.type !== 'consumable') {
        itemData.consumable_type = null;
        itemData.effect_value = 0;
        itemData.effect_text = null;
        itemData.consumable_effects = null;
        itemData.ammo_type_id = null;
    } else if (itemData.consumable_type !== 'combined') {
        itemData.consumable_effects = null;
        if (itemData.consumable_type !== 'stripper_clip') {
            itemData.ammo_type_id = null;
        }
    }

    if (itemData.type !== 'ranged') {
        itemData.melee_damage_dice = 0;
        itemData.melee_guaranteed_damage = 0;
        itemData.melee_damage_stat = 'strength';
        itemData.is_burst = false;
        itemData.burst_recoil = 0;
    }

    const keepDurability = ['weapon', 'ranged', 'magic_weapon', 'magic_ranged', 'staff', 'shield'].includes(itemData.type) ||
        (itemData.type === 'consumable' && ['food', 'medicine', 'mana', 'combined', 'repair'].includes(itemData.consumable_type));
    if (!keepDurability) {
        itemData.max_durability = 0;
    }

    const { data, error } = await supabase.from('items').insert([itemData]).select();
    if (error) return res.status(500).json({ error: error.message });
    res.json(data[0]);
});

router.put('/:id', async (req, res) => {
    const itemId = Number(req.params.id);

    // Тянем текущую запись, чтобы частичные апдейты (например, только ammo_type_id) работали
    const { data: existing, error: fetchErr } = await supabase
        .from('items').select('*').eq('id', itemId).single();
    if (fetchErr || !existing) return res.status(404).json({ error: 'Предмет не найден' });

    // Мёржим: поля из body перекрывают текущие; остальные остаются как были
    const itemData = { ...existing, ...req.body };

    if (!itemData.name || !itemData.type) return res.status(400).json({ error: 'Поля "name" и "type" обязательны' });

    const isDamageItem = ['weapon', 'ranged', 'magic_ranged', 'magic_weapon', 'staff', 'shield'].includes(itemData.type) ||
                         (itemData.type === 'consumable' && ['throwable', 'one_time_use', 'ammo'].includes(itemData.consumable_type));

    if (!isDamageItem) {
        itemData.damage_dice = 0;
        itemData.guaranteed_damage = 0;
    }

    if (!['weapon', 'ranged', 'magic_ranged', 'magic_weapon', 'staff', 'shield'].includes(itemData.type)) {
        itemData.skill_id = null;
        itemData.is_two_handed = false;
        itemData.rune_slots_max = 0;
        itemData.is_firearm = false;
    }

    if (!['ranged', 'magazine'].includes(itemData.type) && !(itemData.type === 'consumable' && ['ammo', 'stripper_clip'].includes(itemData.consumable_type))) {
        itemData.caliber_id = null;
        itemData.magazine_capacity = 0;
        itemData.is_internal_magazine = true;
    }

    if (itemData.type === 'magic_ranged') {
        itemData.caliber_id = null;
        itemData.magazine_capacity = 0;
        itemData.is_internal_magazine = true;
        itemData.is_firearm = false;
    }
    if (itemData.type === 'staff') {
        itemData.rune_slots_max = 0;
        itemData.caliber_id = null;
        itemData.magazine_capacity = 0;
        itemData.is_firearm = false;
    }
    if (itemData.type === 'shield') {
        itemData.is_two_handed = false;
        itemData.rune_slots_max = 0;
        itemData.caliber_id = null;
        itemData.magazine_capacity = 0;
        itemData.is_firearm = false;
        itemData.is_internal_magazine = true;
    }
    if (itemData.type === 'ranged') {
        if (!itemData.is_internal_magazine) {
            itemData.magazine_capacity = 0;
        }
    }
    if (itemData.type === 'gear') {
        itemData.skill_id = null;
        itemData.is_two_handed = false;
        itemData.rune_slots_max = 0;
        itemData.is_firearm = false;
        itemData.caliber_id = null;
        itemData.magazine_capacity = 0;
        itemData.is_internal_magazine = true;
    }

    if (itemData.type !== 'consumable') {
        itemData.consumable_type = null;
        itemData.effect_value = 0;
        itemData.effect_text = null;
        itemData.consumable_effects = null;
        itemData.ammo_type_id = null;
    } else if (itemData.consumable_type !== 'combined') {
        itemData.consumable_effects = null;
        if (itemData.consumable_type !== 'stripper_clip') {
            itemData.ammo_type_id = null;
        }
    }

    if (itemData.type !== 'ranged') {
        itemData.melee_damage_dice = 0;
        itemData.melee_guaranteed_damage = 0;
        itemData.melee_damage_stat = 'strength';
        itemData.is_burst = false;
        itemData.burst_recoil = 0;
    }

    const keepDurability = ['weapon', 'ranged', 'magic_weapon', 'magic_ranged', 'staff', 'shield'].includes(itemData.type) ||
        (itemData.type === 'consumable' && ['food', 'medicine', 'mana', 'combined', 'repair'].includes(itemData.consumable_type));
    if (!keepDurability) {
        itemData.max_durability = 0;
    }

    const { data, error } = await supabase.from('items').update(itemData).eq('id', itemId).select();
    if (error) return res.status(500).json({ error: error.message });
    res.json(data[0]);
});

router.delete('/:id', async (req, res) => {
    const { data: check } = await supabase.from('character_items').select('id').eq('item_id', Number(req.params.id)).limit(1);
    if (check && check.length > 0) return res.status(400).json({ error: 'Предмет в инвентаре игрока.' });

    await supabase.from('item_runes').delete().eq('item_id', Number(req.params.id));
    const { error } = await supabase.from('items').delete().eq('id', Number(req.params.id));
    if (error) return res.status(500).json({ error: error.message });
    res.json({ success: true });
});

// ==================== РУНЫ НА ОРУЖИИ ====================

router.get('/:id/runes', async (req, res) => {
    const itemId = Number(req.params.id);
    const { data, error } = await supabase
        .from('item_runes')
        .select('id, rune_id, slot_index, runes(name, type, guaranteed_damage, durability_bonus)')
        .eq('item_id', itemId)
        .order('slot_index');
    if (error) return res.status(500).json({ error: error.message });
    res.json(data);
});

router.post('/:id/runes', async (req, res) => {
    const itemId = Number(req.params.id);
    const { rune_id, slot_index } = req.body;

    try {
        const { data: item, error: itemErr } = await supabase.from('items').select('rune_slots_max').eq('id', itemId).single();
        if (itemErr || !item) return res.status(404).json({ error: 'Предмет не найден' });

        const { count, error: countErr } = await supabase.from('item_runes').select('id', { count: 'exact', head: true }).eq('item_id', itemId);
        if (countErr) return res.status(500).json({ error: countErr.message });

        if ((count || 0) >= (item.rune_slots_max || 0)) {
            return res.status(400).json({ error: `У предмета нет свободных слотов под руны (макс: ${item.rune_slots_max})` });
        }

        const { data, error } = await supabase.from('item_runes').insert([{ item_id: itemId, rune_id, slot_index: slot_index || 1 }]).select();
        if (error) return res.status(500).json({ error: error.message });
        res.json(data[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.delete('/:id/runes/:rune_link_id', async (req, res) => {
    const linkId = Number(req.params.rune_link_id);
    const { error } = await supabase.from('item_runes').delete().eq('id', linkId);
    if (error) return res.status(500).json({ error: error.message });
    res.json({ success: true });
});

module.exports = router;