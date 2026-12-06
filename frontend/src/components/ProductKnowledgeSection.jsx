import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowRight, Layers, Ruler, ShieldCheck, Sparkles, Wrench } from 'lucide-react';
import '../styles/landing-sections.css';

gsap.registerPlugin(ScrollTrigger);

const SIZES_DATA = [
  {
    id: 'M4',
    label: 'M4 × 0.70',
    nickname: 'Light Electronics & Brackets',
    outerMm: 4.0,
    drillMm: 3.3,
    pitchText: '0.70 mm (Fine)',
    summary:
      'Small precision threads used where metal walls are thin and space is tight.',
    whereUsed: [
      'Control panels & enclosures',
      'Sensors & small motor brackets',
      'Sheet-metal instrument mounts',
    ],
    whyChoose:
      'Gives secure metal threads in compact spaces without weakening thin walls. Always drill a 3.3 mm hole first so the slender tap does not snap.',
    searchQuery: 'M4',
  },
  {
    id: 'M6',
    label: 'M6 × 1.00',
    nickname: 'Everyday Workshop All-Rounder',
    outerMm: 6.0,
    drillMm: 5.0,
    pitchText: '1.00 mm (Standard)',
    summary:
      'The most popular workshop size — strong enough for daily fixtures, compact enough for clean assemblies.',
    whereUsed: [
      'Two-wheeler & machinery covers',
      'Aluminum CNC jigs & plates',
      'Fabrication frames & guards',
    ],
    whyChoose:
      'Balances easy hand or machine tapping with reliable clamping strength. Pair with a 5.0 mm pre-drill bit for effortless threading.',
    searchQuery: 'M6',
  },
  {
    id: 'M8',
    label: 'M8 × 1.25',
    nickname: 'Automotive & Assembly Workhorse',
    outerMm: 8.0,
    drillMm: 6.8,
    pitchText: '1.25 mm (Coarse)',
    summary:
      'High-strength medium threads built to handle vibration, torque, and repeated tightening.',
    whereUsed: [
      'Automotive engine & chassis brackets',
      'Pump & flange assemblies',
      'Heavy workbench fixtures',
    ],
    whyChoose:
      'Resists stripping under vibration better than smaller sizes while remaining quick to tap with a 6.8 mm drill hole.',
    searchQuery: 'M8',
  },
  {
    id: 'M10',
    label: 'M10 × 1.50',
    nickname: 'Machine Bed & Structural Standard',
    outerMm: 10.0,
    drillMm: 8.5,
    pitchText: '1.50 mm (Coarse)',
    summary:
      'Industrial load-bearing threads found across CNC beds, motor mounts, and structural steel.',
    whereUsed: [
      'Electric motor & gearbox bases',
      'CNC table clamping & vises',
      'Steel fabrication joints',
    ],
    whyChoose:
      'Delivers serious clamping force without needing oversized tools. Pre-drill at 8.5 mm and use cutting oil for smooth threads.',
    searchQuery: 'M10',
  },
  {
    id: 'M12',
    label: 'M12 × 1.75',
    nickname: 'Heavy Clamping & Die Blocks',
    outerMm: 12.0,
    drillMm: 10.2,
    pitchText: '1.75 mm (Coarse)',
    summary:
      'Deep, rugged threads designed for high-load machinery, presses, and heavy equipment.',
    whereUsed: [
      'Press tools & die sets',
      'Heavy-duty conveyor brackets',
      'Industrial machinery anchors',
    ],
    whyChoose:
      'Deep thread flanks carry heavy axial loads safely. Pre-drill accurately to 10.2 mm so the tap engages cleanly.',
    searchQuery: 'M12',
  },
  {
    id: 'M16',
    label: 'M16 × 2.00',
    nickname: 'Base Plates & Heavy Engineering',
    outerMm: 16.0,
    drillMm: 14.0,
    pitchText: '2.00 mm (Heavy)',
    summary:
      'Large structural threads built for maximum grip in thick steel plates and foundry blocks.',
    whereUsed: [
      'Machine foundation base plates',
      'Heavy press bolster plates',
      'Construction & crane assemblies',
    ],
    whyChoose:
      'Wide 2.00 mm pitch handles massive torque and dirty environments without galling. Requires a 14.0 mm pre-drill.',
    searchQuery: 'M16',
  },
  {
    id: 'BSP',
    label: '1/2" BSP',
    nickname: 'Hydraulic & Air Pipe Standard',
    outerMm: 20.95,
    drillMm: 19.0,
    pitchText: '14 TPI (Pipe Thread)',
    summary:
      'British Standard Pipe threads built specifically for fluid, air, and pressure-tight manifolds.',
    whereUsed: [
      'Hydraulic valves & manifold blocks',
      'Air compressor & pneumatic lines',
      'Coolant & water pipe ports',
    ],
    whyChoose:
      'Sized for pipe flow rather than bolt strength — fine 14 TPI threads create a reliable seal with fittings and PTFE tape.',
    searchQuery: 'BSP',
  },
];

const WORKPIECE_FILTERS = [
  { id: 'all', label: 'All Metals' },
  { id: 'mild', label: 'Mild Steel & Aluminum' },
  { id: 'stainless', label: 'Stainless Steel' },
  { id: 'hard', label: 'Hardened Steel / Cast Iron' },
];

const MATERIALS_DATA = [
  {
    id: 'hss',
    name: 'HSS (M2)',
    fullName: 'High-Speed Steel',
    badge: 'Everyday & Hand Friendly',
    swatch: 'linear-gradient(135deg, #cbd5e1 0%, #64748b 100%)',
    fits: ['mild'],
    summary:
      'Tough, forgiving tool steel ideal for general workshop jobs, manual hand tapping, and soft metals.',
    beginnerTip:
      'Best starting choice if you are tapping by hand or on a standard drill press — it bends slightly before snapping.',
    idealFor: ['Mild Steel', 'Aluminum', 'Brass & Copper', 'Hand Repair Jobs'],
    setup: 'Hand Wrench · Drill Press · Light CNC',
    scores: {
      toughness: 92,
      heat: 54,
      speed: 48,
      value: 96,
    },
  },
  {
    id: 'hsse',
    name: 'HSS-E (5% Cobalt)',
    fullName: 'Cobalt High-Speed Steel',
    badge: 'Stainless & Production',
    swatch: 'linear-gradient(135deg, #e2e8f0 0%, #94a3b8 55%, #475569 100%)',
    fits: ['mild', 'stainless'],
    summary:
      'Upgraded with 5% cobalt so the cutting edge stays sharp even when tapping hot, sticky stainless steel.',
    beginnerTip:
      'If standard HSS taps dull quickly or squeak in stainless steel, switching to HSS-E solves the problem immediately.',
    idealFor: ['Stainless 304 / 316', 'Alloy Steel', 'Continuous Batch Runs'],
    setup: 'CNC Machining Center · Rigid Tapping',
    scores: {
      toughness: 82,
      heat: 78,
      speed: 68,
      value: 82,
    },
  },
  {
    id: 'coated',
    name: 'TiN / AlTiN Coated',
    fullName: 'Surface-Armored Tooling',
    badge: '2–3× Longer Tool Life',
    swatch: 'linear-gradient(135deg, #f8d288 0%, #c47412 65%, #7c4706 100%)',
    fits: ['mild', 'stainless', 'hard'],
    summary:
      'A micro-thin gold (TiN) or dark ceramic (AlTiN) shield reduces friction so metal chips glide cleanly off the flutes.',
    beginnerTip:
      'Think of the gold or dark coating as non-stick armor — less heat, smoother thread finish, and far more holes per tap.',
    idealFor: ['High-Speed CNC', 'Alloy & Tool Steel', 'Dry / MQL Tapping'],
    setup: 'CNC Production · High-Speed Spindles',
    scores: {
      toughness: 80,
      heat: 90,
      speed: 86,
      value: 76,
    },
  },
  {
    id: 'carbide',
    name: 'Solid Carbide',
    fullName: 'Micro-Grain Tungsten Carbide',
    badge: 'Extreme Hardness & Speed',
    swatch: 'linear-gradient(135deg, #525b6c 0%, #1f242d 60%, #0f1217 100%)',
    fits: ['hard'],
    summary:
      'Ultra-hard sintered carbide engineered for cast iron, abrasive alloys, and hardened steels up to 55+ HRC.',
    beginnerTip:
      'Incredible wear life at high CNC speeds, but brittle — never use solid carbide taps with a handheld wrench.',
    idealFor: ['Cast & Ductile Iron', 'Hardened Steel (55+ HRC)', 'Mass Production'],
    setup: 'Rigid CNC Only (Zero Runout)',
    scores: {
      toughness: 40,
      heat: 98,
      speed: 98,
      value: 58,
    },
  },
];

const TAP_TYPES_DATA = [
  {
    id: 'spiral-flute',
    name: 'Spiral Flute Tap',
    holeType: 'Blind Holes (Closed Bottom)',
    shortTag: 'Chips Pull UP ↑',
    summary:
      'Twisted helical grooves work like an elevator, pulling metal shavings upward and out of closed-bottom holes.',
    howItDiffers:
      'Unlike straight taps that leave chips trapped at the bottom, spiral flutes lift chips cleanly away from the tip so the tap won’t jam.',
    applications: [
      'Blind holes in CNC parts',
      'Stringy metals (Stainless, Aluminum, Mild Steel)',
      'Deep threaded pockets',
    ],
    searchQuery: 'Spiral Flute',
  },
  {
    id: 'spiral-point',
    name: 'Spiral Point (Gun) Tap',
    holeType: 'Through Holes (Open Both Ends)',
    shortTag: 'Chips Push DOWN ↓',
    summary:
      'Straight body with an angled cutting nose that shoots chips forward ahead of the tap.',
    howItDiffers:
      'Because chips exit out the bottom of the hole, the tap body stays thicker and stronger — allowing faster speeds.',
    applications: [
      'Open through-holes in plates & flanges',
      'High-speed CNC production',
      'Structural brackets & flat bars',
    ],
    searchQuery: 'Spiral Point',
  },
  {
    id: 'hand-tap',
    name: 'Straight Flute (Hand) Tap',
    holeType: 'Manual & Brittle Metals',
    shortTag: '3-Step Control',
    summary:
      'Classic straight-grooved taps (sold as Taper, Second & Bottoming sets) built for easy alignment by hand.',
    howItDiffers:
      'Spread across 3 progressive stages so you can start straight with light wrist pressure and finish threads cleanly.',
    applications: [
      'Workshop repair & thread chasing',
      'Cast iron & brass (crumbly chips)',
      'Manual tapping with a tap wrench',
    ],
    searchQuery: 'Hand Tap',
  },
  {
    id: 'pipe-tap',
    name: 'Pipe Tap (BSP / NPT)',
    holeType: 'Fluid & Air Sealing Ports',
    shortTag: 'Leak-Tight Seal',
    summary:
      'Compact, heavy-duty thread profile sized specifically for hydraulic fittings, valves, and compressed air lines.',
    howItDiffers:
      'Standard bolts clamp parts together; pipe taps cut fine threads (often tapered) engineered to seal liquids and gases under pressure.',
    applications: [
      'Hydraulic manifold blocks',
      'Pneumatic valves & air lines',
      'Water, oil & coolant ports',
    ],
    searchQuery: 'BSP',
  },
];

function SizeScaleVisual({ size }) {
  // Scale proportionately against max outer diameter 21mm
  const scale = size.outerMm / 21;
  const tapWidth = Math.max(22, Math.round(scale * 78));
  const holeDiameter = Math.max(18, Math.round((size.drillMm / 21) * 76));
  const threadGap = size.id === 'M4' ? 4 : size.id === 'M6' ? 5 : size.id === 'M8' ? 6 : 7;

  const cx = 104;
  const holeCx = 316;

  return (
    <svg
      viewBox="0 0 420 220"
      width="100%"
      height="215"
      role="img"
      aria-label={`Proportional blueprint for ${size.label}`}
    >
      <defs>
        <linearGradient id="tapSteelGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#64748b" />
          <stop offset="35%" stopColor="#f1f5f9" />
          <stop offset="68%" stopColor="#94a3b8" />
          <stop offset="100%" stopColor="#475569" />
        </linearGradient>
        <linearGradient id="tapGoldGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#9a5c0d" />
          <stop offset="40%" stopColor="#f6cb7e" />
          <stop offset="100%" stopColor="#7c4706" />
        </linearGradient>
      </defs>

      {/* Left: Scaled Tap Profile */}
      <g>
        {/* Shank */}
        <rect
          x={cx - tapWidth * 0.36}
          y={24}
          width={tapWidth * 0.72}
          height={64}
          rx={2}
          fill="url(#tapSteelGrad)"
          style={{ transition: 'all 0.35s cubic-bezier(0.22,1,0.36,1)' }}
        />
        {/* Threaded Head */}
        <rect
          x={cx - tapWidth / 2}
          y={88}
          width={tapWidth}
          height={88}
          rx={3}
          fill="url(#tapGoldGrad)"
          style={{ transition: 'all 0.35s cubic-bezier(0.22,1,0.36,1)' }}
        />
        {/* Thread pitch lines */}
        {Array.from({ length: 9 }).map((_, i) => (
          <line
            key={i}
            x1={cx - tapWidth / 2 - 2}
            y1={96 + i * threadGap * 1.25}
            x2={cx + tapWidth / 2 + 2}
            y2={98 + i * threadGap * 1.25}
            stroke="#050608"
            strokeWidth="1.5"
            opacity="0.7"
          />
        ))}
        {/* Chamfer Tip */}
        <polygon
          points={`${cx - tapWidth / 2},176 ${cx + tapWidth / 2},176 ${cx + tapWidth * 0.25},194 ${cx - tapWidth * 0.25},194`}
          fill="url(#tapGoldGrad)"
          style={{ transition: 'all 0.35s cubic-bezier(0.22,1,0.36,1)' }}
        />

        {/* Outer Diameter Caliper Callout */}
        <line x1={cx - tapWidth / 2} y1={204} x2={cx + tapWidth / 2} y2={204} stroke="#e3962a" strokeWidth="1.5" />
        <line x1={cx - tapWidth / 2} y1={198} x2={cx - tapWidth / 2} y2={210} stroke="#e3962a" strokeWidth="1.5" />
        <line x1={cx + tapWidth / 2} y1={198} x2={cx + tapWidth / 2} y2={210} stroke="#e3962a" strokeWidth="1.5" />
        <text
          x={cx}
          y={218}
          textAnchor="middle"
          fill="#f6cb7e"
          fontFamily="Share Tech, sans-serif"
          fontSize="11"
        >
          TAP Ø {size.outerMm} mm
        </text>
      </g>

      {/* Center divider arrow */}
      <g opacity="0.68">
        <line x1="176" y1="112" x2="236" y2="112" stroke="#e3962a" strokeDasharray="3 3" strokeWidth="1.2" />
        <polyline points="231,108 237,112 231,116" fill="none" stroke="#e3962a" strokeWidth="1.2" />
        <text x="206" y="102" textAnchor="middle" fill="#94a3b8" fontFamily="Share Tech, sans-serif" fontSize="9.5">
          FITS INTO
        </text>
      </g>

      {/* Right: Pre-Drill Hole Cross-Section */}
      <g>
        <rect x={holeCx - 58} y={54} width={116} height={116} rx={6} fill="#11151d" stroke="rgba(255,255,255,0.12)" />
        {/* Thread engagement outer ring */}
        <circle
          cx={holeCx}
          cy={112}
          r={Math.max(12, (tapWidth / 2) * 0.98)}
          fill="none"
          stroke="#e3962a"
          strokeWidth="1.5"
          strokeDasharray="3 3"
          style={{ transition: 'all 0.35s cubic-bezier(0.22,1,0.36,1)' }}
        />
        {/* Actual pre-drilled core hole */}
        <circle
          cx={holeCx}
          cy={112}
          r={holeDiameter / 2}
          fill="#050608"
          stroke="#f8fafc"
          strokeWidth="1.8"
          style={{ transition: 'all 0.35s cubic-bezier(0.22,1,0.36,1)' }}
        />
        <text
          x={holeCx}
          y={198}
          textAnchor="middle"
          fill="#e2e8f0"
          fontFamily="Share Tech, sans-serif"
          fontSize="11"
        >
          DRILL HOLE {size.drillMm} mm
        </text>
        <text
          x={holeCx}
          y={214}
          textAnchor="middle"
          fill="rgba(226,232,240,0.52)"
          fontFamily="Share Tech, sans-serif"
          fontSize="9.5"
        >
          {size.pitchText}
        </text>
      </g>
    </svg>
  );
}

function TapTypeVisual({ tapType }) {
  const isSpiralFlute = tapType.id === 'spiral-flute';
  const isSpiralPoint = tapType.id === 'spiral-point';
  const isHand = tapType.id === 'hand-tap';
  const isPipe = tapType.id === 'pipe-tap';

  return (
    <svg
      viewBox="0 0 420 220"
      width="100%"
      height="215"
      role="img"
      aria-label={`Illustration of ${tapType.name}`}
    >
      <defs>
        <linearGradient id="bodyMetallic" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#64748b" />
          <stop offset="35%" stopColor="#f8fafc" />
          <stop offset="70%" stopColor="#94a3b8" />
          <stop offset="100%" stopColor="#334155" />
        </linearGradient>
        <linearGradient id="pipeGold" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#a16207" />
          <stop offset="45%" stopColor="#fde68a" />
          <stop offset="100%" stopColor="#78350f" />
        </linearGradient>
      </defs>

      {/* Workpiece Block Cross-Section */}
      <g>
        <rect x="64" y="96" width="292" height="98" rx="4" fill="#12161f" stroke="rgba(255,255,255,0.14)" />
        {/* Blind Hole vs Through Hole Cutout */}
        {isSpiralFlute ? (
          <path
            d="M 180 96 L 180 172 Q 210 182 240 172 L 240 96 Z"
            fill="#050608"
            stroke="rgba(227,150,42,0.45)"
            strokeWidth="1.2"
          />
        ) : (
          <rect
            x={isPipe ? 168 : 180}
            y="96"
            width={isPipe ? 84 : 60}
            height="98"
            fill="#050608"
            stroke="rgba(227,150,42,0.4)"
            strokeWidth="1.2"
          />
        )}

        <text
          x="80"
          y="182"
          fill="rgba(226,232,240,0.48)"
          fontFamily="Share Tech, sans-serif"
          fontSize="9.5"
        >
          {isSpiralFlute
            ? 'BLIND HOLE (CLOSED)'
            : isPipe
            ? 'PORT / MANIFOLD'
            : 'THROUGH / OPEN HOLE'}
        </text>
      </g>

      {/* Tap Body Centered at x=210 */}
      <g>
        {/* Shank */}
        <rect
          x={isPipe ? 188 : 194}
          y="16"
          width={isPipe ? 44 : 32}
          height="52"
          rx="2"
          fill="url(#bodyMetallic)"
        />
        {/* Cutting Section */}
        <polygon
          points={
            isPipe
              ? '174,68 246,68 238,148 182,148'
              : '186,68 234,68 234,148 186,148'
          }
          fill={isPipe ? 'url(#pipeGold)' : 'url(#bodyMetallic)'}
        />

        {/* Flute Geometry Lines */}
        {isSpiralFlute && (
          <g stroke="#0f172a" strokeWidth="4" strokeLinecap="round" opacity="0.85">
            <line x1="192" y1="74" x2="226" y2="104" />
            <line x1="190" y1="98" x2="228" y2="128" />
            <line x1="190" y1="122" x2="226" y2="146" />
          </g>
        )}
        {isSpiralPoint && (
          <g>
            <line x1="201" y1="70" x2="201" y2="132" stroke="#0f172a" strokeWidth="3.5" />
            <line x1="219" y1="70" x2="219" y2="132" stroke="#0f172a" strokeWidth="3.5" />
            {/* Angled spiral point nose */}
            <line x1="194" y1="130" x2="226" y2="148" stroke="#e3962a" strokeWidth="3" />
          </g>
        )}
        {(isHand || isPipe) && (
          <g stroke="#0f172a" strokeWidth="3.5" opacity="0.82">
            <line x1="198" y1="72" x2="198" y2="144" />
            <line x1="210" y1="72" x2="210" y2="144" />
            <line x1="222" y1="72" x2="222" y2="144" />
          </g>
        )}

        {/* Chamfer Tip */}
        <polygon
          points={isPipe ? '182,148 238,148 228,158 192,158' : '186,148 234,148 222,162 198,162'}
          fill="#e3962a"
        />
      </g>

      {/* Chip Evacuation Direction Indicators */}
      {isSpiralFlute && (
        <g fill="none" stroke="#f6cb7e" strokeWidth="2">
          <path d="M 164 134 L 164 76" />
          <polyline points="158,84 164,76 170,84" />
          <path d="M 256 134 L 256 76" />
          <polyline points="250,84 256,76 262,84" />
          <text
            x="294"
            y="84"
            fill="#f6cb7e"
            stroke="none"
            fontFamily="Share Tech, sans-serif"
            fontSize="10"
          >
            CHIPS PULL UP
          </text>
        </g>
      )}

      {isSpiralPoint && (
        <g fill="none" stroke="#f6cb7e" strokeWidth="2">
          <path d="M 210 166 L 210 206" />
          <polyline points="204,198 210,206 216,198" />
          <text
            x="266"
            y="188"
            fill="#f6cb7e"
            stroke="none"
            fontFamily="Share Tech, sans-serif"
            fontSize="10"
          >
            CHIPS PUSH AHEAD
          </text>
        </g>
      )}

      {isHand && (
        <g>
          <text
            x="258"
            y="82"
            fill="#f6cb7e"
            fontFamily="Share Tech, sans-serif"
            fontSize="10"
          >
            STRAIGHT FLUTES
          </text>
          <text
            x="258"
            y="96"
            fill="rgba(226,232,240,0.65)"
            fontFamily="Share Tech, sans-serif"
            fontSize="9"
          >
            TAPER · 2ND · BOTTOM
          </text>
        </g>
      )}

      {isPipe && (
        <g>
          <text
            x="262"
            y="82"
            fill="#f6cb7e"
            fontFamily="Share Tech, sans-serif"
            fontSize="10"
          >
            TAPERED SEAL FIT
          </text>
          <text
            x="262"
            y="96"
            fill="rgba(226,232,240,0.65)"
            fontFamily="Share Tech, sans-serif"
            fontSize="9"
          >
            PRESSURE-TIGHT PORT
          </text>
        </g>
      )}
    </svg>
  );
}

export default function ProductKnowledgeSection() {
  const sectionRef = useRef(null);
  const stageCardRef = useRef(null);

  const [activeTab, setActiveTab] = useState('sizes'); // 'sizes' | 'materials' | 'types'
  const [selectedSizeId, setSelectedSizeId] = useState('M8');
  const [workpieceFilter, setWorkpieceFilter] = useState('all');
  const [selectedMaterialId, setSelectedMaterialId] = useState('hsse');
  const [selectedTapTypeId, setSelectedTapTypeId] = useState('spiral-flute');

  const activeSize = SIZES_DATA.find((s) => s.id === selectedSizeId) || SIZES_DATA[2];
  const activeMaterial =
    MATERIALS_DATA.find((m) => m.id === selectedMaterialId) || MATERIALS_DATA[1];
  const activeTapType =
    TAP_TYPES_DATA.find((t) => t.id === selectedTapTypeId) || TAP_TYPES_DATA[0];

  // Scroll-triggered entrance animation
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    const ctx = gsap.context(() => {
      gsap.from('.pk-reveal', {
        y: 26,
        opacity: 0,
        duration: 0.65,
        stagger: 0.08,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: el,
          start: 'top 80%',
          once: true,
        },
      });
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  // Gentle transition when switching main pillar tabs
  useEffect(() => {
    if (!stageCardRef.current) return;
    gsap.fromTo(
      stageCardRef.current,
      { opacity: 0.72, y: 10 },
      { opacity: 1, y: 0, duration: 0.35, ease: 'power2.out', clearProps: 'transform' }
    );
  }, [activeTab]);

  // Auto-select best-matching material when user picks a beginner workpiece metal
  function handleWorkpiecePick(filterId) {
    setWorkpieceFilter(filterId);
    if (filterId === 'mild') setSelectedMaterialId('hss');
    if (filterId === 'stainless') setSelectedMaterialId('hsse');
    if (filterId === 'hard') setSelectedMaterialId('carbide');
  }

  return (
    <section
      ref={sectionRef}
      id="product-knowledge"
      className="landing-section"
      aria-label="Interactive Product Knowledge Guide"
    >
      <div className="landing-inner">
        {/* Section Heading */}
        <div className="lp-header pk-reveal">
          <div>
            <div className="lp-eyebrow">03  Interactive Tooling Guide</div>
            <h2 className="lp-title">
              Understand What You Buy,{' '}
              <span className="lp-title-accent">In Seconds.</span>
            </h2>
            <p className="lp-subtitle">
              No heavy jargon. Select a topic below to compare tap sizes, tool metals, and
              flute designs interactively before placing your enquiry.
            </p>
          </div>
          <Link to="/products" className="pk-action-link">
            <span>Browse All Ready Stock</span>
            <ArrowRight size={15} />
          </Link>
        </div>

        {/* 3 Interactive Pillar Tabs */}
        <div className="pk-tabs-bar pk-reveal" role="tablist" aria-label="Tool Knowledge Categories">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'sizes'}
            className={`pk-tab-btn ${activeTab === 'sizes' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('sizes')}
          >
            <span className="pk-tab-icon">
              <Ruler size={18} />
            </span>
            <span>
              <span className="pk-tab-num">01  Dimensions</span>
              <span className="pk-tab-label">Understanding Sizes</span>
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'materials'}
            className={`pk-tab-btn ${activeTab === 'materials' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('materials')}
          >
            <span className="pk-tab-icon">
              <Layers size={18} />
            </span>
            <span>
              <span className="pk-tab-num">02  Metallurgy</span>
              <span className="pk-tab-label">Understanding Materials</span>
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'types'}
            className={`pk-tab-btn ${activeTab === 'types' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('types')}
          >
            <span className="pk-tab-icon">
              <Wrench size={18} />
            </span>
            <span>
              <span className="pk-tab-num">03  Geometry</span>
              <span className="pk-tab-label">Different Types of Taps</span>
            </span>
          </button>
        </div>

        {/* Interactive Learning Stage */}
        <div ref={stageCardRef} className="pk-stage-card pk-reveal">
          {/* PILLAR 1: UNDERSTANDING SIZES */}
          {activeTab === 'sizes' && (
            <div>
              <div className="pk-selector-row" role="group" aria-label="Select Tap Size">
                {SIZES_DATA.map((sz) => (
                  <button
                    key={sz.id}
                    type="button"
                    className={`pk-pill-btn ${selectedSizeId === sz.id ? 'is-selected' : ''}`}
                    onClick={() => setSelectedSizeId(sz.id)}
                  >
                    <span>{sz.label}</span>
                  </button>
                ))}
              </div>

              <div className="pk-grid-2">
                <div className="pk-visual-box">
                  <div className="pk-visual-top">
                    <span>Proportional Scale Blueprint</span>
                    <span className="pk-visual-badge">{activeSize.label}</span>
                  </div>
                  <div className="pk-visual-canvas">
                    <SizeScaleVisual size={activeSize} />
                  </div>
                  <div className="pk-visual-caption">
                    <span>Drill first: {activeSize.drillMm} mm bit</span>
                    <span>Final thread width: {activeSize.outerMm} mm</span>
                  </div>
                </div>

                <div className="pk-info-panel">
                  <div>
                    <div className="pk-item-kicker">{activeSize.nickname}</div>
                    <h3 className="pk-item-title">{activeSize.label} Threading Tap</h3>
                    <p className="pk-item-summary">{activeSize.summary}</p>
                  </div>

                  <div className="pk-metrics-grid">
                    <div className="pk-metric-tile">
                      <div className="pk-metric-k">Outer Width</div>
                      <div className="pk-metric-v">{activeSize.outerMm} mm</div>
                      <div className="pk-metric-hint">Bolt / Screw Size</div>
                    </div>
                    <div className="pk-metric-tile">
                      <div className="pk-metric-k">Pre-Drill Bit</div>
                      <div className="pk-metric-v">{activeSize.drillMm} mm</div>
                      <div className="pk-metric-hint">Hole drilled first</div>
                    </div>
                    <div className="pk-metric-tile">
                      <div className="pk-metric-k">Thread Spacing</div>
                      <div className="pk-metric-v">{activeSize.pitchText.split(' ')[0]} {activeSize.pitchText.split(' ')[1]}</div>
                      <div className="pk-metric-hint">Distance per turn</div>
                    </div>
                  </div>

                  <div className="pk-callout-box">
                    <div className="pk-callout-label">Why &amp; Where It Is Used</div>
                    <p className="pk-callout-text">{activeSize.whyChoose}</p>
                  </div>

                  <div>
                    <div className="pk-item-kicker" style={{ marginBottom: 8 }}>
                      Common Everyday Applications
                    </div>
                    <div className="pk-tags-wrap">
                      {activeSize.whereUsed.map((u) => (
                        <span key={u} className="pk-tag-chip">
                          {u}
                        </span>
                      ))}
                    </div>
                  </div>

                  <Link
                    to={`/products?category=taps&search=${encodeURIComponent(activeSize.searchQuery)}`}
                    className="pk-action-link"
                  >
                    <span>Explore {activeSize.id} Taps in Stock</span>
                    <ArrowRight size={15} />
                  </Link>
                </div>
              </div>
            </div>
          )}

          {/* PILLAR 2: UNDERSTANDING MATERIALS */}
          {activeTab === 'materials' && (
            <div>
              {/* Beginner Metal Helper */}
              <div className="pk-filter-strip">
                <span className="pk-filter-label">What are you cutting?</span>
                {WORKPIECE_FILTERS.map((wf) => (
                  <button
                    key={wf.id}
                    type="button"
                    className={`pk-pill-btn ${workpieceFilter === wf.id ? 'is-selected' : ''}`}
                    style={{ padding: '6px 12px', fontSize: '0.78rem' }}
                    onClick={() => handleWorkpiecePick(wf.id)}
                  >
                    {wf.label}
                  </button>
                ))}
              </div>

              {/* 4 Selectable Material Cards */}
              <div className="pk-material-cards">
                {MATERIALS_DATA.map((mat) => {
                  const isRecommended =
                    workpieceFilter !== 'all' && mat.fits.includes(workpieceFilter);
                  return (
                    <button
                      key={mat.id}
                      type="button"
                      className={`pk-mat-card ${
                        selectedMaterialId === mat.id ? 'is-selected' : ''
                      } ${isRecommended ? 'is-recommended' : ''}`}
                      onClick={() => setSelectedMaterialId(mat.id)}
                    >
                      <div className="pk-mat-swatch" style={{ background: mat.swatch }} />
                      <div
                        style={{
                          fontFamily: 'var(--font-display)',
                          fontWeight: 400,
                          fontSize: '1.08rem',
                          color: '#fff',
                          marginBottom: 4,
                        }}
                      >
                        {mat.name}
                      </div>
                      <div
                        style={{
                          fontFamily: 'var(--font-body)',
                          fontSize: '0.68rem',
                          color: 'rgba(226,232,240,0.62)',
                        }}
                      >
                        {mat.badge}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Dynamic Visual Comparison & Beginner Guidance */}
              <div className="pk-grid-2">
                <div className="pk-visual-box">
                  <div className="pk-visual-top">
                    <span>Performance Comparison</span>
                    <span className="pk-visual-badge">{activeMaterial.name}</span>
                  </div>

                  <div className="pk-bars-list" style={{ position: 'relative', zIndex: 2, padding: '18px 0' }}>
                    <div className="pk-bar-row">
                      <div className="pk-bar-head">
                        <span>Toughness (Resists Snapping)</span>
                        <span>{activeMaterial.scores.toughness}%</span>
                      </div>
                      <div className="pk-bar-track">
                        <div
                          className="pk-bar-fill"
                          style={{ width: `${activeMaterial.scores.toughness}%` }}
                        />
                      </div>
                    </div>

                    <div className="pk-bar-row">
                      <div className="pk-bar-head">
                        <span>Heat &amp; Wear Resistance</span>
                        <span>{activeMaterial.scores.heat}%</span>
                      </div>
                      <div className="pk-bar-track">
                        <div
                          className="pk-bar-fill"
                          style={{ width: `${activeMaterial.scores.heat}%` }}
                        />
                      </div>
                    </div>

                    <div className="pk-bar-row">
                      <div className="pk-bar-head">
                        <span>Recommended Cutting Speed</span>
                        <span>{activeMaterial.scores.speed}%</span>
                      </div>
                      <div className="pk-bar-track">
                        <div
                          className="pk-bar-fill"
                          style={{ width: `${activeMaterial.scores.speed}%` }}
                        />
                      </div>
                    </div>

                    <div className="pk-bar-row">
                      <div className="pk-bar-head">
                        <span>Cost Efficiency</span>
                        <span>{activeMaterial.scores.value}%</span>
                      </div>
                      <div className="pk-bar-track">
                        <div
                          className="pk-bar-fill"
                          style={{ width: `${activeMaterial.scores.value}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="pk-visual-caption">
                    <span>Setup: {activeMaterial.setup}</span>
                  </div>
                </div>

                <div className="pk-info-panel">
                  <div>
                    <div className="pk-item-kicker">{activeMaterial.fullName}</div>
                    <h3 className="pk-item-title">{activeMaterial.name}</h3>
                    <p className="pk-item-summary">{activeMaterial.summary}</p>
                  </div>

                  <div className="pk-callout-box">
                    <div className="pk-callout-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <ShieldCheck size={13} />
                      <span>Simple Buyer Advice</span>
                    </div>
                    <p className="pk-callout-text">{activeMaterial.beginnerTip}</p>
                  </div>

                  <div>
                    <div className="pk-item-kicker" style={{ marginBottom: 8 }}>
                      Best Suited Workpiece Metals
                    </div>
                    <div className="pk-tags-wrap">
                      {activeMaterial.idealFor.map((metal) => (
                        <span key={metal} className="pk-tag-chip">
                          {metal}
                        </span>
                      ))}
                    </div>
                  </div>

                  <Link
                    to={`/products?search=${encodeURIComponent(activeMaterial.id === 'hsse' ? 'HSS-E' : activeMaterial.id === 'carbide' ? 'Carbide' : activeMaterial.id === 'coated' ? 'TiN' : 'HSS')}`}
                    className="pk-action-link"
                  >
                    <span>Browse {activeMaterial.name} Tools</span>
                    <ArrowRight size={15} />
                  </Link>
                </div>
              </div>
            </div>
          )}

          {/* PILLAR 3: DIFFERENT TYPES OF TAPS */}
          {activeTab === 'types' && (
            <div>
              <div className="pk-taptype-grid">
                {TAP_TYPES_DATA.map((tt) => (
                  <button
                    key={tt.id}
                    type="button"
                    className={`pk-taptype-card ${
                      selectedTapTypeId === tt.id ? 'is-selected' : ''
                    }`}
                    onClick={() => setSelectedTapTypeId(tt.id)}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: 8,
                      }}
                    >
                      <span
                        style={{
                          fontFamily: 'var(--font-body)',
                          fontSize: '0.66rem',
                          color: '#e3962a',
                          letterSpacing: '0.08em',
                          textTransform: 'uppercase',
                        }}
                      >
                        {tt.shortTag}
                      </span>
                      <Sparkles size={13} style={{ color: '#e3962a', opacity: 0.8 }} />
                    </div>
                    <div
                      style={{
                        fontFamily: 'var(--font-display)',
                        fontWeight: 400,
                        fontSize: '1.08rem',
                        color: '#ffffff',
                        marginBottom: 4,
                      }}
                    >
                      {tt.name}
                    </div>
                    <div
                      style={{
                        fontSize: '0.78rem',
                        color: 'rgba(226,232,240,0.62)',
                      }}
                    >
                      {tt.holeType}
                    </div>
                  </button>
                ))}
              </div>

              <div className="pk-grid-2">
                <div className="pk-visual-box">
                  <div className="pk-visual-top">
                    <span>Flute &amp; Chip Flow Diagram</span>
                    <span className="pk-visual-badge">{activeTapType.shortTag}</span>
                  </div>
                  <div className="pk-visual-canvas">
                    <TapTypeVisual tapType={activeTapType} />
                  </div>
                  <div className="pk-visual-caption">
                    <span>Hole Match: {activeTapType.holeType}</span>
                  </div>
                </div>

                <div className="pk-info-panel">
                  <div>
                    <div className="pk-item-kicker">{activeTapType.holeType}</div>
                    <h3 className="pk-item-title">{activeTapType.name}</h3>
                    <p className="pk-item-summary">{activeTapType.summary}</p>
                  </div>

                  <div className="pk-callout-box">
                    <div className="pk-callout-label">How It Differs From Others</div>
                    <p className="pk-callout-text">{activeTapType.howItDiffers}</p>
                  </div>

                  <div>
                    <div className="pk-item-kicker" style={{ marginBottom: 8 }}>
                      Where It Excels
                    </div>
                    <div className="pk-tags-wrap">
                      {activeTapType.applications.map((app) => (
                        <span key={app} className="pk-tag-chip">
                          {app}
                        </span>
                      ))}
                    </div>
                  </div>

                  <Link
                    to={`/products?category=taps&search=${encodeURIComponent(activeTapType.searchQuery)}`}
                    className="pk-action-link"
                  >
                    <span>View {activeTapType.name}s</span>
                    <ArrowRight size={15} />
                  </Link>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
