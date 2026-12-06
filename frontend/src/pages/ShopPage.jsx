import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import gsap from 'gsap';
import { ArrowRight, Layers, Search } from 'lucide-react';
import { api } from '../api/client';
import '../styles/shop-page.css';

const CATEGORY_PHOTOS = {
  tap: '/images/taps-hero.jpg',
  drill: '/images/drills-studio.jpg',
  endmill: '/images/endmills-studio.jpg',
  insert: '/images/inserts-studio.jpg',
};

const DIAL_ARC_RADIUS = 79;
const DIAL_ARC_CIRCUMFERENCE = 2 * Math.PI * DIAL_ARC_RADIUS;

const DIAL_TICK_ANGLES = Array.from({ length: 12 }, (_, i) => i * 30);

function getCategoryDialLayout(name = '') {
  const clean = name.trim();
  if (!clean) return { lines: ['Tools'], fontSize: 27 };

  if (clean.length <= 6) return { lines: [clean], fontSize: 28 };
  if (clean.length <= 8) return { lines: [clean], fontSize: 25 };
  if (clean.length <= 10) return { lines: [clean], fontSize: 21 };

  const words = clean.split(/\s+/);
  if (words.length >= 2) {
    const mid = Math.ceil(words.length / 2);
    const line1 = words.slice(0, mid).join(' ');
    const line2 = words.slice(mid).join(' ');
    const maxLen = Math.max(line1.length, line2.length);
    const fontSize = maxLen <= 8 ? 20 : maxLen <= 11 ? 17 : 14.5;
    return { lines: [line1, line2], fontSize };
  }

  return { lines: [clean], fontSize: 16 };
}

export default function ShopPage() {
  const [searchParams] = useSearchParams();
  const [categories, setCategories] = useState([]);
  const [activeCat, setActiveCat] = useState(null);
  const [activeSub, setActiveSub] = useState(null);
  const [loading, setLoading] = useState(true);

  const containerRef = useRef(null);
  const previewImgRef = useRef(null);
  const hoverTimerRef = useRef(null);
  const dialRefs = useRef([]);

  // 3D tilt refs (matching ShopLocationsSection physics)
  const perspectiveRef = useRef(null);
  const cardRef = useRef(null);
  const mediaRef = useRef(null);
  const tiltTargetRef = useRef({ rx: 0, ry: 0, mx: 0, my: 0, active: false });
  const tiltCurrentRef = useRef({ rx: 0, ry: 0, mx: 0, my: 0 });
  const tiltRafRef = useRef(null);

  useEffect(() => {
    const requestedSlug = searchParams.get('category');
    api
      .getCategories()
      .then((res) => {
        const list = res.categories || [];
        setCategories(list);
        if (list.length > 0) {
          const matched = requestedSlug ? list.find((c) => c.slug === requestedSlug) : null;
          setActiveCat(matched || list[0]);
        }
      })
      .finally(() => setLoading(false));

    return () => {
      if (hoverTimerRef.current) window.clearTimeout(hoverTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const requestedSlug = searchParams.get('category');
    if (!requestedSlug || !categories.length) return;
    const matched = categories.find((c) => c.slug === requestedSlug);
    if (matched) {
      setActiveCat(matched);
      setActiveSub(null);
    }
  }, [searchParams, categories]);

  // Entrance animation for category dials and workspace
  useEffect(() => {
    if (!categories.length) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = gsap.context(() => {
      gsap.from('.shop-cat-dial-btn', {
        y: 16,
        opacity: 0,
        scale: 0.94,
        duration: 0.45,
        stagger: 0.06,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
      });
    }, containerRef);

    return () => ctx.revert();
  }, [categories.length]);

  // Smooth image reveal when active category changes
  useEffect(() => {
    if (!previewImgRef.current || !activeCat) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    gsap.fromTo(
      previewImgRef.current,
      { opacity: 0.45, scale: 1.05 },
      { opacity: 1, scale: 1, duration: 0.42, ease: 'power2.out', clearProps: 'transform,opacity' }
    );
  }, [activeCat?.id]);

  // Setup genuine 3D perspective tilt + inner image parallax via smooth RAF loop
  useEffect(() => {
    const card = cardRef.current;
    const media = mediaRef.current;
    if (!card) return;

    const applyTransforms = (rx, ry, mx, my) => {
      card.style.transform = `perspective(850px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
      if (media) {
        media.style.transform = `translate3d(${mx.toFixed(2)}px, ${my.toFixed(2)}px, 0) scale(1.08)`;
      }
    };

    applyTransforms(0, 0, 0, 0);

    const step = () => {
      const target = tiltTargetRef.current;
      const cur = tiltCurrentRef.current;
      const ease = 0.14;

      cur.rx += (target.rx - cur.rx) * ease;
      cur.ry += (target.ry - cur.ry) * ease;
      cur.mx += (target.mx - cur.mx) * ease;
      cur.my += (target.my - cur.my) * ease;

      applyTransforms(cur.rx, cur.ry, cur.mx, cur.my);

      const settled =
        !target.active &&
        Math.abs(cur.rx) < 0.03 &&
        Math.abs(cur.ry) < 0.03 &&
        Math.abs(cur.mx) < 0.03 &&
        Math.abs(cur.my) < 0.03;

      if (settled) {
        cur.rx = 0;
        cur.ry = 0;
        cur.mx = 0;
        cur.my = 0;
        applyTransforms(0, 0, 0, 0);
        tiltRafRef.current = null;
        return;
      }

      tiltRafRef.current = window.requestAnimationFrame(step);
    };

    card._startTiltRaf = () => {
      if (!tiltRafRef.current) {
        tiltRafRef.current = window.requestAnimationFrame(step);
      }
    };

    return () => {
      if (tiltRafRef.current) {
        window.cancelAnimationFrame(tiltRafRef.current);
        tiltRafRef.current = null;
      }
      delete card._startTiltRaf;
    };
  }, [loading, Boolean(activeCat)]);

  function handlePointerMove(e) {
    const card = cardRef.current;
    const host = perspectiveRef.current;
    if (!card || !host) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const rect = host.getBoundingClientRect();
    const px = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const py = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));

    const rotateY = (px - 0.5) * 24;
    const rotateX = (0.5 - py) * 18;

    card.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
    card.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
    card.style.setProperty('--sx', `${((0.5 - px) * 28).toFixed(1)}px`);
    card.style.setProperty('--sy', `${((0.5 - py) * 24 + 32).toFixed(1)}px`);

    tiltTargetRef.current = {
      rx: rotateX,
      ry: rotateY,
      mx: (0.5 - px) * 16,
      my: (0.5 - py) * 12,
      active: true,
    };
    if (card._startTiltRaf) card._startTiltRaf();
  }

  function handlePointerLeave() {
    tiltTargetRef.current = { rx: 0, ry: 0, mx: 0, my: 0, active: false };
    if (cardRef.current) {
      cardRef.current.style.setProperty('--sx', '0px');
      cardRef.current.style.setProperty('--sy', '32px');
      if (cardRef.current._startTiltRaf) cardRef.current._startTiltRaf();
    }
  }

  function selectCategory(cat) {
    if (hoverTimerRef.current) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    if (activeCat?.id !== cat.id) {
      setActiveCat(cat);
      setActiveSub(null);
    }
  }

  function handleCategoryMouseEnter(cat) {
    if (hoverTimerRef.current) window.clearTimeout(hoverTimerRef.current);
    hoverTimerRef.current = window.setTimeout(() => {
      setActiveCat((prev) => {
        if (prev?.id === cat.id) return prev;
        setActiveSub(null);
        return cat;
      });
    }, 110);
  }

  function handleCategoryMouseLeave() {
    if (hoverTimerRef.current) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
  }

  function handleCategoryKeyDown(e, idx) {
    if (!categories.length) return;
    let nextIdx = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      nextIdx = (idx + 1) % categories.length;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      nextIdx = (idx - 1 + categories.length) % categories.length;
    } else if (e.key === 'Home') {
      nextIdx = 0;
    } else if (e.key === 'End') {
      nextIdx = categories.length - 1;
    }
    if (nextIdx !== null) {
      e.preventDefault();
      selectCategory(categories[nextIdx]);
      dialRefs.current[nextIdx]?.focus();
    }
  }

  const activeIdx = Math.max(
    0,
    categories.findIndex((c) => c.id === activeCat?.id)
  );
  const activePhoto = CATEGORY_PHOTOS[activeCat?.tool_type] || '/images/taps-hero.jpg';
  const subcategories = activeCat?.subcategories || [];

  return (
    <div ref={containerRef} className="container section shop-page">
      {/* Compact Header — no excess text */}
      <div className="shop-header">
        <div>
          <span className="eyebrow">Tool Shop Index</span>
          <h1 className="shop-title">Categories &amp; Subcategories</h1>
        </div>
        <Link to="/products" className="btn btn-primary">
          <Search size={16} />
          <span>Search All Products</span>
        </Link>
      </div>

      {loading ? (
        <div className="precision-card" style={{ padding: 48, textAlign: 'center' }}>
          <span className="font-mono">Loading tooling divisions...</span>
        </div>
      ) : categories.length === 0 ? (
        <div className="precision-card" style={{ padding: 48, textAlign: 'center' }}>
          <p style={{ color: 'var(--ink-muted)', marginBottom: 16 }}>No categories configured yet.</p>
          <Link to="/products" className="btn btn-primary">
            Browse Products
          </Link>
        </div>
      ) : (
        <>
          {/* Circular SVG Category Dial Strip */}
          <div
            className="shop-cat-strip"
            role="tablist"
            aria-label="Tool Categories"
          >
            {categories.map((cat, idx) => {
              const isSelected = activeCat?.id === cat.id;
              const { lines, fontSize } = getCategoryDialLayout(cat.name);

              return (
                <button
                  key={cat.id}
                  ref={(el) => {
                    dialRefs.current[idx] = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-label={`${cat.name} (${cat.product_count ?? 0} tools)`}
                  className={`shop-cat-dial-btn ${isSelected ? 'is-active' : ''}`}
                  onClick={() => selectCategory(cat)}
                  onFocus={() => selectCategory(cat)}
                  onMouseEnter={() => handleCategoryMouseEnter(cat)}
                  onMouseLeave={handleCategoryMouseLeave}
                  onKeyDown={(e) => handleCategoryKeyDown(e, idx)}
                >
                  <svg className="shop-cat-svg" viewBox="0 0 180 180" aria-hidden="true">
                    {/* Outer precision dial ticks */}
                    <g className="shop-dial-ticks">
                      {DIAL_TICK_ANGLES.map((deg) => (
                        <line
                          key={deg}
                          x1="90"
                          y1="3"
                          x2="90"
                          y2="8"
                          transform={`rotate(${deg} 90 90)`}
                        />
                      ))}
                    </g>

                    {/* Outer track + animated active TiN arc */}
                    <circle className="shop-dial-track" cx="90" cy="90" r={DIAL_ARC_RADIUS} />
                    <circle
                      className="shop-dial-arc"
                      cx="90"
                      cy="90"
                      r={DIAL_ARC_RADIUS}
                      strokeDasharray={DIAL_ARC_CIRCUMFERENCE}
                      strokeDashoffset={isSelected ? 0 : DIAL_ARC_CIRCUMFERENCE}
                      transform="rotate(-90 90 90)"
                      style={{ opacity: isSelected ? 1 : 0 }}
                    />

                    {/* Inner dashed caliper ring */}
                    <circle className="shop-dial-inner-ring" cx="90" cy="90" r="70" />

                    {/* Main circular dial face */}
                    <circle className="shop-dial-face" cx="90" cy="90" r="65" />

                    {/* Division index */}
                    <text
                      className="shop-dial-index"
                      x="90"
                      y="49"
                      textAnchor="middle"
                    >
                      {String(idx + 1).padStart(2, '0')}
                    </text>

                    {/* Prominent Category Name inside circular SVG */}
                    {lines.length === 1 ? (
                      <text
                        className="shop-dial-label"
                        x="90"
                        y="92"
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize={fontSize}
                      >
                        {lines[0]}
                      </text>
                    ) : (
                      <text
                        className="shop-dial-label"
                        x="90"
                        y="81"
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize={fontSize}
                      >
                        <tspan x="90" dy="0">
                          {lines[0]}
                        </tspan>
                        <tspan x="90" dy={fontSize + 4}>
                          {lines[1]}
                        </tspan>
                      </text>
                    )}

                    {/* Compact tool count */}
                    <text
                      className="shop-dial-count"
                      x="90"
                      y="133"
                      textAnchor="middle"
                    >
                      {cat.product_count ?? 0} TOOLS
                    </text>
                  </svg>
                </button>
              );
            })}
          </div>

          {/* Focused 2-Column Showcase: Left 3D Tilt Photo Card | Right Subcategories */}
          {activeCat && (
            <div className="shop-stage-grid">
              {/* Left: 3D Tilt Photo Card (matching landing page ShopLocationsSection) */}
              <div
                ref={perspectiveRef}
                className="shop-tilt-perspective"
                onMouseMove={handlePointerMove}
                onMouseLeave={handlePointerLeave}
              >
                <Link
                  ref={cardRef}
                  to={
                    activeSub
                      ? `/products?category=${activeCat.slug}&subcategory=${activeSub.slug}`
                      : `/products?category=${activeCat.slug}`
                  }
                  className="shop-tilt-card"
                  aria-label={`Browse ${activeSub ? activeSub.name : activeCat.name}`}
                >
                  <div className="shop-tilt-clip">
                    <div ref={mediaRef} className="shop-tilt-media">
                      <img
                        ref={previewImgRef}
                        src={activePhoto}
                        alt={activeCat.name || 'Tool division'}
                        className="shop-tilt-img"
                        onError={(e) => {
                          if (!e.currentTarget.src.endsWith('/images/taps-hero.jpg')) {
                            e.currentTarget.src = '/images/taps-hero.jpg';
                          }
                        }}
                      />
                    </div>
                    <div className="shop-tilt-scrim" />
                    <div className="shop-tilt-sheen" />
                  </div>

                  <div className="shop-tilt-overlay-top">
                    <span className="shop-tilt-badge">
                      {String(activeIdx + 1).padStart(2, '0')} // {activeCat.name.toUpperCase()}
                      {activeSub ? ` · ${activeSub.name.toUpperCase()}` : ''}
                    </span>
                    <span className="shop-tilt-hint">3D Tilt View</span>
                  </div>

                  <div className="shop-tilt-overlay-bottom">
                    <div>
                      <h2 className="shop-tilt-caption-title">
                        {activeSub ? activeSub.name : activeCat.name}
                      </h2>
                      <div className="shop-tilt-caption-sub">
                        {activeSub
                          ? `${activeCat.name} · ${activeSub.product_count ?? 0} tools`
                          : `${subcategories.length} subtypes · ${activeCat.product_count ?? 0} tools`}
                      </div>
                    </div>
                    <span className="shop-tilt-cta-chip">
                      <span>Browse</span>
                      <ArrowRight size={13} />
                    </span>
                  </div>
                </Link>
              </div>

              {/* Right: Focused Subcategory Grid */}
              <div className="shop-sub-panel" role="tabpanel" aria-label={`${activeCat.name} subcategories`}>
                <div className="shop-sub-panel-header">
                  <div>
                    <span className="eyebrow">Focused Division</span>
                    <div className="shop-sub-panel-title-row">
                      <h2 className="shop-sub-panel-title">{activeCat.name}</h2>
                      <span className="pill">
                        {subcategories.length} subtypes · {activeCat.product_count ?? 0} tools
                      </span>
                    </div>
                  </div>
                  <Link to={`/products?category=${activeCat.slug}`} className="btn btn-tin btn-sm">
                    <span>All {activeCat.name}</span>
                    <ArrowRight size={14} />
                  </Link>
                </div>

                {subcategories.length > 0 ? (
                  <div
                    className="shop-sub-grid"
                    onMouseLeave={() => setActiveSub(null)}
                  >
                    {subcategories.map((sub, sIdx) => {
                      const isSubFocused = activeSub?.id === sub.id;
                      return (
                        <Link
                          key={sub.id}
                          to={`/products?category=${activeCat.slug}&subcategory=${sub.slug}`}
                          className={`shop-sub-card ${isSubFocused ? 'is-focused' : ''}`}
                          onMouseEnter={() => setActiveSub(sub)}
                          onFocus={() => setActiveSub(sub)}
                          onBlur={(e) => {
                            if (!e.currentTarget.parentElement?.contains(e.relatedTarget)) {
                              setActiveSub(null);
                            }
                          }}
                        >
                          <div className="shop-sub-card-top">
                            <span className="shop-sub-idx">
                              <Layers size={13} />
                              <span>{String(sIdx + 1).padStart(2, '0')}</span>
                            </span>
                            <span className="pill">{sub.product_count ?? 0} tools</span>
                          </div>

                          <div className="shop-sub-name">{sub.name}</div>

                          <div className="shop-sub-card-foot">
                            <span>View stock</span>
                            <ArrowRight size={14} className="shop-sub-arrow" />
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                ) : (
                  <div className="font-mono" style={{ fontSize: '0.82rem', color: 'var(--ink-muted)', padding: '18px 0' }}>
                    No subcategories yet — click "All {activeCat.name}" to browse products directly.
                  </div>
                )}

                {/* Single-line Focus Preview Bar (shows focused subtype note on hover/focus without clutter) */}
                <div className={`shop-focus-bar ${activeSub ? 'has-sub' : ''}`}>
                  <p className="shop-focus-bar-text">
                    {activeSub
                      ? activeSub.description || `${activeSub.name} ready stock across new & inspected surplus tooling.`
                      : `Hover or focus any ${activeCat.name.toLowerCase()} subtype above to preview, or click to view stock.`}
                  </p>
                  <span className="shop-focus-bar-tag">
                    {activeSub ? activeSub.name : `${subcategories.length} Subtypes`}
                  </span>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
