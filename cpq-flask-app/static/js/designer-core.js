// ========== Bill Designer Core ==========

let currentReportType = 'group';
let rowFields = [];
let colFields = [];
let valueFields = [];
let sortConfigs = [];
let fieldCategories = [];
let fieldMeta = {};  // {fieldName: {key, type}} — populated from /api/data/field_meta
let previewData = [];
let currentTemplateId = null;

// ========== INIT ==========
async function initDesigner() {
  await loadFieldMeta();
  await loadFieldList();
  await loadDataOptions();
  initFilterTree();
  allFields = fieldCategories.flatMap(c => c.fields.map(f => f.name));

  if (INITIAL_TEMPLATE) {
    loadTemplateData(INITIAL_TEMPLATE);
  } else {
    rowFields = [];
    colFields = [];
    valueFields = [];
    sortConfigs = [];
  }

  renderDropZones();
  loadPreview();
}

async function loadFieldMeta() {
  try {
    const meta = await API.get('/api/data/field_meta');
    meta.forEach(m => { fieldMeta[m.name] = { key: m.key, type: m.type }; });
  } catch (e) {
    console.error('Failed to load field meta:', e);
  }
}

async function loadFieldList() {
  try {
    fieldCategories = await API.get('/api/data/fields');
    renderFieldList();
  } catch (e) {
    console.error('Failed to load fields:', e);
  }
}

async function loadDataOptions() {
  try {
    const customers = await API.get('/api/data/customers');
    const periods = await API.get('/api/data/periods');
    const custSel = document.getElementById('dataCustomer');
    const periodSel = document.getElementById('dataPeriod');
    if (custSel) {
      custSel.innerHTML = customers.map(c => `<option>${c}</option>`).join('');
    }
    if (periodSel) {
      periodSel.innerHTML = periods.map(p => `<option>${p}</option>`).join('');
    }
  } catch (e) {
    console.error('Failed to load options:', e);
  }
}

function loadTemplateData(tmpl) {
  currentTemplateId = tmpl.id;
  currentReportType = tmpl.report_type;
  rowFields = tmpl.row_fields || [];
  colFields = tmpl.col_fields || [];
  valueFields = (tmpl.value_fields || []).map(vf =>
    typeof vf === 'string' ? { field: vf, agg: 'SUM', direction: 'column' } :
    { ...vf, direction: vf.direction || 'column' }
  );
  sortConfigs = tmpl.sort_configs || [];
  if (tmpl.filter_tree) {
    filterTree = tmpl.filter_tree;
    renderFilter();
  }

  document.querySelectorAll('.report-type-tab').forEach(t => t.classList.remove('active'));
  const activeTab = document.querySelector(`[data-rtype="${currentReportType}"]`);
  if (activeTab) activeTab.classList.add('active');
  document.getElementById('colDimSection').style.display = currentReportType === 'cross' ? '' : 'none';
}

// ========== FIELD LIST ==========
function renderFieldList() {
  const container = document.getElementById('fieldList');
  if (!container) return;
  let html = '<div class="recent-section"><div class="label">★ 最近使用</div></div><div id="recentFields" style="padding:0 0 4px"></div>';
  fieldCategories.forEach((cat, i) => {
    const isDim = cat.type === 'dimension';
    const icon = isDim ? '☰' : '#';
    const badge = isDim ? '<span class="cat-badge dim">维度</span>' : '<span class="cat-badge measure">度量</span>';
    const collapsed = '';
    html += `<div class="field-category">
      <div class="field-cat-header${collapsed}" onclick="toggleCategory(this)"><span>${icon} ${cat.name}</span>${badge}<span class="arrow">▼</span></div>
      <div class="field-cat-body">`;
    cat.fields.forEach(f => {
      html += `<div class="field-item" draggable="true" ondragstart="handleDragStart(event, '${f.name.replace(/'/g, "\\'")}')" data-field="${f.name.replace(/"/g, '&quot;')}" data-field-type="${f.type}"><span class="field-icon">${isDim ? '☰' : '#'}</span>${f.name}</div>`;
    });
    html += '</div></div>';
  });
  container.innerHTML = html;
}

function toggleCategory(el) {
  el.classList.toggle('collapsed');
}

function filterFields(query) {
  const items = document.querySelectorAll('.field-item');
  const cats = document.querySelectorAll('.field-category');
  if (!query) {
    items.forEach(i => i.style.display = '');
    cats.forEach(c => { c.style.display = ''; c.querySelector('.field-cat-header').classList.remove('collapsed'); });
    return;
  }
  const q = query.toLowerCase();
  cats.forEach(c => {
    let hasVisible = false;
    c.querySelectorAll('.field-item').forEach(item => {
      if (item.textContent.toLowerCase().includes(q)) { item.style.display = ''; hasVisible = true; }
      else { item.style.display = 'none'; }
    });
    c.style.display = hasVisible ? '' : 'none';
    if (hasVisible) c.querySelector('.field-cat-header').classList.remove('collapsed');
  });
}

// ========== DRAG & DROP ==========
let draggedField = null;
function handleDragStart(e, field) {
  draggedField = field;
  e.dataTransfer.effectAllowed = 'copy';
  e.dataTransfer.setData('text/plain', field);
  e.target.style.opacity = '0.5';
  e.target.addEventListener('dragend', function reset() {
    e.target.style.opacity = '';
    e.target.removeEventListener('dragend', reset);
  });
}

function handleDragOver(e) {
  e.preventDefault();
  e.dataTransfer.dropEffect = 'copy';
  e.currentTarget.classList.add('drag-over');
}

function handleDragLeave(e) {
  e.currentTarget.classList.remove('drag-over');
}

function handleDrop(e, zone) {
  e.preventDefault();
  e.currentTarget.classList.remove('drag-over');
  const field = e.dataTransfer.getData('text/plain') || draggedField;
  if (!field) return;
  document.querySelectorAll('.field-item').forEach(el => el.style.opacity = '');
  if (zone === 'row') { if (!rowFields.includes(field)) { rowFields.push(field); } }
  else if (zone === 'col') { if (!colFields.includes(field)) { colFields.push(field); } }
  else if (zone === 'value') {
    if (!valueFields.find(v => v.field === field)) {
      showAggModal(field);
    }
  }
  renderDropZones();
  loadPreview();
  addRecentField(field);
}

// ========== AGGREGATION & VALUE SETTINGS ==========
let selectedValueIdx = -1; // currently selected value field index

function showAggModal(field) {
  // Add field to valueFields with defaults, then show settings panel
  const idx = valueFields.length;
  valueFields.push({ field, agg: 'SUM', direction: 'column' });
  selectedValueIdx = idx;
  renderDropZones();
  loadPreview();
  addRecentField(field);
  showValueSettings();
}

function showValueSettings() {
  if (selectedValueIdx < 0 || selectedValueIdx >= valueFields.length) return;
  const vf = valueFields[selectedValueIdx];
  const ft = fieldMeta[vf.field];
  const fieldType = ft ? ft.type : 'string';
  const isNumeric = fieldType === 'number';

  document.getElementById('vfsFieldName').textContent = vf.field;
  document.getElementById('vfsDirection').value = vf.direction || 'column';

  const aggFunctions = [
    { id: 'SUM', label: '求和 (SUM)', numericOnly: true },
    { id: 'COUNT', label: '计数 (COUNT)', numericOnly: false },
    { id: 'AVG', label: '平均 (AVG)', numericOnly: true },
    { id: 'DISTINCT_COUNT', label: '去重计数 (DISTINCT COUNT)', numericOnly: false },
    { id: 'MAX', label: '最大值 (MAX)', numericOnly: false },
    { id: 'MIN', label: '最小值 (MIN)', numericOnly: false },
    { id: 'DISTINCT_SUM', label: '去重后求和 (DISTINCT SUM)', numericOnly: true },
  ];

  let html = '';
  aggFunctions.forEach(af => {
    const disabled = af.numericOnly && !isNumeric;
    const cls = disabled ? 'agg-option disabled' : 'agg-option';
    const checked = vf.agg === af.id ? 'checked' : '';
    const hint = disabled ? ' <span class="agg-hint">仅数值字段</span>' : '';
    html += `<label class="${cls}">
      <input type="radio" name="vfsAggChoice" value="${af.id}" ${disabled ? 'disabled' : ''} ${checked} onchange="autoApplyValueSettings()">
      <span class="agg-label">${af.label}${hint}</span>
    </label>`;
  });
  document.getElementById('vfsAggOptions').innerHTML = html;
  document.getElementById('valueFieldSettings').style.display = '';
}

function autoApplyValueSettings() {
  if (selectedValueIdx < 0 || selectedValueIdx >= valueFields.length) return;
  const vf = valueFields[selectedValueIdx];
  vf.direction = document.getElementById('vfsDirection')?.value || 'column';
  const selected = document.querySelector('input[name="vfsAggChoice"]:checked');
  if (selected) vf.agg = selected.value;
  renderDropZones();
  loadPreview();
}

function closeValueSettings() {
  document.getElementById('valueFieldSettings').style.display = 'none';
  selectedValueIdx = -1;
}

function selectValueField(idx) {
  selectedValueIdx = idx;
  showValueSettings();
}

function confirmAggChoice() { /* kept for backward compat */ closeValueSettings(); }
function closeAggModal() { closeValueSettings(); }

function addRecentField(field) {
  const container = document.getElementById('recentFields');
  if (!container) return;
  const existing = container.querySelectorAll('.field-item');
  for (const el of existing) { if (el.textContent === field) { el.remove(); break; } }
  const ft = fieldMeta[field] || {};
  const div = document.createElement('div');
  div.className = 'field-item recent';
  div.draggable = true;
  div.setAttribute('data-field', field);
  div.setAttribute('data-field-type', ft.type || 'string');
  div.innerHTML = `<span class="field-icon">⊡</span>${field}`;
  div.addEventListener('dragstart', (e) => handleDragStart(e, field));
  container.prepend(div);
  if (container.children.length > 10) container.lastChild.remove();
}

// ========== DROP ZONES ==========
function renderDropZones() {
  renderRowZone();
  renderColZone();
  renderValueZone();
  updateSortConfig();
}

function renderRowZone() {
  const zone = document.getElementById('dropRow');
  if (!zone) return;
  if (rowFields.length === 0) { zone.innerHTML = '<span class="placeholder">拖拽字段到此处配置行维度...</span>'; return; }
  const isGroupMode = currentReportType === 'group';
  zone.innerHTML = rowFields.map((f, i) => {
    const indent = isGroupMode ? i * 16 : 0;
    const prefix = isGroupMode && i > 0 ? '<span style="color:var(--text-muted);font-size:10px;">↳ </span>' : '';
    const upArrow = i > 0 ? `<span class="chip-arrow" onclick="event.stopPropagation();moveField('row',${i},${i-1})" title="上移">▲</span>` : '<span class="chip-arrow disabled"></span>';
    const downArrow = i < rowFields.length - 1 ? `<span class="chip-arrow" onclick="event.stopPropagation();moveField('row',${i},${i+1})" title="下移">▼</span>` : '<span class="chip-arrow disabled"></span>';
    return `<span class="field-chip chip-sortable" style="margin-left:${indent}px" draggable="true" data-zone="row" data-idx="${i}"
        ondragstart="handleChipDragStart(event)" ondragover="handleChipDragOver(event)" ondragleave="handleChipDragLeave(event)" ondrop="handleChipDrop(event)">
      ${upArrow}${prefix}${f}
      <span class="remove" onclick="removeField('row',${i})">×</span>
      ${downArrow}
    </span>`;
  }).join('');
}

function renderColZone() {
  const zone = document.getElementById('dropCol');
  if (!zone) return;
  if (colFields.length === 0) { zone.innerHTML = '<span class="placeholder">拖拽字段到此处配置列维度...</span>'; return; }
  zone.innerHTML = colFields.map((f, i) => {
    const upArrow = i > 0 ? `<span class="chip-arrow" onclick="event.stopPropagation();moveField('col',${i},${i-1})" title="上移">▲</span>` : '<span class="chip-arrow disabled"></span>';
    const downArrow = i < colFields.length - 1 ? `<span class="chip-arrow" onclick="event.stopPropagation();moveField('col',${i},${i+1})" title="下移">▼</span>` : '<span class="chip-arrow disabled"></span>';
    return `<span class="field-chip chip-sortable" draggable="true" data-zone="col" data-idx="${i}"
        ondragstart="handleChipDragStart(event)" ondragover="handleChipDragOver(event)" ondragleave="handleChipDragLeave(event)" ondrop="handleChipDrop(event)">
      ${upArrow}${f}<span class="remove" onclick="removeField('col',${i})">×</span>${downArrow}
    </span>`;
  }).join('');
}

function renderValueZone() {
  const zone = document.getElementById('dropValue');
  if (!zone) return;
  if (valueFields.length === 0) { zone.innerHTML = '<span class="placeholder">拖拽数值字段到此处...</span>'; return; }
  zone.innerHTML = valueFields.map((vf, i) => {
    const upArrow = i > 0 ? `<span class="chip-arrow" onclick="event.stopPropagation();moveField('value',${i},${i-1})" title="上移">▲</span>` : '<span class="chip-arrow disabled"></span>';
    const downArrow = i < valueFields.length - 1 ? `<span class="chip-arrow" onclick="event.stopPropagation();moveField('value',${i},${i+1})" title="下移">▼</span>` : '<span class="chip-arrow disabled"></span>';
    const dirLabel = vf.direction === 'row' ? '↓↑' : '';
    const selClass = selectedValueIdx === i ? ' selected' : '';
    return `<span class="field-chip value-chip chip-sortable${selClass}" draggable="true" data-zone="value" data-idx="${i}"
        ondragstart="handleChipDragStart(event)" ondragover="handleChipDragOver(event)" ondragleave="handleChipDragLeave(event)" ondrop="handleChipDrop(event)"
        onclick="selectValueField(${i})">
      ${upArrow}${vf.field}<span class="agg-type">${vf.agg}</span>${dirLabel}<span class="remove" onclick="event.stopPropagation();removeField('value',${i})">×</span>${downArrow}
    </span>`;
  }).join('');
}

function moveField(zone, fromIdx, toIdx) {
  const arr = zone === 'row' ? rowFields : zone === 'col' ? colFields : valueFields;
  if (fromIdx < 0 || fromIdx >= arr.length || toIdx < 0 || toIdx >= arr.length) return;
  const [item] = arr.splice(fromIdx, 1);
  arr.splice(toIdx, 0, item);
  if (zone === 'value' && selectedValueIdx === fromIdx) selectedValueIdx = toIdx;
  else if (zone === 'value' && selectedValueIdx === toIdx) selectedValueIdx = fromIdx;
  renderDropZones();
  loadPreview();
}

function removeField(zone, idx) {
  if (zone === 'row') rowFields.splice(idx, 1);
  else if (zone === 'col') colFields.splice(idx, 1);
  else if (zone === 'value') {
    valueFields.splice(idx, 1);
    if (selectedValueIdx === idx) closeValueSettings();
    else if (selectedValueIdx > idx) selectedValueIdx--;
  }
  renderDropZones();
  loadPreview();
}

// Chip-to-chip drag sort
let chipDrag = null; // {zone, idx}
function handleChipDragStart(e) {
  const chip = e.currentTarget;
  chipDrag = { zone: chip.dataset.zone, idx: parseInt(chip.dataset.idx) };
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/plain', 'chip-reorder');
  chip.style.opacity = '0.4';
}
function handleChipDragOver(e) {
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
  e.currentTarget.classList.add('chip-drag-over');
}
function handleChipDragLeave(e) {
  e.currentTarget.classList.remove('chip-drag-over');
}
function handleChipDrop(e) {
  e.preventDefault();
  e.currentTarget.classList.remove('chip-drag-over');
  const targetZone = e.currentTarget.dataset.zone;
  const targetIdx = parseInt(e.currentTarget.dataset.idx);
  if (!chipDrag || chipDrag.zone !== targetZone) return;
  moveField(targetZone, chipDrag.idx, targetIdx);
  chipDrag = null;
}

// ========== SORT ==========
function updateSortConfig() {
  const container = document.getElementById('sortConfig');
  if (!container) return;
  if (sortConfigs.length === 0) {
    container.innerHTML = '<button class="btn btn-xs btn-outline" onclick="addSort()">+ 添加排序</button>';
    return;
  }
  const available = [...rowFields, ...valueFields.map(v => v.field)];
  let html = sortConfigs.map((sc, i) => {
    const opts = available.map(f => `<option ${sc.field === f ? 'selected' : ''}>${escHtml(f)}</option>`).join('');
    const dirOpts = ['升序 ▲', '降序 ▼'].map(d => `<option ${sc.dir === d ? 'selected' : ''}>${d}</option>`).join('');
    return `<div class="sort-row">
      <select onchange="sortConfigs[${i}].field=this.value;loadPreview();">${opts}</select>
      <select onchange="sortConfigs[${i}].dir=this.value;loadPreview();">${dirOpts}</select>
      <button class="btn btn-xs btn-ghost btn-danger" onclick="sortConfigs.splice(${i},1);updateSortConfig();loadPreview();">×</button>
    </div>`;
  }).join('');
  html += '<button class="btn btn-xs btn-outline" onclick="addSort()">+ 添加排序</button>';
  container.innerHTML = html;
}

function addSort() {
  const available = [...rowFields, ...valueFields.map(v => v.field)];
  if (available.length === 0) { showToast('请先配置行维度或值字段', 'warning'); return; }
  sortConfigs.push({ field: available[0], dir: '升序 ▲' });
  updateSortConfig();
}

// ========== REPORT TYPE ==========
function switchReportType(type) {
  if (type === 'multi') {
    showToast('多Sheet报表即将上线，敬请期待', 'warning');
    return;
  }
  currentReportType = type;
  document.querySelectorAll('.report-type-tab').forEach(t => t.classList.remove('active'));
  const tab = document.querySelector(`[data-rtype="${type}"]`);
  if (tab) tab.classList.add('active');
  document.getElementById('colDimSection').style.display = type === 'cross' ? '' : 'none';
  if (type === 'list') { valueFields = []; colFields = []; }
  renderDropZones();
  loadPreview();
}

// ========== PREVIEW ==========
async function loadPreview() {
  try {
    const result = await API.post('/api/reports/preview', {
      report_type: currentReportType,
      row_fields: rowFields,
      col_fields: colFields,
      value_fields: valueFields,
      filter_tree: filterTree,
      sort_configs: sortConfigs,
      limit: 20
    });
    previewData = result;
    renderPreview(result);
    refreshEstimate();
  } catch (e) {
    console.error('Preview load failed:', e);
    renderPreview(null);
  }
}

function renderPreview(reportData) {
  const table = document.getElementById('previewTable');
  if (!table) return;

  if (!reportData || (rowFields.length === 0 && valueFields.length === 0)) {
    table.innerHTML = '<tr><td colspan="10" style="text-align:center;padding:30px;color:var(--text-muted);">请配置行维度和值字段后查看预览</td></tr>';
    return;
  }

  if (reportData.type === 'list') {
    renderListPreview(table, reportData);
  } else if (reportData.type === 'group') {
    renderGroupPreview(table, reportData);
  } else if (reportData.type === 'cross') {
    renderCrossPreview(table, reportData);
  }

  applyStyle();
  const count = reportData.total_rows || 0;
  const shown = reportData.sample_mode ? Math.min(reportData.sample_limit || 20, count) : count;
  document.getElementById('previewCount').textContent = reportData.sample_mode ? `显示前 ${shown} 行` : `共 ${count} 行`;
}

function renderListPreview(table, data) {
  const columns = data.columns || [];
  const rows = data.rows || [];

  let html = '<thead><tr>';
  columns.forEach(c => { html += `<th>${escHtml(c)}</th>`; });
  html += '</tr></thead><tbody>';

  if (rows.length === 0) {
    html += '<tr><td colspan="' + columns.length + '" style="text-align:center;padding:30px;color:var(--text-muted);">所选范围内暂无数据</td></tr>';
  } else {
    rows.forEach(row => {
      html += '<tr>';
      row.forEach(val => {
        const display = val != null ? val : '-';
        const formatted = typeof val === 'number' ? val.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : display;
        const align = typeof val === 'number' ? 'text-align:right;' : '';
        html += `<td style="${align}">${escHtml(String(formatted))}</td>`;
      });
      html += '</tr>';
    });
  }
  html += '</tbody>';
  table.innerHTML = html;
}

function renderGroupPreview(table, data) {
  const groupFields = data.group_fields || [];
  const valueFieldsData = data.value_fields || [];
  const groups = data.groups || [];
  const grandTotal = data.grand_total || {};

  // Determine if any value field uses row-direction (从上到下)
  const useRowMode = valueFieldsData.some(vf => vf.direction === 'row');
  const allCols = useRowMode
    ? [...groupFields, '度量名称', '度量值']
    : [...groupFields, ...valueFieldsData.map(vf => `${vf.field}(${vf.agg})`)];

  let html = '<thead><tr>';
  allCols.forEach(c => { html += `<th>${escHtml(c)}</th>`; });
  html += '</tr></thead><tbody>';

  if (groups.length === 0) {
    html += '<tr><td colspan="' + allCols.length + '" style="text-align:center;padding:30px;color:var(--text-muted);">所选范围内暂无数据</td></tr>';
  } else {
    if (useRowMode) {
      html += renderGroupRowsExpanded(groups, groupFields.length, valueFieldsData, []);
    } else {
      html += renderGroupRows(groups, groupFields.length, valueFieldsData, []);
    }
    // Grand total
    if (useRowMode) {
      valueFieldsData.forEach((vf, vi) => {
        html += '<tr class="total-row">';
        if (vi === 0) {
          html += '<td><strong>总计</strong></td>';
          for (let i = 1; i < groupFields.length; i++) html += '<td></td>';
        } else {
          for (let i = 0; i < groupFields.length; i++) html += '<td></td>';
        }
        html += `<td>${escHtml(vf.field)}(${vf.agg})</td>`;
        const val = grandTotal[vf.field] || 0;
        html += `<td style="text-align:right;font-weight:700;">${Number(val).toLocaleString('zh-CN', {minimumFractionDigits:2, maximumFractionDigits:2})}</td>`;
        html += '</tr>';
      });
    } else {
      html += '<tr class="total-row">';
      html += '<td><strong>总计</strong></td>';
      for (let i = 1; i < groupFields.length; i++) html += '<td></td>';
      valueFieldsData.forEach(vf => {
        const val = grandTotal[vf.field] || 0;
        html += `<td style="text-align:right;font-weight:700;">${Number(val).toLocaleString('zh-CN', {minimumFractionDigits:2, maximumFractionDigits:2})}</td>`;
      });
      html += '</tr>';
    }
  }
  html += '</tbody>';
  table.innerHTML = html;
}

function renderGroupRowsExpanded(groups, numGroupCols, valueFieldsData, ancestorKeys) {
  let html = '';
  groups.forEach(g => {
    const depth = g.level || 0;
    const rows = g.rows || [];
    const children = g.children || [];
    const myKeys = ancestorKeys.slice(0, depth);
    myKeys.push(g.key);

    // Each detail row expands into one sub-row per value field
    rows.forEach((row, ri) => {
      valueFieldsData.forEach((vf, vi) => {
        html += '<tr>';
        for (let ci = 0; ci < numGroupCols; ci++) {
          if (ci < myKeys.length) {
            html += `<td>${ri === 0 && vi === 0 && ci === depth ? escHtml(myKeys[ci]) : ''}</td>`;
          } else {
            html += '<td></td>';
          }
        }
        html += `<td>${escHtml(vf.field)}(${vf.agg})</td>`;
        const key = (fieldMeta[vf.field] && fieldMeta[vf.field].key) || vf.field;
        const val = row[key];
        html += `<td style="text-align:right;">${val != null ? Number(val).toLocaleString('zh-CN', {minimumFractionDigits:2, maximumFractionDigits:2}) : '-'}</td>`;
        html += '</tr>';
      });
    });

    // Recurse into children
    if (children && children.length > 0) {
      html += renderGroupRowsExpanded(children, numGroupCols, valueFieldsData, myKeys);
    }

    // Subtotal row — one sub-row per value field, label on first
    if (g.subtotal && Object.keys(g.subtotal).length > 0) {
      valueFieldsData.forEach((vf, vi) => {
        html += '<tr class="subtotal-row">';
        if (vi === 0) {
          for (let ci = 0; ci < numGroupCols; ci++) {
            if (ci === depth) html += `<td><strong>${escHtml(g.key)} 小计</strong></td>`;
            else html += '<td></td>';
          }
        } else {
          for (let ci = 0; ci < numGroupCols; ci++) html += '<td></td>';
        }
        html += `<td>${escHtml(vf.field)}(${vf.agg})</td>`;
        const val = g.subtotal[vf.field] || 0;
        html += `<td style="text-align:right;font-weight:600;">${Number(val).toLocaleString('zh-CN', {minimumFractionDigits:2, maximumFractionDigits:2})}</td>`;
        html += '</tr>';
      });
    }
  });
  return html;
}

function renderGroupRows(groups, numGroupCols, valueFieldsData, ancestorKeys) {
  let html = '';
  groups.forEach(g => {
    const depth = g.level || 0;
    const rows = g.rows || [];
    const children = g.children || [];

    // Build the key chain for this group: ancestorKeys + [this group's key]
    const myKeys = ancestorKeys.slice(0, depth);
    myKeys.push(g.key);

    // Detail rows (only at leaf level)
    rows.forEach((row, ri) => {
      html += '<tr>';
      for (let ci = 0; ci < numGroupCols; ci++) {
        if (ci < myKeys.length) {
          // Show the group key for column `ci` only on first row
          html += `<td>${ri === 0 && ci === depth ? escHtml(myKeys[ci]) : ''}</td>`;
        } else {
          html += '<td></td>';
        }
      }
      // Value columns
      valueFieldsData.forEach(vf => {
        const key = (fieldMeta[vf.field] && fieldMeta[vf.field].key) || vf.field;
        const val = row[key];
        const display = val != null ? val : '-';
        const formatted = typeof val === 'number' ? Number(val).toLocaleString('zh-CN', {
          minimumFractionDigits: 2, maximumFractionDigits: 2
        }) : display;
        html += `<td style="text-align:right;">${formatted}</td>`;
      });
      html += '</tr>';
    });

    // Recurse into children with updated ancestor keys
    if (children && children.length > 0) {
      html += renderGroupRows(children, numGroupCols, valueFieldsData, myKeys);
    }

    // Subtotal
    if (g.subtotal && Object.keys(g.subtotal).length > 0) {
      html += '<tr class="subtotal-row">';
      for (let ci = 0; ci < numGroupCols; ci++) {
        if (ci === depth) {
          html += `<td><strong>${escHtml(g.key)} 小计</strong></td>`;
        } else {
          html += '<td></td>';
        }
      }
      valueFieldsData.forEach(vf => {
        const val = g.subtotal[vf.field] || 0;
        html += `<td style="text-align:right;font-weight:600;">${Number(val).toLocaleString('zh-CN', {
          minimumFractionDigits: 2, maximumFractionDigits: 2
        })}</td>`;
      });
      html += '</tr>';
    }
  });
  return html;
}

function renderCrossPreview(table, data) {
  const rowField = data.row_field || '';
  const colField = data.col_field || '';
  const valueField = data.value_field || {};
  const rowValues = data.row_values || [];
  const colValues = data.col_values || [];
  const matrix = data.matrix || {};
  const rowTotals = data.row_totals || {};
  const colTotals = data.col_totals || {};
  const grandTotal = data.grand_total || 0;

  let html = '<thead><tr>';
  html += `<th>${escHtml(rowField)} \\ ${escHtml(colField)}</th>`;
  colValues.forEach(cv => { html += `<th>${escHtml(cv)}</th>`; });
  html += '<th>合计</th>';
  html += '</tr></thead><tbody>';

  rowValues.forEach(rv => {
    html += `<tr><td>${escHtml(rv)}</td>`;
    colValues.forEach(cv => {
      const val = (matrix[rv] && matrix[rv][cv]) || 0;
      html += `<td style="text-align:right;">${Number(val).toLocaleString('zh-CN', {minimumFractionDigits:2, maximumFractionDigits:2})}</td>`;
    });
    const rt = rowTotals[rv] || 0;
    html += `<td style="text-align:right;font-weight:600;">${Number(rt).toLocaleString('zh-CN', {minimumFractionDigits:2, maximumFractionDigits:2})}</td>`;
    html += '</tr>';
  });

  // Column totals
  html += '<tr class="total-row"><td><strong>合计</strong></td>';
  colValues.forEach(cv => {
    const ct = colTotals[cv] || 0;
    html += `<td style="text-align:right;font-weight:700;">${Number(ct).toLocaleString('zh-CN', {minimumFractionDigits:2, maximumFractionDigits:2})}</td>`;
  });
  html += `<td style="text-align:right;font-weight:700;">${Number(grandTotal).toLocaleString('zh-CN', {minimumFractionDigits:2, maximumFractionDigits:2})}</td>`;
  html += '</tr></tbody>';
  table.innerHTML = html;
}

function switchPreviewTab(tab, el) {
  el.parentElement.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  el.classList.add('active');
  if (tab === 'full') {
    document.getElementById('previewCount').textContent = '加载全量数据...';
    setTimeout(async () => {
      try {
        const result = await API.post('/api/reports/preview', {
          report_type: currentReportType,
          row_fields: rowFields,
          col_fields: colFields,
          value_fields: valueFields,
          filter_tree: filterTree,
          sort_configs: sortConfigs,
          limit: 1000
        });
        previewData = result;
        renderPreview(result);
      } catch (e) { console.error(e); }
    }, 800);
  } else {
    loadPreview();
  }
}

// ========== FULL-SCREEN PREVIEW PANEL ==========
async function openPreviewPanel() {
  if (rowFields.length === 0 && valueFields.length === 0) {
    showToast('请先配置字段再预览', 'warning');
    return;
  }
  document.getElementById('previewPanel').style.display = 'flex';
  await loadPanelPreview('sample');
}

function closePreviewPanel() {
  document.getElementById('previewPanel').style.display = 'none';
}

async function switchPanelTab(tab, el) {
  el.parentElement.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  el.classList.add('active');
  await loadPanelPreview(tab);
}

async function loadPanelPreview(tab) {
  const table = document.getElementById('previewPanelTable');
  if (!table) return;
  table.innerHTML = '<tr><td colspan="10" style="text-align:center;padding:40px;color:var(--text-muted);">加载中...</td></tr>';
  try {
    const limit = tab === 'full' ? 5000 : 50;
    const result = await API.post('/api/reports/preview', {
      report_type: currentReportType,
      row_fields: rowFields,
      col_fields: colFields,
      value_fields: valueFields,
      filter_tree: filterTree,
      sort_configs: sortConfigs,
      limit
    });
    renderPanelPreview(result);
  } catch (e) {
    table.innerHTML = '<tr><td colspan="10" style="text-align:center;padding:40px;color:var(--text-muted);">加载预览失败</td></tr>';
  }
}

function renderPanelPreview(reportData) {
  const table = document.getElementById('previewPanelTable');
  if (!table) return;
  if (!reportData) {
    table.innerHTML = '<tr><td colspan="10" style="text-align:center;padding:40px;color:var(--text-muted);">暂无数据</td></tr>';
    return;
  }
  if (reportData.type === 'list') renderListPreview(table, reportData);
  else if (reportData.type === 'group') renderGroupPreview(table, reportData);
  else if (reportData.type === 'cross') renderCrossPreview(table, reportData);
}

// ESC key to close panels
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    const panel = document.getElementById('previewPanel');
    if (panel && panel.style.display === 'flex') closePreviewPanel();
    const vfs = document.getElementById('valueFieldSettings');
    if (vfs && vfs.style.display !== 'none') closeValueSettings();
  }
});

// ========== STYLE ==========
function applyStyle() {
  const thBg = document.getElementById('styleHeaderBg')?.value || '#1a2fff';
  const thBold = document.getElementById('styleHeaderBold')?.checked ?? true;
  const thSize = document.getElementById('styleHeaderSize')?.value || '12pt';
  const bodySize = document.getElementById('styleBodySize')?.value || '10pt';
  const zebra = document.getElementById('styleZebra')?.value || '浅灰条纹';
  const table = document.getElementById('previewTable');
  if (!table) return;
  const ths = table.querySelectorAll('th');
  ths.forEach(th => { th.style.background = thBg; th.style.color = '#fff'; th.style.fontWeight = thBold ? '700' : '500'; th.style.fontSize = thSize; });
  const tds = table.querySelectorAll('td');
  tds.forEach(td => { td.style.fontSize = bodySize; });
  if (zebra === '无') { table.classList.remove('zebra'); }
  else { table.classList.add('zebra'); }
}

// ========== TEMPLATE SAVE ==========
function saveTemplate() {
  if (rowFields.length === 0 && valueFields.length === 0) { showToast('请先配置字段再保存模板', 'warning'); return; }
  document.getElementById('saveTemplateModal').classList.add('open');
  document.getElementById('templateNameInput').focus();
}

async function confirmSaveTemplate() {
  const name = document.getElementById('templateNameInput').value.trim();
  if (!name) { showToast('请输入模板名称', 'warning'); return; }
  const data = {
    name,
    report_type: currentReportType,
    row_fields: rowFields,
    col_fields: colFields,
    value_fields: valueFields,
    filter_tree: filterTree,
    sort_configs: sortConfigs,
    style_config: getStyleConfig()
  };
  try {
    if (currentTemplateId && INITIAL_TEMPLATE && !INITIAL_TEMPLATE.is_example) {
      await API.put(`/api/templates/${currentTemplateId}`, data);
      showToast('模板已更新！', 'success');
    } else {
      const result = await API.post('/api/templates', data);
      currentTemplateId = result.id;
      showToast('模板已保存！下次在「我的模板」中直接使用', 'success');
    }
    document.getElementById('templateNameInput').value = '';
    closeModal('saveTemplateModal');
  } catch (e) {
    showToast('保存失败: ' + e.message, 'warning');
  }
}

function getStyleConfig() {
  return {
    headerStyle: document.getElementById('styleHeaderStyle')?.value,
    headerBg: document.getElementById('styleHeaderBg')?.value,
    headerFont: document.getElementById('styleHeaderFont')?.value,
    headerSize: document.getElementById('styleHeaderSize')?.value,
    headerBold: document.getElementById('styleHeaderBold')?.checked,
    bodyFont: document.getElementById('styleBodyFont')?.value,
    bodySize: document.getElementById('styleBodySize')?.value,
    zebra: document.getElementById('styleZebra')?.value,
    grid: document.getElementById('styleGrid')?.value,
    totalPos: document.getElementById('styleTotalPos')?.value,
    grandTotal: document.getElementById('styleGrandTotal')?.checked,
    totalBold: document.getElementById('styleTotalBold')?.checked,
    pageSize: document.getElementById('stylePageSize')?.value,
    pageHeader: document.getElementById('stylePageHeader')?.value,
    freeze: document.getElementById('styleFreeze')?.checked,
    numFormat: document.getElementById('styleNumFormat')?.value,
    dateFormat: document.getElementById('styleDateFormat')?.value,
    nullVal: document.getElementById('styleNullVal')?.value
  };
}

// ========== BILL GENERATION ==========
async function generateBill() {
  if (rowFields.length === 0 && valueFields.length === 0) { showToast('请至少配置行维度字段和值字段', 'warning'); return; }
  const customer = document.getElementById('dataCustomer')?.value || '';
  const period = document.getElementById('dataPeriod')?.value || '';
  const name = prompt('请输入账单名称：', `${customer}_${period}_费用账单`);
  if (!name) return;
  try {
    await API.post('/api/bills', {
      name,
      customer,
      period,
      report_type: currentReportType,
      template_id: currentTemplateId,
      filter_tree: filterTree,
      config_snapshot: {
        row_fields: rowFields,
        col_fields: colFields,
        value_fields: valueFields,
        sort_configs: sortConfigs,
        filter_tree: filterTree,
        style_config: getStyleConfig()
      }
    });
    showToast(`账单「${name}」已生成！`, 'success');
    setTimeout(() => { navTo('/bills'); }, 800);
  } catch (e) {
    showToast('生成失败: ' + e.message, 'warning');
  }
}

// ========== EXPORT ==========
function toggleExportMenu() {
  const menu = document.getElementById('exportMenu');
  menu.style.display = menu.style.display === 'none' ? '' : 'none';
}

async function exportBill(format) {
  document.getElementById('exportMenu').style.display = 'none';
  if (rowFields.length === 0 && valueFields.length === 0) {
    showToast('请先配置字段再导出', 'warning');
    return;
  }
  showToast('正在生成账单并导出...', 'success');

  const customer = document.getElementById('dataCustomer')?.value || '';
  const period = document.getElementById('dataPeriod')?.value || '';
  const name = `${customer}_${period}_${format.toUpperCase()}导出`.replace(/\s+/g, '_') || `导出_${new Date().toISOString().slice(0, 10)}`;

  try {
    const resp = await API.post('/api/bills', {
      name,
      customer,
      period,
      report_type: currentReportType,
      template_id: currentTemplateId,
      filter_tree: filterTree,
      config_snapshot: {
        row_fields: rowFields,
        col_fields: colFields,
        value_fields: valueFields,
        sort_configs: sortConfigs,
        filter_tree: filterTree,
        style_config: getStyleConfig()
      }
    });
    const billId = resp.id;
    window.open(`/api/bills/${billId}/export?format=${format}`, '_blank');
    showToast(`账单已生成并导出为 ${format.toUpperCase()}`, 'success');
  } catch (e) {
    showToast('导出失败: ' + e.message, 'warning');
  }
}

// Close export menu on outside click
document.addEventListener('click', (e) => {
  const menu = document.getElementById('exportMenu');
  if (menu && !e.target.closest('#exportMenu') && !e.target.closest('button[onclick*="toggleExportMenu"]')) {
    menu.style.display = 'none';
  }
});

// Close value settings on outside click (but not on value chip clicks)
document.addEventListener('click', (e) => {
  const panel = document.getElementById('valueFieldSettings');
  if (panel && panel.style.display !== 'none' &&
      !e.target.closest('#valueFieldSettings') &&
      !e.target.closest('.value-chip')) {
    closeValueSettings();
  }
});
