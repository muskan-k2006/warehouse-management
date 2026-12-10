import { BrowserRouter, Navigate, Route, Routes, NavLink, useNavigate } from 'react-router-dom';
import { useEffect, useState, createContext, useContext, useRef } from 'react';
import axios from 'axios';
import {
  FaBoxOpen, FaChartPie, FaClipboardList, FaIndustry, FaSignOutAlt, FaBarcode,
  FaArrowDown, FaArrowUp, FaTags, FaBell, FaBars, FaUsers, FaPlus
} from 'react-icons/fa';
import { BrowserMultiFormatReader } from '@zxing/library';
import JsBarcode from 'jsbarcode';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell
} from 'recharts';
import './App.css';
import 'bootstrap/dist/css/bootstrap.min.css';

const API = axios.create({ baseURL: 'http://localhost:5000/api' });
API.interceptors.request.use((config) => {
  const token = localStorage.getItem('waretrack_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

const AuthContext = createContext(null);
function AuthProvider({ children }) {
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('waretrack_user') || 'null'));
  const login = async (email, password) => {
    const { data } = await API.post('/auth/login', { email, password });
    localStorage.setItem('waretrack_token', data.token);
    localStorage.setItem('waretrack_user', JSON.stringify(data.user));
    setUser(data.user);
  };
  const logout = () => {
    localStorage.removeItem('waretrack_token');
    localStorage.removeItem('waretrack_user');
    setUser(null);
  };
  return <AuthContext.Provider value={{ user, login, logout }}>{children}</AuthContext.Provider>;
}
const useAuth = () => useContext(AuthContext);

function Login() {
  const { login, user } = useAuth();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  if (user) return <Navigate to="/" replace />;
  const submit = async (event) => {
    event.preventDefault();
    setError(''); setLoading(true);
    try { await login(form.email, form.password); }
    catch (err) { setError(err.response?.data?.message || 'Unable to login'); }
    finally { setLoading(false); }
  };
  return <div className="login-page">
    <div className="login-card card">
      <div className="login-brand"><div className="brand-mark"><FaIndustry /></div><div><b>WARETRACK</b><span>WAREHOUSE SYSTEM</span></div></div>
      <h2>Welcome back</h2><p className="text-muted">Sign in to manage warehouse operations</p>
      {error && <div className="alert alert-danger py-2">{error}</div>}
      <form onSubmit={submit}>
        <label className="form-label">Email address</label>
        <input className="form-control mb-3" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="admin@waretrack.com" />
        <label className="form-label">Password</label>
        <input className="form-control mb-4" type="password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Enter your password" />
        <button className="btn btn-primary w-100" disabled={loading}>{loading ? 'Signing in...' : 'Sign in'}</button>
      </form>
      <div className="demo-accounts mt-4"><small><b>Admin:</b> admin@waretrack.com / admin123</small><small><b>Staff:</b> staff@waretrack.com / staff123</small></div>
    </div>
  </div>;
}

function Layout() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  if (!user) return <Navigate to="/login" replace />;
  const nav = [
    ['/','Dashboard',FaChartPie], ['/products','Products',FaBoxOpen], ['/scanner','Barcode Scanner',FaBarcode],
    ['/stock-in','Stock Inward',FaArrowDown], ['/stock-out','Stock Outward',FaArrowUp],
    ['/transactions','Transactions',FaClipboardList], ['/categories','Categories',FaTags],
    ['/reports','Reports',FaChartPie]
  ];
  return <div className="app-shell">
    <aside className={`sidebar ${open ? 'open' : ''}`}>
      <div className="side-brand"><div className="brand-mark"><FaIndustry /></div><div><b>WARETRACK</b><span>MANAGEMENT</span></div></div>
      <nav>{nav.map(([path,label,Icon]) => <NavLink key={path} to={path} end={path === '/'} onClick={() => setOpen(false)}><Icon /><span>{label}</span></NavLink>)}</nav>
      <button className="logout-btn" onClick={logout}><FaSignOutAlt /> Logout</button>
    </aside>
    <main className="main-area">
      <header className="topbar"><button className="menu-btn" onClick={() => setOpen(!open)}><FaBars /></button><div className="top-actions"><FaBell /><div className="avatar">{user.name?.[0]}</div><div><b>{user.name}</b><small>{user.role}</small></div></div></header>
      <div className="content"><Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/products" element={<Products />} />
        <Route path="/scanner" element={<Scanner />} />
        <Route path="/stock-in" element={<StockForm mode="in" />} />
        <Route path="/stock-out" element={<StockForm mode="out" />} />
        <Route path="/transactions" element={<Transactions />} />
        <Route path="/categories" element={<Categories />} />
        <Route path="/reports" element={<Reports />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes></div>
    </main>
  </div>;
}

function PageTitle({ title, subtitle, action }) {
  return <div className="page-title"><div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>{action}</div>;
}

function Dashboard() {
  const [stats,setStats]=useState(null); const [charts,setCharts]=useState(null); const [error,setError]=useState('');
  useEffect(()=>{ Promise.all([API.get('/dashboard/stats'),API.get('/dashboard/charts')]).then(([a,b])=>{setStats(a.data);setCharts(b.data)}).catch(e=>setError(e.response?.data?.message||'Unable to load dashboard')); },[]);
  if(error)return <div className="alert alert-danger">{error}</div>;
  if(!stats)return <Loading />;
  const cards=[
    ['Total Products',stats.totalProducts,'products','blue'],['Stock Units',stats.totalStock,'units','green'],
    ['Low Stock',stats.lowStockProducts,'alert','orange'],['Out of Stock',stats.outOfStockProducts,'alert','red'],['Categories',stats.totalCategories,'categories','purple']
  ];
  const colors=['#1d63d8','#19a974','#f59e0b','#ef4444','#7c3aed'];
  return <>
    <PageTitle title="Warehouse Dashboard" subtitle="Real-time inventory overview"/>
    <div className="stat-grid">{cards.map(([label,value,icon,color])=><div className="stat-card" key={label}><div className={`stat-icon ${color}`}><FaBoxOpen/></div><div><span>{label}</span><strong>{value}</strong></div></div>)}</div>
    <div className="dashboard-grid">
      <div className="panel"><h3>Inventory by Category</h3>{charts&&<div className="chart-box"><ResponsiveContainer width="100%" height="100%"><BarChart data={charts.inventoryByCategory}><CartesianGrid strokeDasharray="3 3"/><XAxis dataKey="name" tick={{fontSize:11}}/><YAxis/><Tooltip/><Bar dataKey="stock" fill="#1d63d8" radius={[5,5,0,0]}/></BarChart></ResponsiveContainer></div>}</div>
      <div className="panel"><h3>Stock Movement</h3>{charts&&<div className="chart-box"><ResponsiveContainer width="100%" height="100%"><BarChart data={charts.stockMovement}><CartesianGrid strokeDasharray="3 3"/><XAxis dataKey="date" tick={{fontSize:10}}/><YAxis/><Tooltip/><Bar dataKey="inward" fill="#19a974"/><Bar dataKey="outward" fill="#ef4444"/></BarChart></ResponsiveContainer></div>}</div>
    </div>
    <div className="dashboard-bottom">
      <div className="panel"><h3>Recent Activity</h3><ActivityTable transactions={stats.recentTransactions}/></div>
      <div className="panel">
        <h3>Low Stock Alerts</h3>
        {stats.lowStockItems.length ? (
          <div className="alert-list">
            {stats.lowStockItems.map((p) => (
              <div className="alert-row" key={p._id}>
                <span className={p.quantity === 0 ? 'dot red' : 'dot orange'}></span>
                <div><b>{p.name}</b><small>{p.sku}</small></div>
                <strong>{p.quantity}/{p.minimumStockLevel}</strong>
              </div>
            ))}
          </div>
        ) : <Empty text="No low-stock alerts" />}
      </div>
    </div>
  </>;
}

function Loading(){return <div className="loading-box"><div className="spinner-border text-primary"></div><span>Loading...</span></div>}
function Empty({text}){return <div className="empty-state">{text}</div>}
function statusFor(p){if(p.quantity===0)return['Out of stock','danger'];if(p.quantity<=p.minimumStockLevel)return['Low stock','warning'];return['In stock','success']}

function ActivityTable({transactions=[]}) {
  return <div className="table-responsive"><table className="table align-middle"><thead><tr><th>Transaction</th><th>Product</th><th>Type</th><th>Quantity</th><th>Date</th></tr></thead><tbody>{transactions.map(t=><tr key={t._id}><td>{t.transactionId}</td><td>{t.product?.name||'-'}</td><td><span className={`badge ${t.type==='STOCK_IN'?'bg-success':'bg-danger'}`}>{t.type==='STOCK_IN'?'Stock In':'Stock Out'}</span></td><td>{t.quantity}</td><td>{new Date(t.transactionDate).toLocaleDateString()}</td></tr>)}</tbody></table>{!transactions.length&&<Empty text="No recent activity"/>}</div>
}

function Products() {
  const {user}=useAuth();
  const [data,setData]=useState({products:[],total:0,pages:1}); const [categories,setCategories]=useState([]);
  const [filters,setFilters]=useState({search:'',category:'',status:'',sort:'createdAt',order:'desc',page:1,limit:10});
  const [modal,setModal]=useState(false); const [detail,setDetail]=useState(null); const [editing,setEditing]=useState(null);
  const [form,setForm]=useState(emptyProduct()); const [error,setError]=useState('');
  const load=async()=>{try{const [p,c]=await Promise.all([API.get('/products',{params:filters}),API.get('/categories')]);setData(p.data);setCategories(c.data)}catch(e){setError(e.response?.data?.message||'Unable to load products')}};
  useEffect(()=>{load()},[filters]);
  const openAdd=()=>{setEditing(null);setForm(emptyProduct());setModal(true)};
  const openEdit=p=>{setEditing(p);setForm({...p,category:p.category?._id||p.category});setModal(true)};
  const submit=async(e)=>{e.preventEvent?.();e.preventDefault();setError('');
    try{if(editing)await API.put(`/products/${editing._id}`,form);else await API.post('/products',form);setModal(false);load()}
    catch(err){setError(err.response?.data?.message||'Unable to save product')}
  };
  const remove=async(p)=>{if(!window.confirm(`Delete ${p.name}?`))return;try{await API.delete(`/products/${p._id}`);load()}catch(err){alert(err.response?.data?.message||'Unable to delete')}} ;
  const view=p=>setDetail(p);
  return <>
    <PageTitle title="Products" subtitle="Manage warehouse inventory" action={user.role==='ADMIN'&&<button className="btn btn-primary" onClick={openAdd}><FaPlus/> Add Product</button>}/>
    {error&&<div className="alert alert-danger">{error}</div>}
    <div className="toolbar">
      <input className="form-control search" placeholder="Search name, SKU or barcode" value={filters.search} onChange={e=>setFilters({...filters,search:e.target.value,page:1})}/>
      <select className="form-select" value={filters.category} onChange={e=>setFilters({...filters,category:e.target.value,page:1})}><option value="">All categories</option>{categories.map(c=><option value={c._id} key={c._id}>{c.name}</option>)}</select>
      <select className="form-select" value={filters.status} onChange={e=>setFilters({...filters,status:e.target.value,page:1})}><option value="">All stock</option><option value="IN_STOCK">Normal stock</option><option value="LOW_STOCK">Low stock</option><option value="OUT_OF_STOCK">Out of stock</option></select>
      <select className="form-select" value={`${filters.sort}:${filters.order}`} onChange={e=>{const[s,o]=e.target.value.split(':');setFilters({...filters,sort:s,order:o,page:1})}}><option value="createdAt:desc">Newest</option><option value="name:asc">Name A-Z</option><option value="quantity:asc">Quantity low-high</option><option value="quantity:desc">Quantity high-low</option></select>
    </div>
    <div className="panel table-panel"><div className="table-responsive"><table className="table align-middle"><thead><tr><th>Product</th><th>SKU / Barcode</th><th>Category</th><th>Stock</th><th>Price</th><th>Status</th><th>Actions</th></tr></thead><tbody>{data.products.map(p=>{const [status,cls]=statusFor(p);return<tr key={p._id}><td><b>{p.name}</b><small className="d-block text-muted">{p.warehouseLocation}</small></td><td><b>{p.sku}</b><small className="d-block text-muted">{p.barcode}</small></td><td>{p.category?.name||'-'}</td><td><b>{p.quantity}</b></td><td>₹{Number(p.unitPrice).toLocaleString('en-IN')}</td><td><span className={`status-badge ${cls}`}>{status}</span></td><td><button className="btn btn-sm btn-light" onClick={()=>view(p)}>View</button>{user.role==='ADMIN'&&<><button className="btn btn-sm btn-light ms-1" onClick={()=>openEdit(p)}>Edit</button><button className="btn btn-sm btn-danger ms-1" onClick={()=>remove(p)}>Delete</button></>}</td></tr>})}</tbody></table>{!data.products.length&&<Empty text="No products found"/>}</div>
      <Pagination data={data} page={filters.page} setPage={p=>setFilters({...filters,page:p})}/>
    </div>
    {modal&&<Modal title={editing?'Edit Product':'Add New Product'} close={()=>setModal(false)}><form onSubmit={submit}>
      {error&&<div className="alert alert-danger py-2">{error}</div>}<div className="form-grid">
      <Field label="Product Name"><input className="form-control" required value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></Field>
      <Field label="Product SKU"><input className="form-control" required value={form.sku} onChange={e=>setForm({...form,sku:e.target.value.toUpperCase()})}/></Field>
      <Field label="Barcode (leave blank for auto)"><input className="form-control" value={form.barcode||''} onChange={e=>setForm({...form,barcode:e.target.value})}/></Field>
      <Field label="Category"><select className="form-select" required value={form.category||''} onChange={e=>setForm({...form,category:e.target.value})}><option value="">Select category</option>{categories.map(c=><option value={c._id} key={c._id}>{c.name}</option>)}</select></Field>
      <Field label="Quantity"><input className="form-control" type="number" min="0" required value={form.quantity} onChange={e=>setForm({...form,quantity:Number(e.target.value)})}/></Field>
      <Field label="Minimum Stock"><input className="form-control" type="number" min="0" required value={form.minimumStockLevel} onChange={e=>setForm({...form,minimumStockLevel:Number(e.target.value)})}/></Field>
      <Field label="Unit Price"><input className="form-control" type="number" min="0" step="0.01" required value={form.unitPrice} onChange={e=>setForm({...form,unitPrice:Number(e.target.value)})}/></Field>
      <Field label="Supplier"><input className="form-control" required value={form.supplierName} onChange={e=>setForm({...form,supplierName:e.target.value})}/></Field>
      <Field label="Warehouse Location"><input className="form-control" required value={form.warehouseLocation} onChange={e=>setForm({...form,warehouseLocation:e.target.value})}/></Field>
      <Field label="Description"><textarea className="form-control" value={form.description||''} onChange={e=>setForm({...form,description:e.target.value})}/></Field>
      </div><div className="modal-actions"><button type="button" className="btn btn-light" onClick={()=>setModal(false)}>Cancel</button><button className="btn btn-primary">Save Product</button></div>
    </form></Modal>}
    {detail&&<Modal title="Product Details" close={()=>setDetail(null)}><BarcodeDetail product={detail}/></Modal>}
  </>;
}
function emptyProduct(){return{name:'',sku:'',barcode:'',category:'',description:'',quantity:0,minimumStockLevel:0,unitPrice:'',supplierName:'',warehouseLocation:''}}
function Field({label,children}){return <div className="field"><label>{label}</label>{children}</div>}
function Pagination({data,page,setPage}){return data.pages>1?<div className="pagination-row"><button disabled={page===1} onClick={()=>setPage(page-1)}>&lsaquo;</button><span>Page {page} of {data.pages}</span><button disabled={page===data.pages} onClick={()=>setPage(page+1)}>&rsaquo;</button></div>:null}
function Modal({title,close,children}){return <div className="modal-backdrop-custom"><div className="modal-card"><div className="modal-head"><h3>{title}</h3><button onClick={close}>×</button></div>{children}</div></div>}
function BarcodeDetail({product}){useEffect(()=>{const el=document.getElementById('detail-barcode');if(el&&product.barcode)JsBarcode(el,product.barcode,{format:'CODE128',width:2,height:70,displayValue:true,margin:8})},[product]);return <div><div className="detail-grid"><div><small>Product</small><b>{product.name}</b></div><div><small>SKU</small><b>{product.sku}</b></div><div><small>Available Stock</small><b>{product.quantity}</b></div><div><small>Location</small><b>{product.warehouseLocation}</b></div></div><div className="barcode-preview"><svg id="detail-barcode"></svg></div><button className="btn btn-primary w-100" onClick={()=>window.print()}>Print Barcode Label</button></div>}

function StockForm({mode}) {
  const [products,setProducts]=useState([]); const [form,setForm]=useState({productId:'',quantity:'',supplier:'',issuedTo:'',referenceNumber:'',date:new Date().toISOString().slice(0,10),notes:''});
  const [message,setMessage]=useState(null); const [error,setError]=useState('');
  useEffect(()=>{API.get('/products',{params:{limit:100}}).then(r=>setProducts(r.data.products)).catch(e=>setError(e.response?.data?.message||'Unable to load products'))},[]);
  const submit=async(e)=>{e.preventDefault();setError('');setMessage(null);try{const {data}=await API.post(`/inventory/stock-${mode}`,form);setMessage(`Stock ${mode==='in'?'received':'issued'} successfully. Updated stock: ${data.updatedStock}`);setForm({...form,productId:'',quantity:'',referenceNumber:'',notes:''})}catch(e){setError(e.response?.data?.message||'Unable to record stock')}};
  return <>
    <PageTitle title={mode==='in'?'Stock Inward':'Stock Outward'} subtitle={mode==='in'?'Record inventory received':'Record inventory issued'} />
    <div className="form-page-grid"><div className="panel stock-form"><h3>{mode==='in'?'Receive Stock':'Issue Stock'}</h3>{message&&<div className="alert alert-success">{message}</div>}{error&&<div className="alert alert-danger">{error}</div>}
      <form onSubmit={submit}><Field label="Product"><select className="form-select" required value={form.productId} onChange={e=>setForm({...form,productId:e.target.value})}><option value="">Select product</option>{products.map(p=><option key={p._id} value={p._id}>{p.name} ({p.sku}) — Available: {p.quantity}</option>)}</select></Field>
      <Field label={mode==='in'?'Quantity Received':'Quantity Issued'}><input className="form-control" type="number" min="1" required value={form.quantity} onChange={e=>setForm({...form,quantity:e.target.value})}/></Field>
      {mode==='in'?<Field label="Supplier"><input className="form-control" value={form.supplier} onChange={e=>setForm({...form,supplier:e.target.value})}/></Field>:<Field label="Issued To / Department"><input className="form-control" required value={form.issuedTo} onChange={e=>setForm({...form,issuedTo:e.target.value})}/></Field>}
      <Field label="Reference Number"><input className="form-control" required value={form.referenceNumber} onChange={e=>setForm({...form,referenceNumber:e.target.value})}/></Field>
      <Field label="Date"><input className="form-control" type="date" required value={form.date} onChange={e=>setForm({...form,date:e.target.value})}/></Field>
      <Field label="Notes"><textarea className="form-control" value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})}/></Field>
      <button className="btn btn-primary w-100 mt-3">{mode==='in'?'Record Stock Received':'Record Stock Issued'}</button></form>
    </div><div className="panel"><h3>Stock Status</h3><div className="stock-helper">{products.map(p=>{const [status,cls]=statusFor(p);return <div className="stock-helper-row" key={p._id}><div><b>{p.name}</b><small>{p.sku}</small></div><div><b>{p.quantity}</b><span className={`status-badge ${cls}`}>{status}</span></div></div>})}</div></div></div>
  </>;
}

function Scanner() {
  const [barcode,setBarcode]=useState(''); const [product,setProduct]=useState(null); const [error,setError]=useState('');
  const [quantity,setQuantity]=useState(''); const [mode,setMode]=useState('in'); const [message,setMessage]=useState('');
  const videoRef=useRef(null); const readerRef=useRef(null); const [scanning,setScanning]=useState(false);
  const lookup=async(code)=>{if(!code.trim())return;setError('');setMessage('');try{const r=await API.get(`/products/barcode/${encodeURIComponent(code.trim())}`);setProduct(r.data);setBarcode(code.trim())}catch(e){setProduct(null);setError(e.response?.status===404?'Barcode not found':e.response?.data?.message||'Unable to find barcode')}};
  const start=async()=>{setError('');try{const reader=new BrowserMultiFormatReader();readerRef.current=reader;setScanning(true);await reader.decodeFromVideoDevice(undefined,videoRef.current,(result,err)=>{if(result){reader.reset();setScanning(false);lookup(result.getText())}})}catch(e){setScanning(false);setError('Camera unavailable or permission denied. Use manual entry instead.')}};
  const stop=()=>{readerRef.current?.reset();setScanning(false)};
  useEffect(()=>()=>readerRef.current?.reset(),[]);
  const record=async()=>{setError('');setMessage('');const qty=Number(quantity);if(!qty||qty<1)return setError('Enter a valid quantity');try{await API.post(`/inventory/stock-${mode}`,{productId:product._id,quantity:qty,referenceNumber:`SCAN-${Date.now()}`,issuedTo:mode==='out'?'Scanned Issue':'',supplier:mode==='in'?product.supplierName:'',date:new Date().toISOString().slice(0,10)});setMessage('Stock transaction recorded successfully');setQuantity('');const r=await API.get(`/products/barcode/${encodeURIComponent(product.barcode)}`);setProduct(r.data)}catch(e){setError(e.response?.data?.message||'Unable to record transaction')}};
  return <>
    <PageTitle title="Barcode Scanner" subtitle="Scan a product or enter a barcode manually"/>
    <div className="scanner-grid"><div className="panel"><h3>Camera Scanner</h3><div className={`camera-box ${scanning?'scanning':''}`}><video ref={videoRef} muted playsInline /></div><div className="scanner-actions"><button className="btn btn-primary" onClick={start}><FaBarcode/> Start Camera</button><button className="btn btn-light" onClick={stop}>Stop</button></div><small className="text-muted d-block mt-2">Camera access requires localhost or HTTPS.</small></div>
    <div className="panel"><h3>Manual Barcode Entry</h3><form onSubmit={e=>{e.preventDefault();lookup(barcode)}}><div className="input-group"><input className="form-control" required placeholder="Enter barcode number" value={barcode} onChange={e=>setBarcode(e.target.value)}/><button className="btn btn-primary">Find</button></div></form>{error&&<div className="alert alert-danger mt-3">{error}</div>}
      {product&&<div className="scanned-product mt-3"><h4>{product.name}</h4><div className="detail-grid"><div><small>SKU</small><b>{product.sku}</b></div><div><small>Barcode</small><b>{product.barcode}</b></div><div><small>Category</small><b>{product.category?.name||'-'}</b></div><div><small>Available Stock</small><b>{product.quantity}</b></div></div><div className="stock-record-row"><select className="form-select" value={mode} onChange={e=>setMode(e.target.value)}><option value="in">Stock In</option><option value="out">Stock Out</option></select><input className="form-control" type="number" min="1" placeholder="Quantity" value={quantity} onChange={e=>setQuantity(e.target.value)}/><button className="btn btn-primary" onClick={record}>Record</button></div>{message&&<div className="alert alert-success mt-3">{message}</div>}</div>}
    </div></div>
  </>;
}

function Transactions() {
  const [data,setData]=useState({transactions:[],total:0,pages:1}); const [products,setProducts]=useState([]);
  const [filters,setFilters]=useState({search:'',type:'',product:'',sort:'desc',page:1,startDate:'',endDate:''});
  useEffect(()=>{API.get('/products',{params:{limit:100}}).then(r=>setProducts(r.data.products))},[]);
  useEffect(()=>{API.get('/inventory/transactions',{params:filters}).then(r=>setData(r.data)).catch(()=>{})},[filters]);
  return <>
    <PageTitle title="Inventory Transactions" subtitle="Complete stock movement history"/>
    <div className="toolbar transaction-toolbar"><input className="form-control search" placeholder="Search transaction, SKU or reference" value={filters.search} onChange={e=>setFilters({...filters,search:e.target.value,page:1})}/>
      <select className="form-select" value={filters.type} onChange={e=>setFilters({...filters,type:e.target.value,page:1})}><option value="">All types</option><option value="STOCK_IN">Stock In</option><option value="STOCK_OUT">Stock Out</option></select>
      <select className="form-select" value={filters.product} onChange={e=>setFilters({...filters,product:e.target.value,page:1})}><option value="">All products</option>{products.map(p=><option value={p._id} key={p._id}>{p.name}</option>)}</select>
      <input type="date" className="form-control" value={filters.startDate} onChange={e=>setFilters({...filters,startDate:e.target.value,page:1})}/>
      <input type="date" className="form-control" value={filters.endDate} onChange={e=>setFilters({...filters,endDate:e.target.value,page:1})}/>
      <select className="form-select" value={filters.sort} onChange={e=>setFilters({...filters,sort:e.target.value,page:1})}><option value="desc">Newest first</option><option value="asc">Oldest first</option></select>
    </div>
    <div className="panel table-panel"><div className="table-responsive"><table className="table align-middle"><thead><tr><th>ID</th><th>Product</th><th>Type</th><th>Qty</th><th>Previous</th><th>Updated</th><th>Reference</th><th>User</th><th>Date</th></tr></thead><tbody>{data.transactions.map(t=><tr key={t._id}><td><b>{t.transactionId}</b></td><td>{t.product?.name}<small className="d-block text-muted">{t.product?.sku}</small></td><td><span className={`badge ${t.type==='STOCK_IN'?'bg-success':'bg-danger'}`}>{t.type==='STOCK_IN'?'Stock In':'Stock Out'}</span></td><td>{t.quantity}</td><td>{t.previousStock}</td><td><b>{t.updatedStock}</b></td><td>{t.referenceNumber||'-'}</td><td>{t.performedBy?.name||'-'}</td><td>{new Date(t.transactionDate).toLocaleString()}</td></tr>)}</tbody></table>{!data.transactions.length&&<Empty text="No transactions found"/>}</div><Pagination data={data} page={filters.page} setPage={p=>setFilters({...filters,page:p})}/></div>
  </>;
}

function Categories() {
  const {user}=useAuth(); const [categories,setCategories]=useState([]); const [modal,setModal]=useState(false); const [editing,setEditing]=useState(null); const [form,setForm]=useState({name:'',description:''}); const [error,setError]=useState('');
  const load=()=>API.get('/categories').then(r=>setCategories(r.data)).catch(e=>setError(e.response?.data?.message||'Unable to load categories'));
  useEffect(()=>{load()},[]);
  const submit=async(e)=>{e.preventDefault();setError('');try{editing?await API.put(`/categories/${editing._id}`,form):await API.post('/categories',form);setModal(false);load()}catch(e){setError(e.response?.data?.message||'Unable to save category')}};
  const remove=async(c)=>{if(!window.confirm(`Delete ${c.name}?`))return;try{await API.delete(`/categories/${c._id}`);load()}catch(e){alert(e.response?.data?.message||'Unable to delete category')}};
  return <>
    <PageTitle title="Categories" subtitle="Organize inventory categories" action={user.role==='ADMIN'&&<button className="btn btn-primary" onClick={()=>{setEditing(null);setForm({name:'',description:''});setModal(true)}}><FaPlus/> Add Category</button>}/>
    {error&&<div className="alert alert-danger">{error}</div>}
    <div className="category-grid">{categories.map(c=><div className="category-card" key={c._id}><div className="category-icon"><FaTags/></div><div><h3>{c.name}</h3><p>{c.description||'No description'}</p><span>{c.productCount||0} products</span></div>{user.role==='ADMIN'&&<div className="category-actions"><button className="btn btn-sm btn-light" onClick={()=>{setEditing(c);setForm({name:c.name,description:c.description||''});setModal(true)}}>Edit</button><button className="btn btn-sm btn-danger" onClick={()=>remove(c)}>Delete</button></div>}</div>)}</div>
    {modal&&<Modal title={editing?'Edit Category':'Add Category'} close={()=>setModal(false)}><form onSubmit={submit}>{error&&<div className="alert alert-danger">{error}</div>}<Field label="Category Name"><input className="form-control" required value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></Field><Field label="Description"><textarea className="form-control" value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></Field><div className="modal-actions"><button type="button" className="btn btn-light" onClick={()=>setModal(false)}>Cancel</button><button className="btn btn-primary">Save Category</button></div></form></Modal>}
  </>;
}

function Reports() {
  const [data,setData]=useState(null); const [filters,setFilters]=useState({startDate:'',endDate:''}); const [error,setError]=useState('');
  const load=()=>API.get('/reports/summary',{params:filters}).then(r=>setData(r.data)).catch(e=>setError(e.response?.data?.message||'Unable to load reports'));
  useEffect(()=>{load()},[filters]);
  const exportCsv=async()=>{try{const r=await API.get('/reports/export',{responseType:'blob'});const url=URL.createObjectURL(r.data);const link=document.createElement('a');link.href=url;link.download='waretrack-inventory.csv';link.click();URL.revokeObjectURL(url)}catch(e){setError(e.response?.data?.message||'Unable to download CSV')}};
  if(error)return <div className="alert alert-danger">{error}</div>; if(!data)return <Loading />;
  return <>
    <PageTitle title="Inventory Reports" subtitle="Inventory valuation and stock movement" action={<button className="btn btn-primary" onClick={exportCsv}>Download CSV</button>}/>
    <div className="report-toolbar"><input type="date" className="form-control" value={filters.startDate} onChange={e=>setFilters({...filters,startDate:e.target.value})}/><input type="date" className="form-control" value={filters.endDate} onChange={e=>setFilters({...filters,endDate:e.target.value})}/><button className="btn btn-light" onClick={()=>setFilters({startDate:'',endDate:''})}>Clear</button></div>
    <div className="stat-grid report-stats"><div className="stat-card"><div className="stat-icon green"><FaChartPie/></div><div><span>Inventory Value</span><strong>₹{Number(data.totalInventoryValue).toLocaleString('en-IN')}</strong></div></div><div className="stat-card"><div className="stat-icon blue"><FaBoxOpen/></div><div><span>Total Products</span><strong>{data.totalProducts}</strong></div></div><div className="stat-card"><div className="stat-icon orange"><FaBell/></div><div><span>Low Stock</span><strong>{data.lowStockProducts}</strong></div></div><div className="stat-card"><div className="stat-icon red"><FaBoxOpen/></div><div><span>Out of Stock</span><strong>{data.outOfStockProducts}</strong></div></div></div>
    <div className="dashboard-grid"><div className="panel"><h3>Category-wise Stock</h3><div className="chart-box"><ResponsiveContainer width="100%" height="100%"><BarChart data={data.categorySummary}><CartesianGrid strokeDasharray="3 3"/><XAxis dataKey="category" tick={{fontSize:10}}/><YAxis/><Tooltip/><Bar dataKey="quantity" fill="#1d63d8" radius={[5,5,0,0]}/></BarChart></ResponsiveContainer></div></div><div className="panel"><h3>Stock Movement Summary</h3><div className="movement-summary"><div><span>Stock Inward</span><strong className="text-success">+{data.stockInward}</strong></div><div><span>Stock Outward</span><strong className="text-danger">-{data.stockOutward}</strong></div></div></div></div>
    <div className="panel table-panel"><h3>Recent Stock Movements</h3><ActivityTable transactions={data.recentMovements}/></div>
  </>;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/*" element={<Layout />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

