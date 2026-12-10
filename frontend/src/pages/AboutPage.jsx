import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { Award, CheckCircle2, Gauge, ShieldCheck, Wrench } from 'lucide-react';
import { useSettings } from '../context/SettingsContext';
import { resolveMediaUrl } from '../utils/media';

const DEFAULT_PILLARS = [
  {
    title: 'Verified Tolerances',
    description:
      'Every tap pitch, drill runout, and carbide insert edge is inspected before reaching our counter bins.',
  },
  {
    title: 'New & Old Condition Options',
    description:
      'Choose factory-fresh OEM tools for critical CNC runs or inspected surplus/old tools to cut job-shop tooling cost.',
  },
  {
    title: 'Local Counter Trust',
    description:
      'Known across workshops as Kale Taps — personal technical guidance, urgent breakdown sourcing, and transparent quotes.',
  },
];

export default function AboutPage() {
  const { settings } = useSettings();
  const pageRef = useRef(null);
  const photoRef = useRef(null);

  const branding = settings.branding || {};
  const about = settings.about_content || {};
  const highlights = Array.isArray(about.highlights) ? about.highlights : [];
  const pillars =
    Array.isArray(about.pillars) && about.pillars.length > 0 ? about.pillars : DEFAULT_PILLARS;
  const pillarIcons = [Gauge, Wrench, Award];

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from('.about-anim', {
        y: 22,
        opacity: 0,
        duration: 0.6,
        stagger: 0.1,
        ease: 'power2.out',
      });
      if (photoRef.current) {
        gsap.fromTo(
          photoRef.current,
          { scale: 1.08, opacity: 0.45 },
          { scale: 1, opacity: 1, duration: 0.85, ease: 'power3.out' }
        );
      }
    }, pageRef);
    return () => ctx.revert();
  }, []);

  return (
    <div ref={pageRef} className="container section">
      <div className="grid-2" style={{ gap: 36, alignItems: 'center' }}>
        <div className="about-anim">
          <span className="eyebrow">{about.eyebrow || 'Our Industrial Heritage'}</span>
          <h1 className="section-title" style={{ marginTop: 10, marginBottom: 16 }}>
            {branding.business_name || 'Neena Tools & Traders'}{' '}
            <span style={{ color: 'var(--tin)' }}>({branding.popular_name || 'Kale Taps'})</span>
          </h1>
          <p style={{ fontSize: '1.04rem', color: 'var(--ink-muted)', marginBottom: 14 }}>
            {about.summary}
          </p>
          <p style={{ color: 'var(--ink-muted)', marginBottom: 22 }}>{about.mission}</p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 26 }}>
            {highlights.map((item, i) => (
              <div key={i} style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                <CheckCircle2 size={18} style={{ color: 'var(--tin)', flexShrink: 0 }} />
                <span>{item}</span>
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <Link to="/shop" className="btn btn-primary">
              Explore Tool Divisions
            </Link>
            <Link to="/contact" className="btn btn-outline">
              Visit Our Shop Counters
            </Link>
          </div>
        </div>

        <div className="photo-stage about-anim" style={{ height: 390 }}>
          <img
            ref={photoRef}
            src={resolveMediaUrl(about.image_url, '/images/endmills-studio.jpg')}
            alt={`${branding.business_name || 'Neena Tools & Traders'} workshop & cutting tools`}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
          <span className="pill pill-dark" style={{ position: 'absolute', bottom: 14, left: 14 }}>
            {(branding.business_name || 'Neena Tools & Traders').toUpperCase()} // EST.{' '}
            {branding.established_year || '1998'}
          </span>
        </div>
      </div>

      <div className="grid-3" style={{ marginTop: 52 }}>
        {pillars.map((pillar, idx) => {
          const IconComp = pillarIcons[idx % pillarIcons.length];
          return (
            <div key={idx} className="precision-card about-anim" style={{ padding: 24 }}>
              <IconComp size={24} style={{ color: 'var(--tin)', marginBottom: 12 }} />
              <h3>{pillar.title}</h3>
              <p style={{ color: 'var(--ink-muted)', fontSize: '0.9rem' }}>{pillar.description}</p>
            </div>
          );
        })}
      </div>

      <div
        className="precision-card about-anim"
        style={{
          marginTop: 28,
          padding: 24,
          background: 'var(--surface-alt)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 16,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
          <ShieldCheck size={28} style={{ color: 'var(--tin)' }} />
          <div>
            <div style={{ fontWeight: 700 }}>
              {about.gst_card_title || 'GST Registered B2B Industrial Supplier'}
            </div>
            <div className="font-mono" style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
              GSTIN: {branding.gst_number || '27AABCN0000K1Z5'} · Est. {branding.established_year || '1998'}
            </div>
          </div>
        </div>
        <Link to="/products" className="btn btn-tin">
          Start a Tool Enquiry
        </Link>
      </div>
    </div>
  );
}
