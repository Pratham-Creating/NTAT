import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowDown, ArrowRight } from 'lucide-react';
import { useSettings } from '../context/SettingsContext';
import { jumpToLandingPhase } from '../hooks/useLandingSmoothScroll';
import '../styles/hero.css';

gsap.registerPlugin(ScrollTrigger);

const TOTAL_FRAMES = 146;

function getFrameUrl(index) {
  const num = String(index + 1).padStart(3, '0');
  return `/hero-frames/frame-${num}.webp`;
}

const CHAPTERS = [
  { id: '01', label: 'Brand' },
  { id: '02', label: 'Tooling' },
  { id: '03', label: 'Precision' },
  { id: '04', label: 'Excellence' },
];

export default function HeroScrollAnimation() {
  const { settings } = useSettings();
  const branding = settings.branding || {};

  const rootRef = useRef(null);
  const pinStageRef = useRef(null);
  const canvasStageRef = useRef(null);
  const canvasRef = useRef(null);

  const spotlightRef = useRef(null);
  const progressFillRef = useRef(null);
  const scrollCueRef = useRef(null);

  const brandPanelRef = useRef(null);
  const productAPanelRef = useRef(null);
  const productBPanelRef = useRef(null);
  const precisionPanelRef = useRef(null);
  const finalPanelRef = useRef(null);

  const imagesRef = useRef(new Array(TOTAL_FRAMES));
  const currentFrameRef = useRef(0);
  const [firstFrameReady, setFirstFrameReady] = useState(false);
  const [activeChapter, setActiveChapter] = useState(0);
  const [finalInteractive, setFinalInteractive] = useState(false);
  const [heroComplete, setHeroComplete] = useState(false);

  // Render a specific frame index (falling back to nearest loaded frame if user scrubs quickly)
  const renderFrame = useRef((targetIdx) => {
    const canvas = canvasRef.current;
    const container = canvasStageRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const imgs = imagesRef.current;
    const clamped = Math.max(0, Math.min(TOTAL_FRAMES - 1, Math.round(targetIdx)));

    let img = imgs[clamped];
    if (!img || !img.complete || img.naturalWidth === 0) {
      // Search outward for nearest decoded frame
      for (let offset = 1; offset < TOTAL_FRAMES; offset++) {
        const back = clamped - offset;
        if (back >= 0 && imgs[back]?.complete && imgs[back].naturalWidth > 0) {
          img = imgs[back];
          break;
        }
        const fwd = clamped + offset;
        if (fwd < TOTAL_FRAMES && imgs[fwd]?.complete && imgs[fwd].naturalWidth > 0) {
          img = imgs[fwd];
          break;
        }
      }
    }

    const cw = canvas.width;
    const ch = canvas.height;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, cw, ch);

    if (!img || !img.complete || img.naturalWidth === 0) return;

    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    const isPortraitOrMobile = window.innerWidth <= 860 || window.innerHeight >= window.innerWidth;

    const scale = isPortraitOrMobile
      ? Math.min((cw * 1.15) / iw, ch / ih)
      : Math.min(cw / iw, ch / ih);

    const drawW = iw * scale;
    const drawH = ih * scale;
    const drawX = (cw - drawW) * 0.5;
    const drawY = (ch - drawH) * 0.5;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, drawX, drawY, drawW, drawH);

    // Feather all four edges of the drawn image rectangle directly into pure #000000
    // so there is never a visible floor or frame seam at any aspect ratio.
    const fadeTop = ctx.createLinearGradient(0, drawY, 0, drawY + drawH * 0.08);
    fadeTop.addColorStop(0, 'rgba(0,0,0,1)');
    fadeTop.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fadeTop;
    ctx.fillRect(drawX, drawY, drawW, drawH * 0.08);

    const fadeBottom = ctx.createLinearGradient(0, drawY + drawH * 0.88, 0, drawY + drawH);
    fadeBottom.addColorStop(0, 'rgba(0,0,0,0)');
    fadeBottom.addColorStop(1, 'rgba(0,0,0,1)');
    ctx.fillStyle = fadeBottom;
    ctx.fillRect(drawX, drawY + drawH * 0.88, drawW, drawH * 0.12 + 2);

    const fadeLeft = ctx.createLinearGradient(drawX, 0, drawX + drawW * 0.14, 0);
    fadeLeft.addColorStop(0, 'rgba(0,0,0,1)');
    fadeLeft.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fadeLeft;
    ctx.fillRect(drawX - 1, drawY, drawW * 0.14 + 1, drawH);

    const fadeRight = ctx.createLinearGradient(drawX + drawW * 0.94, 0, drawX + drawW, 0);
    fadeRight.addColorStop(0, 'rgba(0,0,0,0)');
    fadeRight.addColorStop(1, 'rgba(0,0,0,1)');
    ctx.fillStyle = fadeRight;
    ctx.fillRect(drawX + drawW * 0.94, drawY, drawW * 0.06 + 2, drawH);
  });

  // Progressive image preloading (priority: first, last, strided keyframes, then all remaining)
  useEffect(() => {
    let cancelled = false;
    const imgs = imagesRef.current;

    const loadOne = (idx) =>
      new Promise((resolve) => {
        if (imgs[idx]?.complete && imgs[idx].naturalWidth > 0) {
          resolve(idx);
          return;
        }
        const im = new Image();
        im.decoding = 'async';
        im.src = getFrameUrl(idx);
        im.onload = () => {
          if (cancelled) return;
          imgs[idx] = im;
          if (idx === 0) {
            setFirstFrameReady(true);
            renderFrame.current(currentFrameRef.current);
          } else if (Math.abs(idx - currentFrameRef.current) <= 2) {
            renderFrame.current(currentFrameRef.current);
          }
          resolve(idx);
        };
        im.onerror = () => resolve(idx);
      });

    async function preloadSequence() {
      // 1. Immediate priority: start frame & end frame
      await Promise.all([loadOne(0), loadOne(TOTAL_FRAMES - 1)]);
      if (cancelled) return;

      // 2. Coarse stride across entire scroll timeline so fast scrubbing always has nearby keyframes
      const priorityIndices = [];
      const queued = new Set([0, TOTAL_FRAMES - 1]);

      for (let step = 6; step >= 2; step = step === 6 ? 3 : 1) {
        for (let i = 0; i < TOTAL_FRAMES; i += step) {
          if (!queued.has(i)) {
            queued.add(i);
            priorityIndices.push(i);
          }
        }
      }

      // 3. Load in balanced parallel batches of 8
      const BATCH = 8;
      for (let i = 0; i < priorityIndices.length; i += BATCH) {
        if (cancelled) return;
        const slice = priorityIndices.slice(i, i + BATCH);
        await Promise.all(slice.map(loadOne));
      }
    }

    preloadSequence();

    return () => {
      cancelled = true;
    };
  }, []);

  // Keep canvas crisp across resizes & devicePixelRatio changes
  useEffect(() => {
    const container = canvasStageRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const syncSize = () => {
      const rect = container.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const nextW = Math.round(rect.width * dpr);
      const nextH = Math.round(rect.height * dpr);
      if (canvas.width !== nextW || canvas.height !== nextH) {
        canvas.width = nextW;
        canvas.height = nextH;
      }
      renderFrame.current(currentFrameRef.current);
    };

    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(container);
    window.addEventListener('resize', syncSize);

    return () => {
      ro.disconnect();
      window.removeEventListener('resize', syncSize);
    };
  }, []);

  // GSAP ScrollTrigger master choreography (100% scroll-driven, zero autoplay)
  useEffect(() => {
    const stage = pinStageRef.current;
    if (!stage) return;

    const ctx = gsap.context(() => {
      const frameProxy = { value: 0 };

      const tl = gsap.timeline({
        defaults: { ease: 'power2.inOut' },
        scrollTrigger: {
          id: 'hero-main',
          trigger: stage,
          start: () => {
            const nav = document.querySelector('.navbar');
            const h = nav ? nav.getBoundingClientRect().height : 70;
            return `top ${Math.round(h)}px`;
          },
          end: () => `+=${Math.round(Math.max(window.innerHeight * 4.2, 2900))}`,
          pin: true,
          scrub: 0.25,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            const p = self.progress;
            if (p < 0.24) setActiveChapter(0);
            else if (p < 0.55) setActiveChapter(1);
            else if (p < 0.82) setActiveChapter(2);
            else setActiveChapter(3);

            setFinalInteractive(p >= 0.8);
            setHeroComplete(p >= 0.94);
          },
        },
      });

      // Full-range frame scrub across normalized duration = 10
      tl.to(
        frameProxy,
        {
          value: TOTAL_FRAMES - 1,
          ease: 'none',
          duration: 10,
          onUpdate: () => {
            currentFrameRef.current = frameProxy.value;
            renderFrame.current(frameProxy.value);
          },
        },
        0
      );

      // Bottom scroll progress bar
      if (progressFillRef.current) {
        tl.to(
          progressFillRef.current,
          { scaleX: 1, ease: 'none', duration: 10 },
          0
        );
      }

      // Spotlight beam subtle intensity curve as tap settles into wooden slot
      if (spotlightRef.current) {
        tl.fromTo(
          spotlightRef.current,
          { opacity: 0.22, scale: 0.94 },
          { opacity: 0.42, scale: 1.0, duration: 4.5, ease: 'power1.inOut' },
          3.2
        ).to(
          spotlightRef.current,
          { opacity: 0.72, scale: 1.04, duration: 2.3, ease: 'power2.out' },
          7.7
        );
      }

      // Fade out initial scroll cue right after scrolling begins
      if (scrollCueRef.current) {
        tl.to(
          scrollCueRef.current,
          { opacity: 0, y: 10, duration: 0.6, ease: 'power1.out' },
          0.1
        );
      }

      // 1. Brand Introduction exits cleanly (0.0 -> 2.3)
      if (brandPanelRef.current) {
        tl.to(
          brandPanelRef.current,
          { opacity: 0, y: -28, duration: 0.75, ease: 'power2.in' },
          1.65
        );
      }

      // 2A. Product Categories Part 1: Taps & Drills (2.3 -> 4.0)
      if (productAPanelRef.current) {
        tl.fromTo(
          productAPanelRef.current,
          { opacity: 0, y: 26 },
          { opacity: 1, y: 0, duration: 0.65, ease: 'power3.out' },
          2.25
        ).to(
          productAPanelRef.current,
          { opacity: 0, y: -24, duration: 0.6, ease: 'power2.in' },
          3.55
        );
      }

      // 2B. Product Categories Part 2: Endmills & Carbide Inserts (4.0 -> 5.65)
      if (productBPanelRef.current) {
        tl.fromTo(
          productBPanelRef.current,
          { opacity: 0, y: 26 },
          { opacity: 1, y: 0, duration: 0.65, ease: 'power3.out' },
          4.0
        ).to(
          productBPanelRef.current,
          { opacity: 0, y: -24, duration: 0.6, ease: 'power2.in' },
          5.2
        );
      }

      // 3. Main Product Animation: Minimal precision readout while tap glides into wooden slot (5.7 -> 8.1)
      if (precisionPanelRef.current) {
        tl.fromTo(
          precisionPanelRef.current,
          { opacity: 0, y: 22 },
          { opacity: 1, y: 0, duration: 0.65, ease: 'power3.out' },
          5.75
        ).to(
          precisionPanelRef.current,
          { opacity: 0, y: -20, duration: 0.55, ease: 'power2.in' },
          7.6
        );
      }

      // 4. Final Reveal: Premium gradient-text tagline + action links (8.15 -> 10.0)
      if (finalPanelRef.current) {
        tl.fromTo(
          finalPanelRef.current,
          { opacity: 0, y: 28 },
          { opacity: 1, y: 0, duration: 0.95, ease: 'power3.out' },
          8.15
        );
      }
    }, rootRef);

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => ScrollTrigger.refresh());
    }

    return () => ctx.revert();
  }, []);

  const businessName = branding.business_name || 'Neena Tools & Traders';
  const popularName = branding.popular_name || 'Kale Taps';
  const nameParts = businessName.split('&');

  return (
    <section
      ref={rootRef}
      className="hero-cinematic-root"
      aria-label="Precision Cutting Tools Showcase"
    >
      <div ref={pinStageRef} className="hero-pin-stage">
        {/* Subtle left architectural grid & dynamic right spotlight */}
        <div className="hero-ambient-grid" aria-hidden="true" />
        <div ref={spotlightRef} className="hero-spotlight-glow" aria-hidden="true" />

        {/* Right-weighted canvas rendering the 146-frame tap animation */}
        <div ref={canvasStageRef} className="hero-canvas-stage" aria-hidden="true">
          <img
            src="/hero-frames/frame-001.webp"
            alt=""
            className={`hero-poster-fallback ${firstFrameReady ? 'is-hidden' : ''}`}
          />
          <canvas ref={canvasRef} className="hero-canvas" />
          <div className="hero-canvas-vignette" />
        </div>

        {/* Left Negative-Space Editorial & Technical Copy */}
        <div className="hero-copy-column">
          <div className="hero-copy-inner">
            {/* Phase 1: Brand Introduction */}
            <div ref={brandPanelRef} className="hero-phase-panel hero-phase-brand">
              {/* <div className="hero-tech-eyebrow">
                Est. {branding.established_year || '1998'} · Industrial Tooling
              </div> */}
              <h1 className="hero-brand-title">
                {nameParts.length === 2 ? (
                  <>
                    {nameParts[0].trim()} <span className="accent-amp">&amp;</span>
                    <br />
                    {nameParts[1].trim()}
                  </>
                ) : (
                  businessName
                )}
              </h1>
              <div className="hero-popular-lockup">
                <span className="hero-popular-label">Popularly Known As</span>
                <span className="hero-popular-name">{popularName}</span>
              </div>
              <p className="hero-brand-sub">
                Precision-engineered tools designed to deliver exceptional accuracy, consistent performance, and reliable results for every machining requirement. 
              </p>
            </div>

            {/* Phase 2A: Product Categories — Taps & Drills */}
            <div ref={productAPanelRef} className="hero-phase-panel hero-phase-products-a">
              <div className="hero-cat-chips">
                <span className="hero-cat-chip">All Size</span>
                <span className="hero-cat-chip">All Type</span>
              </div>
              <h2 className="hero-tech-heading">
                Complete Range
                <br />
                of Tools.
              </h2>
              <p className="hero-tech-statement">
                From taps and drills to endmills, inserts, and specialized cutting tools, explore our growing collection of precision-engineered solutions.
              </p>
              <div className="hero-spec-line">
                {/* <span className="hero-spec-dot" /> */}
                {/* <span>Metric · UNC · UNF · BSW · BSP · NPT</span> */}
              </div>
            </div>

            {/* Phase 2B: Product Categories — Endmills & Inserts */}
            <div ref={productBPanelRef} className="hero-phase-panel hero-phase-products-b">
              <div className="hero-cat-chips">
                <span className="hero-cat-chip">Extensive Range</span>
                {/* <span className="hero-cat-chip">04 // ISO Carbide Inserts</span> */}
              </div>
              <h2 className="hero-tech-heading">
                New &amp; Inspected
              </h2>
              <p className="hero-tech-statement">
                We continuously expand our collection with the latest tools across sizes and specifications, bringing you an ever-growing range to meet your every requirement.
              </p>
              <div className="hero-spec-line">
                {/* <span className="hero-spec-dot" /> */}
                {/* <span>ISO P · M · K · N · H Workpiece Coverage</span> */}
              </div>
            </div>

            {/* Phase 3: Main Product Mechanical Alignment */}
            <div ref={precisionPanelRef} className="hero-phase-panel hero-phase-precision">
              <div className="hero-precision-card">
                <div className="hero-precision-label">Precision & Quality</div>
                <h2 className="hero-precision-title">
                  Every Flute. Every Pitch.
                  <br />
                  Counter-Verified.
                </h2>
                <p className="hero-precision-sub">
                  {/* DIN · ISO · IS STANDARD DIMENSIONAL INSPECTION */}
                </p>
              </div>
            </div>

            {/* Phase 4: Final Reveal Tagline */}
            <div
              ref={finalPanelRef}
              className={`hero-phase-panel hero-phase-final ${
                finalInteractive ? 'is-interactive' : ''
              }`}
            >
              <div className="hero-tech-eyebrow">
                {businessName} · {popularName}
              </div>
              <h2 className="hero-final-tagline">
                Precision in Every Tool. Excellence in Every Detail.
              </h2>
              <div className="hero-final-cta-row">
                <Link to="/products" className="hero-cta-primary">
                  <span>Explore Tool Catalogue</span>
                  <ArrowRight size={16} />
                </Link>
                <Link to="/shop" className="hero-cta-secondary">
                  <span>View Divisions</span>
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Scroll to Explore Cue (visible at scroll = 0) */}
        <div ref={scrollCueRef} className="hero-scroll-cue" aria-hidden="true">
          <span className="hero-scroll-cue-line" />
          <span className="hero-scroll-cue-text">Scroll to Explore</span>
        </div>

        {/* Next Phase Cue (appears smoothly once hero animation settles) */}
        <button
          type="button"
          className={`hero-next-phase-cue ${heroComplete ? 'is-visible' : ''}`}
          onClick={() => jumpToLandingPhase('shop-locations')}
        >
          <span>Next: Our Shop Locations</span>
          <ArrowDown size={14} />
        </button>

        {/* Subtle Chapter Telemetry Rail */}
        <div className="hero-chapter-rail" aria-hidden="true">
          {CHAPTERS.map((ch, idx) => (
            <div
              key={ch.id}
              className={`hero-chapter-item ${activeChapter === idx ? 'active' : ''}`}
            >
              <span className="hero-chapter-pip" />
              <span>
                {ch.id} {ch.label}
              </span>
            </div>
          ))}
        </div>

        {/* Bottom Hairline Scroll Progress */}
        <div className="hero-progress-track" aria-hidden="true">
          <div ref={progressFillRef} className="hero-progress-fill" />
        </div>
      </div>
    </section>
  );
}
