
import { API_BASE_URL } from "../api";
import { useEffect, useState } from 'react';
import { ResponsiveContainer, BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts';
import './AdminReports.css';

const API = `${API_BASE_URL}/api/admin/reports`;
const COLORS = ['#b58b3c','#5686b5','#38956c','#d36b6b','#8c78b7','#78a8b8','#b38b73'];
const money = value => new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(Number(value || 0));
const label = value => String(value || '').replaceAll('_',' ');
const compact = value => new Intl.NumberFormat('en-IN',{notation:'compact'}).format(value);
const dateText = value => value ? new Date(value).toLocaleString('en-IN') : '—';
const csvCell = value => { let s = String(value ?? ''); if (/^[\s]*[=+@-]/.test(s)) s = "'" + s; return '"' + s.replaceAll('"','""') + '"'; };

export default function AdminReports({user, authorization}) {
  const allowed = user?.role === 'ADMIN' && Boolean(authorization);
  const [startDate,setStartDate] = useState('');
  const [endDate,setEndDate] = useState('');
  const [range,setRange] = useState({startDate:'',endDate:''});
  const [refresh,setRefresh] = useState(0);
  const [report,setReport] = useState(null);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState('');
  const [filterError,setFilterError] = useState('');
  const [period,setPeriod] = useState('daily');
  useEffect(() => {
    if (!allowed) return;
    const controller = new AbortController();
    const params = new URLSearchParams();
    if(range.startDate) params.set('startDate',range.startDate);
    if(range.endDate) params.set('endDate',range.endDate);
    async function load() {
      setLoading(true); setError(''); setReport(null);
      try {
        const response = await fetch(`${API}?${params}`,{headers:{Authorization:authorization},signal:controller.signal});
        if(response.status===401 || response.status===403) throw new Error('Administrator authentication required. Please sign in again.');
        if(!response.ok) throw new Error(`Unable to load report (HTTP ${response.status}).`);
        const data = await response.json();
        if(!data || typeof data.totalOrders !== 'number') throw new Error('Unexpected report response.');
        if(!controller.signal.aborted) setReport(data);
      } catch(e) { if(!controller.signal.aborted) setError(e.message || 'Unable to connect to backend.'); }
      finally { if(!controller.signal.aborted) setLoading(false); }
    }
    load(); return () => controller.abort();
  },[allowed,authorization,range,refresh]);
  function apply(e) { e.preventDefault(); if(startDate && endDate && startDate>endDate){setFilterError('Start date must be before or equal to end date.');return;} setFilterError('');setRange({startDate,endDate}); }
  function reset(){setStartDate('');setEndDate('');setFilterError('');setRange({startDate:'',endDate:''});}
  const stats = report ? [['Total order value',money(report.totalOrderValue)],['Collected revenue',money(report.collectedRevenue)],['Pending payments',money(report.pendingPayments)],['Average order value',money(report.averageOrderValue)],['Total orders',report.totalOrders],['Total customers (lifetime)',report.totalCustomers],['Total products (current)',report.totalProducts],['Active orders',report.pendingOrders],['Delivered orders',report.deliveredOrders],['Cancelled orders',report.cancelledOrders]] : [];
  const statuses = Object.entries(report?.orderStatusCounts || {}).filter(([,v])=>Number(v)>0).map(([name,value])=>({name:label(name),value:Number(value)}));
  const categories = report?.categories || [];
  const trend = (period==='daily'?report?.dailySales:report?.monthlySales) || [];
  const products = report?.topProducts || [];
  const orders = report?.recentOrders || [];
  function exportCsv(){
    if(!report)return;
    const rows = [['Royal Jewels Sales Report'],['Start date',report.startDate || range.startDate || 'All time'],['End date',report.endDate || range.endDate || 'All time'],['Metric','Value'],...stats.map(([k,v])=>[k,v]),[],['Order status','Count'],...statuses.map(s=>[s.name,s.value]),[],['Category','Units ordered','Order value INR','Collected revenue INR'],...categories.map(c=>[c.category,c.quantitySold,c.totalOrderValue,c.collectedRevenue]),[],['Period','Orders','Order value INR','Collected revenue INR'],...trend.map(t=>[t.date,t.totalOrders,t.totalOrderValue,t.collectedRevenue]),[],['Product ID','Product','Category','Units ordered','Order value INR','Collected revenue INR'],...products.map(p=>[p.productId,p.productName,p.category,p.quantitySold,p.totalOrderValue,p.collectedRevenue]),[],['Recent order ID','Date','Order status','Payment status','Amount INR'],...orders.map(o=>[o.id,o.orderDate,o.orderStatus,o.paymentStatus,o.totalAmount])];
    const blob=new Blob(['\uFEFF'+rows.map(r=>r.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8;'}); const url=URL.createObjectURL(blob); const a=document.createElement('a');a.href=url;a.download='royal-jewels-sales-report.csv';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  if(!allowed)return <section className="ar-page" role="alert">Administrator access required.</section>;
  return <section className="ar-page" id="admin-reports">
    <header className="ar-header"><div><small>ROYAL JEWELS · ADMINISTRATION</small><h1>Sales &amp; Analytics</h1><p>Monitor orders, payments and product performance.</p></div><div className="ar-actions"><button type="button" onClick={()=>setRefresh(v=>v+1)} disabled={loading}>Refresh</button><button type="button" className="ar-primary" onClick={exportCsv} disabled={!report || loading}>Export CSV</button></div></header>
    <form className="ar-filter" onSubmit={apply}><label>Start date<input type="date" value={startDate} onChange={e=>setStartDate(e.target.value)}/></label><label>End date<input type="date" value={endDate} onChange={e=>setEndDate(e.target.value)}/></label><button className="ar-primary" type="submit">Apply filters</button><button type="button" onClick={reset}>All time</button></form>
    {filterError && <p className="ar-error" role="alert">{filterError}</p>}
    {loading && <p className="ar-panel" role="status">Loading sales reports…</p>}
    {error && <p className="ar-error" role="alert">{error} Check that Spring Boot is running on port 8080.</p>}
    {report && !loading && <><p className="ar-note">Order date range: {range.startDate || 'Beginning'} — {range.endDate || 'Present'}. Cancelled orders are excluded from order value. Collected revenue includes paid, non-cancelled orders grouped by order date.</p>
    <div className="ar-stats">{stats.map(([name,value])=><article className="ar-stat" key={name}><span>{name}</span><strong>{value}</strong></article>)}</div>
    <div className="ar-charts"><article className="ar-panel ar-wide"><div className="ar-panel-head"><h2>Sales trend</h2><select aria-label="Sales period" value={period} onChange={e=>setPeriod(e.target.value)}><option value="daily">Daily</option><option value="monthly">Monthly</option></select></div>{trend.length?<div className="ar-chart"><ResponsiveContainer width="100%" height="100%"><LineChart data={trend} margin={{top:10,right:15,left:8,bottom:10}}><CartesianGrid strokeDasharray="3 3" stroke="#e9dfcf"/><XAxis dataKey="date" minTickGap={20}/><YAxis tickFormatter={compact}/><Tooltip formatter={money}/><Legend/><Line type="monotone" dataKey="totalOrderValue" name="Order value" stroke="#b58b3c" strokeWidth={3}/><Line type="monotone" dataKey="collectedRevenue" name="Collected revenue" stroke="#38956c" strokeWidth={3}/></LineChart></ResponsiveContainer></div>:<p className="ar-empty">No sales in this period.</p>}</article>
    <article className="ar-panel"><h2>Order status distribution</h2>{statuses.length?<div className="ar-chart"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={statuses} dataKey="value" nameKey="name" innerRadius="42%" outerRadius="72%">{statuses.map((s,i)=><Cell key={s.name} fill={COLORS[i%COLORS.length]}/>)}</Pie><Tooltip/><Legend/></PieChart></ResponsiveContainer></div>:<p className="ar-empty">No orders.</p>}</article>
    <article className="ar-panel"><h2>Category-wise sales</h2>{categories.length?<div className="ar-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={categories}><CartesianGrid strokeDasharray="3 3" stroke="#e9dfcf"/><XAxis dataKey="category"/><YAxis tickFormatter={compact}/><Tooltip formatter={money}/><Legend/><Bar dataKey="totalOrderValue" name="Order value" fill="#b58b3c" radius={[5,5,0,0]}/><Bar dataKey="collectedRevenue" name="Collected revenue" fill="#38956c" radius={[5,5,0,0]}/></BarChart></ResponsiveContainer></div>:<p className="ar-empty">No category data.</p>}</article></div>
    <article className="ar-panel"><h2>Category performance</h2><div className="ar-table-wrap"><table><thead><tr><th>Category</th><th>Units ordered</th><th>Order value</th><th>Collected revenue</th></tr></thead><tbody>{categories.map(c=><tr key={c.category}><td>{c.category}</td><td>{c.quantitySold}</td><td>{money(c.totalOrderValue)}</td><td>{money(c.collectedRevenue)}</td></tr>)}</tbody></table></div>{!categories.length&&<p className="ar-empty">No category data.</p>}</article>
    <article className="ar-panel"><h2>Best-selling products</h2><div className="ar-table-wrap"><table><thead><tr><th>Product</th><th>Category</th><th>Units ordered</th><th>Order value</th><th>Collected revenue</th></tr></thead><tbody>{products.map(p=><tr key={p.productId}><td>{p.productName}</td><td>{p.category}</td><td>{p.quantitySold}</td><td>{money(p.totalOrderValue)}</td><td>{money(p.collectedRevenue)}</td></tr>)}</tbody></table></div>{!products.length&&<p className="ar-empty">No products ordered in this period.</p>}</article>
    <article className="ar-panel"><h2>Recent orders</h2><div className="ar-table-wrap"><table><thead><tr><th>Order</th><th>Date</th><th>Customer</th><th>Amount</th><th>Order status</th><th>Payment status</th></tr></thead><tbody>{orders.map(o=><tr key={o.id}><td>#{o.id}</td><td>{dateText(o.orderDate)}</td><td>{o.customerName}</td><td>{money(o.totalAmount)}</td><td><span className="ar-status" data-status={o.orderStatus}>{label(o.orderStatus)}</span></td><td><span className="ar-status" data-status={o.paymentStatus}>{label(o.paymentStatus)}</span></td></tr>)}</tbody></table></div>{!orders.length&&<p className="ar-empty">No recent orders.</p>}</article></>}
    <footer className="ar-note">Royal Jewels · Sales reports · Administrator access only</footer>
  </section>;
}
