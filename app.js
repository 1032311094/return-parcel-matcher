/**
 * 退货不懵 · 前端交互层
 */
(function () {
  const {
    DEFAULT_DEMO_PARCELS,
    SAMPLE_SMS_BATCH,
    makeSvgParcelThumb,
    parsePickupMessages,
    loadLLMConfig,
    saveLLMConfig,
    callRealLLM,
    localParcelAssistant
  } = window.ParcelMatcherEngine;

  const STORE_KEY = "return_parcel_matcher_v1";
  let parcels = loadParcels();
  let activeCourier = "全部";
  let hideHanded = false;
  let draftPhoto = "";
  let toastTimer = null;

  const el = {
    pendingCount: document.getElementById("pendingCount"),
    handedCount: document.getElementById("handedCount"),
    tabs: document.querySelectorAll(".nav-tab"),
    panels: document.querySelectorAll(".tab-panel"),
    courierPills: document.getElementById("courierPills"),
    parcelGrid: document.getElementById("parcelGrid"),
    exportLogBtn: document.getElementById("exportLogBtn"),
    toggleHideHanded: document.getElementById("toggleHideHanded"),
    resetDemoBtn: document.getElementById("resetDemoBtn"),
    photoPicker: document.getElementById("photoPicker"),
    photoInput: document.getElementById("photoInput"),
    photoPreview: document.getElementById("photoPreview"),
    addForm: document.getElementById("addParcelForm"),
    fNick: document.getElementById("fNick"),
    fCourier: document.getElementById("fCourier"),
    fCode: document.getElementById("fCode"),
    fLoc: document.getElementById("fLoc"),
    fSlot: document.getElementById("fSlot"),
    fOrder: document.getElementById("fOrder"),
    fPhone: document.getElementById("fPhone"),
    fNote: document.getElementById("fNote"),
    smsInput: document.getElementById("smsInput"),
    fillSampleSmsBtn: document.getElementById("fillSampleSmsBtn"),
    parseSmsBtn: document.getElementById("parseSmsBtn"),
    parsedResults: document.getElementById("parsedResults"),
    chatMsgs: document.getElementById("chatMsgs"),
    chatForm: document.getElementById("chatForm"),
    chatInput: document.getElementById("chatInput"),
    qchips: document.querySelectorAll(".qchip"),
    openLlmBtn: document.getElementById("openLlmBtn"),
    llmStatusText: document.getElementById("llmStatusText"),
    llmModal: document.getElementById("llmModal"),
    closeLlmBtn: document.getElementById("closeLlmBtn"),
    llmEnabled: document.getElementById("llmEnabled"),
    llmBaseUrl: document.getElementById("llmBaseUrl"),
    llmModel: document.getElementById("llmModel"),
    llmKey: document.getElementById("llmKey"),
    saveLlmBtn: document.getElementById("saveLlmBtn"),
    toast: document.getElementById("toast")
  };

  function loadParcels() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
      if (Array.isArray(saved) && saved.length) return saved;
    } catch {}
    return JSON.parse(JSON.stringify(DEFAULT_DEMO_PARCELS));
  }

  function persistParcels() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(parcels)); } catch {}
  }

  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.remove("show"), 2300);
  }

  function esc(s) {
    return String(s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function courierClass(c) {
    if (c.includes("顺丰")) return "c-sf";
    if (c.includes("菜鸟")) return "c-cn";
    if (c.includes("京东")) return "c-jd";
    return "c-other";
  }

  function switchTab(id) {
    el.tabs.forEach((t) => t.classList.toggle("active", t.dataset.tab === id));
    el.panels.forEach((p) => p.classList.toggle("active", p.id === `tab-${id}`));
  }
  el.tabs.forEach((t) => t.addEventListener("click", () => switchTab(t.dataset.tab)));

  function renderBoard() {
    const pending = parcels.filter((p) => !p.handed);
    const handed = parcels.filter((p) => p.handed);
    el.pendingCount.textContent = `${pending.length} 件`;
    el.handedCount.textContent = `${handed.length} 件`;

    // Courier filter pills
    const counts = { "全部": pending.length };
    pending.forEach((p) => { counts[p.courier] = (counts[p.courier] || 0) + 1; });
    const allCouriers = ["全部", ...new Set(parcels.map((p) => p.courier))];
    if (!allCouriers.includes(activeCourier)) activeCourier = "全部";

    el.courierPills.innerHTML = "";
    allCouriers.forEach((c) => {
      const btn = document.createElement("button");
      btn.className = `cpill ${c === activeCourier ? "active" : ""}`;
      const cnt = counts[c] || 0;
      btn.textContent = c === "全部" ? `全部待取 (${cnt})` : `${c} (${cnt}待取)`;
      btn.addEventListener("click", () => {
        activeCourier = c;
        renderBoard();
      });
      el.courierPills.appendChild(btn);
    });

    // Filtered cards (pending first, then handed)
    const list = parcels
      .filter((p) => (activeCourier === "全部" || p.courier === activeCourier))
      .filter((p) => (!hideHanded || !p.handed))
      .sort((a, b) => Number(a.handed) - Number(b.handed));

    el.parcelGrid.innerHTML = "";
    if (!list.length) {
      el.parcelGrid.innerHTML = `<div class="card" style="grid-column:1/-1;text-align:center;color:var(--text-2);padding:34px;">🎉 当前筛选下没有待取退货包裹！门口已经清干净啦。</div>`;
      return;
    }

    list.forEach((p) => {
      const card = document.createElement("article");
      card.className = `parcel-card ${p.handed ? "handed" : ""}`;
      card.innerHTML = `
        <div class="parcel-body">
          <div class="parcel-photo">
            <img src="${p.photo || makeSvgParcelThumb("#334155", "#64748B", "退货包裹", p.nickname.slice(0, 5))}" alt="${esc(p.nickname)}" />
            <div class="parcel-loc-badge">📍 ${esc(p.location || "门口")}</div>
          </div>
          <div class="parcel-info">
            <div class="parcel-top-line">
              <span class="courier-badge ${courierClass(p.courier)}">${esc(p.courier)}</span>
              <span style="font-size:11.5px;color:var(--text-3);">${esc(p.handed ? p.handedAt : p.slot)}</span>
            </div>
            <div class="parcel-nick">${esc(p.nickname)}</div>
            <div class="parcel-meta">售后单：${esc(p.afterSaleNo || "—")}${p.courierPhone ? ` · <a href="tel:${esc(p.courierPhone.replace(/[^0-9+]/g, ""))}" style="color:var(--blue);text-decoration:none;font-weight:600;">📞 ${esc(p.courierPhone)}</a>` : ""}</div>
            <div class="code-strip">
              <div>
                <span class="code-label">${p.handed ? "已核验揽收码" : "给快递员报这个取件码"}</span>
                <span class="code-big">${esc(p.pickupCode)}</span>
              </div>
              <button class="btn btn-ghost btn-sm copy-code-btn">复制码</button>
            </div>
          </div>
        </div>
        <div class="parcel-footer">
          <span style="font-size:12px;color:var(--text-2);flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${esc(p.note)}">📝 ${esc(p.note || "核对好外观再交接")}</span>
          <label class="btn btn-ghost btn-sm" style="cursor:pointer;" title="为本包裹拍照或替换实物照">
            📷 拍照
            <input type="file" accept="image/*" capture="environment" class="card-photo-input" hidden />
          </label>
          <button class="btn ${p.handed ? "btn-undo" : "btn-handover"} toggle-hand-btn" style="flex:0 0 auto;">
            ${p.handed ? "↩ 恢复待取" : "✅ 已交快递员 · 划掉"}
          </button>
          <button class="btn btn-ghost btn-sm del-btn" title="删除该包裹">删</button>
        </div>
      `;

      card.querySelector(".card-photo-input").addEventListener("change", (ev) => {
        const file = ev.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          const img = new Image();
          img.onload = () => {
            const cv = document.createElement("canvas");
            const sc = Math.min(1, 360 / Math.max(img.width, img.height));
            cv.width = Math.round(img.width * sc);
            cv.height = Math.round(img.height * sc);
            cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
            p.photo = cv.toDataURL("image/jpeg", 0.78);
            persistParcels();
            renderBoard();
            showToast(`已更新「${p.nickname}」实物照片！`);
          };
          img.src = reader.result;
        };
        reader.readAsDataURL(file);
      });

      card.querySelector(".copy-code-btn").addEventListener("click", () => {
        navigator.clipboard?.writeText(p.pickupCode).catch(() => {});
        showToast(`已复制取件码：${p.pickupCode}`);
      });

      card.querySelector(".toggle-hand-btn").addEventListener("click", () => {
        p.handed = !p.handed;
        if (p.handed) {
          const now = new Date();
          p.handedAt = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")} 已揽收`;
          showToast(`已划掉「${p.nickname}」，不怕给重/给错！`);
        } else {
          p.handedAt = "";
          showToast(`已恢复为待取状态`);
        }
        persistParcels();
        renderBoard();
      });

      card.querySelector(".del-btn").addEventListener("click", () => {
        parcels = parcels.filter((x) => x.id !== p.id);
        persistParcels();
        renderBoard();
        showToast("已删除包裹卡片");
      });

      el.parcelGrid.appendChild(card);
    });
  }

  if (el.exportLogBtn) {
    el.exportLogBtn.addEventListener("click", () => {
      const nowStr = new Date().toLocaleString("zh-CN");
      const lines = [
        `# 退货不懵 · 上门取件交接记录单`,
        `> 导出时间：${nowStr}`,
        ``,
        ...parcels.map((p, i) => `${i + 1}. [${p.handed ? "x" : " "}] **${p.nickname}** ｜ ${p.courier} ｜ 取件码：\`${p.pickupCode}\` ｜ 售后单：${p.afterSaleNo} ｜ 位置：${p.location} ｜ 状态：${p.handed ? p.handedAt : `待取（${p.slot}）`}`)
      ];
      const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `退货交接记录_${new Date().toISOString().slice(0, 10)}.md`;
      a.click();
      URL.revokeObjectURL(url);
      showToast("已导出上门取件交接记录单 (.md)！");
    });
  }

  el.toggleHideHanded.addEventListener("click", () => {
    hideHanded = !hideHanded;
    el.toggleHideHanded.textContent = hideHanded ? "👁️ 仅看待取中" : "👁️ 显示全部";
    renderBoard();
  });

  el.resetDemoBtn.addEventListener("click", () => {
    parcels = JSON.parse(JSON.stringify(DEFAULT_DEMO_PARCELS));
    activeCourier = "全部";
    persistParcels();
    renderBoard();
    showToast("已恢复 4 件演示退货包裹");
  });

  // 拍照/选图并自动 Canvas 压缩
  el.photoPicker.addEventListener("click", () => el.photoInput.click());
  el.photoInput.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const maxSide = 360;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        draftPhoto = canvas.toDataURL("image/jpeg", 0.78);
        el.photoPreview.src = draftPhoto;
        el.photoPreview.style.display = "inline-block";
        showToast("包裹照片已压缩就绪（仅存本地）");
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });

  // 手动建卡
  el.addForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const nick = el.fNick.value.trim();
    const code = el.fCode.value.trim();
    if (!nick || !code) return;
    parcels.unshift({
      id: "p_" + Date.now(),
      nickname: nick,
      courier: el.fCourier.value,
      pickupCode: code,
      afterSaleNo: el.fOrder.value.trim() || `AS-${Date.now().toString().slice(-6)}`,
      slot: el.fSlot.value.trim() || "今天待上门",
      courierPhone: el.fPhone.value.trim(),
      location: el.fLoc.value.trim() || "门口",
      note: el.fNote.value.trim() || "核对包裹简称与取件码再交接",
      photo: draftPhoto || makeSvgParcelThumb("#EA580C", "#FB923C", el.fCourier.value.slice(0, 4), nick.slice(0, 6)),
      handed: false,
      handedAt: ""
    });
    persistParcels();
    el.addForm.reset();
    draftPhoto = "";
    el.photoPreview.style.display = "none";
    renderBoard();
    switchTab("board");
    showToast(`已添加「${nick}」到门口看板！`);
  });

  // 短信批量解析
  el.fillSampleSmsBtn.addEventListener("click", () => {
    el.smsInput.value = SAMPLE_SMS_BATCH;
    showToast("已填入 3 条典型快递取件短信，点下方即可解析");
  });

  el.parseSmsBtn.addEventListener("click", () => {
    const items = parsePickupMessages(el.smsInput.value);
    el.parsedResults.innerHTML = "";
    if (!items.length) {
      showToast("未识别到取件码，请先点「填入示例短信」试试");
      return;
    }
    const header = document.createElement("div");
    header.style.cssText = "display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;";
    header.innerHTML = `<strong style="font-size:13.5px;">✅ 共提取 ${items.length} 条待取件信息</strong><button id="importAllBtn" class="btn btn-primary btn-sm">一键全部导入看板</button>`;
    el.parsedResults.appendChild(header);

    items.forEach((it) => {
      const div = document.createElement("div");
      div.className = "parsed-item";
      div.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <span class="courier-badge ${courierClass(it.courier)}">${esc(it.courier)}</span>
          <strong style="font-size:18px;color:var(--accent-dark);">取件码：${esc(it.pickupCode)}</strong>
        </div>
        <div style="font-size:13px;font-weight:700;margin-top:5px;">包裹：${esc(it.nickname)}</div>
        <div style="font-size:12px;color:var(--text-2);margin-top:2px;">时段：${esc(it.slot)} ｜ 售后单：${esc(it.afterSaleNo)} ${it.courierPhone ? `｜ 师傅 ${esc(it.courierPhone)}` : ""}</div>
      `;
      el.parsedResults.appendChild(div);
    });

    header.querySelector("#importAllBtn").addEventListener("click", () => {
      items.forEach((it, idx) => {
        parcels.unshift({
          id: `sms_${Date.now()}_${idx}`,
          nickname: it.nickname,
          courier: it.courier,
          pickupCode: it.pickupCode,
          afterSaleNo: it.afterSaleNo,
          slot: it.slot,
          courierPhone: it.courierPhone,
          location: "门口待放置",
          note: "短信导入完成，可点击卡片「📷 拍照」补拍实物照",
          photo: makeSvgParcelThumb("#0284C7", "#38BDF8", it.courier.slice(0, 4), it.nickname.slice(0, 6)),
          handed: false,
          handedAt: ""
        });
      });
      persistParcels();
      renderBoard();
      switchTab("board");
      showToast(`已将 ${items.length} 条取件码批量导入门口看板！`);
    });
  });

  // 对话智能体（支持真实大模型 + 本地零配置双引擎）
  function fmtBot(text) {
    return esc(text).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  }

  function addChat(role, text) {
    const div = document.createElement("div");
    div.className = `msg ${role}`;
    if (role === "bot") div.innerHTML = fmtBot(text);
    else div.textContent = text;
    el.chatMsgs.appendChild(div);
    el.chatMsgs.scrollTop = el.chatMsgs.scrollHeight;
    return div;
  }

  async function sendChat(q) {
    const text = q.trim();
    if (!text) return;
    addChat("user", text);
    el.chatInput.value = "";
    const cfg = loadLLMConfig();
    if (cfg.enabled && cfg.apiKey && cfg.baseUrl) {
      const placeholder = addChat("bot", `🤖 正在调用真实大模型（${cfg.model}）分析门口包裹...`);
      try {
        const reply = await callRealLLM(text, parcels, cfg);
        placeholder.innerHTML = fmtBot(reply) + `<div style="margin-top:6px;font-size:11px;color:var(--green);">⚡ 由真实大模型 ${esc(cfg.model)} 实时生成</div>`;
      } catch (err) {
        const fallback = localParcelAssistant(text, parcels);
        placeholder.innerHTML = fmtBot(fallback) + `<div style="margin-top:6px;font-size:11px;color:var(--text-3);">（大模型接口暂不可达 ${esc(err.message)}，已自动无缝回退本地引擎）</div>`;
      }
    } else {
      setTimeout(() => addChat("bot", localParcelAssistant(text, parcels)), 100);
    }
  }

  el.chatForm.addEventListener("submit", (e) => { e.preventDefault(); sendChat(el.chatInput.value); });
  el.qchips.forEach((c) => c.addEventListener("click", () => sendChat(c.dataset.q)));

  // AI 引擎配置弹窗
  function syncLlmBadge() {
    const cfg = loadLLMConfig();
    const live = cfg.enabled && Boolean(cfg.apiKey);
    el.openLlmBtn.classList.toggle("live-llm", live);
    el.llmStatusText.textContent = live ? `真模型 · ${cfg.model}` : "本地极速引擎";
  }

  el.openLlmBtn.addEventListener("click", () => {
    const cfg = loadLLMConfig();
    el.llmEnabled.checked = !!cfg.enabled;
    el.llmBaseUrl.value = cfg.baseUrl || "https://dashscope.aliyuncs.com/compatible-mode/v1";
    el.llmModel.value = cfg.model || "qwen-plus";
    el.llmKey.value = cfg.apiKey || "";
    el.llmModal.classList.add("open");
  });
  el.closeLlmBtn.addEventListener("click", () => el.llmModal.classList.remove("open"));
  el.llmModal.addEventListener("click", (e) => { if (e.target === el.llmModal) el.llmModal.classList.remove("open"); });

  el.saveLlmBtn.addEventListener("click", () => {
    saveLLMConfig({
      enabled: el.llmEnabled.checked,
      baseUrl: el.llmBaseUrl.value.trim(),
      model: el.llmModel.value.trim() || "qwen-plus",
      apiKey: el.llmKey.value.trim()
    });
    syncLlmBadge();
    el.llmModal.classList.remove("open");
    showToast("AI 引擎配置已保存到本地浏览器！");
  });

  // 初始化
  renderBoard();
  syncLlmBadge();
  addChat("bot", "你好！我是「退货不懵」门口取件智能助手 📦\n\n我已经同步了你当前门口的退货看板（**3 件待取、1 件已揽收**）。快递员敲门时直接问我「菜鸟师傅到了该拿哪件？」或「顺丰到了给哪个？」，我 1 秒帮你对准包裹照片和取件码！");
})();
