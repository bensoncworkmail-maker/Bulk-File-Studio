'use strict';

(() => {
  const defaultExclude = [
    '**/.git', '**/.dart_tool', '**/.fvm', '**/build',
    '**/.env', '**/.env.local', '**/.env.development', '**/.env.production', '**/.env.test', '**/.env.*.local'
  ].join('\n');
  const fields = ['name', 'filename', 'include', 'exclude'];
  const pageSize = 100;

  function create({ api, runTask, status }) {
    const $ = id => document.getElementById('zip-create-' + id);
    const node = (tag, text) => {
      const element = document.createElement(tag);
      if (text !== undefined) element.textContent = text;
      return element;
    };
    let profiles;
    let id = '', source = '', target = '', busy = false, result, preview, page = 0, rows = [];
    const sourceChecks = new Map();
    const lines = () => $('include').value.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    const ruleName = value => value.replaceAll('\\', '/').replace(/^\.\//, '').replace(/\/$/, '').toLowerCase();
    const config = () => ({
      id, source, target, timestamp: $('timestamp').checked,
      ...Object.fromEntries(fields.map(field => [field, $(field).value]))
    });

    function controls(value = busy) {
      busy = value;
      const ready = Boolean(source && target && $('filename').value.trim() && $('include').value.trim());
      $('save').disabled = busy || !ready || !$('name').value.trim();
      $('remove').disabled = busy || !id;
      $('preview-button').disabled = busy || !ready;
      $('run').disabled = busy || !ready ||
        Boolean(preview && (!preview.files.length || preview.missing.some(item => item.required)));
      $('prev').disabled = busy || page === 0;
      $('next').disabled = busy || (page + 1) * pageSize >= rows.length;
    }

    function clearPreview() {
      preview = null;
      page = 0;
      rows = [];
      $('preview-panel').hidden = true;
      controls();
    }

    function renderProfiles() {
      const options = profiles.map(item => {
        const option = node('option', item.name);
        option.value = item.id;
        return option;
      });
      const blank = node('option', '新增打包設定');
      blank.value = '';
      $('profiles').replaceChildren(blank, ...options);
      $('profiles').value = id;
    }

    function renderPaths() {
      $('source-path').textContent = source || '尚未選擇來源';
      $('target-path').textContent = target || '尚未選擇輸出';
    }

    function syncChecks() {
      const selected = new Set(lines().map(ruleName));
      for (const [rule, check] of sourceChecks) check.checked = selected.has(ruleName(rule));
    }

    async function loadSource() {
      sourceChecks.clear();
      $('source-items').replaceChildren();
      $('source-summary').textContent = source ? '讀取來源…' : '選擇來源資料夾後即可勾選。';
      if (!source) return;
      try {
        const { items, total } = await api.command('create-source-items', source);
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
            clearPreview();
          });
          sourceChecks.set(rule, check);
          label.className = 'check-row';
          label.append(check, node('span', rule));
          return label;
        });
        $('source-items').replaceChildren(...options);
        $('source-summary').textContent = total > items.length ? '顯示前 ' + items.length + ' 項。其他路徑可手動輸入。' :
          total ? '' : '資料夾目前沒有檔案或子資料夾。';
        syncChecks();
      } catch (error) {
        $('source-summary').textContent = error.message;
      }
    }

    async function select(profile) {
      id = profile?.id || '';
      source = profile?.source || '';
      target = profile?.target || '';
      for (const field of fields) $(field).value = profile?.[field] ?? (field === 'exclude' ? defaultExclude : '');
      $('timestamp').checked = profile?.timestamp === true;
      result = null;
      $('result').hidden = true;
      clearPreview();
      renderProfiles();
      renderPaths();
      await loadSource();
    }

    function renderPreviewPage() {
      $('preview-rows').replaceChildren(...rows.slice(page * pageSize, (page + 1) * pageSize).map(([label, outcome]) => {
        const tr = node('tr');
        tr.append(node('td', label), node('td', outcome));
        return tr;
      }));
      $('preview-page').textContent = rows.length ? (page + 1) + '／' + Math.ceil(rows.length / pageSize) + ' 頁' : '沒有項目';
      controls();
    }

    const on = (id, task) => $(id).addEventListener('click', () => runTask(task));
    $('profiles').addEventListener('change', () => runTask(() => select(profiles.find(profile => profile.id === $('profiles').value))));
    for (const field of ['include', 'exclude', 'filename', 'timestamp']) {
      $(field).addEventListener('input', () => {
        if (field === 'include') syncChecks();
        clearPreview();
      });
    }
    $('name').addEventListener('input', () => controls());
    on('source', async () => {
      const picked = await api.command('create-choose-source', source);
      if (picked.canceled) return;
      source = picked.folder;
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
        ...preview.missing.map(item => [item.rule, item.required ? '找不到指定路徑' : '沒有符合的檔案或資料夾']),
        ...preview.files.map(item => [item.name, '包含 · ' + item.size.toLocaleString() + ' B']),
        ...preview.excluded.map(item => [item.name, item.reason])
      ];
      $('preview-summary').textContent = '預計輸出 ' + preview.filename + (preview.renamed ? '（同名已加編號）' : '') +
        ' · ' + preview.files.length + ' 個檔案 · ' + preview.totalSize.toLocaleString() + ' B' +
        (preview.excludedCount ? ' · 排除 ' + preview.excludedCount + ' 項' : '') +
        (preview.excludedCount > preview.excluded.length ? '（僅顯示前 ' + preview.excluded.length + ' 項）' : '');
      $('preview-panel').hidden = false;
      renderPreviewPage();
      $('preview-panel').scrollIntoView({ block: 'start' });
      status(required ? '請修正找不到的指定路徑。' : preview.files.length ? '預覽完成。' : '沒有符合規則的檔案。', required);
    });
    $('prev').addEventListener('click', () => { page--; renderPreviewPage(); });
    $('next').addEventListener('click', () => { page++; renderPreviewPage(); });
    on('run', async () => {
      clearPreview();
      result = await api.command('create-run', config());
      $('result').hidden = false;
      $('result-path').textContent = result.path;
      status('已建立 ' + result.filename + ' · ' + result.count + ' 個檔案' +
        (result.renamed ? '。同名 ZIP 已保留。' : '。'));
    });
    on('locate', async () => {
      await api.command('create-locate');
      status('已在檔案總管顯示 ' + result.filename + '。');
    });

    return {
      controls,
      async activate() {
        if (!profiles) {
          profiles = await api.command('create-profiles');
          await select(profiles[0]);
        }
      }
    };
  }

  window.zipCreateUI = { create };
})();
