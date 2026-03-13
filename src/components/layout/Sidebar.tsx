import { NavLink } from 'react-router-dom';

export function Sidebar() {
  return (
    <aside className="sidebar">
      <div className="sidebar-logo">AI Usage</div>
      <nav className="sidebar-nav">
        <NavLink
          to="/"
          className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
          end
        >
          <span>📊</span>
          Dashboard
        </NavLink>
        <NavLink
          to="/wallpaper"
          className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
        >
          <span>🎨</span>
          Wallpaper
        </NavLink>
        <NavLink
          to="/settings"
          className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
        >
          <span>⚙️</span>
          Settings
        </NavLink>
      </nav>
    </aside>
  );
}
