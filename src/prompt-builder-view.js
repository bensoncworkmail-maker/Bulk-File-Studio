'use strict';
(() => {
 const template=`
  <header class="pb-header">
   <h1 id="pb-title">提示詞產生器</h1>
   <div class="pb-switch" role="group" aria-label="快捷面板檢視">
    <button type="button" data-pane="edit" aria-pressed="true" aria-controls="pb-editor">編輯</button>
    <button type="button" data-pane="preview" aria-pressed="false" aria-controls="pb-preview-pane">預覽</button>
   </div>
   <div class="pb-actions">
    <button type="button" id="pb-other-view"></button>
    <details class="pb-toolbar-menu">
     <summary>更多</summary>
     <div class="pb-menu-items">
      <button id="pb-import" type="button">匯入備份</button>
      <button id="pb-backup" type="button">匯出備份</button>
      <button id="pb-theme" type="button">切換主題</button>
      <button id="pb-settings" type="button">設定</button>
      <button id="pb-reset" type="button">重設表單</button>
     </div>
    </details>
    <button id="pb-copy" class="pb-primary" type="button" aria-keyshortcuts="Control+Enter Meta+Enter">複製提示詞</button>
   </div>
  </header>
  <div class="pb-layout">
   <section id="pb-editor" class="pb-column" aria-label="提示詞編輯" tabindex="0">
    <details class="pb-card pb-group" data-view-group="setup">
     <summary>範本、語言與格式 <small id="pb-output-summary"></small></summary>
     <div class="pb-group-body pb-setup">
      <div class="pb-preset-field">
       <label for="pb-preset">任務範本<select id="pb-preset"></select></label>
       <button id="pb-apply-preset" type="button">套用</button>
      </div>
      <label for="pb-language">輸出語言<select id="pb-language"><option value="en">English</option><option value="zh">繁體中文</option></select></label>
      <label for="pb-format">輸出格式<select id="pb-format"><option value="structured">Markdown 分段</option><option value="compact">精簡文字</option></select></label>
     </div>
    </details>
    <section class="pb-card pb-stack pb-accent-card" aria-labelledby="pb-task-title">
     <h2 id="pb-task-title">任務與需求</h2>
     <div class="pb-actions" aria-label="常用任務">
      <button data-checklist type="button">加上開發檢查清單</button>
      <button data-preset="bug" type="button">修正問題</button>
      <button data-preset="implement" type="button">實作功能</button>
      <button data-preset="ui" type="button">改善介面</button>
      <button data-preset="verify" type="button">回歸驗證</button>
      <button data-preset="review" type="button">程式碼審查</button>
     </div>
     <div>
      <label for="pb-objective">任務目標 <small class="pb-warning">必填</small></label>
      <textarea id="pb-objective" rows="2" placeholder="例如：修正收合浮動工具後，搜尋面板無法開啟的問題。"></textarea>
     </div>
     <div>
      <div class="pb-field-header">
       <label for="pb-req">具體需求</label>
       <button id="pb-paste" type="button">貼上需求</button>
      </div>
      <textarea id="pb-req" rows="4" placeholder="列出要修改的功能、重現步驟或預期行為。"></textarea>
     </div>
    </section>
    <section class="pb-card pb-stack" aria-labelledby="pb-delivery-title">
     <div class="pb-field-header"><h2 id="pb-delivery-title">交付內容</h2><small id="pb-deliverables-count"></small></div>
     <div class="pb-actions" aria-label="常用交付方式">
      <button data-delivery="zip" aria-pressed="false" type="button">修改檔案 ZIP</button>
      <button data-delivery="git" aria-pressed="false" type="button">Git 草稿 PR</button>
     </div>
     <div id="pb-git-field" hidden>
      <label for="pb-gitUrl">Git 儲存庫網址（選填）</label>
      <input id="pb-gitUrl" type="url" placeholder="https://github.com/owner/repository.git" aria-describedby="pb-git-error" spellcheck="false">
      <small id="pb-git-error" class="pb-warning" hidden>請輸入完整且不含帳號密碼的 HTTP／HTTPS 網址。</small>
     </div>
     <details class="pb-group pb-inline-group" data-view-group="delivery">
      <summary>更多交付項目與其他指令</summary>
      <div class="pb-group-body">
       <div id="pb-deliverables" class="pb-checks"></div>
       <label for="pb-extra">其他指令</label>
       <textarea id="pb-extra" rows="2" placeholder="例如：用繁體中文說明修改內容。"></textarea>
      </div>
     </details>
    </section>
    <details class="pb-card pb-group" data-view-group="context">
     <summary>系統背景與開發原則</summary>
     <div class="pb-group-body">
      <label for="pb-context">系統背景</label>
      <textarea id="pb-context" rows="2" placeholder="例如：以附件中的最新原始碼為準。"></textarea>
      <div id="pb-context-chips" class="pb-actions" aria-label="常用系統背景"></div>
      <div id="pb-principles" class="pb-checks"></div>
      <label for="pb-constraints">自訂限制</label>
      <textarea id="pb-constraints" rows="2"></textarea>
     </div>
    </details>
    <details class="pb-card pb-group" data-view-group="validation">
     <summary>分析與驗證 <small id="pb-validation-count"></small></summary>
     <div class="pb-group-body">
      <div id="pb-validation" class="pb-checks"></div>
      <label for="pb-acceptance">額外驗收標準</label>
      <textarea id="pb-acceptance" rows="2"></textarea>
     </div>
    </details>
   </section>
   <aside id="pb-preview-pane" class="pb-column" aria-label="預覽與常用範本" tabindex="0">
    <section class="pb-card pb-stack pb-accent-card">
     <div class="pb-field-header"><h2><label for="pb-preview">即時預覽</label></h2><small id="pb-char-count"></small></div>
     <textarea id="pb-preview" readonly rows="13" spellcheck="false"></textarea>
     <div class="pb-actions">
      <button id="pb-select" type="button">全選</button>
      <button data-export="txt" type="button">匯出 TXT</button>
      <button data-export="md" type="button">匯出 Markdown</button>
     </div>
    </section>
    <details class="pb-card pb-group" data-view-group="templates">
     <summary>我的常用範本 <small id="pb-saved-count"></small></summary>
     <div class="pb-group-body pb-stack">
      <form id="pb-template-form" class="pb-actions">
       <input id="pb-template-name" type="text" aria-label="範本名稱" placeholder="範本名稱" maxlength="80" required>
       <button id="pb-save-template" type="submit">儲存範本</button>
      </form>
      <ul id="pb-template-list" aria-label="已儲存的範本"></ul>
     </div>
    </details>
   </aside>
  </div>
  <footer class="pb-footer">
   <p id="pb-preview-notice" role="status"></p>
   <div class="pb-actions pb-draft">
    <label><input id="pb-autosave" type="checkbox">記住草稿</label>
    <small id="pb-storage-status"></small>
   </div>
  </footer>
  <p id="pb-notice" role="status" hidden></p>
 `;
 window.promptBuilderView=Object.freeze({render(root){root.innerHTML=template;}});
})();
