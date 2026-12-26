'use strict';

(() => {
  const defaultExclude = [
    '**/.git', '**/.dart_tool', '**/.fvm', '**/build',
    '**/.env', '**/.env.local', '**/.env.development', '**/.env.production', '**/.env.test', '**/.env.*.local'
  ].join('\n');
  const fields = ['name', 'filename', 'include', 'exclude'];
  const pageSize = 100;
  const outcomes = { included: '包含', excluded: '排除', missing: '未找到' };

  function create({ api, runTask, status, formatSize }) {
    const $ = id => document.getElementById('zip-create-' + id);
    const node = (tag, text) => {
      const element = document.createElement(tag);
      if (text !== undefined) element.textContent = text;
      return element;
    };
    let profiles,locations={savedTargets:[],targetDetails:[]};
    let id = '', source = '', target = '', busy = false, result, preview, page = 0, rows = [], filteredRows = [];
    let sourceTotal = 0, sourceError = '';
    const sourceChecks = new Map();
    const lines = (field = 'include') => $(field).value.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    const ruleName = value => value.replaceAll('\\', '/').replace(/^\.\//, '').replace(/\/$/, '').toLowerCase();
    const config = () => ({
      id, source, target, timestamp: $('timestamp').checked,
      ...Object.fromEntries(fields.map(field => [field, $(field).value]))
    });

    function controls(value = busy) {
      busy = value;
      const includeCount = lines().length;
      const needed = [
        !source && '來源資料夾', !includeCount && '包含規則',
        !target && '輸出資料夾', !$('filename').value.trim() && 'ZIP 檔名'
      ].filter(Boolean);
      const requiredMissing = preview?.missing.some(item => item.required);
      const ready = !needed.length;
      $('include-count').textContent = includeCount + ' 條';
      $('exclude-count').textContent = lines('exclude').length + ' 條';
      $('readiness').textContent = busy ? '' : !ready ? '尚需填寫 ' + needed.length + ' 項 · ' + needed.join('、') :
        requiredMissing ? '修正找不到的指定路徑後再建立。' :
        preview && !preview.files.length ? '沒有符合規則的檔案。' : '';
      const missing=!source?'source':!includeCount?'include':!target?'target':'filename';
      const hint=$('readiness');
      hint.tabIndex=busy||ready?-1:0;
      hint.onclick=busy||ready?null:()=>{const field=$(missing);field.closest?.('details')?.setAttribute('open','');field.focus();};
      hint.onkeydown=e=>{if(hint.onclick&&['Enter',' '].includes(e.key)){e.preventDefault();hint.onclick();}};
      $('source').textContent=source?'更換來源':'選擇來源資料夾';
      $('target').textContent=target?'更換輸出':'選擇輸出資料夾';
      $('save').disabled = busy || !ready || !$('name').value.trim();
      $('remove').disabled = busy || !id;
      $('quick-profile').disabled = busy || !profiles?.length;
      $('quick-target').disabled=busy||!locations.savedTargets.length;
      $('save-target').disabled=busy||!target;
      $('source-refresh').disabled = busy || !source;
      $('source-query').disabled = busy || !sourceChecks.size;
      $('preview-button').disabled = busy || !ready;
      $('run').disabled = busy || !ready || requiredMissing || Boolean(preview && !preview.files.length);
      $('prev').disabled = busy || page === 0;
      $('next').disabled = busy || (page + 1) * pageSize >= filteredRows.length;
    }

    function clearPreview() {
      preview = null;
      page = 0;
      rows = [];
      filteredRows = [];
      $('preview-panel').hidden = true;
      controls();
    }

    function renderProfiles() {
      const option = (label, value) => {
        const entry = node('option', label);
        entry.value = value;
        return entry;
      };
      $('profiles').replaceChildren(option('新增打包設定', ''), ...profiles.map(item => option(item.name, item.id)));
      $('profiles').value = id;
      const quick = $('quick-profile');
      const placeholder = option('常用打包設定', '');
      placeholder.disabled = true;
      quick.replaceChildren(placeholder, ...profiles.map(item =>
        option(item.id === id ? item.name + '（目前）' : item.name, item.id)));
      quick.value = '';
      quick.title = profiles.length ? '切換已儲存的打包設定' : '儲存打包設定後可在此切換';
    }

    function renderTargets() {
      const field=$('quick-target'),name=folder=>locations.targetDetails.find(item=>item.path===folder)?.name;
      const option=(label,value)=>{const entry=node('option',label);entry.value=value;return entry;};
      field.replaceChildren(option('選擇常用輸出位置',''),...window.locationOptions(locations.savedTargets,{name,current:target}));
      field.value='';field.title=target?'目前輸出：'+target:'選擇常用輸出位置';
      $('target-name').value=name(target)||'';
    }
    function renderPaths() {
      renderTargets();
      $('source-path').textContent = source || '尚未選擇來源';
      $('target-path').textContent = target || '尚未選擇輸出';
    }

    function syncChecks() {
      const selected = new Set(lines().map(ruleName));
      for (const [rule, { check }] of sourceChecks) check.checked = selected.has(ruleName(rule));
      filterSource();
    }

    function filterSource() {
      const query = $('source-query').value.trim().toLowerCase();
      let visible = 0, selected = 0;
      for (const [rule, { check, label }] of sourceChecks) {
        label.hidden = !rule.toLowerCase().includes(query);
        if (!label.hidden) visible++;
        if (check.checked) selected++;
      }
      $('source-items').hidden = !visible;
      const summary = !source ? '選擇來源資料夾後即可勾選。' :
        sourceError ? sourceError :
        !sourceTotal ? '來源沒有可勾選的第一層項目。' :
        !visible ? '找不到符合搜尋的項目。' :
        '顯示 ' + visible + ' 項 · 已勾選 ' + selected + ' 項';
      $('source-summary').textContent = summary +
        (sourceTotal > sourceChecks.size ? '（只載入前 ' + sourceChecks.size + ' 項，其餘可手動輸入）' : '');
    }

    async function loadSource() {
      sourceChecks.clear();
      sourceTotal = 0;
      sourceError = '';
      $('source-items').replaceChildren();
      $('source-items').hidden = true;
      if (!source) {
        filterSource();
        return;
      }
      $('source-summary').textContent = '讀取來源…';
      try {
        const { items, total } = await api.command('create-source-items', source);
        sourceTotal = total;
        const options = items.map(item => {
          const rule = item.name + (item.directory ? '/' : '');
          const label = node('label');
          const check = node('input');
          check.type = 'checkbox';
          check.disabled = busy;
          check.addEventListener('change', () => {
            const remaining = lines().filter(line => ruleName(line) !== ruleName(rule));
            if (check.checked) remaining.push(rule);
            $('include').value = remaining.join('\n');
            syncChecks();
            clearPreview();
          });
          sourceChecks.set(rule, { check, label });
          label.className = 'check-row';
          const name = node('span', item.name);window.zipGlyph?.(name,item.name,item.directory);
          name.className = 'zip-create-source-name';
          const kind = node('span', item.directory ? '資料夾' : '檔案');
          kind.className = 'zip-create-source-kind';
          label.append(check, name, kind);
          return label;
        });
        $('source-items').replaceChildren(...options);
      } catch (error) {
        sourceError = error.message;
      }
      syncChecks();
    }

    async function select(profile) {
      id = profile?.id || '';
      source = profile?.source || '';
      target = profile?.target || '';
      for (const field of fields) $(field).value = profile?.[field] ?? (field === 'exclude' ? defaultExclude : '');
      $('timestamp').checked = profile?.timestamp === true;
      $('source-query').value = '';
      $('preview-query').value = '';
      $('preview-filter').value = 'all';
      result = null;
      $('result').hidden = true;
      clearPreview();
      renderProfiles();
      renderPaths();
      await loadSource();
    }

    function renderPreviewPage() {
      const current = filteredRows.slice(page * pageSize, (page + 1) * pageSize);
      const tableRows = current.map(({ path, outcome, detail }) => {
        const tr = node('tr');
        const state = node('td', outcomes[outcome]);
        state.setAttribute('data-zip-outcome', outcome);
        tr.append(node('td', path), state, node('td', detail));window.zipGlyph?.(tr.querySelector('td'),path,path.endsWith('/'));
        return tr;
      });
      if (!tableRows.length) {
        const row = node('tr'), cell = node('td', '沒有符合篩選的項目。');
        cell.colSpan = 3;
        row.append(cell);
        tableRows.push(row);
      }
      $('preview-rows').replaceChildren(...tableRows);
      $('preview-table').scrollTop = 0;
      $('preview-page').textContent = filteredRows.length ?
        (page + 1) + '／' + Math.ceil(filteredRows.length / pageSize) + ' 頁 · ' + filteredRows.length + ' 項' : '0 項';
      controls();
    }

    function filterPreview() {
      const query = $('preview-query').value.trim().toLowerCase();
      const filter = $('preview-filter').value;
      page = 0;
      filteredRows = rows.filter(row => (filter === 'all' || row.outcome === filter) &&
        (!query || row.path.toLowerCase().includes(query) || row.detail.toLowerCase().includes(query)));
      renderPreviewPage();
    }

    const on = (id, task) => $(id).addEventListener('click', () => runTask(task));
    $('profiles').addEventListener('change', () => runTask(async()=>{await select(profiles.find(profile => profile.id === $('profiles').value));if(target)await api.command('create-remember-target',target);}));
    $('quick-profile').addEventListener('change', () => {
      const quick = $('quick-profile');
      const profile = profiles?.find(item => item.id === quick.value);
      quick.value = '';
      if (!profile || profile.id === id) return;
      return runTask(async () => {
        await select(profile);
        if(target)await api.command('create-remember-target',target);
        status('已載入打包設定「' + profile.name + '」。');
      });
    });
    for (const field of ['include', 'exclude', 'filename', 'timestamp']) {
      $(field).addEventListener('input', () => {
        if (field === 'include') syncChecks();
        clearPreview();
      });
    }
    $('name').addEventListener('input', () => controls());
    $('source-query').addEventListener('input', filterSource);
    $('preview-query').addEventListener('input', filterPreview);
    $('preview-filter').addEventListener('change', filterPreview);
    on('source-refresh', async () => {
      clearPreview();
      await loadSource();
      if (!sourceError) status('來源清單已重新整理。');
    });
    on('source', async () => {
      const picked = await api.command('create-choose-source', source);
      if (picked.canceled) return;
      source = picked.folder;
      $('source-query').value = '';
      clearPreview();
      renderPaths();
      await loadSource();
    });
    on('target', async () => {
      const picked = await api.command('create-choose-target', target);
      if (picked.canceled) return;
      target = picked.folder;
      clearPreview();
      renderPaths();
    });
    $('quick-target').addEventListener('change',()=>{
      const value=$('quick-target').value;$('quick-target').value='';
      if(value===''||locations.savedTargets[Number(value)]===target)return;
      return runTask(async()=>{
      const picked=await api.command('create-select-target',Number(value));
      target=picked.folder;clearPreview();renderPaths();status('已切換 ZIP 輸出位置；打包規則未變更。');
    });});
    on('save-target',async()=>{
      locations=await api.command('create-save-target',{folder:target,name:$('target-name').value});
      renderTargets();status('已儲存常用輸出位置。');
    });
    on('save', async () => {
      const saved = await api.command('create-save-profile', config());
      profiles = saved.profiles;
      id = saved.profile.id;
      $('name').value = saved.profile.name;
      $('filename').value = saved.profile.filename;
      renderProfiles();
      status('已儲存打包設定「' + saved.profile.name + '」。');
    });
    on('remove', async () => {
      const response = await api.command('create-remove-profile', id);
      if (response.canceled) return;
      profiles = response;
      await select();
      status('已移除打包設定。');
    });
    on('preview-button', async () => {
      clearPreview();
      preview = await api.command('create-preview', config());
      const required = preview.missing.some(item => item.required);
      rows = [
        ...preview.missing.map(item => ({
          path: item.rule, outcome: 'missing', detail: item.required ? '找不到指定路徑' : '沒有符合的檔案或資料夾'
        })),
        ...preview.files.map(item => ({ path: item.name, outcome: 'included', detail: formatSize(item.size) })),
        ...preview.excluded.map(item => ({ path: item.name, outcome: 'excluded', detail: item.reason }))
      ];
      $('preview-summary').textContent = '預計輸出 ' + preview.filename + (preview.renamed ? '（同名已加編號）' : '');
      $('preview-totals').textContent = '包含 ' + preview.files.length + ' 個檔案（' + formatSize(preview.totalSize) + '）' +
        ' · 排除 ' + preview.excludedCount + ' 項' +
        (preview.excludedCount > preview.excluded.length ? '（列出前 ' + preview.excluded.length + ' 項）' : '') +
        ' · 未找到 ' + preview.missing.length + ' 條規則';
      $('preview-panel').hidden = false;
      filterPreview();
      $('preview-panel').scrollIntoView({ block: 'start' });
      status(required ? '請修正找不到的指定路徑。' : preview.files.length ? '預覽完成。' : '沒有符合規則的檔案。', required);
    });
    $('prev').addEventListener('click', () => { page--; renderPreviewPage(); });
    $('next').addEventListener('click', () => { page++; renderPreviewPage(); });
    on('run', async () => {
      clearPreview();
      result = await api.command('create-run', config());
      if(!result.previewOnly)window.zipHistory?.record('建立 ZIP',[{relative:result.path,state:'成功',size:result.size}],result.path);
      $('result').hidden = false;
      $('result-path').textContent = result.path;
      $('result-summary').textContent = result.count + ' 個檔案 · ' + formatSize(result.size) +
        (result.renamed ? ' · 同名 ZIP 已保留' : '');
      $('result').scrollIntoView({ block: 'nearest' });
      status('已建立 ' + result.filename + (result.renamed ? '。同名 ZIP 已保留。' : '。'));
    });
    on('locate', async () => {
      await api.command('create-locate', result.path);
      status('已在檔案總管顯示 ' + result.filename + '。');
    });

    return {
      controls,
      capture:config,
      loadJob:job=>select({...job,id:''}),
      async useTarget(folder){target=(await api.command('create-remember-target',folder)).folder;clearPreview();renderPaths();},
      async activate() {
        const state=await api.command('target-state');
        if(state)locations=state;
        if (!profiles) {
          profiles = await api.command('create-profiles');
          await select(profiles[0]);
          if(locations.createTarget){
            try{target=(await api.command('create-remember-target',locations.createTarget)).folder;}
            catch{status('上次輸出資料夾已不存在，請重新選擇。',true);}
          }
        }
        renderPaths();controls();
      }
    };
  }

  window.zipCreateUI = { create };
})();
