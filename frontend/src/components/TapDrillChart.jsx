import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Ruler, Search } from 'lucide-react';

const METRIC_CHART = [
  { thread: 'M4 × 0.70', pitch: '0.70 mm', drill: '3.3 mm', application: 'Electronic chassis, light brackets', tapQuery: 'M4' },
  { thread: 'M5 × 0.80', pitch: '0.80 mm', drill: '4.2 mm', application: 'Control panels, fixture plates', tapQuery: 'M5' },
  { thread: 'M6 × 1.00', pitch: '1.00 mm', drill: '5.0 mm', application: 'General CNC parts & enclosures', tapQuery: 'M6' },
  { thread: 'M8 × 1.25', pitch: '1.25 mm', drill: '6.8 mm', application: 'Automotive flanges, manifolds', tapQuery: 'M8' },
  { thread: 'M10 × 1.50', pitch: '1.50 mm', drill: '8.5 mm', application: 'Structural plates, machine beds', tapQuery: 'M10' },
  { thread: 'M12 × 1.75', pitch: '1.75 mm', drill: '10.2 mm', application: 'Heavy die blocks & clamping', tapQuery: 'M12' },
  { thread: 'M16 × 2.00', pitch: '2.00 mm', drill: '14.0 mm', application: 'Press tools & base plates', tapQuery: 'M16' },
  { thread: 'G 1/2" BSP', pitch: '14 TPI', drill: '19.0 mm', application: 'Hydraulic & pneumatic ports', tapQuery: 'BSP' },
];

export default function TapDrillChart() {
  const [filter, setFilter] = useState('');

  const rows = METRIC_CHART.filter(
    (r) =>
      r.thread.toLowerCase().includes(filter.toLowerCase()) ||
      r.drill.toLowerCase().includes(filter.toLowerCase()) ||
      r.application.toLowerCase().includes(filter.toLowerCase())
  );

  return (
    <div className="precision-card" style={{ padding: 24 }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          gap: 16,
          flexWrap: 'wrap',
          marginBottom: 18,
        }}
      >
        <div>
          <span className="eyebrow">
            <Ruler size={13} /> Machinist Reference Desk
          </span>
          <h3 style={{ fontSize: '1.35rem', marginTop: 6 }}>
            Standard Tap &amp; Pre-Drill Size Chart
          </h3>
          <p style={{ color: 'var(--ink-muted)', fontSize: '0.88rem', margin: '4px 0 0' }}>
            Quick workshop reference for standard Metric &amp; BSP tapping drill diameters.
          </p>
        </div>

        <div style={{ position: 'relative', minWidth: 230 }}>
          <Search
            size={15}
            style={{
              position: 'absolute',
              left: 10,
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--ink-muted)',
            }}
          />
          <input
            className="input"
            style={{ paddingLeft: 32 }}
            placeholder="Filter size (e.g. M10, 6.8)..."
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
        </div>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Thread Size</th>
              <th>Pitch</th>
              <th>Tap Drill Ø</th>
              <th>Typical Application</th>
              <th>Quick Stock Lookup</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.thread}>
                <td>
                  <strong className="font-mono">{row.thread}</strong>
                </td>
                <td className="font-mono">{row.pitch}</td>
                <td>
                  <span className="pill pill-old">{row.drill}</span>
                </td>
                <td style={{ color: 'var(--ink-muted)' }}>{row.application}</td>
                <td>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <Link
                      to={`/products?category=taps&search=${encodeURIComponent(row.tapQuery)}`}
                      className="btn btn-outline btn-sm"
                    >
                      Taps <ArrowRight size={12} />
                    </Link>
                    <Link
                      to={`/products?category=drills&search=${encodeURIComponent(row.drill.replace(' mm', ''))}`}
                      className="btn btn-outline btn-sm"
                    >
                      Drills <ArrowRight size={12} />
                    </Link>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
