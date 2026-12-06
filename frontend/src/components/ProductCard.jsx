import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';

export default function ProductCard({ product }) {
  const showNew = product.condition_availability === 'new' || product.condition_availability === 'both';
  const showOld = product.condition_availability === 'old' || product.condition_availability === 'both';

  return (
    <Link to={`/products/${product.slug || product.id}`} className="precision-card product-card">
      <div className="product-thumb">
        <img
          src={product.image_url || '/images/taps-hero.jpg'}
          alt={product.name}
          loading="lazy"
        />
        <div
          style={{
            position: 'absolute',
            top: 10,
            left: 10,
            display: 'flex',
            gap: 6,
            flexWrap: 'wrap',
          }}
        >
          <span className="pill pill-dark">{product.category_name}</span>
          {product.subcategory_name && (
            <span className="pill pill-dark">{product.subcategory_name}</span>
          )}
        </div>
      </div>

      <div className="product-body">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <span className="product-sku">{product.sku}</span>
          {product.brand && (
            <span className="font-mono" style={{ fontSize: '0.7rem', color: 'var(--tin)' }}>
              {product.brand}
            </span>
          )}
        </div>

        <h3 className="product-title">{product.name}</h3>

        <p style={{ fontSize: '0.84rem', color: 'var(--ink-muted)', margin: 0 }}>
          {product.short_description}
        </p>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
          {showNew && <span className="pill pill-new">New Available</span>}
          {showOld && <span className="pill pill-old">Old / Surplus</span>}
        </div>

        <div className="product-price-row">
          <div>
            {showNew && product.price_new > 0 && (
              <div style={{ fontSize: '0.92rem', fontWeight: 600 }}>
                ₹{Number(product.price_new).toLocaleString('en-IN')}
                <span className="font-mono" style={{ fontSize: '0.68rem', color: 'var(--ink-muted)', marginLeft: 4 }}>
                  NEW
                </span>
              </div>
            )}
            {showOld && product.price_old > 0 && (
              <div className="font-mono" style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                Old from ₹{Number(product.price_old).toLocaleString('en-IN')}
              </div>
            )}
          </div>

          <span className="btn btn-outline btn-sm">
            Inspect <ArrowUpRight size={14} />
          </span>
        </div>
      </div>
    </Link>
  );
}
