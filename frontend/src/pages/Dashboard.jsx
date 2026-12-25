import { NavLink } from 'react-router-dom';
import { ICONS } from '../icons';

const SECTIONS = [
    { to: '/characters', icon: 'characters', title: 'Персонажи', desc: 'Карточки, инвентарь, навыки, заклинания' },
    { to: '/catalogs/items', icon: 'items', title: 'Предметы', desc: 'Оружие, расходники, снаряга, боеприпасы' },
    { to: '/catalogs/skills', icon: 'skills', title: 'Навыки', desc: 'Базовые, атаки, магия' },
    { to: '/catalogs/spells', icon: 'spells', title: 'Заклинания', desc: 'Круги магии, урон, эффекты' },
    { to: '/catalogs/circles', icon: 'circles', title: 'Круги магии', desc: 'Стили и школы' },
    { to: '/catalogs/calibers', icon: 'calibers', title: 'Калибры', desc: 'Боеприпасы и совместимость' },
    { to: '/catalogs/runes', icon: 'runes', title: 'Руны', desc: 'Пассивные бонусы на оружие' },
    { to: '/economy', icon: 'economy', title: 'Экономика', desc: 'Курсы валют, покупки, конвертер' },
];

export default function Dashboard() {
    return (
        <div className="page-container">
            <div className="page-header-area">
                <div className="header-top">
                    <h1>Добро пожаловать в админ-панель</h1>
                </div>
                <p style={{ color: 'var(--text-muted)', fontSize: 14, margin: 0 }}>
                    Выберите раздел — карточки кликабельны.
                </p>
            </div>

            <div className="table-scroll-area">
                <div className="dashboard-grid">
                    {SECTIONS.map(s => (
                        <NavLink key={s.to} to={s.to} className="obsidian-card dashboard-card">
                            <div className="dashboard-icon" dangerouslySetInnerHTML={{ __html: ICONS[s.icon] }} />
                            <div className="dashboard-title">{s.title}</div>
                            <div className="dashboard-desc">{s.desc}</div>
                        </NavLink>
                    ))}
                </div>
            </div>
        </div>
    );
}