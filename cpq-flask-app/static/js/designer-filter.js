// ========== Filter Builder ==========

let filterTree = null;
let filterNodeCounter = 0;
let allFields = [];

function initFilterTree() {
  filterNodeCounter = 0;
  filterTree = { id: 'root', logic: 'AND', conditions: [], groups: [] };
  renderFilter();
}

function toggleFilter() {
  const body = document.getElementById('filterBody');
  const arrow = document.getElementById('filterArrow');
  const isOpen = body.style.display !== 'none';
  body.style.display = isOpen ? 'none' : 'block';
  arrow.textContent = isOpen ? '▶' : '▼';
}

function renderFilter() {
  const root = document.getElementById('filterRoot');
  if (!root) return;
  root.innerHTML = renderFilterGroup(filterTree, true);
  updateFilterSummary();
}

function renderFilterGroup(group, isRoot) {
  const gid = group.id || ('g' + (++filterNodeCounter));
  group.id = gid;
  let html = `<div class="filter-group" data-fid="${gid}" style="${isRoot ? '' : 'margin-left:20px;border-left:2px solid var(--primary-light);padding-left:12px;'}">
    <div class="group-header">
      <span class="logic-toggle${group.logic === 'OR' ? ' or' : ''}" onclick="toggleGroupLogic('${gid}')">${group.logic}</span>
      <span class="group-label">条件组</span>
      ${!isRoot ? `<button class="btn btn-xs btn-ghost btn-danger" onclick="removeFilterGroup('${gid}')" style="margin-left:auto;">删除组</button>` : ''}
    </div>`;
  const allItems = [];
  group.conditions.forEach((c, i) => allItems.push({ type: 'cond', idx: i }));
  group.groups.forEach((g, i) => allItems.push({ type: 'group', idx: i, gid: g.id }));
  allItems.forEach((item, ci) => {
    if (ci > 0) {
      html += `<div class="filter-row logic-sep"><span class="logic-connector">${group.logic}</span></div>`;
    }
    if (item.type === 'cond') {
      html += renderFilterRow(group.conditions[item.idx], item.idx, gid);
    } else {
      html += renderFilterGroup(group.groups[item.idx], false);
    }
  });
  html += `<div class="filter-actions">
    <button class="btn btn-xs btn-outline" onclick="addFilterCondition('${gid}')">+ 添加条件</button>
    <button class="btn btn-xs btn-outline" onclick="addFilterGroup('${gid}')">+ 添加条件组</button>
  </div></div>`;
  return html;
}

function renderFilterRow(cond, idx, gid) {
  const fieldOpts = allFields.map(f => `<option ${cond.field === f ? 'selected' : ''}>${escHtml(f)}</option>`).join('');
  const ops = ['等于','不等于','包含','不包含','为空','不为空','大于','大于等于','小于','小于等于','介于','开头是','结尾是'];
  const opOpts = ops.map(o => `<option ${cond.op === o ? 'selected' : ''}>${o}</option>`).join('');
  return `<div class="filter-row" data-cid="c_${gid}_${idx}">
    <select onchange="updateCondField('${gid}',${idx},this.value)">${fieldOpts}</select>
    <select onchange="updateCondOp('${gid}',${idx},this.value)">${opOpts}</select>
    <input type="text" placeholder="输入值..." value="${escHtml(cond.val || '')}" onchange="updateCondVal('${gid}',${idx},this.value)" style="min-width:120px;">
    <button class="btn btn-xs btn-ghost btn-danger" onclick="removeFilterCondition('${gid}',${idx})">×</button>
  </div>`;
}

// Tree helpers
function findGroupById(tree, id) {
  if (tree.id === id) return tree;
  for (const g of tree.groups) {
    const found = findGroupById(g, id);
    if (found) return found;
  }
  return null;
}

function findParentGroupById(tree, childId) {
  for (const g of tree.groups) {
    if (g.id === childId) return tree;
    const found = findParentGroupById(g, childId);
    if (found) return found;
  }
  return null;
}

// Mutations
function addFilterCondition(gid) {
  const group = findGroupById(filterTree, gid) || filterTree;
  group.conditions.push({ field: (allFields[0] || ''), op: '等于', val: '' });
  renderFilter();
  refreshEstimate();
}

function addFilterGroup(gid) {
  const group = findGroupById(filterTree, gid) || filterTree;
  group.groups.push({ id: 'g' + (++filterNodeCounter), logic: 'AND', conditions: [{ field: (allFields[0] || ''), op: '等于', val: '' }], groups: [] });
  renderFilter();
  refreshEstimate();
}

function removeFilterCondition(gid, idx) {
  const group = findGroupById(filterTree, gid);
  if (group) { group.conditions.splice(idx, 1); }
  renderFilter();
  refreshEstimate();
}

function removeFilterGroup(gid) {
  const parent = findParentGroupById(filterTree, gid);
  if (parent) { parent.groups = parent.groups.filter(g => g.id !== gid); }
  renderFilter();
  refreshEstimate();
}

function toggleGroupLogic(gid) {
  const group = findGroupById(filterTree, gid);
  if (group) { group.logic = group.logic === 'AND' ? 'OR' : 'AND'; }
  renderFilter();
  refreshEstimate();
}

function updateCondField(gid, idx, val) {
  const group = findGroupById(filterTree, gid);
  if (group && group.conditions[idx]) group.conditions[idx].field = val;
  refreshEstimate();
}

function updateCondOp(gid, idx, val) {
  const group = findGroupById(filterTree, gid);
  if (group && group.conditions[idx]) group.conditions[idx].op = val;
  refreshEstimate();
}

function updateCondVal(gid, idx, val) {
  const group = findGroupById(filterTree, gid);
  if (group && group.conditions[idx]) group.conditions[idx].val = val;
  refreshEstimate();
}

function updateFilterSummary() {
  const totalConds = countConditions(filterTree);
  const summaryEl = document.getElementById('filterSummaryText');
  if (totalConds === 0) {
    summaryEl.textContent = '未设置数据筛选，将使用全部数据';
  } else {
    summaryEl.textContent = `已设 ${totalConds} 个条件`;
  }
}

function countConditions(tree) {
  let count = tree.conditions.length;
  for (const g of tree.groups) count += countConditions(g);
  return count;
}

async function refreshEstimate() {
  try {
    const result = await API.post('/api/data/estimate', { filter_tree: filterTree });
    document.getElementById('filterEstimate').innerHTML = `预估筛选结果：<strong>约 ${result.estimated.toLocaleString()} 条</strong>（全量 ${result.total} 条）`;
  } catch (e) {
    console.error('Estimate failed:', e);
  }
}

// Set filter tree from loaded template
function setFilterTree(tree) {
  if (tree) {
    filterTree = tree;
    renderFilter();
  }
}
