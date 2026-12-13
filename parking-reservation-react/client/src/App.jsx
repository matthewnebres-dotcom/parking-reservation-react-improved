import { useEffect, useMemo, useState } from 'react';
import { Routes, Route, Navigate, Link, useNavigate, useLocation } from 'react-router-dom';
import { api } from './api';
import { useAuth } from './store';

const money = (value) => Number(value || 0).toLocaleString();
const dateInput = (offsetHours = 1) => {
  const d = new Date(Date.now() + offsetHours * 60 * 60 * 1000);
  d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15, 0, 0);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
const inputClass = 'form-control';
const buttonClass = 'btn btn-primary';
function Notice({ message, error = false }) {
  if (!message) return null;
  return <div className={`notice ${error ? 'notice-error' : 'notice-success'}`} role="status">{message}</div>;
}
function Field({ label, className = '', ...props }) {
  return <label className={`field ${className}`}><span>{label}</span><input className={inputClass} {...props} /></label>;
}
function SelectField({ label, children, className = '', ...props }) {
  return <label className={`field ${className}`}><span>{label}</span><select className={inputClass} {...props}>{children}</select></label>;
}
function Empty({ title, detail }) {
  return <div className="empty-state"><div className="empty-icon">⌁</div><b>{title}</b><p>{detail}</p></div>;
}
function Status({ value }) {
  const label = value === 'confirmed' ? 'Confirmed' : value === 'cancelled' ? 'Cancelled' : value === 'completed' ? 'Completed' : value;
  return <span className={`status status-${value}`}>{label}</span>;
}
function PageTitle({ eyebrow, title, description, action }) {
  return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1>{description && <p>{description}</p>}</div>{action}</div>;
}
function Shell({ children }) {
  const user = useAuth(s => s.user);
  const clear = useAuth(s => s.clear);
  const nav = useNavigate();
  const loc = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  async function logout() {
    try { await api.post('/logout'); } finally { clear(); nav('/login'); }
  }
  const links = user?.role === 'admin'
    ? [{ to: '/admin', icon: '▦', label: 'Overview' }]
    : [{ to: '/customer', icon: '⌂', label: 'Find parking' }, { to: '/reservations', icon: '▤', label: 'My reservations' }, { to: '/profile', icon: '◎', label: 'My profile' }];
  return <div className="app-shell">
    <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
      <Link to={user?.role === 'admin' ? '/admin' : '/customer'} className="brand"><span className="brand-mark">P</span><span>Park<span className="brand-light">Ease</span><small>PARKING RESERVATION</small></span></Link>
      <div className="side-label">WORKSPACE</div>
      <nav className="side-nav">{links.map(item => <Link key={item.to} to={item.to} onClick={() => setMenuOpen(false)} className={loc.pathname === item.to ? 'active' : ''}><span className="nav-icon">{item.icon}</span>{item.label}</Link>)}</nav>
      <div className="sidebar-bottom"><div className="help-card"><span className="help-icon">?</span><b>Need assistance?</b><p>Contact the parking administrator for help with your reservation.</p></div><button className="logout-link" onClick={logout}><span>↪</span> Sign out</button></div>
    </aside>
    <div className="main-area">
      <header className="topbar"><button className="mobile-menu" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle menu">☰</button><div className="breadcrumb">Workspace <span>/</span> {user?.role === 'admin' ? 'Administration' : links.find(x => x.to === loc.pathname)?.label || 'Account'}</div><div className="top-user"><div className="avatar">{(user?.full_name || 'U').slice(0,1).toUpperCase()}</div><div><b>{user?.full_name}</b><small>{user?.role === 'admin' ? 'Administrator' : 'Customer'}</small></div></div></header>
      <main className="content">{children}</main>
      <footer className="footer">ParkEase <span>·</span> Parking Reservation System</footer>
    </div>
    {menuOpen && <button className="mobile-backdrop" onClick={() => setMenuOpen(false)} aria-label="Close menu" />}
  </div>;
}
function AuthPage({ register = false }) {
  const nav = useNavigate();
  const setUser = useAuth(s => s.setUser);
  const [form, setForm] = useState({ full_name: '', email: '', contact_no: '', username: '', password: '' });
  const [message, setMessage] = useState('');
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  function change(e) { setForm({ ...form, [e.target.name]: e.target.value }); }
  async function submit(e) {
    e.preventDefault(); setMessage(''); setBusy(true);
    try {
      const { data } = await api.post(register ? '/register' : '/login', form);
      setUser(data.user); nav(data.user.role === 'admin' ? '/admin' : '/customer');
    } catch (e) { setMessage(e.response?.data?.message || 'Unable to connect to the server. Check that the API is running.'); setError(true); }
    finally { setBusy(false); }
  }
  return <div className="auth-page">
    <div className="auth-showcase"><Link to="/login" className="brand brand-white"><span className="brand-mark">P</span><span>Park<span className="brand-light">Ease</span><small>PARKING RESERVATION</small></span></Link><div className="showcase-copy"><div className="eyebrow light">SMARTER PARKING STARTS HERE</div><h1>Your space.<br/><em>Your schedule.</em></h1><p>Find a convenient parking space, reserve ahead, and make every arrival easier.</p><div className="showcase-stat"><span className="stat-symbol">✓</span><span><b>Simple reservations</b><small>Search, select, and confirm in a few steps.</small></span></div></div><div className="showcase-foot">A simpler way to plan your parking.</div></div>
    <div className="auth-panel"><form className="auth-form" onSubmit={submit}><div className="auth-mobile-brand"><span className="brand-mark">P</span> ParkEase</div><div className="eyebrow">{register ? 'GET STARTED' : 'WELCOME BACK'}</div><h2>{register ? 'Create your account' : 'Sign in to ParkEase'}</h2><p className="auth-subtitle">{register ? 'Enter your details to start reserving parking.' : 'Enter your account details to continue.'}</p>
      {register && <><Field label="Full name" name="full_name" autoComplete="name" value={form.full_name} onChange={change} required placeholder="Your full name"/><Field label="Email address" type="email" name="email" autoComplete="email" value={form.email} onChange={change} required placeholder="you@example.com"/><Field label="Contact number" name="contact_no" autoComplete="tel" value={form.contact_no} onChange={change} required placeholder="09XX XXX XXXX"/></>}
      <Field label="Username" name="username" autoComplete="username" value={form.username} onChange={change} required placeholder="Enter your username"/>
      <Field label="Password" type="password" name="password" autoComplete={register ? 'new-password' : 'current-password'} value={form.password} onChange={change} minLength="8" required placeholder="At least 8 characters"/>
      <Notice message={message} error={error}/><button className={`${buttonClass} btn-wide`} disabled={busy}>{busy ? 'Please wait…' : register ? 'Create account →' : 'Sign in →'}</button>
      <div className="auth-switch">{register ? 'Already have an account?' : "Don't have an account?"} <Link to={register ? '/login' : '/register'}>{register ? 'Sign in' : 'Create an account'}</Link></div>
    </form><div className="auth-copyright">© {new Date().getFullYear()} ParkEase · Parking Reservation System</div></div>
  </div>;
}
function Protected({ children, role }) {
  const user = useAuth(s => s.user);
  if (!user) return <Navigate to="/login" replace/>;
  if (role && user.role !== role) return <Navigate to={user.role === 'admin' ? '/admin' : '/customer'} replace/>;
  return children;
}
function Customer() {
  const [locations, setLocations] = useState([]);
  const [spaces, setSpaces] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [form, setForm] = useState({ location_id: '', start_at: dateInput(1), end_at: dateInput(3), vehicle_type: 'motorcycle', plate_number: '' });
  const [selected, setSelected] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [booking, setBooking] = useState(false);
  useEffect(() => {
    api.get('/locations').then(r => { setLocations(r.data); if (r.data[0]) setForm(f => ({ ...f, location_id: String(r.data[0].location_id) })); })
      .catch(e => { setMessage(e.response?.data?.message || 'Could not load parking locations.'); setError(true); });
    api.get('/reservations').then(r => setReservations(r.data)).catch(() => {});
  }, []);
  const activeReservations = reservations.filter(r => r.status === 'confirmed').length;
  const availableCount = spaces.filter(s => s.is_available).length;
  function update(e) { setForm({ ...form, [e.target.name]: e.target.value }); setSelected(null); }
  async function search(e) {
    e?.preventDefault?.(); setLoading(true); setMessage(''); setError(false); setSelected(null);
    if (!form.location_id || !form.start_at || !form.end_at || new Date(form.start_at) >= new Date(form.end_at)) {
      setMessage('Choose a location and a valid start and end time.'); setError(true); setLoading(false); return;
    }
    if (new Date(form.start_at) <= new Date()) { setMessage('Choose a start time in the future.'); setError(true); setLoading(false); return; }
    try {
      const r = await api.get('/spaces', { params: { location_id: form.location_id, start_at: form.start_at, end_at: form.end_at, vehicle_type: form.vehicle_type } });
      setSpaces(r.data); setSearched(true);
    } catch (e) { setMessage(e.response?.data?.message || 'Search failed.'); setError(true); }
    finally { setLoading(false); }
  }
  async function reserve() {
    if (!selected || !form.plate_number.trim()) { setMessage('Enter your vehicle plate number.'); setError(true); return; }
    setBooking(true); setMessage('');
    try {
      const r = await api.post('/reservations', { ...form, space_id: selected.space_id });
      setMessage(`Reservation confirmed! Your reference number is ${r.data.reference_code}.`);
      setError(false); setSelected(null); setForm(f => ({ ...f, plate_number: '' }));
      await Promise.all([search(), api.get('/reservations').then(x => setReservations(x.data))]);
    } catch (e) { setMessage(e.response?.data?.message || 'Reservation failed.'); setError(true); }
    finally { setBooking(false); }
  }
  const selectedLocation = locations.find(l => String(l.location_id) === String(form.location_id));
  return <Shell>
    <PageTitle eyebrow="CUSTOMER WORKSPACE" title="Find your parking space" description="Choose a location and schedule to see which spaces are available."/>
    <div className="welcome-banner"><div><div className="eyebrow light">PARK WITH CONFIDENCE</div><h2>A better parking experience<br/>starts before you arrive.</h2><p>Reserve your spot in advance and save time on your visit.</p></div><div className="banner-art"><div className="art-circle">P</div><div className="art-car">▰</div></div></div>
    <div className="stats-grid customer-stats"><div className="stat-card"><span className="stat-icon blue">▦</span><div><small>Spaces found</small><b>{searched ? spaces.length : '—'}</b><span>{searched ? 'For your selected schedule' : 'Search to view spaces'}</span></div></div><div className="stat-card"><span className="stat-icon green">✓</span><div><small>Available now in results</small><b>{searched ? availableCount : '—'}</b><span>Based on your search</span></div></div><div className="stat-card"><span className="stat-icon violet">▤</span><div><small>My active reservations</small><b>{activeReservations}</b><span>Confirmed bookings</span></div></div></div>
    <section className="panel search-panel"><div className="section-heading"><div><div className="eyebrow">SEARCH PARKING</div><h2>Where would you like to park?</h2></div><span className="step-chip">01 / SEARCH</span></div>
      <form className="search-grid" onSubmit={search}>
        <SelectField label="Parking location" name="location_id" value={form.location_id} onChange={update} required><option value="">Select location</option>{locations.map(l => <option key={l.location_id} value={l.location_id}>{l.location_name} — {l.address}</option>)}</SelectField>
        <SelectField label="Vehicle type" name="vehicle_type" value={form.vehicle_type} onChange={update}><option value="motorcycle">Motorcycle</option><option value="car">Car</option></SelectField>
        <Field label="Start date & time" type="datetime-local" name="start_at" value={form.start_at} onChange={update} required/>
        <Field label="End date & time" type="datetime-local" name="end_at" value={form.end_at} onChange={update} required/>
        <div className="search-action"><button className={buttonClass} disabled={loading}>{loading ? 'Searching…' : '⌕  Find available spaces'}</button></div>
      </form>
    </section>
    <Notice message={message} error={error}/>
    <section className="results-section"><div className="section-heading"><div><div className="eyebrow">PARKING AVAILABILITY</div><h2>{searched ? 'Choose your parking space' : 'Available parking spaces'}</h2><p>{searched ? `${selectedLocation?.location_name || 'Selected location'} · ${spaces.length} matching spaces` : 'Your matching spaces will appear here after searching.'}</p></div>{searched && <div className="legend"><span><i className="dot dot-free"/>Available</span><span><i className="dot dot-busy"/>Reserved</span></div>}</div>
      {!searched ? <Empty title="Ready when you are" detail="Select your parking location and schedule above, then search for available spaces."/> :
        spaces.length === 0 ? <Empty title="No matching spaces found" detail="Try another time, location, or vehicle type."/> :
        <div className="spaces-grid">{spaces.map(s => <button type="button" key={s.space_id} disabled={!s.is_available} onClick={() => setSelected(s)} className={`space-card ${s.is_available ? 'space-available' : 'space-busy'} ${selected?.space_id === s.space_id ? 'space-selected' : ''}`}><div className="space-top"><span className="space-icon">P</span><span className={`space-state ${s.is_available ? 'free' : 'busy'}`}>{s.is_available ? 'Available' : 'Reserved'}</span></div><strong>{s.slot_code}</strong><small>{s.vehicle_type === 'any' ? 'All vehicle types' : `${s.vehicle_type} parking`}</small><div className="space-bottom"><span>{s.is_available ? 'Select this space' : 'Not available'}</span><b>{s.is_available ? '→' : '—'}</b></div></button>)}</div>}
    </section>
    {selected && <section className="panel booking-panel"><div className="section-heading"><div><div className="eyebrow">STEP 02 / CONFIRM</div><h2>Complete your reservation</h2><p>Review your selection and enter your vehicle details.</p></div><button className="icon-button" onClick={() => setSelected(null)} aria-label="Close">×</button></div><div className="booking-summary"><div className="summary-slot"><span className="space-icon">P</span><div><small>Selected parking space</small><b>{selected.slot_code}</b><span>{selectedLocation?.location_name}</span></div></div><div><small>Vehicle type</small><b className="capitalize">{form.vehicle_type}</b></div><div><small>Schedule</small><b>{new Date(form.start_at).toLocaleString()}</b><span>Until {new Date(form.end_at).toLocaleString()}</span></div></div><div className="booking-form"><Field label="Vehicle plate number" value={form.plate_number} onChange={e => setForm({ ...form, plate_number: e.target.value.toUpperCase() })} placeholder="e.g. ABC 1234" required/><button className={buttonClass} onClick={reserve} disabled={booking}>{booking ? 'Confirming…' : 'Confirm reservation →'}</button></div></section>}
  </Shell>;
}
function Reservations() {
  const [rows, setRows] = useState([]), [msg, setMsg] = useState(''), [error, setError] = useState(false), [loading, setLoading] = useState(true);
  async function load() { setLoading(true); try { const r = await api.get('/reservations'); setRows(r.data); } catch (e) { setMsg(e.response?.data?.message || 'Unable to load reservations.'); setError(true); } finally { setLoading(false); } }
  useEffect(() => { load(); }, []);
  async function cancel(id) {
    if (!window.confirm('Are you sure you want to cancel this reservation?')) return;
    try { await api.patch(`/reservations/${id}/cancel`); setMsg('Reservation cancelled successfully.'); setError(false); load(); }
    catch (e) { setMsg(e.response?.data?.message || 'Unable to cancel reservation.'); setError(true); }
  }
  const active = rows.filter(r => r.status === 'confirmed').length;
  return <Shell><PageTitle eyebrow="YOUR BOOKINGS" title="My reservations" description="View your parking bookings and manage upcoming visits."/><div className="stats-grid compact-stats"><div className="stat-card"><span className="stat-icon blue">▤</span><div><small>Total reservations</small><b>{rows.length}</b></div></div><div className="stat-card"><span className="stat-icon green">✓</span><div><small>Confirmed</small><b>{active}</b></div></div><div className="stat-card"><span className="stat-icon gray">↶</span><div><small>Past / cancelled</small><b>{rows.length - active}</b></div></div></div><Notice message={msg} error={error}/><section className="panel table-panel"><div className="section-heading"><div><h2>Reservation history</h2><p>Your recent and previous parking reservations.</p></div><button className="btn btn-secondary" onClick={load}>↻ Refresh</button></div>{loading ? <div className="loading-line">Loading reservations…</div> : rows.length === 0 ? <Empty title="No reservations yet" detail="Your confirmed parking reservations will appear here."/> : <div className="reservation-list">{rows.map(r => <article className="reservation-item" key={r.reservation_id}><div className="reservation-mark">P</div><div className="reservation-main"><div className="reservation-title"><b>{r.slot_code}</b><Status value={r.status}/></div><span>{r.location_name} · {r.address}</span><small>Reference: {r.reference_code}</small><small>{new Date(r.start_at.replace(' ', 'T')).toLocaleString()} – {new Date(r.end_at.replace(' ', 'T')).toLocaleString()}</small><small className="capitalize">{r.vehicle_type} · Plate {r.plate_number}</small></div>{r.status === 'confirmed' && new Date(r.start_at.replace(' ', 'T')) > new Date() && <button className="btn btn-danger-outline" onClick={() => cancel(r.reservation_id)}>Cancel booking</button>}</article>)}</div>}</section></Shell>;
}
function Profile() {
  const [p, setP] = useState({ full_name: '', email: '', contact_no: '', username: '' });
  const [msg, setMsg] = useState(''), [error, setError] = useState(false), [loading, setLoading] = useState(true);
  useEffect(() => { api.get('/profile').then(r => setP(r.data)).catch(e => { setMsg(e.response?.data?.message || 'Unable to load profile.'); setError(true); }).finally(() => setLoading(false)); }, []);
  async function save(e) { e.preventDefault(); setMsg(''); try { const r = await api.put('/profile', p); setMsg(r.data.message); setError(false); } catch (e) { setMsg(e.response?.data?.message || 'Update failed.'); setError(true); } }
  return <Shell><PageTitle eyebrow="ACCOUNT SETTINGS" title="My profile" description="Keep your contact information up to date."/><div className="profile-layout"><div className="profile-intro"><div className="profile-avatar">{(p.full_name || 'U').slice(0,1).toUpperCase()}</div><h2>{p.full_name || 'Your account'}</h2><p>Customer account</p><div className="profile-tip"><b>Profile information</b><p>Your contact details help the parking administrator identify your account when needed.</p></div></div><form onSubmit={save} className="panel profile-form"><div className="section-heading"><div><h2>Personal information</h2><p>Update the details associated with your account.</p></div></div>{loading ? <div className="loading-line">Loading profile…</div> : <><Field label="Full name" value={p.full_name || ''} onChange={e => setP({ ...p, full_name: e.target.value })} required/><Field label="Email address" type="email" value={p.email || ''} onChange={e => setP({ ...p, email: e.target.value })} required/><Field label="Contact number" value={p.contact_no || ''} onChange={e => setP({ ...p, contact_no: e.target.value })} required/><Field label="Username" value={p.username || ''} disabled/><Notice message={msg} error={error}/><div className="form-actions"><button className={buttonClass}>Save changes</button></div></>}</form></div></Shell>;
}
function Admin() {
  const [summary, setSummary] = useState({}), [locations, setLocations] = useState([]), [spaces, setSpaces] = useState([]), [reservations, setReservations] = useState([]), [users, setUsers] = useState([]);
  const [msg, setMsg] = useState(''), [error, setError] = useState(false), [loading, setLoading] = useState(true), [tab, setTab] = useState('overview');
  const [loc, setLoc] = useState({ location_name: '', address: '', description: '' });
  const [slot, setSlot] = useState({ location_id: '', slot_code: '', vehicle_type: 'any' });
  async function load() {
    setLoading(true);
    try {
      const [a,b,c,d,e] = await Promise.all([api.get('/admin/summary'), api.get('/admin/locations'), api.get('/admin/spaces'), api.get('/admin/reservations'), api.get('/admin/users')]);
      setSummary(a.data); setLocations(b.data); setSpaces(c.data); setReservations(d.data); setUsers(e.data);
      if (b.data[0]) setSlot(s => ({ ...s, location_id: String(s.location_id || b.data[0].location_id) }));
      setError(false);
    } catch (e) { setMsg(e.response?.data?.message || 'Admin data could not load.'); setError(true); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);
  async function action(fn, success) {
    setMsg(''); try { const r = await fn(); setMsg(success || r.data.message || 'Changes saved.'); setError(false); await load(); }
    catch (e) { setMsg(e.response?.data?.message || 'Action failed.'); setError(true); }
  }
  const tabs = [{ id: 'overview', label: 'Overview' }, { id: 'locations', label: 'Locations & spaces' }, { id: 'reservations', label: 'Reservations' }, { id: 'customers', label: 'Customers' }];
  const confirmed = reservations.filter(r => r.status === 'confirmed').length;
  const availableSpaces = spaces.filter(s => s.space_status === 'active').length;
  return <Shell><PageTitle eyebrow="ADMINISTRATION" title="Admin dashboard" description="Monitor parking operations and manage the reservation system." action={<button className="btn btn-secondary" onClick={load}>↻ Refresh data</button>}/><Notice message={msg} error={error}/><div className="admin-stats"><div className="admin-stat"><span className="stat-icon blue">♙</span><div><small>Registered customers</small><b>{summary.customers ?? 0}</b><span>Customer accounts</span></div></div><div className="admin-stat"><span className="stat-icon green">P</span><div><small>Active parking spaces</small><b>{summary.spaces ?? 0}</b><span>{spaces.length - availableSpaces} inactive / maintenance</span></div></div><div className="admin-stat"><span className="stat-icon violet">▤</span><div><small>Confirmed reservations</small><b>{summary.reservations ?? 0}</b><span>{confirmed} currently confirmed</span></div></div><div className="admin-stat"><span className="stat-icon orange">⌖</span><div><small>Parking locations</small><b>{locations.length}</b><span>Managed locations</span></div></div></div>
    <div className="admin-tabs">{tabs.map(t => <button key={t.id} className={tab === t.id ? 'tab-active' : ''} onClick={() => setTab(t.id)}>{t.label}</button>)}</div>
    {loading ? <div className="panel loading-line">Loading administration data…</div> : <>
      {tab === 'overview' && (
        <div className="admin-overview-grid">
          <section className="panel">
            <div className="section-heading">
              <div><h2>Recent reservations</h2><p>Latest activity across all locations.</p></div>
              <button className="text-link" onClick={() => setTab('reservations')}>View all →</button>
            </div>
            {reservations.length > 0 ? reservations.slice(0, 5).map(r => (
              <div className="mini-row" key={r.reservation_id}>
                <div className="mini-avatar">{(r.full_name || 'C').slice(0, 1)}</div>
                <div className="mini-main"><b>{r.full_name}</b><span>{r.slot_code} · {r.location_name}</span></div>
                <Status value={r.status}/>
              </div>
            )) : <Empty title="No reservations yet" detail="Customer bookings will appear here."/>}
          </section>
          <section className="panel">
            <div className="section-heading"><div><h2>Parking space status</h2><p>Current operational status.</p></div></div>
            <div className="space-status-list">
              <div><span><i className="dot dot-free"/>Active</span><b>{spaces.filter(s => s.space_status === 'active').length}</b></div>
              <div><span><i className="dot dot-warn"/>Maintenance</span><b>{spaces.filter(s => s.space_status === 'maintenance').length}</b></div>
              <div><span><i className="dot dot-muted"/>Disabled</span><b>{spaces.filter(s => s.space_status === 'disabled').length}</b></div>
            </div>
            <button className="btn btn-secondary btn-wide mt-4" onClick={() => setTab('locations')}>Manage parking spaces</button>
          </section>
        </div>
      )}
      {tab === 'locations' && <div className="admin-overview-grid"><section className="panel"><div className="section-heading"><div><h2>Add parking location</h2><p>Create a place where customers can reserve parking.</p></div></div><form className="stack-form" onSubmit={e => { e.preventDefault(); action(() => api.post('/admin/locations', loc), 'Parking location added.'); setLoc({ location_name: '', address: '', description: '' }); }}><Field label="Location name" value={loc.location_name} onChange={e => setLoc({ ...loc, location_name: e.target.value })} required placeholder="e.g. Main Parking Area"/><Field label="Address" value={loc.address} onChange={e => setLoc({ ...loc, address: e.target.value })} required placeholder="Street or campus address"/><label className="field"><span>Description (optional)</span><textarea className={inputClass} rows="3" value={loc.description} onChange={e => setLoc({ ...loc, description: e.target.value })}/></label><button className={buttonClass}>+ Add location</button></form><div className="sub-list"><h3>Existing locations</h3>{locations.map(l => <div className="list-row" key={l.location_id}><div><b>{l.location_name}</b><small>{l.address}</small></div><Status value={l.is_active ? 'active' : 'disabled'}/></div>)}</div></section><section className="panel"><div className="section-heading"><div><h2>Add parking space</h2><p>Assign a unique code and vehicle type.</p></div></div><form className="stack-form" onSubmit={e => { e.preventDefault(); action(() => api.post('/admin/spaces', slot), 'Parking space added.'); setSlot(s => ({ ...s, slot_code: '' })); }}><SelectField label="Location" value={slot.location_id} onChange={e => setSlot({ ...slot, location_id: e.target.value })} required><option value="">Choose a location</option>{locations.map(l => <option key={l.location_id} value={l.location_id}>{l.location_name}</option>)}</SelectField><Field label="Parking slot code" value={slot.slot_code} onChange={e => setSlot({ ...slot, slot_code: e.target.value.toUpperCase() })} required placeholder="e.g. A-01"/><SelectField label="Vehicle type" value={slot.vehicle_type} onChange={e => setSlot({ ...slot, vehicle_type: e.target.value })}><option value="any">Any vehicle</option><option value="motorcycle">Motorcycle</option><option value="car">Car</option></SelectField><button className={buttonClass}>+ Add parking space</button></form><div className="sub-list"><h3>Parking spaces</h3>{spaces.map(s => <div className="list-row" key={s.space_id}><div><b>{s.slot_code} <small className="inline-muted">· {s.location_name}</small></b><small className="capitalize">{s.vehicle_type}</small></div><select className="compact-select" value={s.space_status} onChange={e => action(() => api.patch(`/admin/spaces/${s.space_id}`, { space_status: e.target.value }), 'Parking space status updated.')}><option value="active">Active</option><option value="maintenance">Maintenance</option><option value="disabled">Disabled</option></select></div>)}</div></section></div>}
      {tab === 'reservations' && <section className="panel"><div className="section-heading"><div><h2>All reservations</h2><p>Review and update customer reservation records.</p></div></div>{reservations.length === 0 ? <Empty title="No reservations found" detail="Reservations will appear when customers make bookings."/> : <div className="admin-table-wrap"><table className="data-table"><thead><tr><th>Reference</th><th>Customer</th><th>Location / Slot</th><th>Schedule</th><th>Status</th></tr></thead><tbody>{reservations.map(r => <tr key={r.reservation_id}><td><b>{r.reference_code}</b></td><td>{r.full_name}</td><td>{r.location_name}<small>{r.slot_code}</small></td><td>{new Date(r.start_at.replace(' ', 'T')).toLocaleString()}<small>Until {new Date(r.end_at.replace(' ', 'T')).toLocaleString()}</small></td><td><select className="compact-select" value={r.status} onChange={e => action(() => api.patch(`/admin/reservations/${r.reservation_id}`, { status: e.target.value }), 'Reservation status updated.')}><option value={r.status}>{r.status[0].toUpperCase() + r.status.slice(1)}</option>{r.status === 'confirmed' && <><option value="cancelled">Cancelled</option><option value="completed">Completed</option></>}</select></td></tr>)}</tbody></table></div>}</section>}
      {tab === 'customers' && <section className="panel"><div className="section-heading"><div><h2>Customer accounts</h2><p>View customer details and control account access.</p></div></div>{users.length === 0 ? <Empty title="No customer accounts" detail="Registered customer accounts will appear here."/> : <div className="admin-table-wrap"><table className="data-table"><thead><tr><th>Customer</th><th>Email</th><th>Contact</th><th>Username</th><th>Access</th></tr></thead><tbody>{users.map(u => <tr key={u.user_id}><td><b>{u.full_name}</b></td><td>{u.email}</td><td>{u.contact_no}</td><td>{u.username}</td><td><button className={`access-button ${u.is_active ? 'access-on' : 'access-off'}`} onClick={() => action(() => api.patch(`/admin/users/${u.user_id}`, { is_active: !u.is_active }), 'Customer account updated.')}>{u.is_active ? 'Enabled' : 'Disabled'}</button></td></tr>)}</tbody></table></div>}</section>}
    </>}
  </Shell>;
}
export default function App() {
  const setUser = useAuth(s => s.setUser);
  const [checking, setChecking] = useState(true);
  useEffect(() => { api.get('/session').then(r => setUser(r.data.user)).catch(() => setUser(null)).finally(() => setChecking(false)); }, []);
  if (checking) return <div className="app-loading"><span className="brand-mark">P</span><b>Loading ParkEase…</b></div>;
  return <Routes>
    <Route path="/login" element={<AuthPage/>}/>
    <Route path="/register" element={<AuthPage register/>}/>
    <Route path="/customer" element={<Protected role="customer"><Customer/></Protected>}/>
    <Route path="/reservations" element={<Protected role="customer"><Reservations/></Protected>}/>
    <Route path="/profile" element={<Protected role="customer"><Profile/></Protected>}/>
    <Route path="/admin" element={<Protected role="admin"><Admin/></Protected>}/>
    <Route path="/" element={<Navigate to="/login" replace/>}/>
    <Route path="*" element={<Navigate to="/" replace/>}/>
  </Routes>;
}
