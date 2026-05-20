// ========== Template Gallery Logic ==========

function startDesigner(mode) {
  if (mode === 'blank') {
    window.location.href = '/designer';
  } else {
    const typeMap = {
      'example-list': 'list',
      'example-group': 'group',
      'example-cross': 'cross',
      'example-multi': 'multi'
    };
    const type = typeMap[mode] || 'group';
    window.location.href = `/designer?type=${type}`;
  }
}

async function loadTemplates() {
  try {
    const templates = await API.get('/api/templates');
    renderTemplateList(templates);
  } catch (e) {
    console.error('Failed to load templates:', e);
  }
}

function renderTemplateList(templates) {
  const tbody = document.getElementById('myTemplatesBody');
  const empty = document.getElementById('myTemplatesEmpty');
  const table = document.getElementById('myTemplatesTable');
  const countEl = document.getElementById('myTemplateCount');
  countEl.textContent = templates.length;

  if (templates.length === 0) {
    table.style.display = 'none';
    empty.style.display = '';
    return;
  }
  table.style.display = '';
  empty.style.display = 'none';

  tbody.innerHTML = templates.map(t => {
    const tagClass = t.report_type === 'group' ? 'group' : t.report_type === 'list' ? 'list' : t.report_type === 'cross' ? 'cross' : 'multi';
    const typeName = {list:'清单报表', group:'分组报表', cross:'交叉报表', multi:'多Sheet报表'}[t.report_type] || t.report_type;
    return `<tr>
      <td><strong>${escHtml(t.name)}</strong></td>
      <td><span class="type-tag ${tagClass}">${typeName}</span></td>
      <td>${t.created_at}</td><td>${t.updated_at}</td>
      <td class="actions">
        <button class="btn btn-xs btn-outline" onclick="useTemplate(${t.id})">使用</button>
        <button class="btn btn-xs btn-ghost" onclick="duplicateTemplate(${t.id})">复制</button>
        <button class="btn btn-xs btn-ghost btn-danger" onclick="deleteTemplate(${t.id})">删除</button>
      </td></tr>`;
  }).join('');
}

function useTemplate(id) {
  window.location.href = `/designer?template_id=${id}`;
}

async function duplicateTemplate(id) {
  try {
    await API.post(`/api/templates/${id}/duplicate`);
    showToast('模板已复制', 'success');
    loadTemplates();
  } catch (e) {
    showToast('复制失败', 'warning');
  }
}

async function deleteTemplate(id) {
  if (!confirm('确定删除该模板？')) return;
  try {
    await API.del(`/api/templates/${id}`);
    showToast('模板已删除', 'success');
    loadTemplates();
  } catch (e) {
    showToast('删除失败', 'warning');
  }
}

// Load templates on page init
document.addEventListener('DOMContentLoaded', loadTemplates);
