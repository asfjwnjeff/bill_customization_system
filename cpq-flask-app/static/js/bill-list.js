// ========== Bill List Logic ==========

let allBills = [];

async function loadBills() {
  try {
    allBills = await API.get('/api/bills');
    renderBillList(allBills);
  } catch (e) {
    console.error('Failed to load bills:', e);
    document.getElementById('billListBody').innerHTML =
      '<tr><td colspan="8"><div class="empty-state"><div class="icon">⚠️</div><h4>加载失败</h4><p>请检查网络连接后刷新页面</p></div></td></tr>';
  }
}

async function loadFilterOptions() {
  try {
    const customers = await API.get('/api/data/customers');
    const periods = await API.get('/api/data/periods');
    const custSel = document.getElementById('billCustomerFilter');
    const periodSel = document.getElementById('billPeriodFilter');
    if (custSel) {
      custSel.innerHTML = '<option value="">全部客户</option>' + customers.map(c => `<option>${c}</option>`).join('');
    }
    if (periodSel) {
      periodSel.innerHTML = '<option value="">全部周期</option>' + periods.map(p => `<option>${p}</option>`).join('');
    }
  } catch (e) { console.error(e); }
}

function renderBillList(bills) {
  const tbody = document.getElementById('billListBody');
  if (bills.length === 0) {
    tbody.innerHTML = '<tr><td colspan="8"><div class="empty-state"><div class="icon">📋</div><h4>还没有生成过账单</h4><p>去「我的模板」选择模板开始制作第一份账单</p></div></td></tr>';
    return;
  }
  tbody.innerHTML = bills.map(b => {
    const statusClass = b.status === 'generated' ? 'background:#e8f5e9;color:#2e7d32;' : 'background:#e3f2fd;color:#1565c0;';
    const statusText = b.status === 'generated' ? '已生成' : b.status === 'exported' ? '已导出' : b.status;
    return `<tr>
      <td><strong>${escHtml(b.name)}</strong></td>
      <td>${escHtml(b.customer)}</td>
      <td>${b.period}</td>
      <td>${b.report_type_name}</td>
      <td style="text-align:right;">${b.total_amount.toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2})}</td>
      <td>${b.created_at}</td>
      <td><span style="font-size:11px;padding:2px 8px;border-radius:10px;${statusClass}">${statusText}</span></td>
      <td class="actions">
        <button class="btn btn-xs btn-outline" onclick="viewBill(${b.id})">查看</button>
        <button class="btn btn-xs btn-ghost" onclick="navTo('/designer')">编辑</button>
        <button class="btn btn-xs btn-ghost" onclick="exportBill(${b.id},'xlsx')">导出</button>
        <button class="btn btn-xs btn-ghost btn-danger" onclick="deleteBill(${b.id})">删除</button>
      </td></tr>`;
  }).join('');
}

function filterBills() {
  const search = (document.getElementById('billSearch')?.value || '').toLowerCase();
  const customer = document.getElementById('billCustomerFilter')?.value || '';
  const period = document.getElementById('billPeriodFilter')?.value || '';
  const status = document.getElementById('billStatusFilter')?.value || '';

  let filtered = allBills;
  if (search) {
    filtered = filtered.filter(b => b.name.toLowerCase().includes(search) || b.customer.toLowerCase().includes(search));
  }
  if (customer) filtered = filtered.filter(b => b.customer === customer);
  if (period) filtered = filtered.filter(b => b.period === period);
  if (status) filtered = filtered.filter(b => b.status === status);
  renderBillList(filtered);
}

function viewBill(id) {
  showToast(`查看账单 #${id}（演示模式）`, 'success');
}

async function exportBill(id, format) {
  try {
    await API.get(`/api/bills/${id}/export?format=${format}`);
    showToast(`账单已导出为 ${format.toUpperCase()} 格式`, 'success');
    loadBills();
  } catch (e) {
    showToast('导出失败', 'warning');
  }
}

async function deleteBill(id) {
  if (!confirm('确定删除该账单？')) return;
  try {
    await API.del(`/api/bills/${id}`);
    showToast('账单已删除', 'success');
    loadBills();
  } catch (e) {
    showToast('删除失败', 'warning');
  }
}

document.addEventListener('DOMContentLoaded', function() {
  loadBills();
  loadFilterOptions();
});
