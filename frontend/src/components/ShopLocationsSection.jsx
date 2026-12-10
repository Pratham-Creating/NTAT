import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowDown, ArrowRight, Clock, ExternalLink, MapPin, Phone } from 'lucide-react';
import { useSettings } from '../context/SettingsContext';
import { jumpToLandingPhase } from '../hooks/useLandingSmoothScroll';
import { resolveMediaUrl } from '../utils/media';
import '../styles/landing-sections.css';

gsap.registerPlugin(ScrollTrigger);

const FALLBACK_SHOP_IMAGE = '/images/shop-flagship.png';

export default function ShopLocationsSection() {
  const { settings } = useSettings();
  const locations =
    Array.isArray(settings.shop_locations) && settings.shop_locations.length > 0
      ? settings.shop_locations
      : [];
  const branding = settings.branding || {};

  const [activeIdx, setActiveIdx] = useState(0);
  const [hasEntered, setHasEntered] = useState(false);

  // Typing-reveal state across shop name, address, and city
  const [typedName, setTypedName] = useState('');
  const [typedAddress, setTypedAddress] = useState('');
  const [typedCity, setTypedCity] = useState('');
  const [typingPhase, setTypingPhase] = useState('idle'); // 'idle' | 'name' | 'address' | 'city' | 'done'

  const sectionRef = useRef(null);
  const perspectiveRef = useRef(null);
  const cardRef = useRef(null);
  const mediaRef = useRef(null);
  const tiltTargetRef = useRef({ rx: 0, ry: 0, mx: 0, my: 0, active: false });
  const tiltCurrentRef = useRef({ rx: 0, ry: 0, mx: 0, my: 0 });
  const tiltRafRef = useRef(null);

  const safeIdx = Math.min(activeIdx, Math.max(0, locations.length - 1));
  const activeLoc = locations[safeIdx] || null;

  // ScrollTrigger entrance & trigger for typing reveal
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    const ctx = gsap.context(() => {
      gsap.from('.loc-reveal', {
        y: 26,
        opacity: 0,
        duration: 0.65,
        stagger: 0.1,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: el,
          start: 'top 78%',
          once: true,
        },
      });

      ScrollTrigger.create({
        trigger: el,
        start: 'top 76%',
        once: true,
        onEnter: () => setHasEntered(true),
      });
    }, sectionRef);

    return () => ctx.revert();
  }, []);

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
  }, [activeLoc?.id]);

  // Character-by-character typing reveal for active location
  useEffect(() => {
    if (!activeLoc) return;

    const fullName = activeLoc.name || '';
    const fullAddress = activeLoc.address || '';
    const fullCity = activeLoc.city || '';

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!hasEntered) {
      setTypedName('');
      setTypedAddress('');
      setTypedCity('');
      setTypingPhase('idle');
      return;
    }

    if (reducedMotion) {
      setTypedName(fullName);
      setTypedAddress(fullAddress);
      setTypedCity(fullCity);
      setTypingPhase('done');
      return;
    }

    let cancelled = false;
    let timerId = null;

    setTypedName('');
    setTypedAddress('');
    setTypedCity('');
    setTypingPhase('name');

    let iName = 0;
    let iAddr = 0;
    let iCity = 0;

    function tick() {
      if (cancelled) return;

      if (iName < fullName.length) {
        iName += 2;
        setTypedName(fullName.slice(0, iName));
        timerId = window.setTimeout(tick, 22);
        return;
      }

      if (iAddr < fullAddress.length) {
        setTypingPhase('address');
        iAddr += 2;
        setTypedAddress(fullAddress.slice(0, iAddr));
        timerId = window.setTimeout(tick, 18);
        return;
      }

      if (iCity < fullCity.length) {
        setTypingPhase('city');
        iCity += 2;
        setTypedCity(fullCity.slice(0, iCity));
        timerId = window.setTimeout(tick, 20);
        return;
      }

      setTypingPhase('done');
    }

    timerId = window.setTimeout(tick, 90);

    return () => {
      cancelled = true;
      if (timerId) window.clearTimeout(timerId);
    };
  }, [hasEntered, safeIdx, activeLoc?.name, activeLoc?.address, activeLoc?.city]);

  function handlePointerMove(e) {
    const card = cardRef.current;
    const host = perspectiveRef.current;
    if (!card || !host) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const rect = host.getBoundingClientRect();
    const px = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const py = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));

    const rotateY = (px - 0.5) * 24; // -12deg to +12deg clear 3D tilt
    const rotateX = (0.5 - py) * 18; // -9deg to +9deg clear 3D tilt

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
      cardRef.current.style.setProperty('--sy', '34px');
      if (cardRef.current._startTiltRaf) cardRef.current._startTiltRaf();
    }
  }

  if (!activeLoc) return null;

  const shopImage = resolveMediaUrl(activeLoc.image_url, FALLBACK_SHOP_IMAGE);

  return (
    <section
      ref={sectionRef}
      id="shop-locations"
      className="landing-section"
      aria-label="Our Shop Locations"
    >
      <div className="landing-inner">
        {/* Section Heading */}
        <div className="lp-header loc-reveal">
          <div>
            <div className="lp-eyebrow">02 // Visit Our Counters</div>
            <h2 className="lp-title">
              Our Shop <span className="lp-title-accent">Locations</span>
            </h2>
            <p className="lp-subtitle">
              Visit {branding.business_name || 'Neena Tools & Traders'} (
              {branding.popular_name || 'Kale Taps'}) in person for gauge checks, urgent
              breakdown tooling, and verified bulk dispatches.
            </p>
          </div>
          <Link to="/contact" className="pk-action-link">
            <span>Full Contact Desk</span>
            <ArrowRight size={15} />
          </Link>
        </div>

        {/* Two-Column Showcase: Left 3D Tilt Shop Card | Right Typing-Reveal Address */}
        <div className="loc-stage-grid">
          {/* Left Side: Interactive 3D Tilt Shop Image Card */}
          <div className="loc-reveal">
            <div
              ref={perspectiveRef}
              className="loc-tilt-perspective"
              onMouseMove={handlePointerMove}
              onMouseLeave={handlePointerLeave}
            >
              <div ref={cardRef} className="loc-tilt-card">
                <div className="loc-tilt-clip">
                  <div ref={mediaRef} className="loc-tilt-media">
                    <img
                      src={shopImage}
                      alt={activeLoc.name || 'Shop Showroom'}
                      className="loc-tilt-img"
                      onError={(e) => {
                        if (e.currentTarget.src !== window.location.origin + FALLBACK_SHOP_IMAGE) {
                          e.currentTarget.src = FALLBACK_SHOP_IMAGE;
                        }
                      }}
                    />
                  </div>
                  <div className="loc-tilt-scrim" />
                  <div className="loc-tilt-sheen" />
                </div>

                <div className="loc-tilt-overlay-top">
                  <span className="loc-tilt-badge">
                    SHOP 0{safeIdx + 1} // {activeLoc.badge || 'SHOWROOM'}
                  </span>
                  <span className="loc-tilt-hint">3D Tilt View</span>
                </div>

                <div className="loc-tilt-overlay-bottom">
                  <h3 className="loc-tilt-caption-title">{activeLoc.name}</h3>
                  <div className="loc-tilt-caption-sub">{activeLoc.city}</div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Side: Typing-Reveal Address & Counter Info */}
          <div className="loc-details-panel loc-reveal">
            {locations.length > 1 && (
              <div className="loc-switcher" role="tablist" aria-label="Choose Shop Location">
                {locations.map((loc, idx) => (
                  <button
                    key={loc.id || idx}
                    type="button"
                    role="tab"
                    aria-selected={safeIdx === idx}
                    className={`loc-switch-btn ${safeIdx === idx ? 'is-active' : ''}`}
                    onClick={() => {
                      setHasEntered(true);
                      setActiveIdx(idx);
                    }}
                  >
                    <span>0{idx + 1}</span>
                    <span>{loc.badge || `Shop ${idx + 1}`}</span>
                  </button>
                ))}
              </div>
            )}

            <div className="loc-terminal-card">
              <div>
                <div
                  style={{
                    fontFamily: 'var(--font-body)',
                    fontSize: '0.68rem',
                    letterSpacing: '0.18em',
                    textTransform: 'uppercase',
                    color: '#e3962a',
                    marginBottom: 8,
                  }}
                >
                  {activeLoc.badge || `Branch 0${safeIdx + 1}`} · Counter Coordinates
                </div>
                <h3 className="loc-shop-name">
                  {typedName || (typingPhase === 'idle' ? '\u00A0' : '')}
                  {typingPhase === 'name' && <span className="loc-cursor" />}
                </h3>
              </div>

              <div className="loc-typed-block">
                <div className="loc-detail-row">
                  <MapPin size={18} className="loc-detail-icon" />
                  <div>
                    <div className="loc-address-text">
                      {typedAddress || (typingPhase === 'idle' ? '\u00A0' : '')}
                      {typingPhase === 'address' && <span className="loc-cursor" />}
                    </div>
                    <div
                      style={{
                        color: 'rgba(226, 232, 240, 0.7)',
                        marginTop: 4,
                        minHeight: '1.3em',
                      }}
                    >
                      {typedCity}
                      {typingPhase === 'city' && <span className="loc-cursor" />}
                    </div>
                  </div>
                </div>

                {activeLoc.phone && (
                  <div className="loc-detail-row">
                    <Phone size={17} className="loc-detail-icon" />
                    <span style={{ fontFamily: 'var(--font-body)', fontSize: '0.9rem' }}>
                      {activeLoc.phone}
                    </span>
                  </div>
                )}

                {activeLoc.hours && (
                  <div className="loc-detail-row">
                    <Clock size={17} className="loc-detail-icon" />
                    <span>{activeLoc.hours}</span>
                  </div>
                )}
              </div>

              {activeLoc.notes && <p className="loc-notes">{activeLoc.notes}</p>}

              <div className="loc-cta-row">
                {activeLoc.map_url && (
                  <a
                    href={activeLoc.map_url}
                    target="_blank"
                    rel="noreferrer"
                    className="hero-cta-primary"
                  >
                    <span>Open in Google Maps</span>
                    <ExternalLink size={15} />
                  </a>
                )}
                <Link to="/contact" className="hero-cta-secondary">
                  <span>Send Counter Enquiry</span>
                  <ArrowRight size={15} />
                </Link>
              </div>
            </div>
          </div>
        </div>
        {/* Gentle Next-Phase Pointer */}
        <div className="lp-next-row loc-reveal">
          <button
            type="button"
            className="lp-next-pill"
            onClick={() => jumpToLandingPhase('product-knowledge')}
          >
            <span>Next: Interactive Tooling Guide</span>
            <ArrowDown size={14} />
          </button>
        </div>
      </div>
    </section>
  );
}
