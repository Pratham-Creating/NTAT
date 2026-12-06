import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import gsap from 'gsap';
import { Filter, Search, X } from 'lucide-react';
import { api } from '../api/client';
import ProductCard from '../components/ProductCard';

export default function ProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const gridRef = useRef(null);

  const selectedCat = searchParams.get('category') || '';
  const selectedSub = searchParams.get('subcategory') || '';
  const selectedCond = searchParams.get('condition') || '';
  const searchQuery = searchParams.get('search') || '';
  const [localSearch, setLocalSearch] = useState(searchQuery);

  useEffect(() => {
    api.getCategories().then((res) => setCategories(res.categories || [])).catch(() => {});
  }, []);

  useEffect(() => {
    setLocalSearch(searchQuery);
  }, [searchQuery]);

  useEffect(() => {
    setLoading(true);
    api
      .getProducts({
        category: selectedCat,
        subcategory: selectedSub,
        condition: selectedCond,
        search: searchQuery,
      })
      .then((res) => setProducts(res.products || []))
      .catch(() => setProducts([]))
      .finally(() => setLoading(false));
  }, [selectedCat, selectedSub, selectedCond, searchQuery]);

  useEffect(() => {
    if (loading || !products.length) return;
    const ctx = gsap.context(() => {
      gsap.from('.prod-anim-wrap', {
        y: 16,
        opacity: 0,
        duration: 0.4,
        stagger: 0.05,
        ease: 'power2.out',
      });
    }, gridRef);
    return () => ctx.revert();
  }, [loading, products]);

  function updateParam(key, value) {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key === 'category') {
      next.delete('subcategory');
    }
    setSearchParams(next);
  }

  function handleSearchSubmit(e) {
    e.preventDefault();
    updateParam('search', localSearch.trim());
  }

  const activeCategoryObj = categories.find((c) => c.slug === selectedCat);
  const subcategories = activeCategoryObj?.subcategories || [];

  return (
    <div className="container section">
      <div className="section-header">
        <div>
          <span className="eyebrow">Precision Tool Catalog</span>
          <h1 className="section-title">
            {activeCategoryObj ? activeCategoryObj.name : 'All Machine Tools'}
          </h1>
          <p style={{ color: 'var(--ink-muted)', marginTop: 6 }}>
            Click any tool to open its specification sheet, pick New or Old condition, and enquire.
          </p>
        </div>

        <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: 8, width: '100%', maxWidth: 380 }}>
          <div style={{ position: 'relative', flex: 1 }}>
            <input
              className="input"
              placeholder="Search SKU, tap size, brand..."
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-primary">
            <Search size={16} />
          </button>
        </form>
      </div>

      {/* Filter Bar */}
      <div
        className="precision-card"
        style={{
          padding: 16,
          marginBottom: 28,
          display: 'flex',
          flexWrap: 'wrap',
          gap: 14,
          alignItems: 'center',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--ink-muted)', fontSize: '0.84rem' }}>
          <Filter size={15} />
          <span className="font-mono">FILTERS</span>
        </div>

        <select
          className="select"
          style={{ width: 'auto', minWidth: 180 }}
          value={selectedCat}
          onChange={(e) => updateParam('category', e.target.value)}
        >
          <option value="">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>

        {subcategories.length > 0 && (
          <select
            className="select"
            style={{ width: 'auto', minWidth: 200 }}
            value={selectedSub}
            onChange={(e) => updateParam('subcategory', e.target.value)}
          >
            <option value="">All Subcategories</option>
            {subcategories.map((s) => (
              <option key={s.id} value={s.slug}>
                {s.name}
              </option>
            ))}
          </select>
        )}

        <select
          className="select"
          style={{ width: 'auto', minWidth: 165 }}
          value={selectedCond}
          onChange={(e) => updateParam('condition', e.target.value)}
        >
          <option value="">Condition: Any</option>
          <option value="new">New Condition</option>
          <option value="old">Old / Surplus</option>
        </select>

        {(selectedCat || selectedSub || selectedCond || searchQuery) && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => {
              setLocalSearch('');
              setSearchParams({});
            }}
          >
            <X size={14} /> Clear Filters
          </button>
        )}

        <span className="font-mono" style={{ marginLeft: 'auto', fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
          {products.length} {products.length === 1 ? 'ITEM' : 'ITEMS'}
        </span>
      </div>

      {loading ? (
        <div className="precision-card" style={{ padding: 48, textAlign: 'center' }}>
          <span className="font-mono">Loading tools from warehouse index...</span>
        </div>
      ) : products.length === 0 ? (
        <div className="precision-card" style={{ padding: 48, textAlign: 'center' }}>
          <h3>No tools matched your filters</h3>
          <p style={{ color: 'var(--ink-muted)' }}>
            Try clearing filters or send us a direct enquiry for custom sizes &amp; special thread forms.
          </p>
        </div>
      ) : (
        <div ref={gridRef} className="grid-3">
          {products.map((p) => (
            <div key={p.id} className="prod-anim-wrap">
              <ProductCard product={p} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
