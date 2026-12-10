import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import gsap from 'gsap';
import {
  ArrowLeft,
  CheckCircle2,
  Minus,
  Plus,
  Send,
  ShoppingBag,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import EnquiryModal from '../components/EnquiryModal';
import { resolveMediaUrl } from '../utils/media';

export default function ProductDetailPage() {
  const { idOrSlug } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const { addItem, showToast } = useCart();

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [condition, setCondition] = useState('new');
  const [quantity, setQuantity] = useState(1);
  const [activeImage, setActiveImage] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [autoConfirmation, setAutoConfirmation] = useState(null);
  const [sendingEnquiry, setSendingEnquiry] = useState(false);
  const [addingCart, setAddingCart] = useState(false);

  const pageRef = useRef(null);
  const photoRef = useRef(null);

  useEffect(() => {
    setLoading(true);
    setError('');
    api
      .getProduct(idOrSlug)
      .then((res) => {
        const p = res.product;
        setProduct(p);
        setActiveImage(resolveMediaUrl(p.image_url, '/images/taps-hero.jpg'));
        if (p.condition_availability === 'old') {
          setCondition('old');
        } else {
          setCondition('new');
        }
      })
      .catch((err) => setError(err.message || 'Product not found'))
      .finally(() => setLoading(false));
  }, [idOrSlug]);

  useEffect(() => {
    if (!product) return;
    const ctx = gsap.context(() => {
      gsap.from('.detail-reveal', {
        y: 20,
        opacity: 0,
        duration: 0.55,
        stagger: 0.08,
        ease: 'power2.out',
      });
      if (photoRef.current) {
        gsap.fromTo(
          photoRef.current,
          { scale: 1.08, opacity: 0.5 },
          { scale: 1, opacity: 1, duration: 0.75, ease: 'power3.out' }
        );
      }
    }, pageRef);
    return () => ctx.revert();
  }, [product]);

  async function handleAddToCart() {
    if (authLoading || addingCart) return;
    if (!isAuthenticated) {
      navigate('/login', {
        state: {
          from: location.pathname,
          defaultMode: 'register',
          message: 'Please sign in or register an account first to add tools to your Enquiry Cart.',
        },
      });
      return;
    }
    setAddingCart(true);
    try {
      await addItem(product, condition, quantity);
    } finally {
      setAddingCart(false);
    }
  }

  async function handleEnquireNow() {
    if (sendingEnquiry) return;
    const unitPrice = condition === 'old' ? product.price_old : product.price_new;

    if (isAuthenticated && user?.name && user?.phone) {
      setSendingEnquiry(true);
      try {
        const res = await api.submitEnquiry({
          enquiry_type: 'single',
          customer_name: user.name,
          phone: user.phone,
          email: user.email || '',
          company_name: user.company_name || '',
          city: user.city || '',
          message: '',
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
        setAutoConfirmation({ enquiry: res.enquiry, whatsapp: res.whatsapp || null });
        setModalOpen(true);
        const bothWA = res.whatsapp?.customer?.sent && res.whatsapp?.admin?.sent;
        showToast(
          bothWA
            ? `Enquiry ${res.enquiry?.enquiry_code || ''} sent & WhatsApp notifications delivered!`
            : `Enquiry ${res.enquiry?.enquiry_code || ''} sent successfully!`
        );
      } catch (err) {
        showToast(err.message || 'Failed to send enquiry');
      } finally {
        setSendingEnquiry(false);
      }
      return;
    }

    setAutoConfirmation(null);
    setModalOpen(true);
  }

  if (loading) {
    return (
      <div className="container section" style={{ textAlign: 'center' }}>
        <span className="font-mono">Loading tool specification...</span>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="container section" style={{ textAlign: 'center' }}>
        <h2>Tool Not Found</h2>
        <p style={{ color: 'var(--ink-muted)' }}>{error}</p>
        <Link to="/products" className="btn btn-primary" style={{ marginTop: 12 }}>
          <ArrowLeft size={16} /> Back to Products
        </Link>
      </div>
    );
  }

  const allowNew = product.condition_availability === 'new' || product.condition_availability === 'both';
  const allowOld = product.condition_availability === 'old' || product.condition_availability === 'both';
  const selectedPrice = condition === 'old' ? product.price_old : product.price_new;

  const gallery = [product.image_url, ...(product.gallery_urls || [])]
    .filter(Boolean)
    .map((u) => resolveMediaUrl(u, '/images/taps-hero.jpg'));
  const specEntries = Object.entries(product.specs || {});

  return (
    <div ref={pageRef} className="container section">
      <div style={{ marginBottom: 20 }}>
        <Link
          to={product.category_slug ? `/products?category=${product.category_slug}` : '/products'}
          className="btn btn-ghost btn-sm"
        >
          <ArrowLeft size={15} />
          <span>Back to {product.category_name || 'Products'}</span>
        </Link>
      </div>

      <div className="grid-2" style={{ gap: 36, alignItems: 'start' }}>
        {/* Left High-Resolution Tool Photograph */}
        <div className="detail-reveal">
          <div className="precision-card" style={{ overflow: 'hidden' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '10px 14px',
                borderBottom: '1px solid var(--border)',
                background: 'var(--surface-alt)',
              }}
            >
              <span className="font-mono" style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
                SKU: {product.sku}
              </span>
              {product.brand && (
                <span className="font-mono" style={{ fontSize: '0.74rem', color: 'var(--tin)', fontWeight: 600 }}>
                  {product.brand}
                </span>
              )}
            </div>

            <div className="studio-grid-bg" style={{ height: 400, overflow: 'hidden', display: 'grid', placeItems: 'center' }}>
              <img
                ref={photoRef}
                src={activeImage || '/images/taps-hero.jpg'}
                alt={product.name}
                style={{ width: '100%', height: '100%', objectFit: 'contain' }}
              />
            </div>
          </div>

          {gallery.length > 1 && (
            <div style={{ display: 'flex', gap: 10, marginTop: 12, flexWrap: 'wrap' }}>
              {gallery.map((url, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveImage(url)}
                  className="studio-grid-bg"
                  style={{
                    width: 76,
                    height: 60,
                    padding: 0,
                    borderRadius: 3,
                    overflow: 'hidden',
                    border: activeImage === url ? '2px solid var(--tin)' : '1px solid var(--border)',
                    cursor: 'pointer',
                  }}
                >
                  <img src={url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right Specification & Enquiry Panel */}
        <div className="detail-reveal" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <span className="pill">{product.category_name}</span>
            {product.subcategory_name && <span className="pill">{product.subcategory_name}</span>}
            {product.brand && <span className="pill pill-old">Make: {product.brand}</span>}
          </div>

          <h1 style={{ fontSize: 'clamp(1.55rem, 2.7vw, 2.15rem)', lineHeight: 1.15 }}>
            {product.name}
          </h1>

          {(product.description || product.short_description) && (
            <p style={{ color: 'var(--ink-muted)', margin: 0 }}>{product.description || product.short_description}</p>
          )}

          {/* Price / Enquiry Info Box */}
          <div
            className="precision-card"
            style={{
              padding: 16,
              background: 'var(--surface-alt)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 12,
            }}
          >
            {Number(selectedPrice) > 0 ? (
              <div>
                <div className="font-mono" style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>
                  INDICATIVE {condition === 'old' ? 'OLD PIECE' : 'NEW PIECE'} PRICE
                </div>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.8rem', fontWeight: 400 }}>
                  ₹{Number(selectedPrice).toLocaleString('en-IN')}
                  <span style={{ fontSize: '0.82rem', fontWeight: 400, color: 'var(--ink-muted)', marginLeft: 8 }}>
                    / unit (excl. GST)
                  </span>
                </div>
              </div>
            ) : (
              <div style={{ flex: 1, minWidth: 220 }}>
                <div className="font-mono" style={{ fontSize: '0.72rem', color: 'var(--tin)' }}>
                  PRICING ON ENQUIRY
                </div>
                <p style={{ margin: '6px 0 0', fontSize: '0.9rem', color: 'var(--ink-muted)' }}>
                  Price is shared directly based on your required quantity and tool availability. Select an option and enquire to get the pricing details.
                </p>
              </div>
            )}
            <span className="pill pill-new">
              <CheckCircle2 size={13} /> Enquiry Only — No Online Checkout
            </span>
          </div>

          {/* Condition Selector (New Piece vs Old Piece) */}
          {(allowNew || allowOld) && (
            <div>
              <div className="font-mono" style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', marginBottom: 8 }}>
                SELECT PIECE OPTION *
              </div>
              <div
                className="condition-toggle"
                style={allowNew && allowOld ? undefined : { gridTemplateColumns: '1fr', maxWidth: 280 }}
              >
                {allowNew && (
                  <button
                    type="button"
                    className={`condition-option ${condition === 'new' ? 'selected' : ''}`}
                    onClick={() => setCondition('new')}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                      <strong>New Piece</strong>
                      {Number(product.price_new) > 0 && (
                        <span className="font-mono" style={{ fontSize: '0.82rem' }}>
                          ₹{Number(product.price_new).toLocaleString('en-IN')}
                        </span>
                      )}
                    </div>
                  </button>
                )}

                {allowOld && (
                  <button
                    type="button"
                    className={`condition-option ${condition === 'old' ? 'selected' : ''}`}
                    onClick={() => setCondition('old')}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                      <strong>Old Piece</strong>
                      {Number(product.price_old) > 0 && (
                        <span className="font-mono" style={{ fontSize: '0.82rem' }}>
                          ₹{Number(product.price_old).toLocaleString('en-IN')}
                        </span>
                      )}
                    </div>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Quantity + Actions */}
          <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                border: '1px solid var(--border-strong)',
                borderRadius: 'var(--radius-sm)',
                background: 'var(--surface)',
              }}
            >
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
              >
                <Minus size={14} />
              </button>
              <span className="font-mono" style={{ padding: '0 14px', fontWeight: 600 }}>
                {quantity}
              </span>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setQuantity((q) => q + 1)}
                aria-label="Increase quantity"
              >
                <Plus size={14} />
              </button>
            </div>

            <button
              type="button"
              className="btn btn-primary btn-lg"
              style={{ flex: 1, minWidth: 190 }}
              disabled={addingCart}
              onClick={handleAddToCart}
            >
              <ShoppingBag size={17} />
              <span>{addingCart ? 'Adding...' : 'Add to Enquiry Cart'}</span>
            </button>

            <button
              type="button"
              className="btn btn-tin btn-lg"
              style={{ flex: 1, minWidth: 190 }}
              disabled={sendingEnquiry}
              onClick={handleEnquireNow}
            >
              <Send size={17} />
              <span>{sendingEnquiry ? 'Sending Enquiry...' : 'Enquire Now (Single)'}</span>
            </button>
          </div>

          {/* Technical Specifications */}
          {specEntries.length > 0 && (
            <div style={{ marginTop: 8 }}>
              <div className="font-mono" style={{ fontSize: '0.76rem', color: 'var(--ink-muted)', marginBottom: 8 }}>
                TECHNICAL SPECIFICATIONS
              </div>
              <div className="table-wrap">
                <table>
                  <tbody>
                    {specEntries.map(([k, v]) => (
                      <tr key={k}>
                        <th style={{ width: '40%' }}>{k}</th>
                        <td className="font-mono">{v}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>

      <EnquiryModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setAutoConfirmation(null);
        }}
        product={product}
        condition={condition}
        quantity={quantity}
        autoConfirmation={autoConfirmation}
      />
    </div>
  );
}
