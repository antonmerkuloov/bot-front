import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { ICONS } from '../icons';
import './Layout.css';

export default function Layout() {
    const navigate = useNavigate();

    const handleLogout = () => {
        localStorage.removeItem('admin_token');
        navigate('/login');
    };

    const linkClass = ({ isActive }) => isActive ? 'nav-link active' : 'nav-link';

    const renderIcon = (name) => (
        <span className="nav-icon" dangerouslySetInnerHTML={{ __html: ICONS[name] }} />
    );

    return (
        <div className="layout">
            <aside className="sidebar">
                <h2 className="sidebar-title">Админ-панель</h2>
                <nav className="sidebar-nav">
                    <div className="nav-group">
                        <div className="nav-group-label">Существа</div>
                        <NavLink to="/characters" className={linkClass}>
                            {renderIcon('characters')}
                            <span>Персонажи</span>
                        </NavLink>
                        <NavLink to="/catalogs/items" className={linkClass}>
                            {renderIcon('items')}
                            <span>Предметы</span>
                        </NavLink>
                    </div>

                    <div className="nav-group">
                        <div className="nav-group-label">Механика</div>
                        <NavLink to="/catalogs/skills" className={linkClass}>
                            {renderIcon('skills')}
                            <span>Навыки</span>
                        </NavLink>
                        <NavLink to="/catalogs/spells" className={linkClass}>
                            {renderIcon('spells')}
                            <span>Заклинания</span>
                        </NavLink>
                        <NavLink to="/catalogs/circles" className={linkClass}>
                            {renderIcon('circles')}
                            <span>Круги магии</span>
                        </NavLink>
                        <NavLink to="/catalogs/calibers" className={linkClass}>
                            {renderIcon('calibers')}
                            <span>Калибры</span>
                        </NavLink>
                        <NavLink to="/catalogs/runes" className={linkClass}>
                            {renderIcon('runes')}
                            <span>Руны</span>
                        </NavLink>
                    </div>

                    <div className="nav-group">
                        <div className="nav-group-label">Мир</div>
                        <NavLink to="/economy" className={linkClass}>
                            {renderIcon('economy')}
                            <span>Экономика</span>
                        </NavLink>
                    </div>
                </nav>
                <button className="btn-danger logout-btn" onClick={handleLogout}>
                    <span className="logout-icon" dangerouslySetInnerHTML={{ __html: ICONS.logout }} />
                    <span>Выйти</span>
                </button>
            </aside>
            <main className="main-content">
                <Outlet />
            </main>
        </div>
    );
}