import { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../api/client';

const DEFAULT_SETTINGS = {
  branding: {
    business_name: 'Neena Tools & Traders',
    popular_name: 'Kale Taps',
    tagline: 'Precision Cutting Tools, Threading Taps & Industrial Machining Solutions',
    hero_headline: 'Precision Threading & Cutting Tooling Built for Industry.',
    hero_subheadline:
      'Serving workshops, CNC job shops, and manufacturing plants with new & inspected surplus Taps, Drills, Endmills, and Carbide Inserts.',
    gst_number: '27AABCN0000K1Z5',
    established_year: '1998',
  },
  shop_locations: [
    {
      id: 'main-showroom',
      badge: 'Flagship Counter',
      name: 'Main Counter — Kale Taps (Flagship Shop)',
      address: 'Shop No. 14, Industrial Tool Market, MIDC Road, Bhosari',
      city: 'Pune, Maharashtra 411026',
      phone: '+91 98220 00112',
      hours: 'Mon – Sat: 9:30 AM – 7:30 PM',
      notes: 'Walk-in thread gauge check, urgent breakdown supply & counter pickup.',
      image_url: '/images/shop-flagship.png',
      map_url: 'https://maps.google.com/?q=Bhosari+MIDC+Pune',
    },
    {
      id: 'godown-branch',
      badge: 'Wholesale & Surplus Depot',
      name: 'Wholesale & Surplus Tooling Depot',
      address: 'Plot G-28, Machine Tool Galli, Pimpri Industrial Area',
      city: 'Pimpri-Chinchwad, Maharashtra 411018',
      phone: '+91 98220 00113',
      hours: 'Mon – Sat: 10:00 AM – 7:00 PM',
      notes: 'Bulk workshop dispatches, surplus lot inspection & factory orders.',
      image_url: '/images/taps-hero.jpg',
      map_url: 'https://maps.google.com/?q=Pimpri+Industrial+Area+Pune',
    },
  ],
  contact_info: {
    email: 'enquiries@kaletaps.com',
    primary_phone: '+91 98220 00112',
    whatsapp: '+91 98220 00112',
    counter_hours: 'Mon – Sat · 9:30 AM – 7:30 PM',
    response_sla: 'Quotes & stock confirmation within 2 business hours',
  },
  about_content: {
    eyebrow: 'Our Industrial Heritage',
    summary:
      'Neena Tools & Traders — popularly known across the industrial belt as Kale Taps — has been a trusted source for high-precision metal cutting tools for over two decades.',
    mission:
      'Whether your floor needs brand-new factory-sealed HSS-E & solid carbide tooling or rigorously inspected old/surplus taps and drills for cost-efficient production, we deliver verified tolerances and fast local dispatch.',
    image_url: '/images/endmills-studio.jpg',
    highlights: [
      'Ready stock of Metric, UNC, UNF, BSW, BSP & NPT threading taps',
      'Dual-condition supply: Brand New & Inspected Old/Surplus tooling',
      'Bulk workshop quotes and single-piece urgent breakdown supply',
      'DIN, ISO & IS standard dimensional verification before dispatch',
    ],
    pillars: [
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
    ],
    gst_card_title: 'GST Registered B2B Industrial Supplier',
  },
};

const SettingsContext = createContext({
  settings: DEFAULT_SETTINGS,
  refreshSettings: async () => {},
});

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);

  async function refreshSettings() {
    try {
      const res = await api.getSettings();
      if (res.settings) {
        setSettings((prev) => ({
          ...prev,
          ...res.settings,
        }));
      }
    } catch {
      // keep defaults if API offline during initial render
    }
  }

  useEffect(() => {
    refreshSettings();
  }, []);

  return (
    <SettingsContext.Provider value={{ settings, refreshSettings }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  return useContext(SettingsContext);
}
