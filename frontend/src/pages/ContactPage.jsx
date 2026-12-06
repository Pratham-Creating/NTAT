import { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Mail, MapPin, Phone, Send, UserCheck } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import WhatsAppStatusNotice from '../components/WhatsAppStatusNotice';

export default function ContactPage() {
  const { settings } = useSettings();
  const { user, isAuthenticated, setSession, refreshUser } = useAuth();
  const locations = Array.isArray(settings.shop_locations) ? settings.shop_locations : [];
  const contact = settings.contact_info || {};
  const branding = settings.branding || {};

  const [form, setForm] = useState({
    customer_name: '',
    company_name: '',
    phone: '',
    email: '',
    city: '',
    message: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedResult, setSubmittedResult] = useState(null);

  useEffect(() => {
    if (user) {
      setForm((prev) => ({
        ...prev,
        customer_name: prev.customer_name || user.name || '',
        phone: prev.phone || user.phone || '',
        email: prev.email || user.email || '',
        company_name: prev.company_name || user.company_name || '',
        city: prev.city || user.city || '',
      }));
    }
  }, [user]);

  const hasSavedProfile = Boolean(isAuthenticated && user?.name && user?.phone);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const payload = hasSavedProfile
        ? {
            enquiry_type: 'general',
            customer_name: user.name,
            phone: user.phone,
            email: user.email || '',
            company_name: user.company_name || '',
            city: user.city || '',
            message: form.message,
            items: [],
          }
        : {
            enquiry_type: 'general',
            ...form,
            items: [],
          };
      const res = await api.submitEnquiry(payload);
      if (res.token && res.user) {
        setSession(res.token, res.user);
      } else if (res.user) {
        refreshUser(res.user);
      }
      setSubmittedResult({
        code: res.enquiry?.enquiry_code || 'SENT',
        whatsapp: res.whatsapp || null,
      });
      setForm((prev) => ({ ...prev, message: '' }));
    } catch (err) {
      setError(err.message || 'Failed to submit contact enquiry');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="container section">
      <div className="section-header">
        <div>
          <span className="eyebrow">Reach Our Counter</span>
          <h1 className="section-title">
            Contact {branding.business_name || 'Neena Tools & Traders'}
          </h1>
          <p style={{ color: 'var(--ink-muted)', marginTop: 6 }}>
            Visit our shops ({branding.popular_name || 'Kale Taps'}), call directly, or send a general requirement note.
          </p>
        </div>
      </div>

      <div className="grid-2" style={{ gap: 32, alignItems: 'start' }}>
        {/* Locations & Direct Channels */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="precision-card" style={{ padding: 22, background: 'var(--graphite)', color: '#f3f5f8' }}>
            <div className="font-mono" style={{ fontSize: '0.74rem', color: 'var(--tin-bright)' }}>
              DIRECT DESK
            </div>
            <h3 style={{ color: '#fff', marginTop: 6, marginBottom: 12 }}>
              {contact.response_sla || 'Quotes & stock confirmation within 2 business hours'}
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: '0.94rem' }}>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                <Phone size={16} style={{ color: 'var(--tin-bright)' }} />
                <span className="font-mono">{contact.primary_phone || '+91 98220 00112'}</span>
              </div>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                <Mail size={16} style={{ color: 'var(--tin-bright)' }} />
                <span>{contact.email || 'enquiries@kaletaps.com'}</span>
              </div>
            </div>
          </div>

          {locations.map((loc, idx) => (
            <div key={loc.id || idx} className="precision-card" style={{ padding: 22 }}>
              <span className="pill pill-old" style={{ marginBottom: 10 }}>
                SHOP 0{idx + 1}
              </span>
              <h3 style={{ marginBottom: 10 }}>{loc.name}</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, color: 'var(--ink-muted)', fontSize: '0.9rem' }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                  <MapPin size={16} style={{ color: 'var(--tin)', flexShrink: 0, marginTop: 3 }} />
                  <span>
                    {loc.address}, {loc.city}
                  </span>
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <Phone size={16} style={{ color: 'var(--tin)', flexShrink: 0 }} />
                  <span className="font-mono">{loc.phone}</span>
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <Clock size={16} style={{ color: 'var(--tin)', flexShrink: 0 }} />
                  <span>{loc.hours}</span>
                </div>
              </div>
              {loc.map_url && (
                <a
                  href={loc.map_url}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-outline btn-sm"
                  style={{ marginTop: 14 }}
                >
                  Open Directions
                </a>
              )}
            </div>
          ))}
        </div>

        {/* General Contact Enquiry Form */}
        <div className="precision-card" style={{ padding: 26 }}>
          <span className="eyebrow">General Enquiry</span>
          <h2 style={{ marginTop: 6, marginBottom: 16 }}>Send Us a Message</h2>

          {submittedResult ? (
            <div style={{ textAlign: 'center', padding: '28px 12px' }}>
              <CheckCircle2 size={46} style={{ color: 'var(--success)', margin: '0 auto 12px' }} />
              <h3>Message Received</h3>
              <p style={{ color: 'var(--ink-muted)' }}>
                Reference ID: <strong className="font-mono">{submittedResult.code}</strong>
              </p>
              <WhatsAppStatusNotice whatsapp={submittedResult.whatsapp} />
              <button type="button" className="btn btn-primary" onClick={() => setSubmittedResult(null)}>
                Send Another Message
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {error && (
                <div style={{ color: 'var(--danger)', background: 'var(--danger-bg)', padding: 10, borderRadius: 4, fontSize: '0.86rem' }}>
                  {error}
                </div>
              )}

              {hasSavedProfile ? (
                <div
                  style={{
                    background: 'var(--surface-alt)',
                    border: '1px solid var(--border)',
                    borderRadius: 6,
                    padding: 14,
                    fontSize: '0.88rem',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--success)', fontWeight: 600 }}>
                    <UserCheck size={16} />
                    <span>Using your saved account details</span>
                  </div>
                  <div>
                    <strong>{user.name}</strong>
                    {user.company_name ? ` — ${user.company_name}` : ''}
                  </div>
                  <div className="font-mono" style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                    {user.phone} · {user.email}
                    {user.city ? ` · ${user.city}` : ''}
                  </div>
                </div>
              ) : (
                <>
                  <div className="grid-2">
                    <div className="field">
                      <label>Your Name *</label>
                      <input
                        className="input"
                        required
                        value={form.customer_name}
                        onChange={(e) => setForm({ ...form, customer_name: e.target.value })}
                      />
                    </div>
                    <div className="field">
                      <label>Phone / WhatsApp *</label>
                      <input
                        className="input"
                        required
                        value={form.phone}
                        onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="grid-2">
                    <div className="field">
                      <label>Email *</label>
                      <input
                        className="input"
                        type="email"
                        required
                        value={form.email}
                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                        disabled={isAuthenticated && Boolean(user?.email)}
                      />
                    </div>
                    <div className="field">
                      <label>Company / Workshop</label>
                      <input
                        className="input"
                        value={form.company_name}
                        onChange={(e) => setForm({ ...form, company_name: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="field">
                    <label>City</label>
                    <input
                      className="input"
                      value={form.city}
                      onChange={(e) => setForm({ ...form, city: e.target.value })}
                    />
                  </div>
                </>
              )}

              <div className="field">
                <label>Requirement / Message *</label>
                <textarea
                  className="textarea"
                  rows={4}
                  required
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  placeholder="Describe special tap sizes, bulk tool orders, or surplus buy/sell enquiries..."
                />
              </div>

              <button type="submit" className="btn btn-tin btn-lg" disabled={submitting}>
                <Send size={16} />
                <span>{submitting ? 'Sending...' : 'Submit General Enquiry'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
