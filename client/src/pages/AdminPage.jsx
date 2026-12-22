import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import { assetUrl } from '../lib/frames.js';
import { useAuth } from '../state/AuthContext.jsx';
import Icon from '../components/Icon.jsx';
import './AdminPage.css';

const empty = () => ({
  name: '',
  type: 'Aviator',
  description: '',
  price: '99',
  colours: [{ name: 'Black', hex: '#111827' }],
  lensTints: [{ name: 'Clear', hex: '#DCE6F1' }],
  materials: ['metallic', 'glossy', 'matte', 'glass'],
  modelConfig: { scale: 1 },
});

function OptionEditor({ title, items, onChange, onAdd, onRemove }) {
  return (
    <fieldset className="admin-options">
      <legend>{title}</legend>
      {items.map((item, index) => (
        <div className="admin-option-row" key={index}>
          <input
            aria-label={`${title} name ${index + 1}`}
            placeholder="Name (e.g. Black)"
            value={item.name}
            onChange={(event) => onChange(index, 'name', event.target.value)}
          />
          <input
            aria-label={`${title} colour ${index + 1}`}
            type="color"
            value={item.hex}
            onChange={(event) => onChange(index, 'hex', event.target.value)}
          />
          <button
            type="button"
            className="admin-button admin-button--quiet admin-button--small"
            onClick={() => onRemove(index)}
            disabled={items.length === 1}
          >
            Remove
          </button>
        </div>
      ))}
      <button
        type="button"
        className="admin-button admin-button--outline admin-button--small"
        onClick={onAdd}
      >
        Add option
      </button>
    </fieldset>
  );
}

const sections = [
  { id: 'overview', label: 'Overview', icon: 'home-decor' },
  { id: 'products', label: 'Products', icon: 'glasses' },
  { id: 'accounts', label: 'Accounts', icon: 'user' },
];

export default function AdminPage() {
  const [frames, setFrames] = useState([]);
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState(empty);
  const [images, setImages] = useState([]);
  const [model, setModel] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [tab, setTab] = useState('overview');
  const [open, setOpen] = useState(false);
  const [find, setFind] = useState('');
  const { user } = useAuth();

  const load = async () => {
    setLoading(true);
    try {
      const [nextFrames, nextUsers] = await Promise.all([api.frames(), api.users()]);
      setFrames(nextFrames);
      setUsers(nextUsers);
      setError('');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const updateOption = (key, index, field, value) =>
    setForm((current) => ({
      ...current,
      [key]: current[key].map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item,
      ),
    }));

  const startNewProduct = () => {
    setEditing(null);
    setForm(empty());
    setImages([]);
    setModel(null);
    setOpen(true);
    setTab('products');
  };

  const closeEditor = () => {
    setOpen(false);
    setEditing(null);
    setForm(empty());
    setImages([]);
    setModel(null);
  };

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    const formData = new FormData();
    Object.entries(form).forEach(([key, value]) => {
      formData.append(
        key,
        Array.isArray(value) || typeof value === 'object' ? JSON.stringify(value) : value,
      );
    });
    images.forEach((image) => formData.append('images', image));
    if (model) formData.append('model', model);

    try {
      if (editing) await api.updateFrame(editing, formData);
      else await api.createFrame(formData);
      closeEditor();
      await load();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const edit = (frame) => {
    setEditing(frame._id);
    setOpen(true);
    setTab('products');
    setForm({
      name: frame.name,
      type: frame.type || 'Glasses',
      description: frame.description || '',
      price: String(frame.price ?? ''),
      colours: frame.colours?.length ? frame.colours : [{ name: 'Black', hex: '#111827' }],
      lensTints: frame.lensTints?.length
        ? frame.lensTints
        : [{ name: 'Clear', hex: '#DCE6F1' }],
      materials: frame.materials || ['metallic', 'glossy', 'matte', 'glass'],
      modelConfig: frame.modelConfig || { scale: 1 },
    });
    setImages([]);
    setModel(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggle = async (account) => {
    try {
      await api.setUserStatus(account._id, !account.isDisabled);
      await load();
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const deactivate = async (id) => {
    if (!window.confirm('Deactivate this product? It will no longer appear in the customer catalogue.')) {
      return;
    }
    try {
      await api.deleteFrame(id);
      await load();
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const activeProducts = frames.filter((frame) => frame.isActive !== false);
  const disabledAccounts = users.filter((account) => account.isDisabled);
  const frameStyles = new Set(frames.map((frame) => frame.type).filter(Boolean)).size;
  const filteredFrames = frames.filter((frame) =>
    `${frame.name} ${frame.type}`.toLowerCase().includes(find.toLowerCase()),
  );
  const filteredUsers = users.filter((account) =>
    `${account.name} ${account.email} ${account.role}`.toLowerCase().includes(find.toLowerCase()),
  );
  const activeSection = sections.find((section) => section.id === tab);

  return (
    <main className="admin-page">
      <div className="admin-shell">
        <aside className="admin-sidebar" aria-label="Admin navigation">
          <Link className="admin-brand" to="/">
            <span className="admin-brand__mark"><Icon name="glasses" size={23} /></span>
            <span>FRAMEFIT<span className="admin-brand__sub">ADMIN STUDIO</span></span>
          </Link>

          <p className="admin-sidebar__label">WORKSPACE</p>
          <nav className="admin-nav">
            {sections.map((section) => (
              <button
                type="button"
                key={section.id}
                className={`admin-nav__item${tab === section.id ? ' is-active' : ''}`}
                aria-current={tab === section.id ? 'page' : undefined}
                onClick={() => {
                  setTab(section.id);
                  setOpen(false);
                  setFind('');
                }}
              >
                <Icon name={section.icon} size={19} />
                <span>{section.label}</span>
                {section.id === 'products' && <span className="admin-nav__count">{frames.length}</span>}
                {section.id === 'accounts' && <span className="admin-nav__count">{users.length}</span>}
              </button>
            ))}
          </nav>

          <div className="admin-sidebar__bottom">
            <div className="admin-sidebar__status"><span /> Store management is ready</div>
            <Link to="/catalog" className="admin-sidebar__storefront">
              <Icon name="arrowRight" size={17} />
              View storefront
            </Link>
          </div>
        </aside>

        <div className="admin-main">
          <header className="admin-topbar">
            <div className="admin-breadcrumb"><span>FrameFit</span><span>/</span><strong>Admin portal</strong></div>
            <div className="admin-profile">
              <span className="admin-profile__avatar">{user?.name?.slice(0, 1)?.toUpperCase() || 'A'}</span>
              <span className="admin-profile__details">
                <strong>{user?.name || 'Administrator'}</strong>
                <small>{user?.email}</small>
              </span>
            </div>
          </header>

          <div className="admin-content">
            <div className="admin-page-heading">
              <div>
                <p className="admin-eyebrow">STORE MANAGEMENT</p>
                <h1>{tab === 'overview' ? 'Dashboard overview' : open ? (editing ? 'Edit product' : 'Add a product') : activeSection?.label}</h1>
                <p className="admin-page-heading__description">
                  {tab === 'overview'
                    ? 'A clear view of your eyewear catalogue and customer accounts.'
                    : tab === 'products'
                      ? 'Manage product details, availability and customer-facing options.'
                      : 'Review account access and keep your customer list up to date.'}
                </p>
              </div>
              {tab === 'products' && !open && (
                <button type="button" className="admin-button admin-button--primary" onClick={startNewProduct}>
                  <Icon name="plus" size={18} />
                  Add product
                </button>
              )}
            </div>

            {error && (
              <div className="admin-alert" role="alert">
                <span>{error}</span>
                <button type="button" onClick={load}>Try again</button>
              </div>
            )}

            {loading ? (
              <div className="admin-loading" role="status">Loading your store data…</div>
            ) : (
              <>
                {tab === 'overview' && (
                  <>
                    <section className="admin-stats" aria-label="Store summary">
                      <article className="admin-stat">
                        <span className="admin-stat__icon"><Icon name="glasses" size={20} /></span>
                        <span className="admin-stat__label">Available listings</span>
                        <strong>{activeProducts.length}</strong>
                        <small>Visible in the customer catalogue</small>
                      </article>
                      <article className="admin-stat">
                        <span className="admin-stat__icon admin-stat__icon--green"><Icon name="check" size={20} /></span>
                        <span className="admin-stat__label">Frame styles</span>
                        <strong>{frameStyles}</strong>
                        <small>Styles in available listings</small>
                      </article>
                      <article className="admin-stat">
                        <span className="admin-stat__icon admin-stat__icon--blue"><Icon name="user" size={20} /></span>
                        <span className="admin-stat__label">Account records</span>
                        <strong>{users.length}</strong>
                        <small>Registered FrameFit accounts</small>
                      </article>
                      <article className="admin-stat">
                        <span className="admin-stat__icon admin-stat__icon--amber"><Icon name="access" size={20} /></span>
                        <span className="admin-stat__label">Disabled accounts</span>
                        <strong>{disabledAccounts.length}</strong>
                        <small>Accounts with access paused</small>
                      </article>
                    </section>

                    <div className="admin-overview-grid">
                      <section className="admin-panel">
                        <div className="admin-panel__heading">
                          <div><h2>Catalogue snapshot</h2><p>Your current product listings</p></div>
                          <button type="button" className="admin-text-button" onClick={() => setTab('products')}>Manage products <Icon name="arrowRight" size={16} /></button>
                        </div>
                        {frames.length ? (
                          <div className="admin-snapshot-list">
                            {frames.slice(0, 5).map((frame) => (
                              <div className="admin-snapshot-row" key={frame._id}>
                                <span className="admin-product-thumb">
                                  {frame.imageUrls?.[0]
                                    ? <img src={assetUrl(frame.imageUrls[0])} alt="" />
                                    : <Icon name="glasses" size={21} />}
                                </span>
                                <span className="admin-snapshot-row__info">
                                  <strong>{frame.name}</strong><small>{frame.type || 'Eyewear'}</small>
                                </span>
                                <strong className="admin-snapshot-row__price">${Number(frame.price || 0).toFixed(2)}</strong>
                                <span className={`admin-status${frame.isActive === false ? ' is-inactive' : ''}`}>
                                  {frame.isActive === false ? 'Inactive' : 'Active'}
                                </span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="admin-empty">
                            <span className="admin-empty__icon"><Icon name="glasses" size={25} /></span>
                            <strong>Your catalogue is ready for its first product</strong>
                            <p>Add a frame to start building your customer-facing collection.</p>
                            <button type="button" className="admin-button admin-button--outline" onClick={startNewProduct}>Add your first product</button>
                          </div>
                        )}
                      </section>

                      <section className="admin-quick-panel">
                        <span className="admin-quick-panel__icon"><Icon name="cube" size={22} /></span>
                        <p className="admin-eyebrow">QUICK ACTIONS</p>
                        <h2>Keep your store in shape</h2>
                        <p>Update your eyewear collection and manage who can access a FrameFit account.</p>
                        <button type="button" className="admin-quick-action" onClick={startNewProduct}>
                          <span><Icon name="plus" size={17} /> Add a product</span><Icon name="arrowRight" size={17} />
                        </button>
                        <button type="button" className="admin-quick-action" onClick={() => setTab('accounts')}>
                          <span><Icon name="user" size={17} /> Manage accounts</span><Icon name="arrowRight" size={17} />
                        </button>
                      </section>
                    </div>
                  </>
                )}

                {tab === 'products' && open && (
                  <section className="admin-panel admin-editor">
                    <div className="admin-panel__heading">
                      <div>
                        <h2>{editing ? 'Product details' : 'New product details'}</h2>
                        <p>Fields marked with * are required. A 3D model is optional.</p>
                      </div>
                      <button type="button" className="admin-button admin-button--quiet" onClick={closeEditor}>Cancel</button>
                    </div>
                    <form className="admin-product-form" onSubmit={submit}>
                      <div className="admin-form-grid">
                        <label>Product name *<input required maxLength="100" placeholder="e.g. Classic Gold Aviator" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
                        <label>Frame type *<input required placeholder="e.g. Aviator, Round, Wayfarer" value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value })} /></label>
                        <label className="admin-form-grid__wide">Product description *<textarea required rows="4" placeholder="Describe the frame, materials, fit and key features…" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label>
                        <label>Price (USD) *<input type="number" min="0" step="0.01" required value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} /></label>
                        <label>Product photographs<input type="file" accept="image/png,image/jpeg,image/webp" multiple onChange={(event) => setImages([...event.target.files].slice(0, 5))} /><small>Upload up to 5 clear product images.</small></label>
                        {images.length > 0 && <p className="admin-file-note">Selected: {images.map((image) => image.name).join(', ')}</p>}
                        <OptionEditor title="Available frame colours" items={form.colours} onChange={(index, key, value) => updateOption('colours', index, key, value)} onAdd={() => setForm((current) => ({ ...current, colours: [...current.colours, { name: '', hex: '#111827' }] }))} onRemove={(index) => setForm((current) => ({ ...current, colours: current.colours.filter((_, itemIndex) => itemIndex !== index) }))} />
                        <OptionEditor title="Available lens options" items={form.lensTints} onChange={(index, key, value) => updateOption('lensTints', index, key, value)} onAdd={() => setForm((current) => ({ ...current, lensTints: [...current.lensTints, { name: '', hex: '#DCE6F1' }] }))} onRemove={(index) => setForm((current) => ({ ...current, lensTints: current.lensTints.filter((_, itemIndex) => itemIndex !== index) }))} />
                        <label className="admin-form-grid__wide">Optional 3D model (GLB)<input type="file" accept=".glb,model/gltf-binary" onChange={(event) => setModel(event.target.files[0] || null)} /><small>Only needed to enable 3D virtual try-on for this product.</small></label>
                        {model && <p className="admin-file-note">Selected model: {model.name}</p>}
                      </div>
                      <div className="admin-form-actions">
                        <button className="admin-button admin-button--primary" disabled={busy}>
                          {busy ? 'Saving…' : editing ? 'Save product changes' : 'Add product to catalogue'}
                        </button>
                        <button type="button" className="admin-button admin-button--outline" onClick={closeEditor}>Cancel</button>
                      </div>
                    </form>
                  </section>
                )}

                {tab === 'products' && !open && (
                  <section className="admin-panel">
                    <div className="admin-panel__heading admin-panel__heading--list">
                      <div><h2>All products <span className="admin-heading-count">{frames.length}</span></h2><p>Search and update your catalogue listings.</p></div>
                      <label className="admin-search"><Icon name="search" size={18} /><input aria-label="Search products" placeholder="Search products" value={find} onChange={(event) => setFind(event.target.value)} /></label>
                    </div>
                    {filteredFrames.length ? (
                      <div className="admin-product-list">
                        {filteredFrames.map((frame) => (
                          <div className="admin-product-row" key={frame._id}>
                            <span className="admin-product-thumb">
                              {frame.imageUrls?.[0] ? <img src={assetUrl(frame.imageUrls[0])} alt="" /> : <Icon name="glasses" size={21} />}
                            </span>
                            <span className="admin-product-row__info"><strong>{frame.name}</strong><small>{frame.type || 'Eyewear'} · {frame.colours?.length || 0} colour options</small></span>
                            <strong className="admin-product-row__price">${Number(frame.price || 0).toFixed(2)}</strong>
                            <span className={`admin-status${frame.isActive === false ? ' is-inactive' : ''}`}>{frame.isActive === false ? 'Inactive' : 'Active'}</span>
                            <span className="admin-row-actions">
                              <button type="button" className="admin-button admin-button--outline admin-button--small" onClick={() => edit(frame)}>Edit</button>
                              {frame.isActive !== false && <button type="button" className="admin-button admin-button--quiet admin-button--small" onClick={() => deactivate(frame._id)}>Deactivate</button>}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="admin-empty">
                        <span className="admin-empty__icon"><Icon name="search" size={23} /></span>
                        <strong>{frames.length ? 'No matching products' : 'No products in your catalogue yet'}</strong>
                        <p>{frames.length ? 'Try another product name or frame type.' : 'Add your first product to get started.'}</p>
                        {!frames.length && <button type="button" className="admin-button admin-button--primary" onClick={startNewProduct}><Icon name="plus" size={17} /> Add product</button>}
                      </div>
                    )}
                  </section>
                )}

                {tab === 'accounts' && (
                  <section className="admin-panel">
                    <div className="admin-panel__heading admin-panel__heading--list">
                      <div><h2>Account access <span className="admin-heading-count">{users.length}</span></h2><p>Enable or disable account access when needed.</p></div>
                      <label className="admin-search"><Icon name="search" size={18} /><input aria-label="Search accounts" placeholder="Search accounts" value={find} onChange={(event) => setFind(event.target.value)} /></label>
                    </div>
                    {filteredUsers.length ? (
                      <div className="admin-account-list">
                        {filteredUsers.map((account) => (
                          <div className="admin-account-row" key={account._id}>
                            <span className="admin-account-avatar">{account.name?.slice(0, 1)?.toUpperCase() || '?'}</span>
                            <span className="admin-account-row__info"><strong>{account.name}</strong><small>{account.email}</small></span>
                            <span className="admin-role">{account.role || 'Account'}</span>
                            <span className={`admin-status${account.isDisabled ? ' is-inactive' : ''}`}>{account.isDisabled ? 'Disabled' : 'Active'}</span>
                            {account._id !== user?._id ? (
                              <button type="button" className="admin-button admin-button--outline admin-button--small" onClick={() => toggle(account)}>{account.isDisabled ? 'Enable' : 'Disable'}</button>
                            ) : <span className="admin-current-account">You</span>}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="admin-empty"><strong>No matching accounts</strong><p>Try searching by name, email or role.</p></div>
                    )}
                  </section>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
