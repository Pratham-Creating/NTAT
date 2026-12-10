import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { CheckCircle2, LogIn, Send, X } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import WhatsAppStatusNotice from './WhatsAppStatusNotice';

export default function EnquiryModal({
  isOpen,
  onClose,
  product,
  condition,
  quantity,
  autoConfirmation,
}) {
  const { user, isAuthenticated, setSession, refreshUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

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
  const [conflictEmail, setConflictEmail] = useState('');
  const [result, setResult] = useState(null);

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

  useEffect(() => {
    if (autoConfirmation) {
      const enquiry = autoConfirmation.enquiry || autoConfirmation;
      setResult({
        enquiry,
        whatsapp: autoConfirmation.whatsapp || null,
        accountCreated: false,
        autoSent: true,
      });
    } else if (!isOpen) {
      setResult(null);
      setError('');
      setConflictEmail('');
    }
  }, [autoConfirmation, isOpen]);

  if (!isOpen || !product) return null;

  const unitPrice = condition === 'old' ? product.price_old : product.price_new;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setConflictEmail('');
    setSubmitting(true);
    try {
      const res = await api.submitEnquiry({
        enquiry_type: 'single',
        ...form,
        items: [
          {
            product_id: product.id,
            product_name: product.name,
            product_sku: product.sku,
            selected_condition: condition,
            quantity,
            quoted_unit_price: Number(unitPrice || 0),
          },
        ],
      });

      if (res.token && res.user) {
        setSession(res.token, res.user);
      } else if (res.user) {
        refreshUser(res.user);
      }

      setResult({
        enquiry: res.enquiry,
        whatsapp: res.whatsapp || null,
        accountCreated: Boolean(res.account_created),
        createdUser: res.user,
        autoSent: false,
      });
    } catch (err) {
      setError(err.message || 'Failed to submit enquiry');
      if (err?.status === 409 && form.email) {
        setConflictEmail(form.email);
      }
    } finally {
      setSubmitting(false);
    }
  }

  function handleResetAndClose() {
    setResult(null);
    setError('');
    setConflictEmail('');
    onClose();
  }

  return (
    <div className="modal-backdrop" onClick={handleResetAndClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <div>
            <span className="eyebrow">Single Tool Enquiry</span>
            <h3 style={{ marginTop: 4 }}>
              {result ? 'Enquiry Confirmation' : 'Request Quote & Stock Check'}
            </h3>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={handleResetAndClose}>
            <X size={18} />
          </button>
        </div>

        {result ? (
          <div style={{ textAlign: 'center', padding: '16px 10px' }}>
            <CheckCircle2 size={48} style={{ color: 'var(--success)', margin: '0 auto 12px' }} />
            <h3>
              {result.accountCreated
                ? 'Enquiry Sent & Account Created'
                : 'Enquiry Sent Successfully'}
            </h3>
            <p style={{ color: 'var(--ink-muted)', fontSize: '0.94rem', marginTop: 8 }}>
              Reference ID:{' '}
              <strong className="font-mono" style={{ color: 'var(--ink)' }}>
                {result.enquiry?.enquiry_code || 'SUBMITTED'}
              </strong>
            </p>
            <div
              style={{
                background: 'var(--surface-alt)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius-md)',
                padding: 12,
                margin: '14px 0',
                textAlign: 'left',
                fontSize: '0.86rem',
              }}
            >
              <div style={{ fontWeight: 600 }}>{product.name}</div>
              <div className="font-mono" style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', marginTop: 4 }}>
                SKU: {product.sku} · Option: {condition === 'old' ? 'Old Piece' : 'New Piece'} · Qty: {quantity}
              </div>
              {(result.enquiry?.customer_name || user?.name) && (
                <div style={{ marginTop: 8, color: 'var(--ink-muted)' }}>
                  Contact: <strong>{result.enquiry?.customer_name || user?.name}</strong> (
                  {result.enquiry?.phone || user?.phone})
                </div>
              )}
              {result.accountCreated && result.createdUser && (
                <div style={{ marginTop: 8, color: 'var(--success)', fontWeight: 500 }}>
                  Account created (ID: <span className="font-mono">{result.createdUser.admin_id}</span>) and signed in on this device. Future enquiries will send automatically.
                </div>
              )}
            </div>
            <p style={{ color: 'var(--ink-muted)', fontSize: '0.86rem' }}>
              Our team at Neena Tools &amp; Traders (Kale Taps) will contact you shortly with exact availability and pricing.
            </p>
            <WhatsAppStatusNotice whatsapp={result.whatsapp} />
            <button type="button" className="btn btn-primary" style={{ marginTop: 12 }} onClick={handleResetAndClose}>
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div
              style={{
                background: 'var(--surface-alt)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius-md)',
                padding: 12,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>{product.name}</div>
                <div className="font-mono" style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                  SKU: {product.sku} · Option: {condition === 'old' ? 'Old Piece' : 'New Piece'} · Qty: {quantity}
                </div>
              </div>
              {unitPrice > 0 && (
                <div className="font-mono" style={{ fontWeight: 600, color: 'var(--tin)' }}>
                  ₹{Number(unitPrice).toLocaleString('en-IN')}
                </div>
              )}
            </div>

            <div
              style={{
                background: 'var(--tin-soft)',
                border: '1px solid rgba(196, 116, 18, 0.35)',
                padding: '9px 12px',
                borderRadius: 4,
                fontSize: '0.84rem',
                color: 'var(--ink)',
              }}
            >
              {isAuthenticated
                ? 'Please add your contact phone once — we will save it to your account so future enquiries send automatically.'
                : 'Fill your details once to send this enquiry and create your account automatically. You will not be asked again.'}
            </div>

            {error && (
              <div
                style={{
                  color: 'var(--danger)',
                  background: 'var(--danger-bg)',
                  padding: 10,
                  borderRadius: 4,
                  fontSize: '0.86rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <span>{error}</span>
                {conflictEmail && (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    style={{ alignSelf: 'flex-start' }}
                    onClick={() => {
                      handleResetAndClose();
                      navigate('/login', {
                        state: {
                          from: location.pathname,
                          prefillEmail: conflictEmail,
                          message: 'Sign in with your existing account to send enquiries in one click.',
                        },
                      });
                    }}
                  >
                    <LogIn size={14} /> Sign In with {conflictEmail}
                  </button>
                )}
              </div>
            )}

            <div className="grid-2">
              <div className="field">
                <label>Your Name *</label>
                <input
                  className="input"
                  required
                  value={form.customer_name}
                  onChange={(e) => setForm({ ...form, customer_name: e.target.value })}
                  placeholder="e.g. Rajesh Kulkarni"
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
                  placeholder="buyer@workshop.in"
                  disabled={isAuthenticated && Boolean(user?.email)}
                />
              </div>
              <div className="field">
                <label>Workshop / Company</label>
                <input
                  className="input"
                  value={form.company_name}
                  onChange={(e) => setForm({ ...form, company_name: e.target.value })}
                  placeholder="Precision CNC Works"
                />
              </div>
            </div>

            <div className="grid-2">
              <div className="field">
                <label>City / Industrial Area</label>
                <input
                  className="input"
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  placeholder="Bhosari MIDC, Pune"
                />
              </div>
              {!isAuthenticated && (
                <div className="field">
                  <label>Account Password (Optional)</label>
                  <input
                    className="input"
                    type="password"
                    minLength={6}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    placeholder="Min 6 chars or leave blank"
                  />
                </div>
              )}
            </div>

            <div className="field">
              <label>Notes / Required Grade or Pitch</label>
              <textarea
                className="textarea"
                rows={2}
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                placeholder="Mention tolerance, brand preference, or urgent dispatch requirement..."
              />
            </div>

            <button type="submit" className="btn btn-tin btn-lg" disabled={submitting}>
              <Send size={16} />
              <span>
                {submitting
                  ? 'Sending Enquiry...'
                  : isAuthenticated
                  ? 'Save Details & Send Enquiry'
                  : 'Create Account & Send Enquiry'}
              </span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
