// ============================================================
// FILE: js/pages/erp.js
// Basic ERP — Products, Vendors, Orders, Invoices, Expenses
// ============================================================

(function() {
  'use strict';

  const Auth = window.NexusHRMS?.Auth;
  const API = window.NexusHRMS?.API;
  const UI = window.NexusHRMS?.UI;
  const Layout = window.NexusHRMS?.Layout;

  let orgId = null;
  let products = [], vendors = [], purchaseOrders = [], salesOrders = [], invoices = [], payments = [], expenses = [], customers = [], employees = [];
  let tab = 'products';

  async function init() {
    if (!Auth) { window.location.href = '/index.html'; return; }
    await Auth.init();
    if (!Auth.user) { window.location.href = '/index.html'; return; }
    Layout.renderShell();
    try {
      const org = await API.query('organizations', { select: 'id', limit: 1 });
      orgId = org?.[0]?.id;
    } catch (e) { console.error(e); }
    await load();
    Layout.wireShell();
  }

  async function load() {
    const content = document.getElementById('pageContent');
    content.innerHTML = '<div class="spinner-center"><div class="spinner"></div></div>';
    try {
      const [pRes, vRes, poRes, soRes, iRes, payRes, eRes, cRes, empRes] = await Promise.all([
        API.query('products', { filters: { organization_id: orgId, is_deleted: false }, orderBy: { column: 'created_at', ascending: false }, limit: 300 }),
        API.query('vendors', { filters: { organization_id: orgId, is_deleted: false }, orderBy: { column: 'created_at', ascending: false }, limit: 300 }),
        API.query('purchase_orders', { filters: { organization_id: orgId, is_deleted: false }, orderBy: { column: 'order_date', ascending: false }, limit: 300 }),
        API.query('sales_orders', { filters: { organization_id: orgId, is_deleted: false }, orderBy: { column: 'order_date', ascending: false }, limit: 300 }),
        API.query('invoices', { filters: { organization_id: orgId, is_deleted: false }, orderBy: { column: 'invoice_date', ascending: false }, limit: 300 }),
        API.query('payments', { filters: { organization_id: orgId, is_deleted: false }, orderBy: { column: 'payment_date', ascending: false }, limit: 300 }),
        API.query('expenses', { filters: { organization_id: orgId, is_deleted: false }, orderBy: { column: 'expense_date', ascending: false }, limit: 300 }),
        API.query('customers', { filters: { organization_id: orgId, is_deleted: false }, select: 'id,company_name', limit: 500 }),
        API.query('employees', { filters: { organization_id: orgId, is_deleted: false }, select: 'id,first_name,last_name,user_id', limit: 500 })
      ]);
      products = pRes || []; vendors = vRes || []; purchaseOrders = poRes || []; salesOrders = soRes || [];
      invoices = iRes || []; payments = payRes || []; expenses = eRes || []; customers = cRes || []; employees = empRes || [];
      renderShell();
      renderTab();
    } catch (e) {
      content.innerHTML = '<div class="empty-state"><h3>Error</h3><p>' + e.message + '</p></div>';
    }
  }

  function vendorName(id) {
    const v = vendors.find(x => x.id === id);
    return v ? v.company_name : '--';
  }

  function custName(id) {
    const c = customers.find(x => x.id === id);
    return c ? c.company_name : '--';
  }

  function empName(id) {
    const e = employees.find(x => x.id === id);
    return e ? ((e.first_name || '') + ' ' + (e.last_name || '')).trim() : 'Unknown';
  }

  function renderShell() {
    const content = document.getElementById('pageContent');
    const canEdit = Auth.hasPermission('erp', 'update') || Auth.hasPermission('erp', 'manage');
    content.innerHTML = `
      <div class="page-header">
        <div class="page-header-left"><h2>ERP</h2><div class="breadcrumb"><a href="/pages/dashboard/index.html">Home</a><span class="breadcrumb-sep">/</span><span>ERP</span></div></div>
        <div class="page-header-right">
          ${canEdit ? '<button class="btn btn-primary" onclick="window.NexusHRMS.ERP.addForTab()">+ Add</button>' : ''}
        </div>
      </div>
      <div class="tabs">
        <button class="tab-btn ${tab === 'products' ? 'active' : ''}" onclick="window.NexusHRMS.ERP.setTab('products')">Products</button>
        <button class="tab-btn ${tab === 'vendors' ? 'active' : ''}" onclick="window.NexusHRMS.ERP.setTab('vendors')">Vendors</button>
        <button class="tab-btn ${tab === 'orders' ? 'active' : ''}" onclick="window.NexusHRMS.ERP.setTab('orders')">Orders</button>
        <button class="tab-btn ${tab === 'invoices' ? 'active' : ''}" onclick="window.NexusHRMS.ERP.setTab('invoices')">Invoices & Payments</button>
        <button class="tab-btn ${tab === 'expenses' ? 'active' : ''}" onclick="window.NexusHRMS.ERP.setTab('expenses')">Expenses</button>
      </div>
      <div id="tabContent"></div>
    `;
  }

  function setTab(t) { tab = t; renderShell(); renderTab(); }

  function renderTab() {
    const el = document.getElementById('tabContent');
    if (tab === 'products') renderProducts(el);
    else if (tab === 'vendors') renderVendors(el);
    else if (tab === 'orders') renderOrders(el);
    else if (tab === 'invoices') renderInvoices(el);
    else renderExpenses(el);
  }

  function renderProducts(el) {
    const lowStock = products.filter(p => p.current_stock <= (p.min_stock_level || 0)).length;
    const stockValue = products.reduce((s, p) => s + (p.current_stock || 0) * (p.cost_price || 0), 0);
    let html = `
      <div class="stat-grid stat-grid-4">
        <div class="stat-card"><div class="stat-value">${products.length}</div><div class="stat-label">Products</div></div>
        <div class="stat-card"><div class="stat-value">${lowStock}</div><div class="stat-label">Low Stock</div></div>
        <div class="stat-card"><div class="stat-value">${products.reduce((s, p) => s + (p.current_stock || 0), 0)}</div><div class="stat-label">Units in Stock</div></div>
        <div class="stat-card"><div class="stat-value">${UI.formatCurrency(stockValue)}</div><div class="stat-label">Stock Value</div></div>
      </div>
    `;
    if (products.length === 0) {
      html += '<div class="empty-state"><h3>No products</h3><p>Add products to start managing inventory.</p></div>';
    } else {
      html += '<div class="table-wrap"><table class="table"><thead><tr><th>Product</th><th>SKU</th><th>Cost</th><th>Sell</th><th>Stock</th><th>Status</th></tr></thead><tbody>' +
        products.map(p => `
          <tr>
            <td><strong>${UI.escapeHtml(p.name)}</strong>${p.hsn_code ? '<div class="muted" style="font-size:0.8rem">HSN: ' + UI.escapeHtml(p.hsn_code) + '</div>' : ''}</td>
            <td>${UI.escapeHtml(p.sku || '--')}</td>
            <td>${UI.formatCurrency(p.cost_price)}</td>
            <td>${UI.formatCurrency(p.selling_price)}</td>
            <td>${p.current_stock ?? 0} ${p.current_stock <= (p.min_stock_level || 0) ? '<span class="badge badge-error">Low</span>' : ''}</td>
            <td>${p.is_active ? '<span class="badge badge-success">Active</span>' : '<span class="badge badge-gray">Inactive</span>'}</td>
          </tr>`).join('') + '</tbody></table></div>';
    }
    el.innerHTML = html;
  }

  function renderVendors(el) {
    let html = `<div class="stat-grid stat-grid-4"><div class="stat-card"><div class="stat-value">${vendors.length}</div><div class="stat-label">Vendors</div></div>
      <div class="stat-card"><div class="stat-value">${vendors.filter(v => v.is_active).length}</div><div class="stat-label">Active</div></div>
      <div class="stat-card"><div class="stat-value">${purchaseOrders.length}</div><div class="stat-label">Purchase Orders</div></div>
      <div class="stat-card"><div class="stat-value">${UI.formatCurrency(purchaseOrders.reduce((s, po) => s + (po.total_amount || 0), 0))}</div><div class="stat-label">PO Value</div></div></div>`;
    if (vendors.length === 0) {
      html += '<div class="empty-state"><h3>No vendors</h3><p>Add vendors to create purchase orders.</p></div>';
    } else {
      html += '<div class="table-wrap"><table class="table"><thead><tr><th>Vendor</th><th>Contact</th><th>Phone</th><th>GSTIN</th><th>Status</th></tr></thead><tbody>' +
        vendors.map(v => `<tr><td><strong>${UI.escapeHtml(v.company_name)}</strong>${v.city ? '<div class="muted" style="font-size:0.8rem">' + UI.escapeHtml(v.city) + '</div>' : ''}</td><td>${UI.escapeHtml(v.contact_person || '--')}</td><td>${UI.escapeHtml(v.phone || '--')}</td><td>${UI.escapeHtml(v.gstin || '--')}</td><td>${v.is_active ? '<span class="badge badge-success">Active</span>' : '<span class="badge badge-gray">Inactive</span>'}</td></tr>`).join('') + '</tbody></table></div>';
    }
    el.innerHTML = html;
  }

  function renderOrders(el) {
    let html = `
      <div class="stat-grid stat-grid-4">
        <div class="stat-card"><div class="stat-value">${purchaseOrders.length}</div><div class="stat-label">Purchase Orders</div></div>
        <div class="stat-card"><div class="stat-value">${salesOrders.length}</div><div class="stat-label">Sales Orders</div></div>
        <div class="stat-card"><div class="stat-value">${UI.formatCurrency(purchaseOrders.filter(po => po.status !== 'cancelled').reduce((s, po) => s + (po.total_amount || 0), 0))}</div><div class="stat-label">Purchases</div></div>
        <div class="stat-card"><div class="stat-value">${UI.formatCurrency(salesOrders.filter(so => so.status !== 'cancelled').reduce((s, so) => s + (so.total_amount || 0), 0))}</div><div class="stat-label">Sales</div></div>
      </div>
      <div class="grid-2">
        <div class="card">
          <div class="card-header"><h3>Purchase Orders</h3></div>
          <div class="table-wrap"><table class="table"><thead><tr><th>PO #</th><th>Vendor</th><th>Total</th><th>Status</th></tr></thead><tbody>
            ${purchaseOrders.slice(0, 10).length === 0 ? '<tr><td colspan="4" style="text-align:center;color:var(--text-muted)">None yet</td></tr>' : purchaseOrders.slice(0, 10).map(po => `<tr><td>${UI.escapeHtml(po.po_number)}</td><td>${UI.escapeHtml(vendorName(po.vendor_id))}</td><td>${UI.formatCurrency(po.total_amount)}</td><td>${UI.statusBadge(po.status)}</td></tr>`).join('')}
          </tbody></table></div>
        </div>
        <div class="card">
          <div class="card-header"><h3>Sales Orders</h3></div>
          <div class="table-wrap"><table class="table"><thead><tr><th>SO #</th><th>Customer</th><th>Total</th><th>Status</th></tr></thead><tbody>
            ${salesOrders.slice(0, 10).length === 0 ? '<tr><td colspan="4" style="text-align:center;color:var(--text-muted)">None yet</td></tr>' : salesOrders.slice(0, 10).map(so => `<tr><td>${UI.escapeHtml(so.so_number)}</td><td>${UI.escapeHtml(custName(so.customer_id))}</td><td>${UI.formatCurrency(so.total_amount)}</td><td>${UI.statusBadge(so.status)}</td></tr>`).join('')}
          </tbody></table></div>
        </div>
      </div>
    `;
    el.innerHTML = html;
  }

  function renderInvoices(el) {
    const outstanding = invoices.filter(i => i.status !== 'paid' && i.status !== 'cancelled').reduce((s, i) => s + ((i.balance_amount ?? i.total_amount) || 0), 0);
    let html = `
      <div class="stat-grid stat-grid-4">
        <div class="stat-card"><div class="stat-value">${invoices.length}</div><div class="stat-label">Invoices</div></div>
        <div class="stat-card"><div class="stat-value">${invoices.filter(i => i.status === 'paid').length}</div><div class="stat-label">Paid</div></div>
        <div class="stat-card"><div class="stat-value">${UI.formatCurrency(outstanding)}</div><div class="stat-label">Outstanding</div></div>
        <div class="stat-card"><div class="stat-value">${UI.formatCurrency(payments.reduce((s, p) => s + (p.amount || 0), 0))}</div><div class="stat-label">Payments Received</div></div>
      </div>
      <div class="grid-2">
        <div class="card">
          <div class="card-header"><h3>Invoices</h3></div>
          <div class="table-wrap"><table class="table"><thead><tr><th>Invoice #</th><th>Customer</th><th>Amount</th><th>Status</th></tr></thead><tbody>
            ${invoices.slice(0, 10).length === 0 ? '<tr><td colspan="4" style="text-align:center;color:var(--text-muted)">None yet</td></tr>' : invoices.slice(0, 10).map(i => `<tr><td>${UI.escapeHtml(i.invoice_number)}</td><td>${UI.escapeHtml(custName(i.customer_id))}</td><td>${UI.formatCurrency(i.total_amount)}</td><td>${UI.statusBadge(i.status)}</td></tr>`).join('')}
          </tbody></table></div>
        </div>
        <div class="card">
          <div class="card-header"><h3>Recent Payments</h3></div>
          <div class="table-wrap"><table class="table"><thead><tr><th>Payment #</th><th>Customer</th><th>Amount</th><th>Method</th></tr></thead><tbody>
            ${payments.slice(0, 10).length === 0 ? '<tr><td colspan="4" style="text-align:center;color:var(--text-muted)">None yet</td></tr>' : payments.slice(0, 10).map(p => `<tr><td>${UI.escapeHtml(p.payment_number)}</td><td>${UI.escapeHtml(custName(p.customer_id))}</td><td>${UI.formatCurrency(p.amount)}</td><td>${UI.escapeHtml(p.payment_method || '--')}</td></tr>`).join('')}
          </tbody></table></div>
        </div>
      </div>
    `;
    el.innerHTML = html;
  }

  function renderExpenses(el) {
    const pending = expenses.filter(e => e.approval_status === 'pending');
    let html = `
      <div class="stat-grid stat-grid-4">
        <div class="stat-card"><div class="stat-value">${UI.formatCurrency(expenses.reduce((s, e) => s + (e.amount || 0), 0))}</div><div class="stat-label">Total Expenses</div></div>
        <div class="stat-card"><div class="stat-value">${pending.length}</div><div class="stat-label">Pending Approval</div></div>
        <div class="stat-card"><div class="stat-value">${expenses.filter(e => e.approval_status === 'approved').length}</div><div class="stat-label">Approved</div></div>
        <div class="stat-card"><div class="stat-value">${expenses.filter(e => e.approval_status === 'paid').length}</div><div class="stat-label">Paid</div></div>
      </div>
    `;
    if (expenses.length === 0) {
      html += '<div class="empty-state"><h3>No expenses</h3><p>Employee expenses will appear here for approval.</p></div>';
    } else {
      html += '<div class="table-wrap"><table class="table"><thead><tr><th>Description</th><th>Employee</th><th>Type</th><th>Amount</th><th>Status</th></tr></thead><tbody>' +
        expenses.slice(0, 25).map(e => `<tr>
          <td><strong>${UI.escapeHtml(e.description)}</strong><div class="muted" style="font-size:0.8rem">${UI.formatDate(e.expense_date)}</div></td>
          <td>${UI.escapeHtml(empName(e.employee_id))}</td>
          <td>${UI.escapeHtml(e.expense_type)}</td>
          <td>${UI.formatCurrency(e.amount)}</td>
          <td>${UI.statusBadge(e.approval_status)}</td>
        </tr>`).join('') + '</tbody></table></div>';
    }
    el.innerHTML = html;
  }

  function addForTab() {
    if (tab === 'products') addProduct();
    else if (tab === 'vendors') addVendor();
    else if (tab === 'orders') addOrder();
    else if (tab === 'invoices') addInvoice();
    else addExpense();
  }

  function addProduct() {
    const formHtml = `
      <div style="display:grid;gap:14px">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">Name *</label><input class="form-input" id="pName" placeholder="Product name"></div>
          <div><label class="form-label">SKU</label><input class="form-input" id="pSku" placeholder="SKU-001"></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:14px">
          <div><label class="form-label">Cost Price (₹)</label><input class="form-input" type="number" id="pCost" value="0"></div>
          <div><label class="form-label">Selling Price (₹)</label><input class="form-input" type="number" id="pSell" value="0"></div>
          <div><label class="form-label">Opening Stock</label><input class="form-input" type="number" id="pStock" value="0"></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:14px">
          <div><label class="form-label">Tax %</label><input class="form-input" type="number" id="pTax" value="0"></div>
          <div><label class="form-label">HSN Code</label><input class="form-input" id="pHsn" placeholder="8471"></div>
          <div><label class="form-label">Min Stock</label><input class="form-input" type="number" id="pMin" value="0"></div>
        </div>
        <div><label class="form-label">Description</label><textarea class="form-input" id="pDesc" rows="2"></textarea></div>
      </div>
    `;
    UI.showModal('Add Product', formHtml, {
      confirmText: 'Create',
      onConfirm: async (close) => {
        const name = document.getElementById('pName').value.trim();
        if (!name) { UI.showToast('Error', 'Name is required', 'error'); return; }
        try {
          const stock = parseInt(document.getElementById('pStock').value) || 0;
          const prod = await API.insert('products', {
            organization_id: orgId,
            name,
            sku: document.getElementById('pSku').value.trim() || null,
            cost_price: parseFloat(document.getElementById('pCost').value) || 0,
            selling_price: parseFloat(document.getElementById('pSell').value) || 0,
            tax_percentage: parseFloat(document.getElementById('pTax').value) || 0,
            hsn_code: document.getElementById('pHsn').value.trim() || null,
            min_stock_level: parseInt(document.getElementById('pMin').value) || 0,
            current_stock: stock,
            description: document.getElementById('pDesc').value.trim() || null,
            is_active: true
          });
          if (stock > 0) {
            await API.insert('stock_movements', {
              organization_id: orgId,
              product_id: prod.id,
              movement_type: 'adjustment',
              quantity: stock,
              notes: 'Opening stock',
              created_by: Auth.user?.id
            });
          }
          UI.showToast('Success', 'Product created', 'success');
          close(); load();
        } catch (e) { UI.showToast('Error', e.message, 'error'); }
      }
    });
  }

  function addVendor() {
    const formHtml = `
      <div style="display:grid;gap:14px">
        <div><label class="form-label">Company Name *</label><input class="form-input" id="vName" placeholder="Supplier Pvt Ltd"></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">Contact Person</label><input class="form-input" id="vContact" placeholder="Name"></div>
          <div><label class="form-label">Phone</label><input class="form-input" id="vPhone" placeholder="+91 98765 43210"></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">Email</label><input class="form-input" type="email" id="vEmail" placeholder="vendor@example.com"></div>
          <div><label class="form-label">GSTIN</label><input class="form-input" id="vGst" placeholder="29ABCDE1234F1Z5"></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">City</label><input class="form-input" id="vCity" placeholder="City"></div>
          <div><label class="form-label">Payment Terms</label><input class="form-input" id="vTerms" placeholder="Net 30"></div>
        </div>
      </div>
    `;
    UI.showModal('Add Vendor', formHtml, {
      confirmText: 'Create',
      onConfirm: async (close) => {
        const name = document.getElementById('vName').value.trim();
        if (!name) { UI.showToast('Error', 'Company name is required', 'error'); return; }
        try {
          await API.insert('vendors', {
            organization_id: orgId,
            company_name: name,
            contact_person: document.getElementById('vContact').value.trim() || null,
            phone: document.getElementById('vPhone').value.trim() || null,
            email: document.getElementById('vEmail').value.trim() || null,
            gstin: document.getElementById('vGst').value.trim() || null,
            city: document.getElementById('vCity').value.trim() || null,
            payment_terms: document.getElementById('vTerms').value.trim() || null,
            is_active: true
          });
          UI.showToast('Success', 'Vendor added', 'success');
          close(); load();
        } catch (e) { UI.showToast('Error', e.message, 'error'); }
      }
    });
  }

  function addOrder() {
    const vendorOpts = vendors.map(v => `<option value="${v.id}">${UI.escapeHtml(v.company_name)}</option>`).join('');
    const custOpts = customers.map(c => `<option value="${c.id}">${UI.escapeHtml(c.company_name)}</option>`).join('');
    if (!vendorOpts && !custOpts) { UI.showToast('Info', 'Add a vendor or customer first', 'info'); return; }
    const formHtml = `
      <div style="display:grid;gap:14px">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">Type</label><select class="form-input" id="oType" onchange="document.getElementById('oVendorWrap').style.display=this.value==='purchase'?'':'none';document.getElementById('oCustWrap').style.display=this.value==='sales'?'':'none'">
            <option value="purchase">Purchase Order</option><option value="sales">Sales Order</option>
          </select></div>
          <div><label class="form-label">Order Number *</label><input class="form-input" id="oNum" placeholder="PO-0001"></div>
        </div>
        <div id="oVendorWrap"><label class="form-label">Vendor *</label><select class="form-input" id="oVendor">${vendorOpts}</select></div>
        <div id="oCustWrap" style="display:none"><label class="form-label">Customer *</label><select class="form-input" id="oCust">${custOpts}</select></div>
        <div><label class="form-label">Total Amount (₹)</label><input class="form-input" type="number" id="oTotal" value="0"></div>
        <div><label class="form-label">Notes</label><textarea class="form-input" id="oNotes" rows="2"></textarea></div>
      </div>
    `;
    UI.showModal('New Order', formHtml, {
      confirmText: 'Create',
      onConfirm: async (close) => {
        const num = document.getElementById('oNum').value.trim();
        const isPurchase = document.getElementById('oType').value === 'purchase';
        if (!num) { UI.showToast('Error', 'Order number is required', 'error'); return; }
        if (isPurchase && !vendorOpts) { UI.showToast('Error', 'Add a vendor first', 'error'); return; }
        if (!isPurchase && !custOpts) { UI.showToast('Error', 'Add a customer first', 'error'); return; }
        try {
          const common = {
            organization_id: orgId,
            total_amount: parseFloat(document.getElementById('oTotal').value) || 0,
            subtotal: parseFloat(document.getElementById('oTotal').value) || 0,
            notes: document.getElementById('oNotes').value.trim() || null,
            status: 'draft'
          };
          if (isPurchase) {
            await API.insert('purchase_orders', { ...common, vendor_id: document.getElementById('oVendor').value, po_number: num });
          } else {
            await API.insert('sales_orders', { ...common, customer_id: document.getElementById('oCust').value, so_number: num });
          }
          UI.showToast('Success', 'Order created', 'success');
          close(); load();
        } catch (e) { UI.showToast('Error', e.message, 'error'); }
      }
    });
  }

  function addInvoice() {
    const custOpts = customers.map(c => `<option value="${c.id}">${UI.escapeHtml(c.company_name)}</option>`).join('');
    if (!custOpts) { UI.showToast('Info', 'Add a customer first', 'info'); return; }
    const formHtml = `
      <div style="display:grid;gap:14px">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">Invoice # *</label><input class="form-input" id="iNum" placeholder="INV-0001"></div>
          <div><label class="form-label">Customer *</label><select class="form-input" id="iCust">${custOpts}</select></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">Total Amount (₹)</label><input class="form-input" type="number" id="iTotal" value="0"></div>
          <div><label class="form-label">Due Date</label><input class="form-input" type="date" id="iDue"></div>
        </div>
        <div><label class="form-label">Notes</label><textarea class="form-input" id="iNotes" rows="2"></textarea></div>
      </div>
    `;
    UI.showModal('New Invoice', formHtml, {
      confirmText: 'Create',
      onConfirm: async (close) => {
        const num = document.getElementById('iNum').value.trim();
        if (!num) { UI.showToast('Error', 'Invoice number is required', 'error'); return; }
        try {
          const total = parseFloat(document.getElementById('iTotal').value) || 0;
          await API.insert('invoices', {
            organization_id: orgId,
            customer_id: document.getElementById('iCust').value,
            invoice_number: num,
            total_amount: total,
            subtotal: total,
            due_date: document.getElementById('iDue').value || null,
            balance_amount: total,
            status: 'sent',
            notes: document.getElementById('iNotes').value.trim() || null
          });
          UI.showToast('Success', 'Invoice created', 'success');
          close(); load();
        } catch (e) { UI.showToast('Error', e.message, 'error'); }
      }
    });
  }

  function addExpense() {
    const empOpts = employees.map(e => `<option value="${e.id}">${UI.escapeHtml(((e.first_name || '') + ' ' + (e.last_name || '')).trim())}</option>`).join('');
    const formHtml = `
      <div style="display:grid;gap:14px">
        ${empOpts ? `<div><label class="form-label">Employee *</label><select class="form-input" id="eEmp">${empOpts}</select></div>` : ''}
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">Type *</label><select class="form-input" id="eType">
            <option value="travel">Travel</option><option value="food">Food</option><option value="accommodation">Accommodation</option>
            <option value="fuel">Fuel</option><option value="communication">Communication</option><option value="office">Office</option><option value="field">Field</option><option value="other">Other</option>
          </select></div>
          <div><label class="form-label">Amount (₹) *</label><input class="form-input" type="number" id="eAmt"></div>
        </div>
        <div><label class="form-label">Expense Date *</label><input class="form-input" type="date" id="eDate"></div>
        <div><label class="form-label">Description *</label><textarea class="form-input" id="eDesc" rows="2"></textarea></div>
      </div>
    `;
    UI.showModal('Add Expense', formHtml, {
      confirmText: 'Create',
      onConfirm: async (close) => {
        const amt = parseFloat(document.getElementById('eAmt').value);
        const date = document.getElementById('eDate').value;
        const desc = document.getElementById('eDesc').value.trim();
        if (!amt || !date || !desc) { UI.showToast('Error', 'Amount, date and description are required', 'error'); return; }
        try {
          await API.insert('expenses', {
            organization_id: orgId,
            employee_id: document.getElementById('eEmp')?.value || null,
            expense_type: document.getElementById('eType').value,
            amount: amt,
            expense_date: date,
            description: desc,
            approval_status: 'approved'
          });
          UI.showToast('Success', 'Expense added', 'success');
          close(); load();
        } catch (e) { UI.showToast('Error', e.message, 'error'); }
      }
    });
  }

  window.NexusHRMS = window.NexusHRMS || {};
  window.NexusHRMS.ERP = { init, load, setTab, addForTab };

  document.addEventListener('DOMContentLoaded', init);

})();
