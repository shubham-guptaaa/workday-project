import { Link, useNavigate } from 'react-router-dom';
import { Zap, LayoutDashboard, LogOut, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { getInitials } from '../utils/formatters.js';
import './Navbar.css';

/**
 * Top navigation bar — shown on all authenticated pages.
 */
export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        {/* Logo */}
        <Link to="/dashboard" className="navbar-logo">
          <div className="navbar-logo-icon">
            <Zap size={18} />
          </div>
          <span>Job Autofill</span>
        </Link>

        {/* Nav links */}
        <nav className="navbar-links">
          <Link to="/dashboard" className="navbar-link">
            <LayoutDashboard size={15} />
            Dashboard
          </Link>
        </nav>

        {/* User menu */}
        <div className="navbar-user">
          <div className="navbar-avatar" title={user?.name}>
            {getInitials(user?.name)}
          </div>
          <span className="navbar-username">{user?.name}</span>
          <button className="navbar-logout" onClick={handleLogout} title="Sign out">
            <LogOut size={15} />
          </button>
        </div>
      </div>
    </header>
  );
}
