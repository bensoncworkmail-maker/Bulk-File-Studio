'use strict';
(() => {
 const template=`
  <header class="pb-header">
   <div class="pb-heading">
    <h1 id="pb-title">提示詞產生器</h1>
    <button class="btn btn-ghost" id="pb-close-panel" type="button" aria-label="關閉快捷面板" aria-keyshortcuts="Escape" title="關閉快捷面板（Esc）" hidden>關閉</button>
   </div>
   <div class="pb-switch" role="group" aria-label="快捷面板檢視">
    <button class="btn btn-secondary" type="button" data-pane="edit" aria-pressed="true" aria-controls="pb-editor">編輯</button>
    <button class="btn btn-secondary pb-quick-only" type="button" data-pane="templates" aria-pressed="false" aria-controls="pb-preview-pane">常用範本</button>
    <button class="btn btn-secondary" type="button" data-pane="preview" aria-pressed="false" aria-controls="pb-preview-pane">預覽</button>
   </div>
   <div class="pb-actions pb-header-actions" role="group" aria-label="提示詞工具列">
    <button class="btn btn-secondary" type="button" id="pb-other-view"></button>
    <details class="pb-toolbar-menu">
     <summary class="btn btn-ghost" aria-label="提示詞工具">工具</summary>
     <div class="pb-menu-items">
      <button class="btn btn-ghost" id="pb-import" type="button">匯入備份</button>
      <button class="btn btn-ghost" id="pb-backup" type="button">匯出備份</button>
      <button class="btn btn-ghost" id="pb-layout-edit" type="button" aria-controls="pb-layout-controls" aria-expanded="false">調整版面與底色</button>
      <button class="btn btn-ghost" id="pb-shortcuts" type="button">快捷鍵</button>
      <button class="btn btn-ghost" id="pb-theme" type="button">切換主題</button>
      <button class="btn btn-ghost" id="pb-settings" type="button">設定</button>
      <button class="btn btn-ghost" id="pb-reset" type="button">重設表單</button>
      <span class="outLabel">匯出提示詞</span>
      <button class="btn btn-ghost" data-export="txt" type="button">匯出 TXT</button>
      <button class="btn btn-ghost" data-export="md" type="button">匯出 Markdown</button>
      <button class="btn btn-ghost" data-export="html" type="button">匯出 HTML</button>
     </div>
    </details>
   </div>
  </header>
  <div class="pb-layout-controls pb-actions" id="pb-layout-controls" role="group" aria-label="調整版面與底色" hidden>
   <label for="pb-background">工作區底色 <input id="pb-background" type="color" value="#6486d8"></label>
   <button class="btn btn-ghost" id="pb-reset-background" type="button">使用主題底色</button>
   <button class="btn btn-ghost" id="pb-reset-sizes" type="button">還原區塊尺寸</button>
   <small>拖曳分隔線或用方向鍵調整，雙擊還原單區。</small>
   <button class="btn btn-secondary" id="pb-done-sizing" type="button">完成</button>
  </div>
  <div class="pb-layout">
   <section id="pb-editor" class="pb-column" aria-label="提示詞編輯" tabindex="0">
    <nav class="pb-jump" aria-label="編輯區段">
     <button type="button" data-jump="task">任務</button>
     <button type="button" data-jump="setup">範本與格式</button>
     <button type="button" data-jump="delivery">交付</button>
     <button type="button" data-jump="context">背景與原則</button>
     <button type="button" data-jump="validation">驗證</button>
     <button type="button" data-jump="advanced">進階</button>
    </nav>
    <section class="pb-card pb-stack pb-accent-card" aria-labelledby="pb-task-title">
     <div class="pb-field-header">
      <h2 id="pb-task-title">任務與需求</h2>
      <button class="btn btn-ghost" data-checklist type="button">加上開發檢查清單</button>
     </div>
     <div id="pb-task-size" class="pb-stack" data-pb-size="task" data-size-label="任務與需求">
      <div>
       <div class="pb-field-header">
        <label for="pb-objective">任務目標 <small class="pb-warning">必填</small></label><small id="pb-task-length"></small>
       </div>
       <textarea id="pb-objective" data-pb-size="objective" data-size-label="任務目標" aria-keyshortcuts="Control+Alt+1 Meta+Alt+1" rows="2" placeholder="例如：修正收合浮動工具後，搜尋面板無法開啟的問題。"></textarea>
      </div>
      <div>
       <div class="pb-field-header">
        <label for="pb-req">具體需求</label>
        <div class="pb-actions"><button type="button" class="btn btn-ghost pb-quick-only" id="pb-insert-snippet">插入片段</button>
        <button class="btn btn-ghost" id="pb-paste" type="button" aria-keyshortcuts="Control+Alt+V Meta+Alt+V">貼上需求</button></div>
       </div>
       <textarea id="pb-req" data-pb-size="req" data-size-label="具體需求" aria-keyshortcuts="Control+Alt+2 Meta+Alt+2" rows="4" placeholder="列出要修改的功能、重現步驟或預期行為。"></textarea>
      </div>
      <div class="pb-actions pb-task-actions" role="group" aria-label="常用任務">
       <button class="btn btn-ghost" data-preset="bug" type="button">修正問題</button>
       <button class="btn btn-ghost" data-preset="implement" type="button">實作功能</button>
       <button class="btn btn-ghost" data-preset="ui" type="button">改善介面</button>
       <button class="btn btn-ghost" data-preset="verify" type="button">回歸驗證</button>
       <button class="btn btn-ghost" data-preset="review" type="button">程式碼審查</button>
      </div>
     </div>
    </section>
    <details class="pb-card pb-group" data-view-group="setup">
     <summary>範本、語言與格式 <small id="pb-output-summary"></small></summary>
     <div id="pb-setup-size" class="pb-group-body pb-setup" data-pb-size="setup" data-size-label="範本、語言與格式">
      <div class="pb-preset-field">
       <label for="pb-preset">任務範本<select id="pb-preset"></select></label>
       <button class="btn btn-secondary" id="pb-apply-preset" type="button">套用</button>
      </div>
      <label for="pb-language">輸出語言<select id="pb-language"><option value="en">English</option><option value="zh">繁體中文</option></select></label>
      <label for="pb-format">輸出格式<select id="pb-format"><option value="structured">Markdown 分段</option><option value="compact">精簡文字</option></select></label>
      <small class="pb-setup-help">會記住這三項選擇。按「套用」即可載入任務範本內容。</small>
     </div>
    </details>
    <section class="pb-card pb-stack" aria-labelledby="pb-delivery-title">
     <div class="pb-field-header"><h2 id="pb-delivery-title">交付內容</h2><small id="pb-deliverables-count"></small></div>
     <div id="pb-delivery-size" class="pb-stack" data-pb-size="delivery" data-size-label="交付內容">
      <div class="pb-actions" role="group" aria-label="常用交付方式">
       <button class="btn btn-secondary" data-delivery="zip" aria-pressed="false" type="button">修改檔案 ZIP</button>
       <button class="btn btn-secondary" data-delivery="git" aria-pressed="false" type="button">Git 草稿 PR</button>
       <button class="btn btn-secondary" data-delivery="git-merge" aria-pressed="false" type="button">Git PR＋合併</button>
      </div>
      <div class="pb-actions" role="group" aria-label="圖文交付">
       <button class="btn btn-ghost" data-visual="diagram" type="button" aria-pressed="false">Mermaid 流程圖</button>
       <button class="btn btn-ghost" data-visual="illustration" type="button" aria-pressed="false">SVG／PNG 說明圖</button>
       <button class="btn btn-ghost" data-visual="visual-html" type="button" aria-pressed="false">HTML 圖文說明</button>
      </div>
      <div id="pb-git-field" class="pb-stack pb-git-fields" hidden>
       <div class="pb-field">
        <label for="pb-gitUrl">Git 儲存庫網址（選填）</label>
        <input id="pb-gitUrl" type="url" placeholder="https://github.com/owner/repository.git" aria-describedby="pb-git-error pb-git-memory-status" spellcheck="false">
        <small id="pb-git-error" class="pb-warning" hidden>請輸入完整且不含帳號密碼的 HTTP／HTTPS 網址。</small>
        <div class="pb-actions pb-git-memory-actions" role="group" aria-label="記住 Git 儲存庫網址">
         <button class="btn btn-secondary" id="pb-remember-git" type="button">記住網址</button>
         <button class="btn btn-ghost" id="pb-use-remembered-git" type="button" hidden>帶入已記住的網址</button>
         <button class="btn btn-ghost" id="pb-forget-git" type="button" hidden>清除記住的網址</button>
        </div>
        <small id="pb-git-memory-status" role="status"></small>
       </div>
       <div class="pb-field">
        <label for="pb-gitBase">PR 目標分支</label>
        <input id="pb-gitBase" type="text" placeholder="main" aria-describedby="pb-git-base-error" spellcheck="false">
        <small id="pb-git-base-error" class="pb-warning" hidden>請輸入有效的目標分支，例如 main 或 release/v2。</small>
       </div>
       <small id="pb-git-merge-hint" hidden>提示詞會要求必要審查與檢查通過後，合併到這個分支。</small>
      </div>
      <details class="pb-group pb-inline-group" data-view-group="delivery">
       <summary>更多交付項目與其他指令</summary>
       <div class="pb-group-body">
        <div id="pb-deliverables" class="pb-checks"></div>
        <label for="pb-extra">其他指令</label>
        <textarea id="pb-extra" data-pb-size="extra" data-size-label="其他指令" rows="2" placeholder="例如：用繁體中文說明修改內容。"></textarea>
       </div>
      </details>
     </div>
    </section>
    <details class="pb-card pb-group" data-view-group="context">
     <summary>系統背景與開發原則</summary>
     <div class="pb-group-body" id="pb-contextGroup-size" data-pb-size="contextGroup" data-size-label="系統背景與開發原則">
      <label for="pb-context">系統背景</label>
      <textarea id="pb-context" data-pb-size="context" data-size-label="系統背景" rows="2" placeholder="例如：以附件中的最新原始碼為準。"></textarea>
      <strong class="pb-insert-title">快速插入背景</strong>
      <div id="pb-context-chips" class="pb-stack" aria-label="常用系統背景"></div>
      <fieldset class="pb-rules">
       <legend>規範文件</legend>
       <div class="pb-actions">
        <label>適用範圍 <select id="pb-rule-scope"></select></label>
        <button type="button" id="pb-rule-choose" class="btn btn-secondary">選擇 Markdown</button>
        <button type="button" id="pb-rule-reload" class="btn btn-ghost" disabled>重新讀取</button>
       </div>
       <div id="pb-rule-files"></div>
       <p id="pb-rule-status" class="pb-hint" role="status">選取後會將規範原文加入提示詞。本次視窗關閉後需重新選取。</p>
      </fieldset>
      <strong class="pb-insert-title">開發原則</strong>
      <div id="pb-principles" class="pb-checks"></div>
      <label for="pb-constraints">自訂限制</label>
      <textarea id="pb-constraints" data-pb-size="constraints" data-size-label="自訂限制" rows="2"></textarea>
     </div>
    </details>
    <details class="pb-card pb-group" data-view-group="validation">
     <summary>分析與驗證 <small id="pb-validation-count"></small></summary>
     <div class="pb-group-body" id="pb-validation-size" data-pb-size="validation" data-size-label="分析與驗證">
      <div id="pb-validation" class="pb-checks"></div>
      <label for="pb-acceptance">額外驗收標準</label>
      <textarea id="pb-acceptance" data-pb-size="acceptance" data-size-label="額外驗收標準" rows="2"></textarea>
     </div>
    </details>
    <details id="pb-advanced" class="pb-card pb-group">
     <summary>進階設定</summary>
     <div class="pb-actions">
      <button type="button" class="btn btn-secondary" data-advanced="layout-edit">調整版面與底色</button>
      <button type="button" class="btn btn-secondary" data-advanced="shortcuts">快捷鍵</button>
      <button type="button" class="btn btn-secondary" data-advanced="settings">設定</button>
     </div>
    </details>
   </section>
   <div id="pb-split"></div>
   <aside id="pb-preview-pane" class="pb-column" aria-label="預覽與常用範本" tabindex="0">
    <section class="pb-card pb-stack pb-preview-card" aria-labelledby="pb-preview-title">
     <div class="pb-field-header pvHeader"><h2 id="pb-preview-title"><label for="pb-preview">即時預覽</label></h2><small id="pb-pending-goal">尚未填寫任務目標</small><small id="pb-char-count"></small><button class="btn btn-ghost" id="pb-select" type="button">全選</button></div>
     <div id="pb-output-tags" aria-label="目前輸出設定"></div>
     <textarea id="pb-preview" data-pb-size="preview" data-size-label="即時預覽" readonly rows="13" spellcheck="false"></textarea>

    </section>
    <details class="pb-card pb-group" data-view-group="templates">
     <summary>我的常用範本 <small id="pb-saved-count"></small></summary>
     <div class="pb-group-body pb-stack" id="pb-templates-size" data-pb-size="templates" data-size-label="我的常用範本">
      <div class="pb-find-row">
       <input id="pb-template-query" type="search" maxlength="80" aria-label="搜尋範本" placeholder="搜尋範本名稱">
       <select id="pb-template-filter" aria-label="範本內容"><option value="">所有範本</option><option value="settings">僅設定</option><option value="task">含任務文字</option></select>
      </div>
      <div class="pb-field"><label for="pb-template-list">已儲存的範本</label><select id="pb-template-list" size="4"></select></div>
      <div class="pb-impact">
       <p id="pb-template-summary" role="status"></p>
       <p id="pb-template-impact"></p>
      </div>
      <div class="pb-actions" role="group" aria-label="所選範本">
       <button class="btn btn-primary" id="pb-apply-template" type="button">套用所選</button>
       <button class="btn btn-secondary" id="pb-replace-template" type="button">用目前設定取代</button>
       <button class="btn btn-ghost" id="pb-delete-template" type="button">刪除</button>
      </div>
      <form id="pb-template-form" class="pb-stack">
       <label class="pb-template-option"><input id="pb-include-task" type="checkbox" aria-describedby="pb-template-help">儲存或取代時一併包含任務文字</label>
       <small id="pb-template-help">預設只儲存設定，套用時會保留目前的任務目標與具體需求。</small>
       <div class="pb-actions pb-template-fields">
        <div class="pb-field">
         <label for="pb-template-name">範本名稱</label>
         <input id="pb-template-name" type="text" maxlength="80" required>
        </div>
        <button class="btn btn-secondary" id="pb-save-template" type="submit">另存為新範本</button>
       </div>
      </form>

     </div>
    </details>
   </aside>
  </div>
  <footer class="pb-footer">
   <div class="pb-actions pb-readiness">
    <p id="pb-preview-notice" role="status"></p>
    <button class="btn btn-ghost" id="pb-fix-field" type="button" hidden></button>
   </div>
   <div class="pb-actions pb-footer-actions">
    <div class="pb-actions pb-draft">
     <label><input id="pb-autosave" type="checkbox" aria-describedby="pb-storage-status">記住草稿</label>
     <small id="pb-storage-status"></small>
    </div>
    <button class="btn btn-primary" id="pb-copy" type="button" aria-keyshortcuts="Control+Enter Meta+Enter">複製提示詞</button>
   </div>
  </footer>
  <dialog id="pb-shortcut-help" aria-labelledby="pb-shortcut-title">
   <h2 id="pb-shortcut-title">提示詞產生器快捷鍵</h2>
   <dl id="pb-shortcut-list"></dl>
   <button class="btn btn-ghost" id="pb-close-shortcut-help" type="button">關閉</button>
  </dialog>
  <p id="pb-notice" role="status" hidden></p>
 `;
 window.promptBuilderView=Object.freeze({render(root){root.innerHTML=template;}});
})();
