/**
 * 退货不懵 · 上门取件包裹与取件码智能配对引擎 + 真实大模型双引擎适配器
 * 支持：多快递短信/聊天批量解析、本地高可靠推理、以及可选真实 Qwen/DeepSeek/OpenAI 兼容流式大模型。
 */

function makeSvgParcelThumb(bg, accent, shapeLabel, title) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${bg}"/><stop offset="100%" stop-color="${accent}"/></linearGradient></defs>
    <rect width="240" height="240" rx="26" fill="url(#g)"/>
    <rect x="44" y="48" width="152" height="114" rx="18" fill="rgba(255,255,255,0.22)" stroke="rgba(255,255,255,0.55)" stroke-width="4"/>
    <path d="M44 90 H196 M120 48 V162" stroke="rgba(255,255,255,0.55)" stroke-width="4"/>
    <rect x="74" y="106" width="92" height="32" rx="8" fill="#ffffff"/>
    <text x="120" y="127" text-anchor="middle" font-size="16" font-weight="700" fill="#0F172A" font-family="PingFang SC, sans-serif">${shapeLabel}</text>
    <text x="120" y="200" text-anchor="middle" font-size="20" font-weight="800" fill="#ffffff" font-family="PingFang SC, sans-serif">${title}</text>
  </svg>`;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}

function getCompactDate(daysAgo = 0) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
}

function getRecentClock(minsAgo = 45) {
  const d = new Date(Date.now() - minsAgo * 60000);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function buildDemoParcels() {
  const today = getCompactDate(0);
  const yest = getCompactDate(1);
  return [
    {
      id: "p_demo_1",
      nickname: "玄关蓝色大袋 · 白色羽绒服",
      courier: "顺丰速运",
      pickupCode: "SF-8492",
      afterSaleNo: `TB-${today}-8831`,
      slot: "今天 14:00-16:00",
      courierPhone: "13800006621",
      location: "门口鞋柜左侧",
      note: "双层密封袋，已放回吊牌和赠品围巾",
      photo: makeSvgParcelThumb("#1D4ED8", "#3B82F6", "蓝色大袋", "白色羽绒服"),
      handed: false,
      handedAt: ""
    },
    {
      id: "p_demo_2",
      nickname: "棕色方形鞋盒 · 复古跑鞋42码",
      courier: "菜鸟裹裹",
      pickupCode: "3917",
      afterSaleNo: `TB-${today}-5504`,
      slot: "今天 15:00-17:00",
      courierPhone: "15900003318",
      location: "门垫正中央",
      note: "原装鞋盒外套了黄色胶带，菜鸟免运费退货",
      photo: makeSvgParcelThumb("#B45309", "#F59E0B", "棕色鞋盒", "复古跑鞋"),
      handed: false,
      handedAt: ""
    },
    {
      id: "p_demo_3",
      nickname: "白色气泡软袋 · 针织连衣裙",
      courier: "菜鸟裹裹",
      pickupCode: "6045",
      afterSaleNo: `PDD-${today}-1192`,
      slot: "今天 15:00-17:00",
      courierPhone: "15900003318",
      location: "鞋柜上层",
      note: "跟跑鞋同一个菜鸟师傅取，别漏拿这件软袋！",
      photo: makeSvgParcelThumb("#BE185D", "#F472B6", "白色软袋", "针织连衣裙"),
      handed: false,
      handedAt: ""
    },
    {
      id: "p_demo_4",
      nickname: "小号白色纸箱 · 蓝牙降噪耳机",
      courier: "京东快递",
      pickupCode: "JD-2278",
      afterSaleNo: `JD-${yest}-9072`,
      slot: "今天上午",
      courierPhone: "18600009045",
      location: "门外收纳箱",
      note: "已核验机身 SN 码并交京东小哥当面封箱",
      photo: makeSvgParcelThumb("#DC2626", "#F87171", "小号纸箱", "降噪耳机"),
      handed: true,
      handedAt: `${getRecentClock(45)} 已揽收`
    }
  ];
}

const DEFAULT_DEMO_PARCELS = buildDemoParcels();

const SAMPLE_SMS_BATCH = `【顺丰速运】您预约的退货上门取件已分配收派员王师傅(13812346621)，今天16:00-18:00上门，取件码：7721，售后单号：TB${getCompactDate(0)}9912（加厚羊毛大衣）。
【京东快递】您的京东售后退货取件码为 4058，快递员李师傅 18699881122 将于今天17:00-19:00上门揽收，商品：车载无线充。
【菜鸟裹裹】退货包裹已接单！取件码 9314，预约时段 18:00-20:00，请联系赵师傅 15022334455，商品：桌面加湿器小纸箱。`;

const COURIER_RULES = [
  { name: "顺丰速运", keys: ["顺丰", "sf", "丰网"] },
  { name: "菜鸟裹裹", keys: ["菜鸟", "裹裹", "丹鸟", "淘宝退货"] },
  { name: "京东快递", keys: ["京东", "jd"] },
  { name: "中通快递", keys: ["中通", "zto"] },
  { name: "圆通速递", keys: ["圆通", "yto"] },
  { name: "韵达快递", keys: ["韵达"] },
  { name: "申通快递", keys: ["申通"] },
  { name: "邮政EMS", keys: ["邮政", "ems"] }
];

function detectCourier(text) {
  const low = text.toLowerCase();
  for (const r of COURIER_RULES) {
    if (r.keys.some((k) => low.includes(k))) return r.name;
  }
  return "其他快递";
}

/**
 * 智能批量解析多条杂乱的取件短信 / 聊天记录
 */
function parsePickupMessages(rawText) {
  const lines = rawText
    .replace(/\r\n/g, "\n")
    .split(/\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 6);

  const parsed = [];
  for (const line of lines) {
    const courier = detectCourier(line);
    const codeMatch = line.match(/(?:取件码|寄件码|验证码|揽收码|核销码)[：:\s为是]*([A-Za-z0-9-]{3,10})/)
      || line.match(/\b((?:SF|JD|CN)[-\s]?\d{4,6})\b/i)
      || line.match(/(?:码)[：:\s]*(\d{4,6})/);
    const phoneMatch = line.match(/(1[3-9]\d[\d*]{4}\d{4})/);
    const slotMatch = line.match(/((?:今天|明天|今日|明日)?\s*\d{1,2}:\d{2}\s*[-~至到]\s*\d{1,2}:\d{2})/);
    const orderMatch = line.match(/(?:售后单号|退货单号|订单号|单号)[：:\s]*([A-Za-z0-9_-]{6,26})/);
    const itemMatch = line.match(/(?:退货商品|商品|物品)[：:\s]+([^，。,；;\n）)]{2,18})/)
      || line.match(/[（(]([^（）()\d]{2,14})[）)]/)
      || line.match(/包裹[：:]\s*([^，。,；;\n）)]{2,18})/);

    if (!codeMatch && !orderMatch && courier === "其他快递") continue;

    const code = codeMatch ? codeMatch[1].trim() : "待补录";
    const itemName = itemMatch ? itemMatch[1].trim() : `${courier}待退货包裹`;

    parsed.push({
      courier,
      pickupCode: code,
      courierPhone: phoneMatch ? phoneMatch[1] : "",
      slot: slotMatch ? slotMatch[1].trim() : "待确认时段",
      afterSaleNo: orderMatch ? orderMatch[1].trim() : `AS-${Date.now().toString().slice(-6)}`,
      nickname: itemName,
      raw: line
    });
  }
  return parsed;
}

/**
 * 真实大模型配置存取（纯本地 localStorage，绝不硬编码私钥）
 */
const LLM_STORE_KEY = "return_parcel_llm_cfg_v1";

function loadLLMConfig() {
  try {
    return JSON.parse(localStorage.getItem(LLM_STORE_KEY) || "null") || {
      enabled: false,
      baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1",
      model: "qwen-plus",
      apiKey: ""
    };
  } catch {
    return { enabled: false, baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1", model: "qwen-plus", apiKey: "" };
  }
}

function saveLLMConfig(cfg) {
  localStorage.setItem(LLM_STORE_KEY, JSON.stringify(cfg));
}

/**
 * 构建当前所有退货包裹的结构化上下文（喂给真实大模型或本地推理引擎）
 */
function buildParcelContext(parcels) {
  const pending = parcels.filter((p) => !p.handed);
  const done = parcels.filter((p) => p.handed);
  const lines = [
    `当前共有 ${parcels.length} 件退货包裹：待上门取走 ${pending.length} 件，已交快递员 ${done.length} 件。`,
    "【待取包裹列表】",
    ...pending.map((p, i) => `${i + 1}. 简称:${p.nickname} | 快递:${p.courier} | 取件码:${p.pickupCode} | 位置:${p.location} | 时段:${p.slot} | 售后单:${p.afterSaleNo} | 备注:${p.note}`),
    "【已交接包裹】",
    ...(done.length ? done.map((p) => `- ${p.nickname}（${p.courier} / ${p.pickupCode} / ${p.handedAt}）`) : ["无"])
  ];
  return lines.join("\n");
}

/**
 * 真实大模型调用（OpenAI 兼容 Chat Completions，兼容通义千问 Qwen / DeepSeek / Moonshot）
 */
async function callRealLLM(userText, parcels, cfg) {
  const endpoint = cfg.baseUrl.replace(/\/+$/, "") + "/chat/completions";
  const systemPrompt = `你是「退货不懵」上门取件配对生活智能体。请严格基于用户当前门口退货包裹清单回答，简洁实用、带清晰核对要点：\n\n${buildParcelContext(parcels)}`;
  const resp = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${cfg.apiKey.trim()}`
    },
    body: JSON.stringify({
      model: cfg.model.trim() || "qwen-plus",
      temperature: 0.4,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userText }
      ]
    })
  });
  if (!resp.ok) {
    throw new Error(`HTTP ${resp.status}`);
  }
  const data = await resp.json();
  return data?.choices?.[0]?.message?.content?.trim() || "模型返回为空，已自动回退本地智能引擎。";
}

/**
 * 零配置离线智能推理引擎（永远可用，且作为真实大模型不可用时的无缝兜底）
 */
function localParcelAssistant(userText, parcels) {
  const q = userText.trim();
  const pending = parcels.filter((p) => !p.handed);

  // 1. 问某快递员到了该拿哪几件
  const askedCourier = COURIER_RULES.find((r) => r.keys.some((k) => q.toLowerCase().includes(k)));
  if (askedCourier || /到了|拿哪件|哪几件|交哪|门口|还剩/.test(q)) {
    const matched = askedCourier ? pending.filter((p) => p.courier === askedCourier.name) : pending;
    if (!matched.length) {
      return askedCourier
        ? `✅ 当前待取清单里已经没有「${askedCourier.name}」的包裹了！千万别把其他快递公司的件错交给他哦～`
        : `🎉 太棒了！你门口的退货包裹已经全部交接完毕，没有遗漏待取件！`;
    }
    const header = askedCourier
      ? `🚪 【${askedCourier.name}师傅上门核对单】共 ${matched.length} 件，请对照实物逐件交接：`
      : `📦 你门口目前还剩 **${matched.length} 件** 退货包裹待取：`;
    const list = matched.map((p, i) =>
      `${i + 1}. **${p.nickname}**\n   • 快递：${p.courier} ｜ 取件码：**${p.pickupCode}**\n   • 摆放位置：${p.location || "门口"} ｜ 时段：${p.slot}\n   • 核对备注：${p.note || "无"}`
    ).join("\n\n");
    return `${header}\n\n${list}\n\n💡 交走后别忘了回看板点一下「✅ 已交快递员·划掉」，防止下一位师傅上门弄混！`;
  }

  // 2. 寄错包裹 / 给错快递员紧急处理
  if (/寄错|给错|拿错|拦截|发错/.test(q)) {
    return `🚨 【退货包裹给错快递员 · 3 步黄金挽救法】\n\n1️⃣ 立刻致电刚取走的快递员（在对应卡片点看手机尾号），只要还没出网点分拣中心，当场即可改单/拿回！\n2️⃣ 发送紧急拦截话术：\n「师傅您好，刚才我门口有几件退货，把【包裹简称】错交给您扫了取件码【原取件码】，麻烦千万别发走，暂扣网点我马上核对正确单号，万分感谢！」\n3️⃣ 立即在平台售后页点击「修改物流单号」或先「联系卖家报备暂缓拒收」，同时保存门口交接拍照证据！`;
  }

  // 3. 催单话术
  if (/催|超时|没来|还没来|爽约/.test(q)) {
    const nextItem = pending[0];
    const desc = nextItem ? `「${nextItem.courier} · 取件码 ${nextItem.pickupCode}（预约 ${nextItem.slot}）」` : "预约的退货上门取件";
    return `📞 【快递员超时未上门 · 礼貌高效催单话术】\n\n「师傅您好，我预约了今天的 ${desc}，包裹已经打包放在门口了，请问大概几点能过来取呀？如果今天赶不上，麻烦提前说一声我这边改约，辛苦啦！」\n\n💡 如果超过预约时段 2 小时未联系，可在菜鸟裹裹/京东/顺丰订单页点「催揽收」或「换快递员」，不影响运费险赔付。`;
  }

  // 4. 退货防扯皮清单
  if (/防扯皮|注意|打包|拍照|运费险/.test(q)) {
    return `🛡️ 【退货上门取件防扯皮 4 件套】\n1）封箱前拍 1 张「商品吊牌/配件完整图」+ 1 张「外包装外观图」存进本工具卡片；\n2）多件退货尽量在每个袋子外侧用记号笔写上**取件码后 4 位**；\n3）顺丰/菜鸟/京东不同公司分开放左右两侧；\n4）师傅扫完码当面在看板点「✅ 已交快递员·划掉」，留下揽收时间戳。`;
  }

  // 5. 默认综合汇报
  const byCourier = {};
  pending.forEach((p) => { byCourier[p.courier] = (byCourier[p.courier] || 0) + 1; });
  const summary = Object.entries(byCourier).map(([c, n]) => `${c} ${n}件`).join("、") || "全部已完成";
  return `收到！当前门口待取概况：**共 ${pending.length} 件**（${summary}）。\n\n你可以直接问我：\n• “顺丰快递员到了，该拿哪件？”\n• “菜鸟师傅来了，一共几件、取件码分别是多少？”\n• “不小心把两件退货给错快递员了怎么办？”\n• “快递员超时还没来，帮我写一段催单话术”\n\n✨ 点击右上角「AI 引擎配置」还可一键接入你的通义千问 Qwen / DeepSeek 真实大模型，获得全自由度多轮对话！`;
}

window.ParcelMatcherEngine = {
  DEFAULT_DEMO_PARCELS,
  SAMPLE_SMS_BATCH,
  makeSvgParcelThumb,
  parsePickupMessages,
  loadLLMConfig,
  saveLLMConfig,
  callRealLLM,
  localParcelAssistant
};
