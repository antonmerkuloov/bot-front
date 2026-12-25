const express = require('express');
const router = express.Router();
const supabase = require('../config/supabase');

// ================= СПИСОК ПЕРСОНАЖЕЙ =================
router.get('/', async (req, res) => {
    const { data, error } = await supabase
        .from('characters')
        .select('id, character_id, character_name, is_main, stamina, max_stamina, manna, max_manna, blood, max_blood, armor, max_armor, money, jc')
        .order('character_name');
    if (error) return res.status(500).json({ error: error.message });
    res.json(data);
});

// ================= СОЗДАНИЕ ПЕРСОНАЖА =================
router.post('/', async (req, res) => {
    const { character_name, character_id, discord_id } = req.body;
    if (!character_name || !character_id || discord_id === undefined || discord_id === null || discord_id === '') {
        return res.status(400).json({ error: 'character_name, character_id и discord_id обязательны' });
    }
    const cleanName = String(character_name).trim();
    const cleanTag = String(character_id).trim();
    const cleanDiscordId = String(discord_id).trim();
    if (!cleanName || !cleanTag) return res.status(400).json({ error: 'Имя и тег не могут быть пустыми' });
    if (!/^\d{1,20}$/.test(cleanDiscordId)) return res.status(400).json({ error: 'discord_id должен быть числом (строка цифр)' });

    try {
        const { data: existing } = await supabase.from('characters').select('id')
            .eq('discord_id', cleanDiscordId).eq('character_id', cleanTag).limit(1);
        if (existing && existing.length > 0) return res.status(400).json({ error: `Персонаж с тегом "${cleanTag}" уже существует у этого пользователя` });

        const { data: userChars } = await supabase.from('characters').select('id').eq('discord_id', cleanDiscordId);
        const isMain = !userChars || userChars.length === 0;

        const { data, error } = await supabase.from('characters').insert([{
            character_name: cleanName, character_id: cleanTag, discord_id: cleanDiscordId,
            stamina: 250, max_stamina: 250, blood: 2000, max_blood: 2000,
            manna: 0, max_manna: 0, armor: 0, max_armor: 0, jc: 0, money: 100, is_main: isMain,
        }]).select();
        if (error) return res.status(500).json({ error: error.message });
        res.json(data[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ================= АТРИБУТЫ ПЕРСОНАЖА =================
router.get('/:id', async (req, res) => {
    const { data, error } = await supabase.from('characters').select('*').eq('id', req.params.id).single();
    if (error) return res.status(500).json({ error: error.message });
    res.json(data);
});

router.put('/:id', async (req, res) => {
    try {
        const payload = req.body;
        const { data: char } = await supabase.from('characters').select('*').eq('id', req.params.id).single();
        if (!char) return res.status(404).json({ error: 'Персонаж не найден' });

        const max_stamina = payload.max_stamina !== undefined ? Math.max(0, payload.max_stamina) : char.max_stamina;
        const max_manna = payload.max_manna !== undefined ? Math.max(0, payload.max_manna) : char.max_manna;
        const max_blood = payload.max_blood !== undefined ? Math.max(0, payload.max_blood) : char.max_blood;
        const max_armor = payload.max_armor !== undefined ? Math.max(0, payload.max_armor) : char.max_armor;

        const stamina = Math.max(0, Math.min(payload.stamina !== undefined ? payload.stamina : char.stamina, max_stamina));
        const manna = Math.max(0, Math.min(payload.manna !== undefined ? payload.manna : char.manna, max_manna));
        const blood = Math.max(0, Math.min(payload.blood !== undefined ? payload.blood : char.blood, max_blood));
        const armor = Math.max(0, Math.min(payload.armor !== undefined ? payload.armor : char.armor, max_armor));

        const money = Math.max(0, payload.money !== undefined ? payload.money : char.money);
        const jc = Math.max(0, payload.jc !== undefined ? payload.jc : char.jc);

        const { data, error } = await supabase.from('characters').update({
            stamina, max_stamina, manna, max_manna, blood, max_blood, armor, max_armor, money, jc
        }).eq('id', req.params.id).select();
        if (error) throw error;
        res.json(data[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ================= НАВЫКИ ПЕРСОНАЖА =================
router.get('/:id/skills', async (req, res) => {
    const { data, error } = await supabase.from('character_skills')
        .select('*, skills(name, category, magic_circle_id, is_absolute_allowed)')
        .eq('character_id', req.params.id);
    if (error) return res.status(500).json({ error: error.message });
    res.json(data);
});

router.post('/:id/skills', async (req, res) => {
    const { skill_id, experience, is_absolute_allowed } = req.body;
    const { data, error } = await supabase.from('character_skills').insert([{
        character_id: req.params.id, skill_id, experience: experience || 0, is_absolute_allowed: is_absolute_allowed ?? null
    }]).select();
    if (error) return res.status(500).json({ error: error.message });
    res.json(data[0]);
});

router.put('/:id/skills/:skill_id', async (req, res) => {
    const { experience, is_absolute_allowed } = req.body;
    const { data, error } = await supabase.from('character_skills')
        .update({ experience, is_absolute_allowed })
        .eq('character_id', req.params.id).eq('skill_id', req.params.skill_id).select();
    if (error) return res.status(500).json({ error: error.message });
    res.json(data[0]);
});

router.delete('/:id/skills/:skill_id', async (req, res) => {
    const { error } = await supabase.from('character_skills').delete()
        .eq('character_id', req.params.id).eq('skill_id', req.params.skill_id);
    if (error) return res.status(500).json({ error: error.message });
    res.json({ success: true });
});

// ================= ИНВЕНТАРЬ ПЕРСОНАЖА =================
// Включаем in_weapon (магазин внутри оружия) — фронт фильтрует для отображения.
router.get('/:id/items', async (req, res) => {
    const { data, error } = await supabase
        .from('character_items')
        .select(`
            *,
            items!character_items_item_id_fkey(
                id, name, type, max_durability, damage_dice, guaranteed_damage,
                damage_stat, magazine_capacity, caliber_id, is_internal_magazine,
                effect_value, consumable_type, short_name, image_url,
                melee_damage_dice, melee_guaranteed_damage, melee_damage_stat,
                is_burst, burst_recoil, is_two_handed, price, ammo_type_id
            ),
            loaded_ammo:items!character_items_loaded_ammo_id_fkey(name, short_name, damage_dice, guaranteed_damage, effect_text),
            loaded_magazine:character_items!loaded_magazine_id(
                id, item_id, current_ammo, loaded_ammo_id, quantity,
                items!character_items_item_id_fkey(name, magazine_capacity, caliber_id, short_name)
            )
        `)
        .eq('character_id', req.params.id);
    if (error) return res.status(500).json({ error: error.message });
    res.json(data);
});

// Вспомогательная: проверка конфликта слота
async function checkSlotConflict(charId, itemId, slot, quickSlot, quantity) {
    if (slot === 'storage') return null;

    if (slot === 'quick_slot') {
        const qs = parseInt(quickSlot, 10);
        if (!qs || qs < 1 || qs > 8) return { slot, error: 'Некорректный номер быстрого слота (1-8)' };
        const { data } = await supabase.from('character_items')
            .select('id, item_id, quantity, items!character_items_item_id_fkey(name)')
            .eq('character_id', charId).eq('slot', 'quick_slot').eq('quick_slot', qs);
        if (data && data.length > 0) {
            if (Number(data[0].item_id) === Number(itemId)) return null;
            return {
                slot, quick_slot: qs,
                occupied: data.map(r => ({ id: r.id, item_id: r.item_id, name: r.items?.name, quantity: r.quantity })),
            };
        }
        return null;
    }

    if (slot === 'belt') {
        const { data } = await supabase.from('character_items')
            .select('id, item_id, quantity, items!character_items_item_id_fkey(name)')
            .eq('character_id', charId).eq('slot', 'belt');
        const occupied = data || [];
        const free = 4 - occupied.length;
        if (free < quantity) {
            return {
                slot, free_belt: free, required: quantity,
                occupied: occupied.map(r => ({ id: r.id, item_id: r.item_id, name: r.items?.name, quantity: r.quantity })),
            };
        }
        return null;
    }

    if (['left_hand', 'right_hand', 'both_hands'].includes(slot)) {
        const { data } = await supabase.from('character_items')
            .select('id, item_id, slot, quantity, items!character_items_item_id_fkey(name)')
            .eq('character_id', charId).in('slot', ['left_hand', 'right_hand', 'both_hands']);
        const occupied = data || [];
        let conflicts = [];
        if (slot === 'both_hands') conflicts = occupied;
        else {
            const inSlot = occupied.filter(r => r.slot === slot);
            const inBoth = occupied.filter(r => r.slot === 'both_hands');
            conflicts = [...inSlot, ...inBoth];
        }
        if (conflicts.length > 0) {
            return {
                slot,
                occupied: conflicts.map(r => ({ id: r.id, item_id: r.item_id, slot: r.slot, name: r.items?.name, quantity: r.quantity })),
            };
        }
        return null;
    }

    return null;
}

router.post('/:id/items', async (req, res) => {
    const { item_id, slot, quick_slot, quantity, durability_current, current_ammo } = req.body;
    const charId = req.params.id;
    const targetSlot = slot || 'storage';
    let qty = Math.max(1, parseInt(quantity, 10) || 1);
    if (['left_hand', 'right_hand', 'both_hands'].includes(targetSlot)) qty = 1;

    if (targetSlot === 'in_weapon') {
        return res.status(400).json({ error: 'Слот in_weapon служебный. Используйте эндпоинт вставки магазина.' });
    }

    try {
        const conflict = await checkSlotConflict(charId, item_id, targetSlot, quick_slot, qty);
        if (conflict) return res.status(409).json({ error: 'Слот занят', conflict });

        if (targetSlot === 'storage') {
            const { data: existing } = await supabase.from('character_items')
                .select('id, quantity').eq('character_id', charId).eq('item_id', item_id)
                .eq('slot', 'storage').is('quick_slot', null).limit(1);
            if (existing && existing.length > 0) {
                const { data, error } = await supabase.from('character_items')
                    .update({ quantity: existing[0].quantity + qty }).eq('id', existing[0].id).select();
                if (error) throw error;
                return res.json(data[0]);
            }
            const { data, error } = await supabase.from('character_items').insert([{
                character_id: charId, item_id, slot: 'storage', quick_slot: null, quantity: qty,
                durability_current: durability_current || 0, current_ammo: current_ammo || 0
            }]).select();
            if (error) throw error;
            return res.json(data[0]);
        }

        if (targetSlot === 'quick_slot') {
            const qs = parseInt(quick_slot, 10);
            const { data: existing } = await supabase.from('character_items')
                .select('id, quantity').eq('character_id', charId).eq('item_id', item_id)
                .eq('slot', 'quick_slot').eq('quick_slot', qs).limit(1);
            if (existing && existing.length > 0) {
                const { data, error } = await supabase.from('character_items')
                    .update({ quantity: existing[0].quantity + qty }).eq('id', existing[0].id).select();
                if (error) throw error;
                return res.json(data[0]);
            }
            const { data, error } = await supabase.from('character_items').insert([{
                character_id: charId, item_id, slot: 'quick_slot', quick_slot: qs, quantity: qty,
                durability_current: durability_current || 0, current_ammo: current_ammo || 0
            }]).select();
            if (error) throw error;
            return res.json(data[0]);
        }

        if (targetSlot === 'belt') {
            const records = [];
            for (let i = 0; i < qty; i++) {
                records.push({
                    character_id: charId, item_id, slot: 'belt', quantity: 1,
                    durability_current: durability_current || 0, current_ammo: current_ammo || 0
                });
            }
            const { data, error } = await supabase.from('character_items').insert(records).select();
            if (error) throw error;
            return res.json(data[0]);
        }

        if (['left_hand', 'right_hand', 'both_hands'].includes(targetSlot)) {
            const { data, error } = await supabase.from('character_items').insert([{
                character_id: charId, item_id, slot: targetSlot, quantity: 1,
                durability_current: durability_current || 0, current_ammo: current_ammo || 0
            }]).select();
            if (error) throw error;
            return res.json(data[0]);
        }

        return res.status(400).json({ error: 'Неизвестный слот' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.put('/:id/items/:char_item_id', async (req, res) => {
    try {
        const { data: itemData } = await supabase
            .from('character_items')
            .select('*, items!character_items_item_id_fkey(type, max_durability, magazine_capacity, caliber_id, is_internal_magazine)')
            .eq('id', req.params.char_item_id).single();
        if (!itemData) return res.status(404).json({ error: 'Предмет не найден' });

        let newAmmo = req.body.current_ammo !== undefined ? req.body.current_ammo : itemData.current_ammo;
        let newDur = req.body.durability_current !== undefined ? req.body.durability_current : itemData.durability_current;
        let newQty = req.body.quantity !== undefined ? req.body.quantity : itemData.quantity;

        const maxDur = itemData.items?.max_durability || 0;
        let maxAmmo = itemData.items?.magazine_capacity || 0;

        if (itemData.items?.type === 'magic_ranged') {
            if (itemData.current_mag_capacity > 0) maxAmmo = itemData.current_mag_capacity;
            else {
                const { data: crystals } = await supabase.from('items').select('effect_value').eq('consumable_type', 'mana_charge');
                if (crystals && crystals.length > 0) maxAmmo = Math.max(...crystals.map(c => c.effect_value || 0));
                else maxAmmo = 99;
            }
        } else if (itemData.items?.type === 'ranged' && !itemData.items?.is_internal_magazine) {
            if (itemData.current_mag_capacity > 0) maxAmmo = itemData.current_mag_capacity;
            else {
                const { data: mags } = await supabase.from('items').select('magazine_capacity').eq('type', 'magazine').eq('caliber_id', itemData.items?.caliber_id);
                if (mags && mags.length > 0) maxAmmo = Math.max(...mags.map(m => m.magazine_capacity || 0));
                else maxAmmo = 99;
            }
        }

        newDur = Math.max(0, Math.min(newDur, maxDur));
        newAmmo = Math.max(0, Math.min(newAmmo, maxAmmo));
        newQty = Math.max(1, newQty);

        const updateData = { current_ammo: newAmmo, durability_current: newDur, quantity: newQty };
        if (req.body.loaded_ammo_id !== undefined) updateData.loaded_ammo_id = req.body.loaded_ammo_id;
        if (req.body.loaded_magazine_id !== undefined) updateData.loaded_magazine_id = req.body.loaded_magazine_id;
        if (req.body.slot !== undefined) updateData.slot = req.body.slot;
        if (req.body.quick_slot !== undefined) updateData.quick_slot = req.body.quick_slot;

        const { data, error } = await supabase.from('character_items')
            .update(updateData).eq('id', req.params.char_item_id).select();
        if (error) throw error;

        if (itemData.loaded_magazine_id && itemData.items?.type === 'ranged' && !itemData.items?.is_internal_magazine) {
            const magUpdate = { current_ammo: newAmmo };
            if (req.body.loaded_ammo_id !== undefined) magUpdate.loaded_ammo_id = req.body.loaded_ammo_id;
            await supabase.from('character_items').update(magUpdate).eq('id', itemData.loaded_magazine_id);
        }
        if (itemData.slot === 'in_weapon') {
            const { data: weapons } = await supabase.from('character_items')
                .select('id').eq('character_id', itemData.character_id).eq('loaded_magazine_id', itemData.id);
            for (const w of weapons || []) {
                const wUpdate = { current_ammo: newAmmo };
                if (req.body.loaded_ammo_id !== undefined) wUpdate.loaded_ammo_id = req.body.loaded_ammo_id;
                await supabase.from('character_items').update(wUpdate).eq('id', w.id);
            }
        }

        res.json(data[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.delete('/:id/items/:char_item_id', async (req, res) => {
    const { data: itemData } = await supabase.from('character_items')
        .select('id, slot, loaded_magazine_id').eq('id', req.params.char_item_id).single();
    if (itemData?.loaded_magazine_id) {
        await supabase.from('character_items').update({ slot: 'storage', quick_slot: null }).eq('id', itemData.loaded_magazine_id);
    }
    const { error } = await supabase.from('character_items').delete().eq('id', req.params.char_item_id);
    if (error) return res.status(500).json({ error: error.message });
    res.json({ success: true });
});

// ================= МАГАЗИН: ВСТАВКА / ИЗВЛЕЧЕНИЕ / ВОССТАНОВЛЕНИЕ =================

// Вставить съёмный магазин в оружие
router.post('/:id/items/:weapon_char_id/insert-magazine', async (req, res) => {
    try {
        const charId = req.params.id;
        const weaponId = req.params.weapon_char_id;
        const { magazine_char_id, current_ammo, loaded_ammo_id } = req.body;

        const { data: weapon } = await supabase.from('character_items')
            .select('*, items!character_items_item_id_fkey(type, is_internal_magazine, caliber_id, magazine_capacity)')
            .eq('id', weaponId).eq('character_id', charId).single();
        if (!weapon) return res.status(404).json({ error: 'Оружие не найдено' });
        if (weapon.items?.type !== 'ranged' || weapon.items?.is_internal_magazine) {
            return res.status(400).json({ error: 'Это оружие не использует съёмные магазины' });
        }
        if (weapon.loaded_magazine_id) return res.status(400).json({ error: 'В оружии уже вставлен магазин' });

        const { data: mag } = await supabase.from('character_items')
            .select('*, items!character_items_item_id_fkey(type, magazine_capacity, caliber_id)')
            .eq('id', magazine_char_id).eq('character_id', charId).single();
        if (!mag) return res.status(404).json({ error: 'Магазин не найден у персонажа' });
        if (mag.items?.type !== 'magazine') return res.status(400).json({ error: 'Это не магазин' });
        if (mag.slot === 'in_weapon') return res.status(400).json({ error: 'Магазин уже вставлен в другое оружие' });

        const cap = mag.items?.magazine_capacity || 0;
        let finalAmmo = current_ammo !== undefined ? Number(current_ammo) : (mag.current_ammo || 0);
        finalAmmo = Math.max(0, Math.min(finalAmmo, cap));
        const finalLoadedAmmo = loaded_ammo_id !== undefined ? loaded_ammo_id : (mag.loaded_ammo_id ?? null);

        await supabase.from('character_items').update({
            slot: 'in_weapon', quick_slot: null, current_ammo: finalAmmo, loaded_ammo_id: finalLoadedAmmo,
        }).eq('id', mag.id);

        const { data: updatedWeapon, error } = await supabase.from('character_items').update({
            loaded_magazine_id: mag.id,
            current_ammo: finalAmmo,
            loaded_ammo_id: finalLoadedAmmo,
            current_mag_capacity: cap,
        }).eq('id', weaponId).select();

        if (error) throw error;
        res.json({ success: true, weapon: updatedWeapon[0] });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Извлечь магазин из оружия в storage
router.post('/:id/items/:weapon_char_id/eject-magazine', async (req, res) => {
    try {
        const charId = req.params.id;
        const weaponId = req.params.weapon_char_id;

        const { data: weapon } = await supabase.from('character_items')
            .select('*').eq('id', weaponId).eq('character_id', charId).single();
        if (!weapon) return res.status(404).json({ error: 'Оружие не найдено' });
        if (!weapon.loaded_magazine_id) return res.status(400).json({ error: 'В оружии нет магазина' });

        const { data: mag } = await supabase.from('character_items')
            .select('*').eq('id', weapon.loaded_magazine_id).single();

        if (mag) {
            await supabase.from('character_items').update({
                slot: 'storage', quick_slot: null,
                current_ammo: weapon.current_ammo || 0,
                loaded_ammo_id: weapon.loaded_ammo_id ?? null,
            }).eq('id', mag.id);
        }

        const { data: updatedWeapon, error } = await supabase.from('character_items').update({
            loaded_magazine_id: null,
            current_ammo: 0,
            loaded_ammo_id: null,
            current_mag_capacity: 0,
        }).eq('id', weaponId).select();
        if (error) throw error;
        res.json({ success: true, weapon: updatedWeapon[0] });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Восстановить тип патронов на оружии (встроенный или фолбэк для съёмного)
router.post('/:id/items/:weapon_char_id/restore-ammo', async (req, res) => {
    try {
        const charId = req.params.id;
        const weaponId = req.params.weapon_char_id;
        const { loaded_ammo_id } = req.body;

        if (!loaded_ammo_id) return res.status(400).json({ error: 'loaded_ammo_id обязателен' });

        const { data: weapon } = await supabase.from('character_items')
            .select('*').eq('id', weaponId).eq('character_id', charId).single();
        if (!weapon) return res.status(404).json({ error: 'Оружие не найдено' });

        const { data: updated, error } = await supabase.from('character_items').update({
            loaded_ammo_id,
        }).eq('id', weaponId).select();
        if (error) throw error;

        if (weapon.loaded_magazine_id) {
            await supabase.from('character_items').update({ loaded_ammo_id }).eq('id', weapon.loaded_magazine_id);
        }
        res.json({ success: true, weapon: updated[0] });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ================= ЗАКЛИНАНИЯ ПЕРСОНАЖА =================
router.get('/:id/spells', async (req, res) => {
    const { data, error } = await supabase.from('character_spells')
        .select('spell_id, is_equipped, is_phantom, spells(name, circle_id)')
        .eq('character_id', req.params.id);
    if (error) return res.status(500).json({ error: error.message });
    res.json(data);
});

router.post('/:id/spells', async (req, res) => {
    try {
        const { spell_id } = req.body;
        const charId = req.params.id;
        if (!spell_id) return res.status(400).json({ error: 'ID заклинания не передан' });

        const { data: spell, error: spellErr } = await supabase.from('spells').select('circle_id').eq('id', spell_id).single();
        if (spellErr || !spell) return res.status(404).json({ error: 'Заклинание не найдено в базе' });

        const { data: charSkills } = await supabase.from('character_skills')
            .select('experience, skill_id, skills(name, magic_circle_id)')
            .eq('character_id', charId);

        let circleLevel = 0;
        const circleSkill = (charSkills || []).find(cs => cs.skills?.magic_circle_id === spell.circle_id);
        const circleExp = circleSkill ? circleSkill.experience : 0;
        if (circleExp >= 160) circleLevel = 5;
        else if (circleExp >= 140) circleLevel = 4;
        else if (circleExp >= 100) circleLevel = 3;
        else if (circleExp >= 80) circleLevel = 2;
        else if (circleExp >= 40) circleLevel = 1;

        let maxStorage = 2;
        const memorySkill = (charSkills || []).find(cs => cs.skills?.name.toLowerCase().includes('память'));
        const memExp = memorySkill ? memorySkill.experience : 0;
        if (memExp >= 40) maxStorage = Math.min(8, 3 + Math.floor((memExp - 40) / 10));

        const { data: currentSpells } = await supabase.from('character_spells')
            .select('spell_id, is_equipped, is_phantom, spells(circle_id)')
            .eq('character_id', charId);

        if ((currentSpells || []).some(s => s.spell_id === spell_id)) return res.status(400).json({ error: 'У персонажа уже есть это заклинание' });

        let equippedCount = 0, memoryCount = 0, phantomCount = 0;
        (currentSpells || []).forEach(s => {
            if (s.is_equipped && s.spells?.circle_id === spell.circle_id) equippedCount++;
            else if (!s.is_equipped && !s.is_phantom) memoryCount++;
            else if (s.is_phantom) phantomCount++;
        });

        let is_equipped = false, is_phantom = false;
        if (equippedCount < circleLevel) is_equipped = true;
        else if (memoryCount < maxStorage) is_equipped = false;
        else if (phantomCount === 0) { is_equipped = false; is_phantom = true; }
        else return res.status(400).json({ error: 'Нет свободных мест: слоты круга, память и фантомная ячейка заняты.' });

        const { error } = await supabase.from('character_spells').insert([{
            character_id: charId, spell_id, is_equipped, is_phantom
        }]);
        if (error) throw error;
        res.json({ success: true, is_equipped, is_phantom });
    } catch (err) {
        console.error("Ошибка при выдаче заклинания:", err);
        res.status(500).json({ error: err.message || 'Ошибка базы данных' });
    }
});

router.put('/:id/spells/:spell_id/status', async (req, res) => {
    const { status } = req.body;
    const charId = req.params.id;
    const spellId = req.params.spell_id;
    if (status === 'equipped') {
        const { error } = await supabase.from('character_spells').update({ is_equipped: true, is_phantom: false }).eq('character_id', charId).eq('spell_id', spellId);
        if (error) return res.status(500).json({ error: error.message });
    } else if (status === 'memory') {
        const { error } = await supabase.from('character_spells').update({ is_equipped: false, is_phantom: false }).eq('character_id', charId).eq('spell_id', spellId);
        if (error) return res.status(500).json({ error: error.message });
    } else if (status === 'phantom') {
        const { error } = await supabase.from('character_spells').update({ is_equipped: false, is_phantom: true }).eq('character_id', charId).eq('spell_id', spellId);
        if (error) return res.status(500).json({ error: error.message });
    }
    res.json({ success: true });
});

router.delete('/:id/spells/:spell_id', async (req, res) => {
    const { error } = await supabase.from('character_spells').delete().eq('character_id', req.params.id).eq('spell_id', req.params.spell_id);
    if (error) return res.status(500).json({ error: error.message });
    res.json({ success: true });
});

module.exports = router;