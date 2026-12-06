import { useEffect, useRef, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  Clock,
  LogOut,
  Menu,
  Moon,
  Phone,
  ShoppingBag,
  SlidersHorizontal,
  Sun,
  User,
  X,
} from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useSettings } from '../context/SettingsContext';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import Logo from './Logo';
gsap.registerPlugin(ScrollTrigger);

export default function Navbar() {
  const { totalCount } = useCart();
  const { settings } = useSettings();
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const progressRef = useRef(null);

  useEffect(() => {
    if (!progressRef.current) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        progressRef.current,
        { scaleX: 0 },
        {
          scaleX: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: document.documentElement,
            start: 'top top',
            end: 'bottom bottom',
            scrub: 0.2,
          },
        }
      );
    });
    return () => ctx.revert();
  }, []);

  const branding = settings.branding || {};
  const contact = settings.contact_info || {};

  return (
    <>
      <div ref={progressRef} className="caliper-progress" style={{ width: '100%', transform: 'scaleX(0)' }} />

      {/* Top Industrial Shop Strip */}
      <div className="utility-bar">
        <div className="container utility-inner">
          <div className="utility-group">
            <span className="utility-item font-mono">
              GSTIN: {branding.gst_number || '27AABCN0000K1Z5'}
            </span>
            <span className="utility-item">
              <Clock size={12} style={{ color: 'var(--tin-bright)' }} />
              Mon – Sat · 9:30 AM – 7:30 PM
            </span>
          </div>
          <div className="utility-group">
            <span className="utility-item font-mono">
              <Phone size={12} style={{ color: 'var(--tin-bright)' }} />
              Counter Desk: {contact.primary_phone || '+91 98220 00112'}
            </span>
          </div>
        </div>
      </div>

      <header className="navbar">
        <div className="container navbar-inner">
          <Link to="/" className="brand-mark" onClick={() => setMenuOpen(false)}>
            <div className="brand-logo-frame">
              <Logo />
            </div>
            <div className="brand-text-sub brand-logo-sub">
              {branding.popular_name || 'Kale Taps'}
            </div>
          </Link>

          <nav className={`nav-links ${menuOpen ? 'open' : ''}`}>
            <NavLink to="/" end className="nav-link" onClick={() => setMenuOpen(false)}>
              Home
            </NavLink>
            <NavLink to="/shop" className="nav-link" onClick={() => setMenuOpen(false)}>
              Shop
            </NavLink>
            <NavLink to="/products" className="nav-link" onClick={() => setMenuOpen(false)}>
              Products
            </NavLink>
            <NavLink to="/about" className="nav-link" onClick={() => setMenuOpen(false)}>
              About Us
            </NavLink>
            <NavLink to="/contact" className="nav-link" onClick={() => setMenuOpen(false)}>
              Contact Us
            </NavLink>
          </nav>

          <div className="nav-actions">
            <button
              type="button"
              className="theme-toggle-btn"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
              title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
            >
              {theme === 'light' ? <Moon size={17} /> : <Sun size={17} />}
            </button>

            <Link to="/cart" className="btn btn-outline btn-sm" onClick={() => setMenuOpen(false)}>
              <ShoppingBag size={15} />
              <span>Enquiry Cart</span>
              {totalCount > 0 && (
                <span
                  className="pill"
                  style={{
                    background: 'var(--tin)',
                    color: '#fff',
                    borderColor: 'var(--tin)',
                    padding: '1px 6px',
                  }}
                >
                  {totalCount}
                </span>
              )}
            </Link>

            {isAuthenticated ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                {isAdmin ? (
                  <Link
                    to="/admin"
                    className="btn btn-tin btn-sm"
                    onClick={() => setMenuOpen(false)}
                  >
                    <SlidersHorizontal size={14} />
                    <span>Manage Store</span>
                  </Link>
                ) : (
                  <span className="pill" style={{ padding: '6px 10px' }}>
                    <User size={13} />
                    <span>{user?.name || user?.admin_id}</span>
                  </span>
                )}
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => {
                    logout();
                    setMenuOpen(false);
                  }}
                  title="Sign Out"
                >
                  <LogOut size={14} />
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                className="btn btn-primary btn-sm"
                onClick={() => setMenuOpen(false)}
              >
                <User size={14} />
                <span>Sign In</span>
              </Link>
            )}

            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label="Toggle Menu"
            >
              {menuOpen ? <X size={19} /> : <Menu size={19} />}
            </button>
          </div>
        </div>
      </header>
    </>
  );
}
