import { Link } from 'react-router-dom';
import { MapPin, Phone, Mail, Wrench } from 'lucide-react';
import { useSettings } from '../context/SettingsContext';

export default function Footer() {
  const { settings } = useSettings();
  const branding = settings.branding || {};
  const locations = Array.isArray(settings.shop_locations) ? settings.shop_locations : [];
  const contact = settings.contact_info || {};

  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
              <div className="brand-emblem">
                <Wrench size={18} />
              </div>
              <div>
                <div style={{ fontFamily: 'var(--font-display)', fontWeight: 400, fontSize: '1.15rem', color: '#fff' }}>
                  {branding.business_name || 'Neena Tools & Traders'}
                </div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem', color: 'var(--tin-bright)' }}>
                  POPULARLY KNOWN AS {(branding.popular_name || 'Kale Taps').toUpperCase()}
                </div>
              </div>
            </div>
            <p style={{ fontSize: '0.88rem', color: '#a2aab8', maxWidth: 320 }}>
              {branding.tagline ||
                'Precision Cutting Tools, Threading Taps & Industrial Machining Solutions.'}
            </p>
            <div className="font-mono" style={{ fontSize: '0.74rem', color: '#7e8696', marginTop: 12 }}>
              EST. {branding.established_year || '1998'} // GSTIN: {branding.gst_number || '27AABCN0000K1Z5'}
            </div>
          </div>

          <div>
            <h4 style={{ color: '#fff', fontSize: '0.95rem', marginBottom: 12 }}>Navigation</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: '0.88rem', color: '#aab2c0' }}>
              <Link to="/">Home</Link>
              <Link to="/shop">Shop Categories</Link>
              <Link to="/products">All Tooling</Link>
              <Link to="/cart">Enquiry Cart</Link>
              <Link to="/about">About Us</Link>
              <Link to="/contact">Contact Us</Link>
              <Link to="/login">Account Sign In</Link>
            </div>
          </div>

          <div>
            <h4 style={{ color: '#fff', fontSize: '0.95rem', marginBottom: 12 }}>Tooling Divisions</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: '0.88rem', color: '#aab2c0' }}>
              <Link to="/products?category=taps">Threading Taps</Link>
              <Link to="/products?category=drills">Drills &amp; U-Drills</Link>
              <Link to="/products?category=endmills">Solid Carbide Endmills</Link>
              <Link to="/products?category=inserts">Indexable Inserts</Link>
            </div>
          </div>

          <div>
            <h4 style={{ color: '#fff', fontSize: '0.95rem', marginBottom: 12 }}>Shop Counters</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: '0.85rem', color: '#aab2c0' }}>
              {locations.slice(0, 2).map((loc, i) => (
                <div key={loc.id || i} style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                  <MapPin size={15} style={{ color: 'var(--tin-bright)', flexShrink: 0, marginTop: 3 }} />
                  <div>
                    <div style={{ color: '#fff', fontWeight: 500 }}>{loc.name}</div>
                    <div>{loc.address}, {loc.city}</div>
                  </div>
                </div>
              ))}
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <Phone size={15} style={{ color: 'var(--tin-bright)' }} />
                <span>{contact.primary_phone || '+91 98220 00112'}</span>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <Mail size={15} style={{ color: 'var(--tin-bright)' }} />
                <span>{contact.email || 'enquiries@kaletaps.com'}</span>
              </div>
            </div>
          </div>
        </div>

        <div
          style={{
            marginTop: 34,
            paddingTop: 18,
            borderTop: '1px solid #262b35',
            display: 'flex',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12,
            fontSize: '0.78rem',
            color: '#7f8796',
          }}
        >
          <span>© {new Date().getFullYear()} {branding.business_name || 'Neena Tools & Traders'} (Kale Taps). All rights reserved.</span>
          <span className="font-mono">DIRECT COUNTER QUOTES &amp; BULK WORKSHOP ENQUIRIES</span>
        </div>
      </div>
    </footer>
  );
}
