import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, LogIn, Minus, Plus, Send, ShoppingBag, Trash2, UserCheck } from 'lucide-react';
import { api } from '../api/client';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import WhatsAppStatusNotice from '../components/WhatsAppStatusNotice';
import { resolveMediaUrl } from '../utils/media';

export default function CartPage() {
  const { items, cartLoading, updateQuantity, updateCondition, removeItem, clearCart, showToast } = useCart();
  const { user, isAuthenticated, loading: authLoading, setSession, refreshUser } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    customer_name: '',
    company_name: '',
    phone: '',
    email: '',
    city: '',
    password: '',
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

  async function handleBulkEnquiry(e) {
    if (e) e.preventDefault();
    if (!items.length || submitting) return;
    setError('');
    setSubmitting(true);

    const payload = hasSavedProfile
      ? {
          enquiry_type: 'cart',
          customer_name: user.name,
          phone: user.phone,
          email: user.email || '',
          company_name: user.company_name || '',
          city: user.city || '',
          message: form.message || '',
        }
      : {
          enquiry_type: 'cart',
          ...form,
        };

    try {
      const res = await api.submitEnquiry({
        ...payload,
        items: items.map((it) => ({
          product_id: it.product_id,
          product_name: it.name,
          product_sku: it.sku,
          selected_condition: it.selected_condition,
          quantity: it.quantity,
          quoted_unit_price:
            it.selected_condition === 'old' ? Number(it.price_old || 0) : Number(it.price_new || 0),
        })),
      });

      if (res.token && res.user) {
        setSession(res.token, res.user);
      } else if (res.user) {
        refreshUser(res.user);
      }

      setSubmittedResult({
        code: res.enquiry?.enquiry_code || 'SUBMITTED',
        whatsapp: res.whatsapp || null,
      });
      clearCart(true);
      const bothWA = res.whatsapp?.customer?.sent && res.whatsapp?.admin?.sent;
      showToast(
        bothWA
          ? `Bulk enquiry ${res.enquiry?.enquiry_code || ''} sent & WhatsApp notifications delivered!`
          : `Bulk enquiry ${res.enquiry?.enquiry_code || ''} sent successfully!`
      );
    } catch (err) {
      setError(err.message || 'Failed to send bulk enquiry');
    } finally {
      setSubmitting(false);
    }
  }

  const estimatedTotal = items.reduce((sum, it) => {
    const unit = it.selected_condition === 'old' ? Number(it.price_old || 0) : Number(it.price_new || 0);
    return sum + unit * it.quantity;
  }, 0);

  if (submittedResult) {
    return (
      <div className="container section">
        <div className="precision-card" style={{ maxWidth: 620, margin: '0 auto', padding: 40, textAlign: 'center' }}>
          <CheckCircle2 size={54} style={{ color: 'var(--success)', margin: '0 auto 16px' }} />
          <h1>Bulk Enquiry Submitted</h1>
          <p style={{ color: 'var(--ink-muted)', marginTop: 10 }}>
            Enquiry Reference: <strong className="font-mono">{submittedResult.code}</strong>
          </p>
          <p style={{ color: 'var(--ink-muted)' }}>
            Thank you for reaching out to Neena Tools &amp; Traders (Kale Taps). Our counter specialist will verify stock for all requested tools and revert with your final quotation.
          </p>
          <WhatsAppStatusNotice whatsapp={submittedResult.whatsapp} />
          <div style={{ display: 'flex', justifyContent: 'center', gap: 12, marginTop: 22 }}>
            <Link to="/products" className="btn btn-primary">
              Browse More Tools
            </Link>
            <Link to="/" className="btn btn-outline">
              Back Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (authLoading || cartLoading) {
    return (
      <div className="container section" style={{ textAlign: 'center' }}>
        <span className="font-mono">Loading your Enquiry Cart...</span>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="container section">
        <div className="precision-card" style={{ maxWidth: 560, margin: '0 auto', padding: 44, textAlign: 'center' }}>
          <ShoppingBag size={44} style={{ color: 'var(--tin)', margin: '0 auto 14px' }} />
          <h2>Sign In to Access Your Enquiry Cart</h2>
          <p style={{ color: 'var(--ink-muted)', marginTop: 8 }}>
            Your Enquiry Cart is saved securely to your workshop account across devices. Sign in or register first to add tools and submit one-click bulk enquiries.
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 12, marginTop: 20, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-tin"
              onClick={() =>
                navigate('/login', {
                  state: {
                    from: '/cart',
                    defaultMode: 'register',
                    message: 'Sign in or register an account to save tools in your Enquiry Cart.',
                  },
                })
              }
            >
              <LogIn size={16} /> Sign In / Register
            </button>
            <Link to="/products" className="btn btn-outline">
              Browse Tools
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container section">
      <div className="section-header">
        <div>
          <span className="eyebrow">Multi-Tool Quotation</span>
          <h1 className="section-title">Enquiry Cart</h1>
          <p style={{ color: 'var(--ink-muted)', marginTop: 6 }}>
            Review selected tools, verify New or Old condition, and submit one consolidated enquiry.
          </p>
        </div>
        <Link to="/products" className="btn btn-outline">
          Add More Tools
        </Link>
      </div>

      {items.length === 0 ? (
        <div className="precision-card" style={{ padding: 48, textAlign: 'center' }}>
          <ShoppingBag size={42} style={{ color: 'var(--ink-muted)', margin: '0 auto 12px' }} />
          <h3>Your Enquiry Cart is Empty</h3>
          <p style={{ color: 'var(--ink-muted)' }}>
            Explore our Taps, Drills, Endmills, and Carbide Inserts to add tools for quotation.
          </p>
          <Link to="/shop" className="btn btn-primary" style={{ marginTop: 10 }}>
            Explore Shop Divisions
          </Link>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: '1.25fr 0.9fr', gap: 28, alignItems: 'start' }}>
          {/* Cart Items List */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {items.map((it) => {
              const unitPrice =
                it.selected_condition === 'old' ? Number(it.price_old || 0) : Number(it.price_new || 0);
              const allowNew = it.condition_availability !== 'old';
              const allowOld = it.condition_availability !== 'new';
              return (
                <div
                  key={`${it.product_id}-${it.selected_condition}`}
                  className="precision-card"
                  style={{ padding: 16, display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}
                >
                  <img
                    src={resolveMediaUrl(it.image_url, '/images/taps-hero.jpg')}
                    alt={it.name}
                    className="studio-grid-bg"
                    style={{
                      width: 84,
                      height: 68,
                      objectFit: 'cover',
                      borderRadius: 4,
                      border: '1px solid var(--border)',
                    }}
                  />

                  <div style={{ flex: 1, minWidth: 200 }}>
                    <div className="font-mono" style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>
                      {it.sku}
                    </div>
                    <Link to={`/products/${it.slug || it.product_id}`} style={{ fontWeight: 600 }}>
                      {it.name}
                    </Link>
                    <div style={{ display: 'flex', gap: 8, marginTop: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                      <select
                        className="select"
                        style={{ width: 'auto', padding: '4px 10px', fontSize: '0.8rem' }}
                        value={it.selected_condition}
                        onChange={(e) =>
                          updateCondition(it.product_id, it.selected_condition, e.target.value)
                        }
                      >
                        <option value="new" disabled={!allowNew}>
                          Condition: New Piece
                        </option>
                        <option value="old" disabled={!allowOld}>
                          Condition: Old Piece
                        </option>
                      </select>

                      {unitPrice > 0 && (
                        <span className="font-mono" style={{ fontSize: '0.82rem', color: 'var(--tin)' }}>
                          ₹{unitPrice.toLocaleString('en-IN')} / unit
                        </span>
                      )}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        border: '1px solid var(--border-strong)',
                        borderRadius: 4,
                      }}
                    >
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() =>
                          updateQuantity(it.product_id, it.selected_condition, it.quantity - 1)
                        }
                      >
                        <Minus size={13} />
                      </button>
                      <span className="font-mono" style={{ padding: '0 10px', fontSize: '0.86rem' }}>
                        {it.quantity}
                      </span>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() =>
                          updateQuantity(it.product_id, it.selected_condition, it.quantity + 1)
                        }
                      >
                        <Plus size={13} />
                      </button>
                    </div>

                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() => removeItem(it.product_id, it.selected_condition)}
                      title="Remove item"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Bulk Enquiry Submission Panel */}
          <form onSubmit={handleBulkEnquiry} className="precision-card" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <span className="eyebrow">Request Consolidated Quote</span>
              <h3 style={{ marginTop: 4 }}>Submit Cart Enquiry ({items.length} Items)</h3>
            </div>

            {estimatedTotal > 0 && (
              <div
                style={{
                  background: 'var(--surface-alt)',
                  padding: 12,
                  borderRadius: 6,
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: '0.88rem',
                }}
              >
                <span>Indicative Estimate</span>
                <strong className="font-mono">₹{estimatedTotal.toLocaleString('en-IN')}</strong>
              </div>
            )}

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
                  gap: 6,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--success)', fontWeight: 600 }}>
                  <UserCheck size={16} />
                  <span>Sending automatically with your saved account</span>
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
                <div
                  style={{
                    background: 'var(--tin-soft)',
                    border: '1px solid rgba(196, 116, 18, 0.35)',
                    padding: '9px 12px',
                    borderRadius: 4,
                    fontSize: '0.84rem',
                  }}
                >
                  Add your contact phone once — we will save it to your account so future enquiries send automatically.
                </div>

                <div className="field">
                  <label>Full Name *</label>
                  <input
                    className="input"
                    required
                    value={form.customer_name}
                    onChange={(e) => setForm({ ...form, customer_name: e.target.value })}
                    placeholder="Your name"
                  />
                </div>

                <div className="field">
                  <label>Phone / WhatsApp *</label>
                  <input
                    className="input"
                    required
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="+91 98..."
                  />
                </div>

                <div className="field">
                  <label>Workshop / Company</label>
                  <input
                    className="input"
                    value={form.company_name}
                    onChange={(e) => setForm({ ...form, company_name: e.target.value })}
                    placeholder="Company name"
                  />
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
                      disabled={Boolean(user?.email)}
                    />
                  </div>
                  <div className="field">
                    <label>City / Area</label>
                    <input
                      className="input"
                      value={form.city}
                      onChange={(e) => setForm({ ...form, city: e.target.value })}
                    />
                  </div>
                </div>
              </>
            )}

            <div className="field">
              <label>Additional Instructions (Optional)</label>
              <textarea
                className="textarea"
                rows={3}
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                placeholder="Delivery timeline, preferred brands, or custom tolerances..."
              />
            </div>

            <button type="submit" className="btn btn-tin btn-lg" disabled={submitting}>
              <Send size={16} />
              <span>{submitting ? 'Sending Bulk Enquiry...' : 'Send Bulk Enquiry'}</span>
            </button>
          </form>
        </div>
      )}

      <style>{`
        @media (max-width: 900px) {
          .container.section > div[style*="grid-template-columns"] {
            grid-template-columns: 1fr !important;
          }
        }
      `}</style>
    </div>
  );
}
