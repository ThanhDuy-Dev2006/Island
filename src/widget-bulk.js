/* Batch edits use the same revision-aware widget save queue as individual edits. */
const bulkWidgetIds = new Set();
let bulkWidgetSaving = false;
function renderBulkWidgetControls(activeList) {
  for (const id of bulkWidgetIds) if (!placedWidgets.some(w=>w.id===id)) bulkWidgetIds.delete(id);
  let panel = document.getElementById('widgetBulkControls');
  if (!panel) {
    panel = document.createElement('section'); panel.id='widgetBulkControls'; panel.className='dwg-bulk';
    panel.setAttribute('aria-label','Chỉnh sửa nhiều widget');
    panel.innerHTML=`<div class="dwg-bulk-heading"><strong>Chỉnh sửa nhiều widget</strong><span id="widgetBulkCount" role="status"></span></div>
      <div class="dwg-bulk-actions"><button type="button" class="dwe-btn" id="widgetBulkAll">Chọn tất cả</button><button type="button" class="dwe-btn" id="widgetBulkClear">Bỏ chọn</button></div>
      <label class="dwg-bulk-field">Kích thước<select id="widgetBulkSize" class="dwe-select"><option value="">Giữ nguyên</option><option value="sm">Nhỏ (S)</option><option value="md">Chuẩn (M)</option><option value="lg">Rộng (L)</option></select></label>
      <label class="dwg-bulk-field"><span><input type="checkbox" id="widgetBulkUseColor1"> Đổi màu chính</span><input type="color" id="widgetBulkColor1" value="#ffffff" aria-label="Màu chính cho các widget đã chọn"></label>
      <label class="dwg-bulk-field"><span><input type="checkbox" id="widgetBulkUseColor2"> Đổi màu nhấn</span><input type="color" id="widgetBulkColor2" value="#ff896b" aria-label="Màu nhấn cho các widget đã chọn"></label>
      <button type="button" class="dwe-btn primary" id="widgetBulkApply">Áp dụng cho widget đã chọn</button>`;
    activeList.before(panel);
    panel.querySelector('#widgetBulkAll').onclick=()=>{placedWidgets.forEach(w=>bulkWidgetIds.add(w.id));renderGallery();};
    panel.querySelector('#widgetBulkClear').onclick=()=>{bulkWidgetIds.clear();renderGallery();};
    panel.querySelector('#widgetBulkApply').onclick=()=>applyBulkWidgetEdits();
    [1,2].forEach(n=>panel.querySelector(`#widgetBulkColor${n}`).addEventListener('input',()=>{panel.querySelector(`#widgetBulkUseColor${n}`).checked=true;}));
  }
  panel.hidden=!placedWidgets.length;
  panel.querySelector('#widgetBulkCount').textContent=`Đã chọn ${bulkWidgetIds.size}`;
  panel.querySelectorAll('button,input,select').forEach(e=>e.disabled=bulkWidgetSaving);
  panel.querySelector('#widgetBulkApply').disabled=bulkWidgetSaving||!bulkWidgetIds.size;
  activeList.querySelectorAll('.dwg-active-row').forEach((row,i)=>{
    const w=placedWidgets[i]; if(!w)return;
    row.classList.toggle('is-bulk-selected',bulkWidgetIds.has(w.id));
    const input=document.createElement('input'); input.type='checkbox';input.className='dwg-bulk-check';
    input.checked=bulkWidgetIds.has(w.id);input.disabled=bulkWidgetSaving;input.dataset.widgetId=w.id;
    input.setAttribute('aria-label',`Chọn ${w.title||getWidgetMeta(w.type).title} để chỉnh sửa nhiều`);
    input.onchange=()=>{input.checked?bulkWidgetIds.add(w.id):bulkWidgetIds.delete(w.id);renderGallery();};
    row.prepend(input);
  });
}
async function applyBulkWidgetEdits() {
  if(bulkWidgetSaving||!bulkWidgetIds.size)return false;
  const panel=document.getElementById('widgetBulkControls');if(!panel)return false;
  const size=panel.querySelector('#widgetBulkSize').value;
  const colors={};[1,2].forEach(n=>{if(panel.querySelector(`#widgetBulkUseColor${n}`).checked)colors[`color${n}`]=panel.querySelector(`#widgetBulkColor${n}`).value;});
  if(!size&&!Object.keys(colors).length){showUndoToast('Chọn kích thước hoặc màu sắc cần đổi',false);return false;}
  const before=JSON.parse(JSON.stringify(placedWidgets));
  const count=placedWidgets.filter(w=>bulkWidgetIds.has(w.id)).length;
  placedWidgets=placedWidgets.map(w=>{
    if(!bulkWidgetIds.has(w.id))return w;
    const next={...w,opts:{...w.opts,...colors}};
    if(size){next.size=size;next.monitorLayouts=Object.fromEntries(Object.entries(w.monitorLayouts||{}).map(([id,l])=>[id,{...l,size}]));}
    return next;
  });
  const applied=JSON.stringify(placedWidgets);bulkWidgetSaving=true;renderWidgets();renderGallery();
  try {
    const saved=await saveWidgetsData();
    if(!saved){if(JSON.stringify(placedWidgets)===applied){placedWidgets=before;renderWidgets();}return false;}
    showUndoToast(`Đã chỉnh kích thước và màu cho ${count} widget`,false);return true;
  } finally {bulkWidgetSaving=false;renderGallery();}
}
