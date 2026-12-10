import { useEffect, useState } from 'react';
import {
  FolderTree,
  LogOut,
  MessageCircle,
  MessageSquare,
  Package,
  Plus,
  Save,
  Send,
  Settings,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { processProductStudioImage } from '../utils/studioImageProcessor';
import { resolveMediaUrl } from '../utils/media';

const EMPTY_PRODUCT = {
  id: null,
  category_id: '',
  subcategory_id: '',
  name: '',
  sku: '',
  brand: '',
  short_description: '',
  description: '',
  image_url: '/images/taps-hero.jpg',
  price_new: '',
  price_old: '',
  condition_availability: 'both',
  is_featured: false,
  is_active: true,
  specsList: [
    { key: 'Size', value: '' },
    { key: 'Material', value: 'HSS-E' },
  ],
};

export default function AdminDashboardPage() {
  const { user, logout, refreshUser } = useAuth();
  const { settings, refreshSettings } = useSettings();
  const [tab, setTab] = useState('products'); // products | categories | enquiries | users | settings
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [enquiries, setEnquiries] = useState([]);
  const [users, setUsers] = useState([]);
  const [userSearch, setUserSearch] = useState('');
  const [userForm, setUserForm] = useState(null);

  // Product Form State
  const [prodForm, setProdForm] = useState(EMPTY_PRODUCT);
  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState('');
  const [autoStudioBg, setAutoStudioBg] = useState(true);
  const [uploadingLocIdx, setUploadingLocIdx] = useState(null);
  const [uploadingAboutImg, setUploadingAboutImg] = useState(false);

  // Category / Subcategory Forms
  const [catForm, setCatForm] = useState({ id: null, name: '', description: '', tool_type: 'tap', sort_order: 0 });
  const [subForm, setSubForm] = useState({ id: null, category_id: '', name: '', description: '', sort_order: 0 });

  // Settings State
  const [brandingForm, setBrandingForm] = useState({});
  const [locationsForm, setLocationsForm] = useState([]);
  const [contactForm, setContactForm] = useState({});
  const [aboutForm, setAboutForm] = useState({ highlights: [], pillars: [] });
  const [waForm, setWaForm] = useState({
    provider: '',
    default_country_code: '91',
    admin_whatsapp: '',
    meta_phone_number_id: '',
    meta_access_token: '',
    meta_api_version: 'v21.0',
    twilio_account_sid: '',
    twilio_auth_token: '',
    twilio_from_number: '',
    configured: false,
    active_provider: '',
    has_meta_access_token: false,
    meta_access_token_masked: '',
    has_twilio_auth_token: false,
    twilio_auth_token_masked: '',
  });
  const [waSaving, setWaSaving] = useState(false);
  const [waTestRecipient, setWaTestRecipient] = useState('');
  const [waTesting, setWaTesting] = useState(false);
  const [waTestResult, setWaTestResult] = useState(null);

  function flash(msg) {
    setError('');
    setNotice(msg);
    setTimeout(() => setNotice(''), 3200);
  }

  async function loadAll() {
    try {
      const [cRes, pRes, eRes, uRes, waRes] = await Promise.all([
        api.getCategories(),
        api.getProducts({ include_inactive: 'true' }),
        api.getEnquiries(),
        api.getAdminUsers(),
        api.getWhatsAppSettings().catch(() => null),
      ]);
      const cats = cRes.categories || [];
      setCategories(cats);
      setProducts(pRes.products || []);
      setEnquiries(eRes.enquiries || []);
      setUsers(uRes.users || []);
      if (waRes?.whatsapp) {
        setWaForm((prev) => ({
          ...prev,
          ...waRes.whatsapp,
          meta_access_token: '',
          twilio_auth_token: '',
        }));
      }

      if (cats.length && !prodForm.category_id) {
        setProdForm((f) => ({ ...f, category_id: cats[0].id }));
      }
      if (cats.length && !subForm.category_id) {
        setSubForm((f) => ({ ...f, category_id: cats[0].id }));
      }
    } catch (err) {
      setError(err.message || 'Failed to load admin data');
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    setBrandingForm(settings.branding || {});
    setLocationsForm(Array.isArray(settings.shop_locations) ? settings.shop_locations : []);
    setContactForm(settings.contact_info || {});
    const about = settings.about_content || {};
    setAboutForm({
      eyebrow: about.eyebrow || 'Our Industrial Heritage',
      summary: about.summary || '',
      mission: about.mission || '',
      image_url: about.image_url || '/images/endmills-studio.jpg',
      gst_card_title: about.gst_card_title || 'GST Registered B2B Industrial Supplier',
      highlights: Array.isArray(about.highlights) ? about.highlights : [],
      pillars: Array.isArray(about.pillars) && about.pillars.length
        ? about.pillars
        : [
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
    });
  }, [settings]);

  // Product Handlers
  async function handleImageUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      let fileToUpload = file;
      let studioApplied = false;
      if (autoStudioBg) {
        const result = await processProductStudioImage(file, (msg) => setUploadStatus(msg));
        fileToUpload = result.file;
        studioApplied = result.mode !== 'passthrough';
      }
      setUploadStatus('Uploading image...');
      const res = await api.uploadImage(fileToUpload);
      setProdForm((f) => ({ ...f, image_url: res.url }));
      flash(
        studioApplied
          ? 'Background removed & placed on studio grid background'
          : 'Image uploaded'
      );
    } catch (err) {
      setError(err.message || 'Image upload failed');
    } finally {
      setUploading(false);
      setUploadStatus('');
      e.target.value = '';
    }
  }

  function editProduct(p) {
    const specsList = Object.entries(p.specs || {}).map(([key, value]) => ({ key, value }));
    setProdForm({
      id: p.id,
      category_id: p.category_id,
      subcategory_id: p.subcategory_id || '',
      name: p.name,
      sku: p.sku,
      brand: p.brand,
      short_description: p.short_description,
      description: p.description,
      image_url: p.image_url,
      price_new: Number(p.price_new) > 0 ? p.price_new : '',
      price_old: Number(p.price_old) > 0 ? p.price_old : '',
      condition_availability: p.condition_availability,
      is_featured: p.is_featured,
      is_active: p.is_active,
      specsList: specsList.length ? specsList : [{ key: 'Size', value: '' }],
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function saveProduct(e) {
    e.preventDefault();
    setError('');
    const specs = {};
    prodForm.specsList.forEach(({ key, value }) => {
      if (key.trim() && value.trim()) specs[key.trim()] = value.trim();
    });

    const payload = {
      category_id: Number(prodForm.category_id),
      subcategory_id: prodForm.subcategory_id ? Number(prodForm.subcategory_id) : null,
      name: prodForm.name,
      sku: prodForm.sku,
      brand: prodForm.brand,
      short_description: prodForm.short_description,
      description: prodForm.description,
      image_url: prodForm.image_url,
      price_new: Number(prodForm.price_new || 0),
      price_old: Number(prodForm.price_old || 0),
      condition_availability: prodForm.condition_availability,
      is_featured: prodForm.is_featured,
      is_active: prodForm.is_active,
      specs,
    };

    try {
      if (prodForm.id) {
        await api.updateProduct(prodForm.id, payload);
        flash('Product updated');
      } else {
        await api.createProduct(payload);
        flash('Product created');
      }
      setProdForm({
        ...EMPTY_PRODUCT,
        category_id: categories[0]?.id || '',
      });
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function removeProduct(id) {
    if (!window.confirm('Delete this tool product?')) return;
    try {
      await api.deleteProduct(id);
      flash('Product deleted');
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  // Category Handlers
  async function saveCategory(e) {
    e.preventDefault();
    try {
      const payload = {
        name: catForm.name,
        description: catForm.description,
        tool_type: catForm.tool_type,
        sort_order: Number(catForm.sort_order || 0),
      };
      if (catForm.id) {
        await api.updateCategory(catForm.id, payload);
        flash('Category updated');
      } else {
        await api.createCategory(payload);
        flash('Category created');
      }
      setCatForm({ id: null, name: '', description: '', tool_type: 'tap', sort_order: 0 });
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function removeCategory(id) {
    if (!window.confirm('Delete this category?')) return;
    try {
      await api.deleteCategory(id);
      flash('Category deleted');
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  // Subcategory Handlers
  async function saveSubcategory(e) {
    e.preventDefault();
    try {
      const payload = {
        category_id: Number(subForm.category_id),
        name: subForm.name,
        description: subForm.description,
        sort_order: Number(subForm.sort_order || 0),
      };
      if (subForm.id) {
        await api.updateSubcategory(subForm.id, payload);
        flash('Subcategory updated');
      } else {
        await api.createSubcategory(payload);
        flash('Subcategory created');
      }
      setSubForm({ id: null, category_id: categories[0]?.id || '', name: '', description: '', sort_order: 0 });
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function removeSubcategory(id) {
    if (!window.confirm('Delete this subcategory?')) return;
    try {
      await api.deleteSubcategory(id);
      flash('Subcategory deleted');
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  // User Handlers
  function startEditUser(u) {
    setUserForm({
      id: u.id,
      admin_id: u.admin_id || '',
      name: u.name || '',
      email: u.email || '',
      phone: u.phone || '',
      company_name: u.company_name || '',
      city: u.city || '',
      role: u.role || 'customer',
      new_password: '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function saveUser(e) {
    e.preventDefault();
    if (!userForm) return;
    setError('');
    try {
      const payload = {
        admin_id: userForm.admin_id,
        name: userForm.name,
        email: userForm.email,
        phone: userForm.phone,
        company_name: userForm.company_name,
        city: userForm.city,
        role: userForm.role,
      };
      if (userForm.new_password) {
        payload.new_password = userForm.new_password;
      }
      const res = await api.updateAdminUser(userForm.id, payload);
      if (res.user && res.user.id === user?.id) {
        refreshUser(res.user);
      }
      setUserForm(null);
      flash('User account updated');
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function removeUser(id) {
    if (!window.confirm('Delete this user account and their saved cart?')) return;
    try {
      await api.deleteAdminUser(id);
      if (userForm?.id === id) setUserForm(null);
      flash('User deleted');
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  // Enquiry Handlers
  async function updateEnquiry(id, status, adminNotes) {
    try {
      await api.updateEnquiryStatus(id, { status, admin_notes: adminNotes });
      flash('Enquiry status updated');
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  // Settings Handlers
  async function handleLocationImageUpload(idx, e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLocIdx(idx);
    try {
      const res = await api.uploadImage(file);
      setLocationsForm((locs) => {
        const next = [...locs];
        next[idx] = { ...next[idx], image_url: res.url };
        return next;
      });
      flash('Shop image uploaded — click "Save All Website Settings" to publish');
    } catch (err) {
      setError(err.message);
    } finally {
      setUploadingLocIdx(null);
      e.target.value = '';
    }
  }

  async function handleAboutImageUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAboutImg(true);
    try {
      const res = await api.uploadImage(file);
      setAboutForm((prev) => ({ ...prev, image_url: res.url }));
      flash('About Us image uploaded — click "Save All Website Settings" to publish');
    } catch (err) {
      setError(err.message);
    } finally {
      setUploadingAboutImg(false);
      e.target.value = '';
    }
  }

  async function saveAllSettings(e) {
    e.preventDefault();
    try {
      const cleanedAbout = {
        ...aboutForm,
        highlights: (aboutForm.highlights || []).map((h) => h.trim()).filter(Boolean),
        pillars: (aboutForm.pillars || []).filter((p) => p.title?.trim() || p.description?.trim()),
      };
      await Promise.all([
        api.updateSetting('branding', brandingForm),
        api.updateSetting('shop_locations', locationsForm),
        api.updateSetting('contact_info', contactForm),
        api.updateSetting('about_content', cleanedAbout),
      ]);
      await refreshSettings();
      if (contactForm.whatsapp) {
        setWaForm((prev) => ({ ...prev, admin_whatsapp: contactForm.whatsapp }));
      }
      flash('Website settings, About Us & shop locations updated');
    } catch (err) {
      setError(err.message);
    }
  }

  async function saveWhatsAppSettings(e) {
    e.preventDefault();
    setError('');
    setWaSaving(true);
    setWaTestResult(null);
    try {
      const res = await api.updateWhatsAppSettings({
        provider: waForm.provider,
        default_country_code: waForm.default_country_code,
        admin_whatsapp: waForm.admin_whatsapp,
        meta_phone_number_id: waForm.meta_phone_number_id,
        meta_access_token: waForm.meta_access_token,
        meta_api_version: waForm.meta_api_version,
        twilio_account_sid: waForm.twilio_account_sid,
        twilio_auth_token: waForm.twilio_auth_token,
        twilio_from_number: waForm.twilio_from_number,
      });
      if (res?.whatsapp) {
        setWaForm((prev) => ({
          ...prev,
          ...res.whatsapp,
          meta_access_token: '',
          twilio_auth_token: '',
        }));
        if (res.whatsapp.admin_whatsapp) {
          setContactForm((prev) => ({ ...prev, whatsapp: res.whatsapp.admin_whatsapp }));
        }
      }
      await refreshSettings();
      flash('WhatsApp notification settings saved');
    } catch (err) {
      setError(err.message || 'Failed to save WhatsApp settings');
    } finally {
      setWaSaving(false);
    }
  }

  async function handleTestWhatsApp() {
    setError('');
    setWaTesting(true);
    setWaTestResult(null);
    try {
      const res = await api.testWhatsApp({
        recipient: waTestRecipient.trim() || waForm.admin_whatsapp,
      });
      setWaTestResult({ ok: true, message: res.message || 'Test message sent!', status: res.status });
    } catch (err) {
      setWaTestResult({ ok: false, message: err.message || 'Test failed' });
    } finally {
      setWaTesting(false);
    }
  }

  const selectedCatObj = categories.find((c) => Number(c.id) === Number(prodForm.category_id));
  const subOptions = selectedCatObj?.subcategories || [];

  return (
    <div className="container section">
      <div className="section-header" style={{ marginBottom: 22 }}>
        <div>
          <span className="eyebrow">Authenticated Admin Console</span>
          <h1 className="section-title">Neena Tools &amp; Traders — Operations</h1>
          <div className="font-mono" style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', marginTop: 4 }}>
            SIGNED IN AS: {user?.admin_id} ({user?.email})
          </div>
        </div>
        <button type="button" className="btn btn-outline" onClick={logout}>
          <LogOut size={16} /> Sign Out
        </button>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 24 }}>
        <button
          type="button"
          className={`btn ${tab === 'products' ? 'btn-primary' : 'btn-outline'}`}
          onClick={() => setTab('products')}
        >
          <Package size={16} /> Products ({products.length})
        </button>
        <button
          type="button"
          className={`btn ${tab === 'categories' ? 'btn-primary' : 'btn-outline'}`}
          onClick={() => setTab('categories')}
        >
          <FolderTree size={16} /> Categories &amp; Subcategories ({categories.length})
        </button>
        <button
          type="button"
          className={`btn ${tab === 'enquiries' ? 'btn-primary' : 'btn-outline'}`}
          onClick={() => setTab('enquiries')}
        >
          <MessageSquare size={16} /> Enquiries ({enquiries.length})
        </button>
        <button
          type="button"
          className={`btn ${tab === 'users' ? 'btn-primary' : 'btn-outline'}`}
          onClick={() => setTab('users')}
        >
          <Users size={16} /> Users ({users.length})
        </button>
        <button
          type="button"
          className={`btn ${tab === 'settings' ? 'btn-primary' : 'btn-outline'}`}
          onClick={() => setTab('settings')}
        >
          <Settings size={16} /> Website &amp; Locations
        </button>
      </div>

      {notice && (
        <div style={{ background: '#ecfdf3', border: '1px solid #9be3be', color: 'var(--success)', padding: 12, borderRadius: 6, marginBottom: 18 }}>
          {notice}
        </div>
      )}
      {error && (
        <div style={{ background: '#fff5f5', border: '1px solid #f3c6c2', color: 'var(--danger)', padding: 12, borderRadius: 6, marginBottom: 18 }}>
          {error}
        </div>
      )}

      {/* TAB 1: PRODUCTS */}
      {tab === 'products' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
          <form onSubmit={saveProduct} className="precision-card" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3>{prodForm.id ? 'Edit Tool Product' : 'Add New Tool Product'}</h3>
              {prodForm.id && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setProdForm({ ...EMPTY_PRODUCT, category_id: categories[0]?.id || '' })}
                >
                  Cancel Edit
                </button>
              )}
            </div>

            <div className="grid-3">
              <div className="field">
                <label>Product Name *</label>
                <input
                  className="input"
                  required
                  value={prodForm.name}
                  onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })}
                  placeholder="M10 x 1.5 Spiral Flute Tap"
                />
              </div>
              <div className="field">
                <label>SKU</label>
                <input
                  className="input"
                  value={prodForm.sku}
                  onChange={(e) => setProdForm({ ...prodForm, sku: e.target.value })}
                  placeholder="KT-TAP-M10"
                />
              </div>
              <div className="field">
                <label>Brand / Make</label>
                <input
                  className="input"
                  value={prodForm.brand}
                  onChange={(e) => setProdForm({ ...prodForm, brand: e.target.value })}
                  placeholder="Totem / Addison / YG-1"
                />
              </div>
            </div>

            <div className="grid-3">
              <div className="field">
                <label>Category *</label>
                <select
                  className="select"
                  required
                  value={prodForm.category_id}
                  onChange={(e) =>
                    setProdForm({ ...prodForm, category_id: e.target.value, subcategory_id: '' })
                  }
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Subcategory</label>
                <select
                  className="select"
                  value={prodForm.subcategory_id}
                  onChange={(e) => setProdForm({ ...prodForm, subcategory_id: e.target.value })}
                >
                  <option value="">None</option>
                  {subOptions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Condition Availability</label>
                <select
                  className="select"
                  value={prodForm.condition_availability}
                  onChange={(e) => setProdForm({ ...prodForm, condition_availability: e.target.value })}
                >
                  <option value="both">Both (New Piece &amp; Old Piece)</option>
                  <option value="new">New Piece Only</option>
                  <option value="old">Old Piece Only</option>
                </select>
              </div>
            </div>

            <div className="grid-3">
              <div className="field">
                <label>Price — New Piece (₹) (Optional)</label>
                <input
                  className="input"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="Leave blank for quote on enquiry"
                  value={prodForm.price_new}
                  onChange={(e) => setProdForm({ ...prodForm, price_new: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Price — Old Piece (₹) (Optional)</label>
                <input
                  className="input"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="Leave blank for quote on enquiry"
                  value={prodForm.price_old}
                  onChange={(e) => setProdForm({ ...prodForm, price_old: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Product Image URL or Upload</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    className="input"
                    value={prodForm.image_url}
                    onChange={(e) => setProdForm({ ...prodForm, image_url: e.target.value })}
                  />
                  <label
                    className="btn btn-outline btn-sm"
                    style={{
                      cursor: uploading ? 'wait' : 'pointer',
                      flexShrink: 0,
                      opacity: uploading ? 0.7 : 1,
                    }}
                  >
                    <Upload size={14} />
                    <span>{uploading ? 'Processing...' : 'Upload'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      hidden
                      disabled={uploading}
                      onChange={handleImageUpload}
                    />
                  </label>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 6, flexWrap: 'wrap' }}>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.78rem', textTransform: 'none', letterSpacing: 'normal', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={autoStudioBg}
                      onChange={(e) => setAutoStudioBg(e.target.checked)}
                    />
                    <span>Auto remove background &amp; add black grid background</span>
                  </label>
                  {uploading && uploadStatus && (
                    <span className="font-mono" style={{ fontSize: '0.74rem', color: 'var(--tin)' }}>
                      {uploadStatus}
                    </span>
                  )}
                </div>
                {prodForm.image_url && (
                  <div
                    className="studio-grid-bg"
                    style={{
                      marginTop: 8,
                      width: 140,
                      aspectRatio: '4 / 3',
                      borderRadius: 4,
                      overflow: 'hidden',
                      border: '1px solid var(--border-strong)',
                    }}
                  >
                    <img
                      src={resolveMediaUrl(prodForm.image_url, '/images/taps-hero.jpg')}
                      alt="Product preview"
                      style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="grid-2">
              <div className="field">
                <label>Short Summary</label>
                <input
                  className="input"
                  value={prodForm.short_description}
                  onChange={(e) => setProdForm({ ...prodForm, short_description: e.target.value })}
                />
              </div>
              <div style={{ display: 'flex', gap: 20, alignItems: 'center', paddingTop: 22 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={prodForm.is_featured}
                    onChange={(e) => setProdForm({ ...prodForm, is_featured: e.target.checked })}
                  />
                  <span>Featured on Home</span>
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={prodForm.is_active}
                    onChange={(e) => setProdForm({ ...prodForm, is_active: e.target.checked })}
                  />
                  <span>Visible in Storefront</span>
                </label>
              </div>
            </div>

            <div className="field">
              <label>Full Description</label>
              <textarea
                className="textarea"
                rows={2}
                value={prodForm.description}
                onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })}
              />
            </div>

            {/* Technical Specs Editor */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span className="font-mono" style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                  TECHNICAL SPECIFICATIONS
                </span>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() =>
                    setProdForm((f) => ({ ...f, specsList: [...f.specsList, { key: '', value: '' }] }))
                  }
                >
                  <Plus size={14} /> Add Spec Row
                </button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {prodForm.specsList.map((row, idx) => (
                  <div key={idx} style={{ display: 'flex', gap: 8 }}>
                    <input
                      className="input"
                      placeholder="Spec name (e.g. Flute Count)"
                      value={row.key}
                      onChange={(e) => {
                        const next = [...prodForm.specsList];
                        next[idx].key = e.target.value;
                        setProdForm({ ...prodForm, specsList: next });
                      }}
                    />
                    <input
                      className="input"
                      placeholder="Spec value (e.g. 3 Spiral)"
                      value={row.value}
                      onChange={(e) => {
                        const next = [...prodForm.specsList];
                        next[idx].value = e.target.value;
                        setProdForm({ ...prodForm, specsList: next });
                      }}
                    />
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() =>
                        setProdForm((f) => ({
                          ...f,
                          specsList: f.specsList.filter((_, i) => i !== idx),
                        }))
                      }
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <button type="submit" className="btn btn-tin">
                <Save size={16} />
                <span>{prodForm.id ? 'Update Product' : 'Create Product'}</span>
              </button>
            </div>
          </form>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Tool Name</th>
                  <th>Category / Sub</th>
                  <th>New / Old Price</th>
                  <th>Condition</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p.id}>
                    <td className="font-mono">{p.sku}</td>
                    <td>
                      <strong>{p.name}</strong>
                      {!p.is_active && <span className="pill" style={{ marginLeft: 8 }}>Hidden</span>}
                    </td>
                    <td>
                      {p.category_name}
                      {p.subcategory_name ? ` / ${p.subcategory_name}` : ''}
                    </td>
                    <td className="font-mono">
                      {Number(p.price_new) > 0 || Number(p.price_old) > 0
                        ? `${Number(p.price_new) > 0 ? `₹${p.price_new}` : '—'} / ${Number(p.price_old) > 0 ? `₹${p.price_old}` : '—'}`
                        : 'Enquire for price'}
                    </td>
                    <td className="font-mono">{p.condition_availability}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => editProduct(p)}>
                          Edit
                        </button>
                        <button type="button" className="btn btn-danger btn-sm" onClick={() => removeProduct(p.id)}>
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: CATEGORIES & SUBCATEGORIES */}
      {tab === 'categories' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
          <div className="grid-2">
            {/* Category Form */}
            <form onSubmit={saveCategory} className="precision-card" style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <h3>{catForm.id ? 'Edit Category' : 'Add Category'}</h3>
              <div className="field">
                <label>Category Name *</label>
                <input
                  className="input"
                  required
                  value={catForm.name}
                  onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
                  placeholder="e.g. Reamers"
                />
              </div>
              <div className="grid-2">
                <div className="field">
                  <label>3D Geometry Model</label>
                  <select
                    className="select"
                    value={catForm.tool_type}
                    onChange={(e) => setCatForm({ ...catForm, tool_type: e.target.value })}
                  >
                    <option value="tap">Tap Geometry</option>
                    <option value="drill">Drill Geometry</option>
                    <option value="endmill">Endmill Geometry</option>
                    <option value="insert">Insert Geometry</option>
                  </select>
                </div>
                <div className="field">
                  <label>Sort Order</label>
                  <input
                    className="input"
                    type="number"
                    value={catForm.sort_order}
                    onChange={(e) => setCatForm({ ...catForm, sort_order: e.target.value })}
                  />
                </div>
              </div>
              <div className="field">
                <label>Description</label>
                <textarea
                  className="textarea"
                  rows={2}
                  value={catForm.description}
                  onChange={(e) => setCatForm({ ...catForm, description: e.target.value })}
                />
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="submit" className="btn btn-tin">
                  <Save size={15} /> {catForm.id ? 'Update Category' : 'Add Category'}
                </button>
                {catForm.id && (
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => setCatForm({ id: null, name: '', description: '', tool_type: 'tap', sort_order: 0 })}
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>

            {/* Subcategory Form */}
            <form onSubmit={saveSubcategory} className="precision-card" style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <h3>{subForm.id ? 'Edit Subcategory' : 'Add Subcategory'}</h3>
              <div className="field">
                <label>Parent Category *</label>
                <select
                  className="select"
                  required
                  value={subForm.category_id}
                  onChange={(e) => setSubForm({ ...subForm, category_id: e.target.value })}
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid-2">
                <div className="field">
                  <label>Subcategory Name *</label>
                  <input
                    className="input"
                    required
                    value={subForm.name}
                    onChange={(e) => setSubForm({ ...subForm, name: e.target.value })}
                    placeholder="e.g. Forming Taps"
                  />
                </div>
                <div className="field">
                  <label>Sort Order</label>
                  <input
                    className="input"
                    type="number"
                    value={subForm.sort_order}
                    onChange={(e) => setSubForm({ ...subForm, sort_order: e.target.value })}
                  />
                </div>
              </div>
              <div className="field">
                <label>Description</label>
                <textarea
                  className="textarea"
                  rows={2}
                  value={subForm.description}
                  onChange={(e) => setSubForm({ ...subForm, description: e.target.value })}
                />
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="submit" className="btn btn-primary">
                  <Save size={15} /> {subForm.id ? 'Update Subcategory' : 'Add Subcategory'}
                </button>
                {subForm.id && (
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() =>
                      setSubForm({ id: null, category_id: categories[0]?.id || '', name: '', description: '', sort_order: 0 })
                    }
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {categories.map((cat) => (
              <div key={cat.id} className="precision-card" style={{ padding: 18 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                  <div>
                    <strong>{cat.name}</strong>{' '}
                    <span className="pill">{cat.tool_type}</span>{' '}
                    <span className="font-mono" style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                      ({cat.product_count ?? 0} products)
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() =>
                        setCatForm({
                          id: cat.id,
                          name: cat.name,
                          description: cat.description,
                          tool_type: cat.tool_type,
                          sort_order: cat.sort_order,
                        })
                      }
                    >
                      Edit
                    </button>
                    <button type="button" className="btn btn-danger btn-sm" onClick={() => removeCategory(cat.id)}>
                      Delete
                    </button>
                  </div>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {(cat.subcategories || []).map((sub) => (
                    <div
                      key={sub.id}
                      style={{
                        border: '1px solid var(--border)',
                        borderRadius: 4,
                        padding: '6px 10px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        background: 'var(--bg)',
                      }}
                    >
                      <span style={{ fontSize: '0.86rem' }}>{sub.name}</span>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ padding: '2px 6px' }}
                        onClick={() =>
                          setSubForm({
                            id: sub.id,
                            category_id: sub.category_id,
                            name: sub.name,
                            description: sub.description,
                            sort_order: sub.sort_order,
                          })
                        }
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ padding: '2px 6px', color: 'var(--danger)' }}
                        onClick={() => removeSubcategory(sub.id)}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: ENQUIRIES */}
      {tab === 'enquiries' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {enquiries.length === 0 ? (
            <div className="precision-card" style={{ padding: 36, textAlign: 'center' }}>
              No customer enquiries recorded yet.
            </div>
          ) : (
            enquiries.map((enq) => (
              <EnquiryAdminCard key={enq.id} enquiry={enq} onUpdate={updateEnquiry} />
            ))
          )}
        </div>
      )}

      {/* TAB 4: USERS */}
      {tab === 'users' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          {userForm && (
            <form onSubmit={saveUser} className="precision-card" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3>Edit User Account (#{userForm.id})</h3>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setUserForm(null)}>
                  Cancel
                </button>
              </div>

              <div className="grid-3">
                <div className="field">
                  <label>Full Name *</label>
                  <input
                    className="input"
                    required
                    value={userForm.name}
                    onChange={(e) => setUserForm({ ...userForm, name: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>User / Login ID *</label>
                  <input
                    className="input"
                    required
                    value={userForm.admin_id}
                    onChange={(e) => setUserForm({ ...userForm, admin_id: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Email *</label>
                  <input
                    className="input"
                    type="email"
                    required
                    value={userForm.email}
                    onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid-3">
                <div className="field">
                  <label>Phone / WhatsApp</label>
                  <input
                    className="input"
                    value={userForm.phone}
                    onChange={(e) => setUserForm({ ...userForm, phone: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Workshop / Company</label>
                  <input
                    className="input"
                    value={userForm.company_name}
                    onChange={(e) => setUserForm({ ...userForm, company_name: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>City / Area</label>
                  <input
                    className="input"
                    value={userForm.city}
                    onChange={(e) => setUserForm({ ...userForm, city: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid-2">
                <div className="field">
                  <label>Account Role</label>
                  <select
                    className="select"
                    value={userForm.role}
                    onChange={(e) => setUserForm({ ...userForm, role: e.target.value })}
                  >
                    <option value="customer">Customer</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
                <div className="field">
                  <label>Reset Password (Optional, min 6 chars)</label>
                  <input
                    className="input"
                    type="password"
                    minLength={6}
                    value={userForm.new_password}
                    onChange={(e) => setUserForm({ ...userForm, new_password: e.target.value })}
                    placeholder="Leave blank to keep existing password"
                  />
                </div>
              </div>

              <div>
                <button type="submit" className="btn btn-tin">
                  <Save size={15} /> Save User Changes
                </button>
              </div>
            </form>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <input
              className="input"
              style={{ maxWidth: 360 }}
              placeholder="Search users by name, email, phone, company, or ID..."
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
            />
            <span className="font-mono" style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
              Total registered accounts: {users.length}
            </span>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>User ID</th>
                  <th>Name &amp; Workshop</th>
                  <th>Phone &amp; Email</th>
                  <th>City</th>
                  <th>Role</th>
                  <th>Enquiries / Cart</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users
                  .filter((u) => {
                    const q = userSearch.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      u.name?.toLowerCase().includes(q) ||
                      u.email?.toLowerCase().includes(q) ||
                      u.phone?.toLowerCase().includes(q) ||
                      u.admin_id?.toLowerCase().includes(q) ||
                      u.company_name?.toLowerCase().includes(q) ||
                      u.city?.toLowerCase().includes(q)
                    );
                  })
                  .map((u) => (
                    <tr key={u.id}>
                      <td className="font-mono">{u.admin_id}</td>
                      <td>
                        <strong>{u.name}</strong>
                        {u.company_name && (
                          <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>{u.company_name}</div>
                        )}
                      </td>
                      <td>
                        <div className="font-mono" style={{ fontSize: '0.82rem' }}>{u.phone || '—'}</div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>{u.email}</div>
                      </td>
                      <td>{u.city || '—'}</td>
                      <td>
                        <span className={`pill ${u.role === 'admin' ? 'pill-old' : 'pill-new'}`}>
                          {u.role.toUpperCase()}
                        </span>
                      </td>
                      <td className="font-mono">
                        {u.enquiry_count ?? 0} enq · {u.cart_count ?? 0} cart
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button type="button" className="btn btn-outline btn-sm" onClick={() => startEditUser(u)}>
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            disabled={u.id === user?.id}
                            title={u.id === user?.id ? 'Cannot delete active admin' : 'Delete user'}
                            onClick={() => removeUser(u.id)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: WEBSITE & SHOP LOCATIONS */}
      {tab === 'settings' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
        <form onSubmit={saveAllSettings} className="precision-card" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 22 }}>
          <div>
            <h3>Branding, GST &amp; Hero Content</h3>
            <div className="grid-2" style={{ marginTop: 12 }}>
              <div className="field">
                <label>Business Name</label>
                <input
                  className="input"
                  value={brandingForm.business_name || ''}
                  onChange={(e) => setBrandingForm({ ...brandingForm, business_name: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Popular Name</label>
                <input
                  className="input"
                  value={brandingForm.popular_name || ''}
                  onChange={(e) => setBrandingForm({ ...brandingForm, popular_name: e.target.value })}
                />
              </div>
              <div className="field">
                <label>GST Number (GSTIN)</label>
                <input
                  className="input font-mono"
                  placeholder="27AABCN0000K1Z5"
                  value={brandingForm.gst_number || ''}
                  onChange={(e) => setBrandingForm({ ...brandingForm, gst_number: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Established Year</label>
                <input
                  className="input font-mono"
                  placeholder="1998"
                  value={brandingForm.established_year || ''}
                  onChange={(e) => setBrandingForm({ ...brandingForm, established_year: e.target.value })}
                />
              </div>
            </div>
            <div className="field" style={{ marginTop: 12 }}>
              <label>Website Tagline (Footer)</label>
              <input
                className="input"
                value={brandingForm.tagline || ''}
                onChange={(e) => setBrandingForm({ ...brandingForm, tagline: e.target.value })}
              />
            </div>
            <div className="field" style={{ marginTop: 12 }}>
              <label>Hero Headline</label>
              <input
                className="input"
                value={brandingForm.hero_headline || ''}
                onChange={(e) => setBrandingForm({ ...brandingForm, hero_headline: e.target.value })}
              />
            </div>
            <div className="field" style={{ marginTop: 12 }}>
              <label>Hero Subheadline</label>
              <textarea
                className="textarea"
                rows={2}
                value={brandingForm.hero_subheadline || ''}
                onChange={(e) => setBrandingForm({ ...brandingForm, hero_subheadline: e.target.value })}
              />
            </div>
          </div>

          <div>
            <h3>Contact Desk</h3>
            <div className="grid-2" style={{ marginTop: 12 }}>
              <div className="field">
                <label>Primary Phone</label>
                <input
                  className="input"
                  value={contactForm.primary_phone || ''}
                  onChange={(e) => setContactForm({ ...contactForm, primary_phone: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Admin WhatsApp Number (receives enquiry alerts)</label>
                <input
                  className="input"
                  value={contactForm.whatsapp || ''}
                  placeholder="+91 98220 00112"
                  onChange={(e) => setContactForm({ ...contactForm, whatsapp: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Email</label>
                <input
                  className="input"
                  value={contactForm.email || ''}
                  onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Counter Hours (Top Utility Bar)</label>
                <input
                  className="input"
                  placeholder="Mon – Sat · 9:30 AM – 7:30 PM"
                  value={contactForm.counter_hours || ''}
                  onChange={(e) => setContactForm({ ...contactForm, counter_hours: e.target.value })}
                />
              </div>
              <div className="field" style={{ gridColumn: '1 / -1' }}>
                <label>Response SLA</label>
                <input
                  className="input"
                  value={contactForm.response_sla || ''}
                  onChange={(e) => setContactForm({ ...contactForm, response_sla: e.target.value })}
                />
              </div>
            </div>
          </div>

          <div>
            <h3>About Us Page Content</h3>
            <div className="grid-2" style={{ marginTop: 12 }}>
              <div className="field">
                <label>Eyebrow Label</label>
                <input
                  className="input"
                  value={aboutForm.eyebrow || ''}
                  onChange={(e) => setAboutForm({ ...aboutForm, eyebrow: e.target.value })}
                />
              </div>
              <div className="field">
                <label>GST Registration Banner Title</label>
                <input
                  className="input"
                  value={aboutForm.gst_card_title || ''}
                  onChange={(e) => setAboutForm({ ...aboutForm, gst_card_title: e.target.value })}
                />
              </div>
            </div>
            <div className="field" style={{ marginTop: 12 }}>
              <label>About Summary (Opening Paragraph)</label>
              <textarea
                className="textarea"
                rows={3}
                value={aboutForm.summary || ''}
                onChange={(e) => setAboutForm({ ...aboutForm, summary: e.target.value })}
              />
            </div>
            <div className="field" style={{ marginTop: 12 }}>
              <label>Mission &amp; Quality Statement (Second Paragraph)</label>
              <textarea
                className="textarea"
                rows={3}
                value={aboutForm.mission || ''}
                onChange={(e) => setAboutForm({ ...aboutForm, mission: e.target.value })}
              />
            </div>

            {/* About Us Showcase Photo */}
            <div
              style={{
                marginTop: 12,
                padding: 12,
                border: '1px solid var(--border)',
                borderRadius: 6,
                display: 'flex',
                gap: 14,
                alignItems: 'center',
                flexWrap: 'wrap',
              }}
            >
              <div
                style={{
                  width: 112,
                  height: 74,
                  borderRadius: 4,
                  overflow: 'hidden',
                  border: '1px solid var(--border)',
                  background: '#0d1015',
                  flexShrink: 0,
                }}
              >
                <img
                  src={resolveMediaUrl(aboutForm.image_url, '/images/endmills-studio.jpg')}
                  alt="About Us preview"
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              </div>
              <div className="field" style={{ flex: 1, minWidth: 220 }}>
                <label>About Us Photo URL or Upload</label>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <input
                    className="input"
                    style={{ flex: 1, minWidth: 160 }}
                    value={aboutForm.image_url || ''}
                    onChange={(e) => setAboutForm({ ...aboutForm, image_url: e.target.value })}
                  />
                  <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer', flexShrink: 0 }}>
                    <Upload size={14} />
                    <span>{uploadingAboutImg ? 'Uploading...' : 'Upload Photo'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      hidden
                      disabled={uploadingAboutImg}
                      onChange={handleAboutImageUpload}
                    />
                  </label>
                </div>
              </div>
            </div>

            {/* About Highlights Bullet Points */}
            <div style={{ marginTop: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <label style={{ fontWeight: 600, fontSize: '0.85rem' }}>Key Highlights (Bullet List)</label>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() =>
                    setAboutForm((prev) => ({ ...prev, highlights: [...(prev.highlights || []), ''] }))
                  }
                >
                  <Plus size={14} /> Add Highlight
                </button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {(aboutForm.highlights || []).map((item, idx) => (
                  <div key={idx} style={{ display: 'flex', gap: 8 }}>
                    <input
                      className="input"
                      style={{ flex: 1 }}
                      value={item}
                      onChange={(e) => {
                        const next = [...(aboutForm.highlights || [])];
                        next[idx] = e.target.value;
                        setAboutForm({ ...aboutForm, highlights: next });
                      }}
                    />
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() =>
                        setAboutForm((prev) => ({
                          ...prev,
                          highlights: prev.highlights.filter((_, i) => i !== idx),
                        }))
                      }
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* About Value Pillars */}
            <div style={{ marginTop: 14 }}>
              <label style={{ fontWeight: 600, fontSize: '0.85rem', display: 'block', marginBottom: 8 }}>
                About Feature Cards
              </label>
              <div className="grid-3">
                {(aboutForm.pillars || []).map((pillar, idx) => (
                  <div key={idx} style={{ border: '1px solid var(--border)', borderRadius: 6, padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div className="field">
                      <label>Card {idx + 1} Title</label>
                      <input
                        className="input"
                        value={pillar.title || ''}
                        onChange={(e) => {
                          const next = [...(aboutForm.pillars || [])];
                          next[idx] = { ...next[idx], title: e.target.value };
                          setAboutForm({ ...aboutForm, pillars: next });
                        }}
                      />
                    </div>
                    <div className="field">
                      <label>Card {idx + 1} Description</label>
                      <textarea
                        className="textarea"
                        rows={3}
                        value={pillar.description || ''}
                        onChange={(e) => {
                          const next = [...(aboutForm.pillars || [])];
                          next[idx] = { ...next[idx], description: e.target.value };
                          setAboutForm({ ...aboutForm, pillars: next });
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3>Shop Locations</h3>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() =>
                  setLocationsForm((locs) => [
                    ...locs,
                    {
                      id: `shop-${Date.now()}`,
                      badge: 'Branch Counter',
                      name: '',
                      address: '',
                      city: '',
                      phone: '',
                      hours: '',
                      notes: '',
                      image_url: '/images/shop-flagship.png',
                      map_url: '',
                    },
                  ])
                }
              >
                <Plus size={14} /> Add Shop Location
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {locationsForm.map((loc, idx) => (
                <div key={loc.id || idx} style={{ border: '1px solid var(--border)', borderRadius: 6, padding: 14 }}>
                  <div className="grid-2">
                    <div className="field">
                      <label>Shop Title</label>
                      <input
                        className="input"
                        value={loc.name || ''}
                        onChange={(e) => {
                          const next = [...locationsForm];
                          next[idx] = { ...next[idx], name: e.target.value };
                          setLocationsForm(next);
                        }}
                      />
                    </div>
                    <div className="field">
                      <label>Badge / Label</label>
                      <input
                        className="input"
                        placeholder="e.g. Flagship Counter"
                        value={loc.badge || ''}
                        onChange={(e) => {
                          const next = [...locationsForm];
                          next[idx] = { ...next[idx], badge: e.target.value };
                          setLocationsForm(next);
                        }}
                      />
                    </div>
                    <div className="field">
                      <label>Phone</label>
                      <input
                        className="input"
                        value={loc.phone || ''}
                        onChange={(e) => {
                          const next = [...locationsForm];
                          next[idx] = { ...next[idx], phone: e.target.value };
                          setLocationsForm(next);
                        }}
                      />
                    </div>
                    <div className="field">
                      <label>Opening Hours</label>
                      <input
                        className="input"
                        value={loc.hours || ''}
                        onChange={(e) => {
                          const next = [...locationsForm];
                          next[idx] = { ...next[idx], hours: e.target.value };
                          setLocationsForm(next);
                        }}
                      />
                    </div>
                    <div className="field">
                      <label>Address</label>
                      <input
                        className="input"
                        value={loc.address || ''}
                        onChange={(e) => {
                          const next = [...locationsForm];
                          next[idx] = { ...next[idx], address: e.target.value };
                          setLocationsForm(next);
                        }}
                      />
                    </div>
                    <div className="field">
                      <label>City &amp; Pincode</label>
                      <input
                        className="input"
                        value={loc.city || ''}
                        onChange={(e) => {
                          const next = [...locationsForm];
                          next[idx] = { ...next[idx], city: e.target.value };
                          setLocationsForm(next);
                        }}
                      />
                    </div>
                    <div className="field">
                      <label>Counter Notes / Landmark</label>
                      <input
                        className="input"
                        placeholder="e.g. Near MIDC Gate · Counter pickup available"
                        value={loc.notes || ''}
                        onChange={(e) => {
                          const next = [...locationsForm];
                          next[idx] = { ...next[idx], notes: e.target.value };
                          setLocationsForm(next);
                        }}
                      />
                    </div>
                    <div className="field">
                      <label>Google Maps URL</label>
                      <input
                        className="input"
                        value={loc.map_url || ''}
                        onChange={(e) => {
                          const next = [...locationsForm];
                          next[idx] = { ...next[idx], map_url: e.target.value };
                          setLocationsForm(next);
                        }}
                      />
                    </div>
                  </div>

                  {/* Shop Image Preview & Upload / Replace Controls */}
                  <div
                    style={{
                      marginTop: 12,
                      paddingTop: 12,
                      borderTop: '1px dashed var(--border)',
                      display: 'flex',
                      gap: 14,
                      alignItems: 'center',
                      flexWrap: 'wrap',
                    }}
                  >
                    <div
                      style={{
                        width: 112,
                        height: 74,
                        borderRadius: 4,
                        overflow: 'hidden',
                        border: '1px solid var(--border)',
                        background: '#0d1015',
                        flexShrink: 0,
                      }}
                    >
                      <img
                        src={resolveMediaUrl(loc.image_url, '/images/shop-flagship.png')}
                        alt={loc.name || `Shop ${idx + 1}`}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                    </div>
                    <div className="field" style={{ flex: 1, minWidth: 220 }}>
                      <label>Shop Image URL or Upload / Replace Photo</label>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <input
                          className="input"
                          style={{ flex: 1, minWidth: 160 }}
                          value={loc.image_url || ''}
                          placeholder="/images/shop-flagship.png or /uploads/..."
                          onChange={(e) => {
                            const next = [...locationsForm];
                            next[idx] = { ...next[idx], image_url: e.target.value };
                            setLocationsForm(next);
                          }}
                        />
                        <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer', flexShrink: 0 }}>
                          <Upload size={14} />
                          <span>
                            {uploadingLocIdx === idx
                              ? 'Uploading...'
                              : loc.image_url
                              ? 'Replace Image'
                              : 'Upload Image'}
                          </span>
                          <input
                            type="file"
                            accept="image/*"
                            hidden
                            onChange={(e) => handleLocationImageUpload(idx, e)}
                          />
                        </label>
                        {loc.image_url && loc.image_url !== '/images/shop-flagship.png' && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => {
                              const next = [...locationsForm];
                              next[idx] = { ...next[idx], image_url: '/images/shop-flagship.png' };
                              setLocationsForm(next);
                            }}
                          >
                            Reset Default
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    style={{ marginTop: 12 }}
                    onClick={() => setLocationsForm((locs) => locs.filter((_, i) => i !== idx))}
                  >
                    Remove Location
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div>
            <button type="submit" className="btn btn-tin btn-lg">
              <Save size={16} /> Save All Website Settings
            </button>
          </div>
        </form>

        {/* WhatsApp Automation Settings */}
        <form onSubmit={saveWhatsAppSettings} className="precision-card" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <MessageCircle size={20} style={{ color: 'var(--tin)' }} />
                <h3 style={{ margin: 0 }}>WhatsApp Enquiry Notifications (Meta Cloud API &amp; Twilio)</h3>
              </div>
              <p style={{ color: 'var(--ink-muted)', fontSize: '0.86rem', margin: '6px 0 0' }}>
                Automatically sends two WhatsApp messages whenever a customer clicks Enquire on a product page or Enquiry Cart: a confirmation to the customer and an alert to the admin.
              </p>
            </div>
            <span className={`pill ${waForm.configured ? 'pill-new' : 'pill-old'}`}>
              {waForm.configured
                ? `ACTIVE: ${(waForm.active_provider || '').toUpperCase()}`
                : 'NOT CONFIGURED'}
            </span>
          </div>

          <div className="grid-3">
            <div className="field">
              <label>WhatsApp Provider</label>
              <select
                className="select"
                value={waForm.provider || ''}
                onChange={(e) => setWaForm({ ...waForm, provider: e.target.value })}
              >
                <option value="">Auto-detect (from credentials)</option>
                <option value="meta">Meta WhatsApp Cloud API (Official)</option>
                <option value="twilio">Twilio WhatsApp API</option>
                <option value="disabled">Disabled</option>
              </select>
            </div>
            <div className="field">
              <label>Admin WhatsApp Number *</label>
              <input
                className="input"
                placeholder="+91 98220 00112"
                value={waForm.admin_whatsapp || ''}
                onChange={(e) => setWaForm({ ...waForm, admin_whatsapp: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Default Country Code</label>
              <input
                className="input"
                placeholder="91"
                value={waForm.default_country_code || '91'}
                onChange={(e) => setWaForm({ ...waForm, default_country_code: e.target.value })}
              />
            </div>
          </div>

          <div className="grid-2" style={{ gap: 18 }}>
            <div style={{ border: '1px solid var(--border)', borderRadius: 6, padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong>Meta WhatsApp Cloud API</strong>
                {waForm.has_meta_access_token && (
                  <span className="font-mono" style={{ fontSize: '0.72rem', color: 'var(--success)' }}>
                    Token saved ({waForm.meta_access_token_masked})
                  </span>
                )}
              </div>
              <div className="field">
                <label>Phone Number ID</label>
                <input
                  className="input"
                  placeholder="e.g. 123456789012345"
                  value={waForm.meta_phone_number_id || ''}
                  onChange={(e) => setWaForm({ ...waForm, meta_phone_number_id: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Permanent / System Access Token {waForm.has_meta_access_token ? '(leave blank to keep existing)' : ''}</label>
                <input
                  className="input"
                  type="password"
                  placeholder={waForm.has_meta_access_token ? '•••••••• (saved)' : 'EAAG...'}
                  value={waForm.meta_access_token || ''}
                  onChange={(e) => setWaForm({ ...waForm, meta_access_token: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Graph API Version</label>
                <input
                  className="input"
                  placeholder="v21.0"
                  value={waForm.meta_api_version || 'v21.0'}
                  onChange={(e) => setWaForm({ ...waForm, meta_api_version: e.target.value })}
                />
              </div>
            </div>

            <div style={{ border: '1px solid var(--border)', borderRadius: 6, padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong>Twilio WhatsApp API (Fallback / Alternative)</strong>
                {waForm.has_twilio_auth_token && (
                  <span className="font-mono" style={{ fontSize: '0.72rem', color: 'var(--success)' }}>
                    Token saved ({waForm.twilio_auth_token_masked})
                  </span>
                )}
              </div>
              <div className="field">
                <label>Twilio Account SID</label>
                <input
                  className="input"
                  placeholder="ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                  value={waForm.twilio_account_sid || ''}
                  onChange={(e) => setWaForm({ ...waForm, twilio_account_sid: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Twilio Auth Token {waForm.has_twilio_auth_token ? '(leave blank to keep existing)' : ''}</label>
                <input
                  className="input"
                  type="password"
                  placeholder={waForm.has_twilio_auth_token ? '•••••••• (saved)' : 'Auth token'}
                  value={waForm.twilio_auth_token || ''}
                  onChange={(e) => setWaForm({ ...waForm, twilio_auth_token: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Twilio WhatsApp From Number</label>
                <input
                  className="input"
                  placeholder="whatsapp:+14155238886"
                  value={waForm.twilio_from_number || ''}
                  onChange={(e) => setWaForm({ ...waForm, twilio_from_number: e.target.value })}
                />
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
            <button type="submit" className="btn btn-tin" disabled={waSaving}>
              <Save size={16} /> {waSaving ? 'Saving WhatsApp Settings...' : 'Save WhatsApp Settings'}
            </button>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <input
                className="input"
                style={{ width: 230 }}
                placeholder={waForm.admin_whatsapp || 'Test phone (+91...)'}
                value={waTestRecipient}
                onChange={(e) => setWaTestRecipient(e.target.value)}
              />
              <button type="button" className="btn btn-outline" disabled={waTesting} onClick={handleTestWhatsApp}>
                <Send size={15} /> {waTesting ? 'Sending Test...' : 'Send Test WhatsApp'}
              </button>
            </div>
          </div>

          {waTestResult && (
            <div
              style={{
                padding: 10,
                borderRadius: 6,
                fontSize: '0.86rem',
                background: waTestResult.ok ? '#ecfdf3' : '#fff5f5',
                border: `1px solid ${waTestResult.ok ? '#9be3be' : '#f3c6c2'}`,
                color: waTestResult.ok ? 'var(--success)' : 'var(--danger)',
              }}
            >
              {waTestResult.message}
              {waTestResult.status?.message_id ? ` (Message ID: ${waTestResult.status.message_id})` : ''}
            </div>
          )}
        </form>
        </div>
      )}
    </div>
  );
}

function EnquiryAdminCard({ enquiry, onUpdate }) {
  const [status, setStatus] = useState(enquiry.status);
  const [notes, setNotes] = useState(enquiry.admin_notes || '');

  return (
    <div className="precision-card" style={{ padding: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 12 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span className="font-mono" style={{ fontWeight: 700 }}>{enquiry.enquiry_code}</span>
            <span className="pill">{enquiry.enquiry_type.toUpperCase()}</span>
            <span className={`pill ${enquiry.status === 'new' ? 'pill-old' : 'pill-new'}`}>
              {enquiry.status.toUpperCase()}
            </span>
            <span
              className={`pill ${enquiry.whatsapp_customer_sent ? 'pill-new' : 'pill-old'}`}
              title={enquiry.whatsapp_error || ''}
            >
              WA User: {enquiry.whatsapp_customer_sent ? 'Sent' : 'Not Sent'}
            </span>
            <span
              className={`pill ${enquiry.whatsapp_admin_sent ? 'pill-new' : 'pill-old'}`}
              title={enquiry.whatsapp_error || ''}
            >
              WA Admin: {enquiry.whatsapp_admin_sent ? 'Sent' : 'Not Sent'}
            </span>
          </div>
          {enquiry.whatsapp_error && (
            <div className="font-mono" style={{ fontSize: '0.73rem', color: 'var(--danger)', marginTop: 4 }}>
              WhatsApp note: {enquiry.whatsapp_error}
            </div>
          )}
          <div style={{ marginTop: 6, fontWeight: 600 }}>
            {enquiry.customer_name} {enquiry.company_name ? `— ${enquiry.company_name}` : ''}
          </div>
          <div className="font-mono" style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
            {enquiry.phone} {enquiry.email ? `· ${enquiry.email}` : ''} {enquiry.city ? `· ${enquiry.city}` : ''}
          </div>
        </div>
        <div className="font-mono" style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
          {new Date(enquiry.created_at).toLocaleString()}
        </div>
      </div>

      {enquiry.message && (
        <p style={{ background: 'var(--surface-alt)', padding: 10, borderRadius: 4, fontSize: '0.88rem', margin: '0 0 12px' }}>
          {enquiry.message}
        </p>
      )}

      {enquiry.items && enquiry.items.length > 0 && (
        <div className="table-wrap" style={{ marginBottom: 12 }}>
          <table>
            <thead>
              <tr>
                <th>Product</th>
                <th>SKU</th>
                <th>Condition</th>
                <th>Qty</th>
              </tr>
            </thead>
            <tbody>
              {enquiry.items.map((it) => (
                <tr key={it.id}>
                  <td>{it.product_name}</td>
                  <td className="font-mono">{it.product_sku}</td>
                  <td>
                    <span className={`pill ${it.selected_condition === 'new' ? 'pill-new' : 'pill-old'}`}>
                      {it.selected_condition.toUpperCase()}
                    </span>
                  </td>
                  <td className="font-mono">{it.quantity}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <select
          className="select"
          style={{ width: 'auto' }}
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="new">New</option>
          <option value="contacted">Contacted</option>
          <option value="quoted">Quoted</option>
          <option value="closed">Closed</option>
        </select>
        <input
          className="input"
          style={{ flex: 1, minWidth: 200 }}
          placeholder="Internal admin notes..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
        <button type="button" className="btn btn-primary btn-sm" onClick={() => onUpdate(enquiry.id, status, notes)}>
          <Save size={14} /> Update
        </button>
      </div>
    </div>
  );
}
