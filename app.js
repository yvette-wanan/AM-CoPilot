"use strict";
const paths = {
  chat:"M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z M8 9h8 M8 12.5h5",
  library:"M7 37C7 29.2967 7 11 7 11C7 7.68629 9.68629 5 13 5H35V31C35 31 18.2326 31 13 31C9.7 31 7 33.6842 7 37Z M35 31C35 31 14.1537 31 13 31C9.68629 31 7 33.6863 7 37C7 40.3137 9.68629 43 13 43C15.2091 43 25.8758 43 41 43V7 M14 37H34",
  settings:"M34 41L44 24L34 7H14L4 24L14 41H34Z M24 29a5 5 0 1 0 0-10 5 5 0 0 0 0 10Z",
  edit:"m5 15 10-10 4 4-10 10H5zm8-8 4 4",
  plus:"M12 5v14 M5 12h14",
  panel:"M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z M9 3v18 M14 9l3 3-3 3",
  arrow:"M6 12h12m-5-5 5 5-5 5",
  diagonal:"M7 17 17 7m-8 0h8v8",
  up:"M12 19V5m-5 5 5-5 5 5",
  next:"m9 6 6 6-6 6",
  back:"m15 6-6 6 6 6",
  down:"m6 9 6 6 6-6",
  upload:"M12 16V4m-5 5 5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3",
  close:"M6 6l12 12M18 6 6 18",
  quote:"M6 8h5v5H6zM6 13c0 2 1 3 3 4m5-9h5v5h-5zm0 5c0 2 1 3 3 4",
  copy:"M8 8h11v12H8zM5 16H4V4h11v1",
  check:"m5 12 4 4L19 6",
  log:"M5 5h14v14H5zM8 9h8m-8 3h8m-8 3h5",
  user:"M20 21a8 8 0 0 0-16 0 M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z",
  feedback:"M4 5h16v12H9l-5 3zM8 9h8m-8 4h6",
  trash:"M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13 M10 11v5 M14 11v5",
  mic:"M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3z M5 11a7 7 0 0 0 14 0 M12 18v3 M9 21h6",
  file:"M7 3h7l5 5v13H7z M14 3v5h5",
};
const icon48 = new Set(["library","settings"]);
function icon(name) {
  const viewBox = icon48.has(name) ? "0 0 48 48" : "0 0 24 24";
  const stroke = icon48.has(name) ? 3.2 : 1.8;
  return `<svg viewBox="${viewBox}" fill="none" stroke="currentColor" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
}
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[char]);
}
const e = escapeHtml;
function local(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
  catch { return fallback; }
}
function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; }
  catch { return false; }
}
const templates = [
  ["按业务问题找案例","我们遇到【业务问题】，希望找到【适用对象或地区】的案例，重点了解【想改善的环节】。"],
  ["比较不同案例","请比较【案例或领导人 A】和【案例或领导人 B】在【业务主题】上的做法和适用条件。"],
  ["核对案例做法","请查找【案例名称或领导人】在【业务主题】上的具体做法，并给出原文依据。"],
  ["按条件筛选案例","请推荐【地区或城市级别】、【职级范围】的【业务主题】案例。"],
];
const clearances = ["L1","L2","L3","L4"];
let cases = [];
let history = [];
let conversation = null;
let round = -1;
function loadHistory() {
  history=local("am-history:"+state.user.username,[])
    .map((entry,index)=>typeof entry==="string" ? {id:"previous-"+index,title:shortTitle(entry),questions:[entry]} : entry)
    .filter(entry=>entry && Array.isArray(entry.questions) && entry.questions.length);
}
function shortTitle(question) {
  const normalized=question.trim().replace(/\s+/g," ").replace(/[。？！?!]+$/,"");
  const topic=normalized.match(/(?:遇到|围绕)([^，。]{3,24})/)?.[1];
  const value=topic ? topic+"相关案例" : normalized.replace(/^(?:请记录|请查找|请推荐|请问|请帮我|帮我|我想了解)/,"");
  return value.length>24 ? value.slice(0,24)+"…" : value;
}
const demoAccount = { username:"am.admin", password:"AMadmin2026" };
const state = { page:"login", user:null, tab:"trace", selected:"", query:"", filter:"", topic:"", draft:null, response:null, previous:"", quoteHighlight:false, accounts:[], editing:"", issued:null, inspectPinned:false, composerHeight:local("am-composer-height",0), attachments:[], settingsEdit:"" };
// 通用自定义下拉：视觉与案例库主题下拉统一；内部保留隐藏原生 select，FormData 按 name 读取不受影响
// options: [[value,label],...]  selected: 当前 value（字符串比较）
function selectField(name, ariaLabel, options, selected) {
  const opts = options.map(([v,t])=>[String(v),t]);
  const sel = String(selected);
  const cur = opts.find(([v])=>v===sel) || opts[0];
  const native = opts.map(([v,t])=>`<option value="${e(v)}" ${v===sel?"selected":""}>${e(t)}</option>`).join("");
  const menu = opts.map(([v,t])=>`<button type="button" class="custom-option${v===sel?" selected":""}" data-select-value="${e(v)}" role="option" aria-selected="${v===sel}">${e(t)}${icon("check")}</button>`).join("");
  return `<span class="custom-select" data-select="${e(name)}"><button type="button" class="custom-trigger" data-action="toggle-select" aria-haspopup="listbox" aria-expanded="false" aria-label="${e(ariaLabel)}"><span>${e(cur[1])}</span>${icon("down")}</button><span class="custom-menu" role="listbox">${menu}</span><select name="${e(name)}" class="custom-native" aria-hidden="true" tabindex="-1">${native}</select></span>`;
}
function levelChoices(max=4) { return clearances.slice(0,max).map((label,i)=>[i+1,label]); }
async function request(url, method="GET", values) {
  const response=await fetch("/api/"+url,{method, ...(values ? {headers:{"Content-Type":"application/json"},body:JSON.stringify(values)} : {})});
  const result=await response.json();
  if (!response.ok) throw Object.assign(new Error(result.error),{status:response.status});
  return result;
}
function resetSession() {
  cases=[];
  history=[];
  conversation=null;
  round=-1;
  Object.assign(state,{page:"login",user:null,query:"",response:null,selected:"",tab:"trace",draft:null,raw:"",accounts:[],editing:"",issued:null});
  render();
}
function report(error) {
  if (error.status===401) resetSession();
  notify(error.status ? error.message : "暂时无法连接工作台，请刷新后重试。");
}
async function loadWorkspace() {
  const result=await request("workspace");
  state.user=result.user;
  cases=result.cases;
  if (conversation) {
    const allowed=new Set(cases.map(c=>c.id));
    for (const turn of conversation.turns) {
      if (turn.response?.selected?.some(c=>!allowed.has(c.id))) turn.response=search(turn.lookup);
    }
    state.response=conversation.turns[round]?.response || null;
    if (!allowed.has(state.selected)) state.selected="";
  }
}
const app = document.querySelector("#app");
const rankOrder = ["SP","GP","DD","SAP","F.P","F.SAP","EM","F.EM","DIA","F.DIA","EDC","F.EDC","D.DIA","F.D.DIA","T.DIA","F.T.DIA","CROWN","F.CROWN","CA","F.CA"];
const topicTerms = { "伙伴留存":/留存|跟进|承接|新人|陪伴|激活/, "社群引流":/引流|入口|读书会/, "长客会":/长客会/, "营养早餐":/营养早餐/ };
// 预置两版固定回答：每次提问随机返回其中一版（真实 UI 里没有切换入口）。
const DEMO_HIT_CASES = [
  { id:"DEMO-001", title:"从兴趣活动到首月陪伴", leader:"案例甲", city:"二三线城市", rank:"GP", topic:"伙伴留存", summary:"用小群承接活动后的首次沟通，建立固定的新人跟进节奏。", quote:"活动结束后，我们先邀请愿意继续参与的伙伴进入小群。第一周由负责人约一次一对一沟通，了解对方的需求，再安排一位老伙伴跟进。", focus:"第一周由负责人约一次一对一沟通", full:true },
  { id:"DEMO-002", title:"营养早餐社群的新人跟进", leader:"案例乙", city:"二三线城市", rank:"DD", topic:"伙伴留存", summary:"复盘活动后首月的跟进记录，找出新人参与减少的环节。", quote:"每周复盘时，我们先核对新人首次参加活动、进入小群和后续互动的记录。发现参与减少，就和负责跟进的伙伴一起查看在哪一步断开。", focus:"核对新人首次参加活动、进入小群和后续互动的记录", full:true },
  { id:"DEMO-004", title:"长客会之后的伙伴承接", leader:"案例丁", city:"一线城市", rank:"EM", topic:"伙伴留存", summary:"在后续沟通中记录伙伴的兴趣和参与意愿。", quote:"长客会结束后，负责人逐一确认伙伴意愿，登记感兴趣的主题，再按主题安排下一次交流。", focus:"逐一确认伙伴意愿", full:true },
];
function demoHitResponse() {
  return {
    kind:"result", tags:[], selected:DEMO_HIT_CASES, web:false, comparison:false,
    narrative:"在二三线市场做伙伴留存，关键是让活动后的首月有一套稳定的跟进节奏。可以先把愿意继续参与的伙伴邀请进小群，第一周由负责人做一次一对一沟通，了解需求后再安排一位老伙伴持续跟进{{0}}。跟进是否到位，建议每周复盘一次：核对新人参加活动、进入小群和后续互动的记录，一旦发现参与减少，就和负责跟进的伙伴一起定位在哪一步断开{{1}}。如果伙伴是从长客会这类活动转化来的，结束后要逐一确认意愿、登记感兴趣的主题，再按主题安排下一次交流{{2}}。执行前先和领导人核对本地目标与条件，选一条与当前情况贴近的做法先做验证。",
    steps:[
      ["解析问题","识别为伙伴留存的案例查询。"],
      ["检索案例","在可查阅案例中，按主题和条件匹配，找到 3 条相关案例。"],
      ["核对原文","选取 3 条核对来源，均有正文依据。"],
      ["组织回答","整理案例依据与辅导参考，共 3 处引用。"],
    ],
  };
}
function demoMissResponse() {
  return {
    kind:"clarify",
    question:"我暂时没找到足够匹配的案例。为了更准确地检索，可以补充一下具体条件，比如案例涉及的城市级别（一线还是二三线）、具体的业务主题是什么、目标伙伴的职级范围，或者某位领导人、某个案例名称。你直接把这些条件告诉我，我再帮你查一次。",
    tags:[],
    steps:[
      ["解析问题","识别为案例查询。"],
      ["检索案例","当前描述较宽泛，未锁定明确条件。"],
      ["等待补充","需要补充地区、职级或主题。"],
    ],
  };
}
function search(query) {
  const q = query.trim();
  // 演示模式：每次提问随机返回一版固定答案，不暴露任何切换控件。
  return Math.random() < 0.5 ? demoHitResponse() : demoMissResponse();
  if (/海报|下载|报名|实时活动/i.test(q)) return { kind:"scope", steps:[["识别请求类型","物料下载或实时活动查询"],["结束检索","已展示当前可用范围"]] };
  if (/^(长客会|低职级案例|转型|社群|帮我找案例)[？?。]?$/.test(q)) return { kind:"clarify", steps:[["识别主题",q],["等待补充","缺少检索目标"]] };
  const tags = [];
  const cityMatch=q.match(/二三线(?:城市)?|一线城市/);
  const city=cityMatch?.[0].startsWith("二三线") ? "二三线城市" : cityMatch?.[0] || "";
  const below = q.match(/\b([A-Z.]+)\s*(以下|以内)/i);
  const rank = below ? below[1].toUpperCase() : "";
  if (city) tags.push(city);
  if (rank) tags.push(`${rank} ${below[2]}`);
  const themes = Object.entries(topicTerms).filter(([, rule]) => rule.test(q)).map(([name]) => name);
  tags.push(...themes);
  const people = cases.filter(c => c.leader !== "资料未注明" && c.leader && q.includes(c.leader));
  const tokenize = text => [...text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").split(" ").flatMap(part => part.length < 3 ? [part] : Array.from({length:part.length - 1},(_,i) => part.slice(i,i+2)))];
  const searchText=q.replace(/我们遇到|希望找到|的案例|重点了解|请推荐|的具体做法|并给出原文依据|请查找|请比较/g," ");
  const terms = [...new Set(tokenize(searchText))].filter(term => term.length > 1 && !["案例","哪些","可以","什么","参考","如何","有哪","帮我","一下","二三","三线","线城","城市","以下","以内","对比","方式","一个","一下","案例","能否"].includes(term));
  const sourceText = c => [c.title,c.topic,c.leader,c.summary,c.quote].join(" ").toLowerCase();
  const score = c => (people.includes(c) ? 30 : 0) + themes.filter(t => sourceText(c).includes(t)).length * 5 + terms.filter(t => sourceText(c).includes(t)).length;
  const rankIndex = rankOrder.indexOf(rank);
  const available = cases.filter(c => {
    const candidateRank = rankOrder.indexOf(c.rank);
    const validRank = !rank || (rankIndex >= 0 && candidateRank >= 0 && (below[2] === "以内" ? candidateRank <= rankIndex : candidateRank < rankIndex));
    return validRank && (!city || c.city === city) && (!people.length || people.includes(c));
  });
  const matched = available.filter(c => (terms.length || themes.length || people.length) ? score(c) > 0 : Boolean(city || rank)).sort((a,b) => score(b)-score(a));
  const selected=matched.slice(0,3);
  const wantsWeb = /外部|联网|行业|公开|最新/.test(q);
  const web = wantsWeb && !people.length && !rank && !/内部职级|健康焕龄/.test(q);
  const full=selected.filter(c=>c.full).length;
  const criteria=[...new Set([...tags,...people.map(c=>c.leader)])];
  const steps=[
    ["解析问题",criteria.length ? "按 "+criteria.join("、")+" 查找。" : "按提问中的关键词查找。"],
    ["检索案例",`在 ${cases.length} 条可查阅案例中，${people.length ? "按人物查找" : "按关键词和条件匹配"}，找到 ${matched.length} 条相关案例。`],
    ...(selected.length ? [["核对原文",`选取前 ${selected.length} 条核对来源。${full ? `${full} 条有正文` : ""}${full && selected.length>full ? "，" : ""}${selected.length>full ? `${selected.length-full} 条仅有简介` : ""}。`]] : []),
    ["组织回答",selected.length ? `整理案例依据${full ? "与辅导参考" : ""}，共 ${selected.length} 处引用。` : "没有可引用的匹配资料，提示调整检索条件。"],
  ];
  return {kind:selected.length?"result":"empty", tags, selected, steps, web, comparison:people.length > 1};
}
function navButton(page, label, glyph) {
  const active = state.page === page || (page === "library" && ["add","detail","edit"].includes(state.page));
  return `<button data-page="${page}" aria-label="${label}" ${active ? 'aria-current="page"' : ""}><span class="nav-ico">${icon(glyph)}</span><span>${label}</span></button>`;
}
function rail() {
  const recent = history.slice(0,8);
  return `<div class="scrim" data-action="toggle-rail"></div><aside class="rail" aria-label="导航">
    <div class="rail-head"><img class="brand-logo" src="amway-logo.png" alt="安利"><strong>AM Copilot</strong><button class="rail-close" type="button" data-action="toggle-rail" aria-label="关闭导航">${icon("close")}</button></div>
    <nav aria-label="主导航"><button class="new" data-action="new" aria-label="新建问答"><span class="nav-ico">${icon("plus")}</span><span>新建问答</span></button>
    ${navButton("assistant","案例助手","chat")}${navButton("library","案例库","library")}${state.user?.role==="admin" ? navButton("accounts","账号与权限","user") : ""}</nav>
    <hr>
    ${recent.length ? `<section class="recent"><p>最近问答</p>${recent.map(q=>`<button data-conversation="${e(q.id)}" title="${e(q.title)}" aria-pressed="${q.id===conversation?.id}"><span>${e(q.title)}</span></button>`).join("")}</section>` : ""}
    <div class="profile"><button class="profile-user" data-action="logout" aria-label="退出登录" title="退出登录"><span class="avatar">AM</span><span>${e(state.user.name)}<small>退出登录</small></span></button><button class="profile-settings" data-page="settings" aria-label="个人设置" title="个人设置">${icon("settings")}</button></div></aside>`;
}
function quoteText(c) {
  // 仅当从回答引用进入详情时才标注命中位置；从案例库正常查看不高亮
  if (!state.quoteHighlight || !c.focus || !c.quote.includes(c.focus)) return e(c.quote);
  const start = c.quote.indexOf(c.focus);
  return `${e(c.quote.slice(0,start))}<mark>${e(c.focus)}</mark>${e(c.quote.slice(start+c.focus.length))}`;
}
function citation(c,index,turnIndex) {
  return `<button type="button" class="inline-cite" data-source="${e(c.id)}" data-round="${turnIndex}" aria-label="查看引用 ${index+1}">${index+1}</button>`;
}
function answer(turn,turnIndex) {
  const response = turn.response;
  if (response.kind === "error") return '<section class="section"><p role="status">这次检索未完成。你可以继续提问或重试。</p><button class="text-btn" data-action="retry">重试</button></section>';
  if (response.kind === "clarify") return `<section class="section"><p class="answer-narrative">${e(response.question || "你想了解哪类做法？")}</p></section>`;
  if (response.kind === "scope") return '<section class="section"><h2>此工作台支持案例查询</h2><p>可以按主题查找活动或物料在业务中的使用案例。</p></section>';
  if (response.kind === "empty") return `<section class="section"><h2>当前条件下未找到匹配案例</h2><p>可以调整地区、职级或业务主题，再试一次。</p>${response.web ? '<p class="callout">外部检索暂不可用。</p>' : ""}</section>`;
  const rows = response.selected;
  if (response.narrative) {
    const body = e(response.narrative).replace(/\{\{(\d+)\}\}/g, (_,i)=>{
      const row=rows[Number(i)];
      return row ? citation(row,Number(i),turnIndex) : "";
    });
    return `<section class="section"><p class="answer-narrative">${body}</p></section>`;
  }
  return `<section class="section"><h2>${response.comparison ? "案例对比" : "内部案例依据"}</h2>
    ${rows.every(c=>!c.full) ? '<p class="callout">目前仅有案例简介，具体操作步骤缺少正文依据。</p>' : ""}
    <ul>${rows.map((c,i)=>`<li><strong>${e(response.comparison ? c.leader : c.title)}</strong>。${e(c.summary.slice(0,-6))}<span class="cited-tail">${e(c.summary.slice(-6))}${citation(c,i,turnIndex)}</span></li>`).join("")}</ul></section>
    ${response.web ? '<section class="section"><h2>外部公开参考</h2><p class="callout">外部检索暂不可用。</p></section>' : ""}
    ${rows.some(c=>c.full) ? `<section class="section"><h2>AM 辅导参考</h2><p>${response.tags?.includes("伙伴留存") ? "先和领导人核对活动后首月的参与和跟进记录，再选择一个与当前条件相符的做法进行验证。" : "先与领导人核对本地目标及执行条件，再选择案例中有原文支持的做法进行验证。"}</p></section>` : ""}`;
}
function attachListMarkup() {
  if (!state.attachments.length) return "";
  return `<div class="attach-list">${state.attachments.map(a=>`<span class="attach-chip${a.kind==="image"?" image":""}">${a.kind==="image"&&a.dataUrl?`<img src="${a.dataUrl}" alt="">`:icon("file")}<span class="attach-name">${e(a.name)}</span><button type="button" class="attach-remove" data-action="remove-attach" data-id="${a.id}" aria-label="移除附件 ${e(a.name)}" title="移除附件">${icon("close")}</button></span>`).join("")}</div>`;
}
function composer(hero = false) {
  const disabled = conversation?.pending ? "disabled" : "";
  const send = hero
    ? `<button class="hero-send" type="submit" aria-label="发送问题" title="发送问题" ${disabled}>检索 ${icon("arrow")}</button>`
    : `<button class="chat-send" type="submit" aria-label="发送问题" title="发送问题" ${disabled}>${icon("up")}</button>`;
  const heightStyle = state.composerHeight ? ` style="height:${state.composerHeight}px"` : "";
  const expanded = state.composerHeight ? " expanded" : "";
  const voiceClass = voiceListening ? " listening" : "";
  return `<div class="composer-wrap${hero ? " composer-hero-wrap" : ""}"><form id="ask" class="composer${hero ? " composer-hero" : ""}">${attachListMarkup()}<div class="input-box resizable${expanded}"><span class="composer-grip" data-action="resize-grip" role="separator" aria-label="拖动调整输入框高度" title="拖动调整输入框高度"><span></span></span><button class="composer-tool attach-btn" type="button" data-action="attach" aria-label="添加附件" title="上传文件或图片">${icon("plus")}</button><textarea name="question" rows="1"${heightStyle} aria-label="输入业务问题" placeholder="${state.query ? "补充条件或继续追问…" : "输入人物、主题或具体的业务问题…"}"></textarea><button class="composer-tool voice-btn${voiceClass}" type="button" data-action="voice" aria-label="语音输入" title="语音输入">${icon("mic")}</button>${send}<input type="file" id="chat-file" accept="image/png,image/jpeg,image/gif,image/webp,.pdf,.doc,.docx,.txt,.md" multiple hidden></div></form></div>`;
}
// 内容未超出可视区时禁止滚动；只有内容真的溢出（约两行以上）才允许滚动
// 避免默认/最小高度下仅一行文字也能被轻微滑动
function syncTextareaOverflow(el) {
  if (!el) return;
  el.style.overflowY = el.scrollHeight > el.clientHeight + 2 ? "auto" : "hidden";
}
// 附件：图片直接生成缩略图；文档只记录文件名，参与检索时仅作提示（演示答案写死）
let attachmentSeq=0;
function addFiles(files) {
  let added=0;
  for (const file of files) {
    const image=/^image\/(png|jpeg|gif|webp)$/i.test(file.type);
    const ext=(file.name.match(/\.([a-z0-9]+)$/i)||[])[1]?.toLowerCase()||"";
    const doc=["pdf","doc","docx","txt","md"].includes(ext);
    if (!image && !doc) continue;
    if (file.size>10_000_000) continue;
    const item={id:"att-"+(++attachmentSeq),name:file.name,kind:image?"image":"file",dataUrl:""};
    state.attachments.push(item);
    added++;
    if (image) {
      const reader=new FileReader();
      reader.onload=()=>{ item.dataUrl=String(reader.result); refreshAttachments(); };
      reader.readAsDataURL(file);
    }
  }
  if (added) refreshAttachments();
}
function refreshAttachments() {
  const form=document.querySelector("#ask");
  if (!form) return;
  form.querySelector(".attach-list")?.remove();
  const markup=attachListMarkup();
  if (!markup) return;
  const box=document.createElement("div");
  box.innerHTML=markup;
  form.insertBefore(box.firstElementChild,form.querySelector(".input-box"));
}
// 语音识别：浏览器支持时用 Web Speech API，结果写入当前输入框；不支持时给出提示
let voiceRecognition=null;
let voiceListening=false;
function toggleVoice(button) {
  const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
  if (!Speech) { notify("当前浏览器不支持语音输入，请使用 Edge 或 Chrome。"); return; }
  if (voiceRecognition) { voiceRecognition.stop(); return; }
  const field=button.closest("form")?.querySelector('textarea[name="question"]');
  if (!field) return;
  voiceRecognition=new Speech();
  voiceRecognition.lang="zh-CN";
  voiceRecognition.interimResults=false;
  voiceRecognition.continuous=false;
  voiceListening=true;
  button.classList.add("listening");
  voiceRecognition.onresult=event=>{
    const text=event.results[0][0].transcript;
    if (!field.isConnected) return;
    field.value=(field.value.trim()?field.value.trim()+" ":"")+text;
    syncTextareaOverflow(field);
    field.focus();
  };
  voiceRecognition.onerror=event=>{
    if (event.error!=="no-speech" && event.error!=="aborted") notify("语音识别失败："+event.error);
  };
  voiceRecognition.onend=()=>{
    voiceRecognition=null;
    voiceListening=false;
    document.querySelectorAll(".voice-btn.listening").forEach(el=>el.classList.remove("listening"));
  };
  try { voiceRecognition.start(); }
  catch { notify("无法启动语音识别，请检查麦克风权限。"); voiceRecognition=null; voiceListening=false; button.classList.remove("listening"); }
}
const stages = ["解析问题","检索案例","核对原文","组织回答"];
function traceRows(turn) {
  const steps = turn.response?.steps;
  if (steps) return steps.map(([title,info])=>({title,info,done:turn.response.kind!=="error",failed:turn.response.kind==="error"}));
  const updates=turn.preview?.steps || [];
  return stages.flatMap((title,i)=>{
    if (turn.preview && ((i===1 && ["scope","clarify"].includes(turn.preview.kind)) || (i===2 && turn.preview.kind!=="result"))) return [];
    return [{title,info:i<turn.stage ? updates.find(step=>step[0]===title)?.[1] : "",done:i<turn.stage,active:i===turn.stage}];
  });
}
function excerptFor(c) {
  const start=c.focus ? c.quote.indexOf(c.focus) : -1;
  if (start < 0) return e(c.quote.slice(0,100))+(c.quote.length>100?"…":"");
  const ending=c.quote.slice(start+c.focus.length);
  const context=ending.match(/^[^。！？\n]{0,50}[。！？]?/)?.[0] || "";
  return (start ? "…" : "")+`<mark>${e(c.focus)}</mark>`+e(context)+(context.length<ending.length?"…":"");
}
function inspectorBody() {
  const turn=conversation?.turns[round] || conversation?.turns.at(-1);
  if (state.tab==="trace") {
    return turn ? `<h2>${turn.response ? "本轮检索" : "正在检索"}</h2><ol class="trail">${traceRows(turn).map(({title,info,done,active,failed})=>`<li class="${active?"trail-active":done?"":failed?"trail-failed":"trail-waiting"}" ${active?'aria-current="step"':""}>${active?'<span class="spinner" aria-hidden="true"><i></i><i></i><i></i></span>':done?icon("check"):'<span class="step-dot" aria-hidden="true"></span>'}<div><strong>${e(title)}</strong>${info?`<p class="small muted">${e(info)}</p>`:""}</div></li>`).join("")}</ol>` : "";
  }
  const rows=turn?.response?.selected || [];
  return rows.length ? `<div class="reference-list">${rows.map((c,i)=>`<button class="reference-card" type="button" data-detail="${e(c.id)}" ${state.selected===c.id?'aria-current="true"':""}><span class="reference-heading"><span class="reference-number">${i+1}</span><strong>${e(c.title)}</strong>${icon("next")}</span><span class="reference-excerpt">${excerptFor(c)}</span></button>`).join("")}</div>` : '<p class="muted">本轮暂无引用。</p>';
}
function inspector() {
  const pending=Boolean(conversation?.pending);
  return `<aside class="inspector${state.inspectPinned ? " pinned" : ""}" aria-label="检索和引用"><button type="button" class="inspector-grip" data-action="pin-inspect" aria-label="展开检索与引用" title="展开检索与引用">${icon("quote")}<span>检索与引用</span></button><div class="inspector-main"><div class="tabs" role="tablist" aria-label="查看内容">${[["trace","检索轨迹"],["source","引用详情"]].map(([id,name])=>`<button data-tab="${id}" aria-selected="${state.tab===id}" tabindex="${state.tab===id ? 0 : -1}" role="tab" aria-controls="inspector-panel" id="tab-${id}" ${pending&&id==="source"?"disabled":""}>${name}</button>`).join("")}<button class="inspector-unpin" data-action="unpin-inspect" title="收起面板" aria-label="收起面板">${icon("close")}</button></div><div id="inspector-panel" class="inspector-body scroll" role="tabpanel" aria-labelledby="tab-${state.tab}">${inspectorBody()}</div></div></aside>`;
}
function turnMarkup(turn,index) {
  const head=`<div class="assistant-head"><span class="assistant-name">AM Copilot</span>${turn.seconds ? `<button type="button" class="assistant-time" data-action="trace" title="查看检索过程" aria-label="查看检索过程">已完成 ${turn.seconds}s ${icon("next")}</button>` : ""}</div>`;
  const body=turn.response
    ? `<div class="answer">${answer(turn,index)}</div>`
    : `<div class="processing" role="status"><span class="spinner" aria-hidden="true"><i></i><i></i><i></i></span><span>${stages[turn.stage]}…</span></div>`;
  const tools=turn.response
    ? `<div class="turn-tools"><button class="tool-btn" type="button" data-action="copy-turn" data-round="${index}" data-tip="复制回答" aria-label="复制回答">${icon("copy")}</button><button class="tool-btn" type="button" data-action="feedback" data-round="${index}" data-tip="反馈资料缺口" aria-label="反馈资料缺口">${icon("feedback")}</button></div>`
    : "";
  const attachments=turn.attachments?.length ? `<div class="bubble-attachments">${turn.attachments.map(a=>a.kind==="image"&&a.dataUrl?`<img src="${a.dataUrl}" alt="${e(a.name)}" title="${e(a.name)}">`:`<span class="bubble-file">${icon("file")}${e(a.name)}</span>`).join("")}</div>` : "";
  return `<section class="chat-turn" data-index="${index}">
    <div class="turn-row turn-user"><div class="bubble bubble-user"><p>${e(turn.question)}</p>${attachments}</div></div>
    <div class="turn-row turn-assistant"><div class="assistant-block">${head}<div class="bubble bubble-assistant" data-round="${index}">${body}</div>${tools}</div></div>
  </section>`;
}
function assistant() {
  if (!conversation?.turns.length) {
    return `<main class="thread scroll"><section class="reading welcome">
      <div class="welcome-center">
        <p class="welcome-eyebrow" lang="en">AM COPILOT</p>
        <h1 class="welcome-slogan" lang="en">Ascertain the source<br>Materialize the insight<br>Catalyze the impact</h1>
        <div class="welcome-controls">${composer(true)}<div class="suggestions" role="group" aria-label="提问模板">${templates.map(([label],index)=>`<button type="button" data-template="${index}">${e(label)}${icon("diagonal")}</button>`).join("")}</div></div>
      </div>
    </section></main>`;
  }
  return `<div class="desk"><main class="conversation"><div class="thread scroll"><div class="reading chat-thread">${conversation.turns.map(turnMarkup).join("")}</div></div>${composer()}</main>${inspector()}</div>`;
}
// 案例展示日期：数据无时间字段时稳定派生一个日期（避免每次渲染跳变）
function caseDate(c) {
  if (c.createdAt) return String(c.createdAt).slice(0,10);
  const demo=c.id.match(/DEMO-(\d+)/i);
  if (demo) {
    // 演示案例：编号越大越新，落在 12 月内，保证排序后新案例在前
    return `2026-12-${String(1+Number(demo[1])).padStart(2,"0")}`;
  }
  let h=0; for (const ch of c.id) h=(h*31+ch.charCodeAt(0))>>>0;
  const month=1+(h%12), day=1+((h>>>4)%28);
  return `${2026}-${String(month).padStart(2,"0")}-${String(day).padStart(2,"0")}`;
}
function caseCards() {
  const q = state.filter.toLowerCase().trim();
  const rows = cases.filter(c => (!state.topic || c.topic === state.topic) && (!q || [c.title,c.leader,c.topic,c.city,c.rank,c.id].join(" ").toLowerCase().includes(q)))
    .slice().sort((a,b)=> caseDate(b).localeCompare(caseDate(a)));
  if (!rows.length) return `<p class="case-empty">没有匹配案例。试试调整搜索词或主题。</p>`;
  return rows.map(c=>{
    const tags=[c.leader,c.city,c.rank,c.topic].filter(v=>v && v!=="资料未注明");
    const body=c.summary || String(c.quote||"").slice(0,90);
    return `<button type="button" class="case-card" data-detail="${e(c.id)}"><span class="case-card-top"><strong class="case-card-title">${e(c.title)}</strong><time class="case-card-date">${e(caseDate(c))}</time></span><span class="case-card-tags">${tags.map(t=>`<span class="tag">${e(t)}</span>`).join("")}</span><span class="case-card-excerpt">${e(body)}</span></button>`;
  }).join("");
}
function library() {
  const topics = [...new Set(cases.map(c=>c.topic))];
  const currentLabel = state.topic || "全部主题";
  return `<main class="scroll"><div class="page"><div class="page-head"><h1>案例库</h1><button class="btn primary" data-page="add">${icon("plus")}新增案例</button></div><div class="filters"><input id="filter" aria-label="搜索案例" placeholder="搜索标题、领导人、地区或职级" value="${e(state.filter)}"><div class="topic-select"><button type="button" class="topic-trigger" data-action="toggle-topic" aria-haspopup="listbox" aria-expanded="false"><span>${e(currentLabel)}</span>${icon("down")}</button><div class="topic-menu" role="listbox"><button type="button" class="topic-option${!state.topic ? " selected" : ""}" data-topic="" role="option" aria-selected="${!state.topic}">全部主题${icon("check")}</button>${topics.map(t=>`<button type="button" class="topic-option${state.topic===t ? " selected" : ""}" data-topic="${e(t)}" role="option" aria-selected="${state.topic===t}">${e(t)}${icon("check")}</button>`).join("")}</div></div></div><div id="case-list" class="case-list">${caseCards()}</div></div></main>`;
}
function detail() {
  const c = cases.find(item=>item.id===state.selected);
  if (!c) return library();
  const tags=[c.leader,c.city,c.rank,c.topic].filter(v=>v && v!=="资料未注明");
  return `<main class="scroll"><div class="page">
    <div class="page-head"><h1>${e(c.title)}</h1><button class="text-btn" data-action="back-detail">${icon("back")}返回${state.previous==="assistant" ? "案例助手" : "案例库"}</button></div>
    ${tags.length ? `<div class="detail-tags">${tags.map(t=>`<span class="tag">${e(t)}</span>`).join("")}</div>` : ""}
    <section class="form-block"><h2>案例摘要</h2><p class="detail-summary">${e(c.summary)}</p><h2 class="detail-subhead">${c.full?"资料原文":"案例简介"}</h2><p class="detail-quote">${quoteText(c)}</p></section>
    ${state.user.role==="admin" ? `<div class="detail-actions"><button type="button" class="btn" data-action="edit-case">${icon("edit")}修改</button><button type="button" class="del-icon" data-delete-case="${e(c.id)}" data-name="${e(c.title)}" aria-label="删除案例 ${e(c.title)}" title="删除案例">${icon("trash")}</button></div>` : ""}
  </div></main>`;
}
const fields = [["title","案例标题"],["leader","领导人"],["city","城市级别"],["rank","职级"],["topic","主题"]];
// 主题默认选项：用户可直接选，也可点"新建主题"在当前输入框内自行输入
const defaultTopics = ["伙伴留存","社群引流","AI产品活动","新人培育","市场活动","客户服务","产品知识","团队管理"];
function topicCombo(value) {
  const val = value || "";
  const presets = defaultTopics.map(t=>`<button type="button" class="topic-combo-option${val===t?" selected":""}" data-topic-pick="${e(t)}" role="option" aria-selected="${val===t}">${e(t)}${icon("check")}</button>`).join("");
  return `<span class="topic-combo"><input name="topic" class="topic-combo-input" value="${e(val)}" placeholder="选择或输入主题" autocomplete="off" aria-label="主题"><button type="button" class="topic-combo-arrow" data-action="toggle-topic-combo" aria-haspopup="listbox" aria-expanded="false" aria-label="选择主题">${icon("down")}</button><span class="topic-combo-menu" role="listbox">${presets}<span class="topic-combo-divider"></span><button type="button" class="topic-combo-new" data-action="new-topic">${icon("plus")}新建主题</button></span></span>`;
}
function editCase() {
  const c=cases.find(record=>record.id===state.selected);
  if (!c || state.user.role!=="admin") return detail();
  const limits={title:160,leader:80,city:80,rank:40,topic:80};
  return `<main class="scroll"><div class="page edit-page">
    <button type="button" class="text-btn" data-action="cancel-edit">${icon("back")}返回案例详情</button>
    <div class="page-head"><div><h1>编辑案例</h1><p class="notice-line">${e(c.id)}</p></div></div>
    <form id="edit-case" class="form-block">
      <div class="form-grid">${fields.map(([id,label])=>`<label class="field ${id==="title"?"full":""}">${label}<input name="${id}" value="${e(c[id]==="资料未注明"?"":c[id])}" maxlength="${limits[id]}" ${id==="title"?"required":""}></label>`).join("")}
        <label class="field">资料密级${selectField("clearance","资料密级",levelChoices(state.user.clearance),c.clearance)}</label>
        <label class="field">资料类型${selectField("full","资料类型",[["true","含正文"],["false","仅有简介"]],String(c.full))}</label>
        <label class="field full">案例摘要<textarea name="summary" aria-label="案例摘要" rows="2" maxlength="1000">${e(c.summary)}</textarea></label>
        <label class="field full">资料内容<textarea name="quote" aria-label="资料内容" rows="9" maxlength="2000000" required>${e(c.quote)}</textarea></label>
      </div>
      <p class="form-error" role="alert" hidden></p>
      <div class="foot-actions"><button class="btn primary" type="submit">保存</button><button class="btn" type="button" data-action="cancel-edit">取消</button></div>
    </form></div></main>`;
}
function add() {
  return `<main class="scroll"><div class="page add-page"><div class="page-head"><h1>新增案例</h1><button class="text-btn" data-page="library">${icon("back")}返回案例库</button></div>
    <form id="parse" class="parse-form">
      <label class="field">上传文件<span class="upload-box"><input type="file" id="upload" accept=".txt,.md,.pdf,.doc,.docx,text/plain,text/markdown,application/pdf"><span class="upload-box-inner" id="upload-label">${icon("upload")}<span>点击选择文件或拖拽到此处</span><small>支持 PDF / Word / TXT / MD，不超过 10 MB</small></span></span></label>
      <label class="field">或粘贴原文<textarea id="raw" rows="7" placeholder="可用「标题：…」「正文：…」标注资料。">${e(state.raw || "")}</textarea></label>
      <div class="parse-actions"><button class="btn primary" type="submit">开始识别</button></div>
    </form>
    ${state.draft ? `<form id="save-case" class="form-block"><h2>确认案例信息</h2><div class="form-grid">${fields.map(([id,label])=>id==="topic" ? `<label class="field">主题${topicCombo(state.draft.topic)}</label>` : `<label class="field"><span>${label}${id==="title" ? '<span class="req" aria-hidden="true">*</span>' : ""}</span><input name="${id}" value="${e(state.draft[id])}" placeholder="未提及，请人工确认"></label>`).join("")}<label class="field">资料密级${selectField("clearance","资料密级",levelChoices(state.user.clearance),1)}</label><label class="field full"><span>案例正文<span class="req" aria-hidden="true">*</span></span><textarea name="quote" rows="5">${e(state.draft.quote)}</textarea></label></div><p class="form-error" role="alert" hidden></p><div class="form-actions"><button class="btn primary" type="submit">确认并保存</button></div></form>` : ""}</div></main>`;
}
function accounts() {
  const editor=state.accounts.find(a=>a.username===state.editing && a.role==="employee");
  const creating=state.editing==="new";
  return `<main class="scroll"><div class="page">
    <div class="page-head"><h1>账号与权限</h1>
    <button class="btn primary" data-action="create-account" aria-expanded="${creating}">${icon("plus")}开通账号</button></div>
    ${creating ? `<form id="account-create" class="form-block"><h2>开通账号</h2><div class="form-grid">
      <label class="field">姓名<input name="name" autocomplete="off" maxlength="80" required></label>
      <label class="field">登录账号<input name="username" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="根据姓名自动生成，可修改"></label>
      <label class="field">角色${selectField("role","账号角色",[["employee","员工"],["admin","管理员"]],"employee")}</label>
      <label class="field">查询级别${selectField("clearance","查询级别",levelChoices(),1)}</label>
    </div><div class="form-actions"><button class="btn primary">确认开通</button></div></form>` : ""}
    ${state.issued ? `<section class="form-block issued-card"><h2>${e(state.issued.user.role==="admin"?"管理员账号已开通":"员工账号已开通")}</h2><dl class="meta issued-meta"><dt>登录账号</dt><dd>${e(state.issued.user.username)}</dd><dt>初始密码</dt><dd><code>${e(state.issued.temporaryPassword)}</code></dd></dl><div class="issue-actions"><button class="btn primary" data-action="copy-credentials">${icon("copy")}复制信息</button><button class="btn primary" data-action="dismiss-credentials">${icon("check")}完成</button></div></section>` : ""}
    <div class="table-wrap accounts-table"><table><thead><tr>${["姓名","账号","角色","查询级别","状态","操作"].map(h=>`<th scope="col">${h}</th>`).join("")}</tr></thead>
      <tbody>${state.accounts.map(a=>`<tr class="account-row${editor?.username===a.username?" editing":""}"><td>${e(a.name)}</td><td>${e(a.username)}</td><td>${a.role==="admin"?"管理员":"员工"}</td>
        <td>${clearances[a.clearance-1]}</td><td><span class="tag ${a.enabled?"":"inactive"}">${a.enabled?"已启用":"已停用"}</span></td>
        <td>${a.role==="employee" ? `<span class="row-actions"><button class="text-btn" data-account="${e(a.username)}" aria-label="管理 ${e(a.username)} 的权限">管理权限</button><button class="del-icon" data-delete-account="${e(a.username)}" data-name="${e(a.name)}" aria-label="删除账号 ${e(a.name)}" title="删除账号">${icon("trash")}</button></span>` : "—"}</td></tr>
        ${editor?.username===a.username ? `<tr class="edit-row"><td colspan="6"><form id="account-edit" class="inline-edit"><h2>编辑权限</h2><div class="form-grid">
          <label class="field">查询级别${selectField("clearance","查询级别",levelChoices(),editor.clearance)}</label>
          <label class="field">账号状态${selectField("enabled","账号状态",[["true","启用"],["false","停用"]],String(editor.enabled))}</label>
        </div><div class="foot-actions"><button class="btn primary">保存</button><button class="btn" type="button" data-action="cancel-account-edit">取消</button></div></form></td></tr>` : ""}`).join("")}</tbody>
    </table></div></div></main>`;
}
function settings() {
  const u=state.user;
  const editName=state.settingsEdit==="name";
  const editPw=state.settingsEdit==="password";
  const nameForm=`<form id="profile-name" class="settings-edit form-grid">
      <label class="field full">新昵称<input name="name" value="${e(u.name)}" maxlength="80" required></label>
      <p class="form-error full" role="alert" hidden></p>
      <div class="foot-actions full"><button class="btn primary" type="submit">保存</button><button class="btn" type="button" data-action="settings-cancel">取消</button></div>
    </form>`;
  const pwForm=`<form id="profile-password" class="settings-edit form-grid" novalidate>
      <label class="field full">当前密码<input name="current" type="password" autocomplete="current-password"></label>
      <label class="field">新密码<input name="password" type="password" autocomplete="new-password" maxlength="128"></label>
      <label class="field">确认新密码<input name="confirmation" type="password" autocomplete="new-password" maxlength="128"></label>
      <p class="form-error full" role="alert" hidden></p>
      <div class="foot-actions full"><button class="btn primary" type="submit">保存</button><button class="btn" type="button" data-action="settings-cancel">取消</button></div>
    </form>`;
  return `<main class="scroll"><div class="page settings-page">
    <div class="page-head"><h1>个人设置</h1></div>
    <section class="form-block settings-card"><h2>账号资料</h2>
      <div class="info-list">
        <div class="info-row"><span class="info-key">账号</span><span class="info-val">${e(u.username)}</span></div>
        <div class="info-row"><span class="info-key">昵称</span><span class="info-val">${e(u.name)}</span>${editName ? "" : `<button class="text-btn small" type="button" data-action="settings-edit" data-field="name">修改</button>`}</div>
        ${editName ? `<div class="info-edit-row">${nameForm}</div>` : ""}
        <div class="info-row"><span class="info-key">角色</span><span class="info-val">${u.role==="admin" ? "管理员" : "员工"}</span></div>
        <div class="info-row"><span class="info-key">登录密码</span><span class="info-val muted">已设置 · 建议定期更换</span>${editPw ? "" : `<button class="text-btn small" type="button" data-action="settings-edit" data-field="password">修改</button>`}</div>
        ${editPw ? `<div class="info-edit-row">${pwForm}</div>` : ""}
      </div>
    </section>
  </div></main>`;
}
function login() {
  return `<main class="login"><form id="login"><div class="login-brand"><img class="brand-logo" src="amway-logo.png" alt="安利"><h1>AM Copilot</h1></div>
    <label class="field">账号<input name="username" required autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="输入账号"></label>
    <label class="field">密码<input name="password" type="password" required autocomplete="current-password" placeholder="输入密码"></label>
    <p id="login-error" role="alert" hidden></p><button class="btn primary login-submit" type="submit">登录</button>
    <div class="demo-credentials"><button class="text-btn small" type="button" data-action="fill-login">填入演示账号</button></div></form></main>`;
}
function passwordSetup() {
  return `<main class="login"><form id="password-setup" novalidate><div class="login-brand"><img class="brand-logo" src="amway-logo.png" alt="安利"><h1>设置新密码</h1></div>
    <label class="field">新密码<input name="password" type="password" autocomplete="new-password" maxlength="128"></label>
    <label class="field">确认新密码<input name="confirmation" type="password" autocomplete="new-password" maxlength="128"></label>
    <p class="form-error" role="alert" hidden></p><button class="btn primary login-submit" type="submit">保存并进入工作台</button>
    <button class="text-btn small" type="button" data-action="logout">返回登录</button>
  </form></main>`;
}
function render() {
  const pages = {assistant,library,detail,edit:editCase,add,accounts,settings};
  const home=state.page==="assistant" && !conversation?.turns.length;
  // 品牌花纹只在首页空态、登录、改密页显示，贴在视口右下角
  document.body.classList.toggle("brand-pattern", home || state.page==="login" || state.page==="password");
  if (state.page==="login") { app.innerHTML=login(); return; }
  if (state.page==="password") { app.innerHTML=passwordSetup(); return; }
  const topbar=`<header class="topbar"><button class="topbar-icon" type="button" data-action="toggle-rail" aria-label="打开导航" title="导航菜单">${icon("panel")}</button><a class="topbar-brand" href="https://www.amway.com.cn/" target="_blank" rel="noopener noreferrer" aria-label="访问安利官网" title="访问安利官网"><img class="brand-logo" src="amway-logo.png" alt="安利"></a></header>`;
  app.innerHTML=`<div class="shell${state.railOpen ? " rail-open" : ""}">${rail()}<div class="workspace${home ? " home" : ""}">${topbar}${pages[state.page]()}</div></div>`;
  app.querySelectorAll('textarea[name="question"]').forEach(syncTextareaOverflow);
}
let noticeTimer;
function notify(msg) {
  const notice = document.querySelector("#notice");
  notice.textContent=msg;
  clearTimeout(noticeTimer);
  noticeTimer=setTimeout(()=>notice.textContent="",3000);
}
// ===== 反馈弹窗：让用户填写觉得哪里不好、希望补充什么 =====
const feedbackTypes=["内容不准确","资料不全","表述不清","其他"];
function openFeedback(round) {
  const root=document.querySelector("#modal-root");
  if (!root) return;
  root.innerHTML=`<div class="modal-mask" data-mask="feedback"><div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="fb-title">
    <div class="modal-head"><h2 id="fb-title">反馈这条回答</h2><button class="modal-close" type="button" data-fb="close" aria-label="关闭反馈">${icon("close")}</button></div>
    <form id="feedback-form" data-round="${round}">
      <span class="fb-label">问题类型</span>
      <div class="fb-types">${feedbackTypes.map((t,i)=>`<label class="fb-type${i===0?" selected":""}"><input type="radio" name="fb-type" value="${e(t)}" ${i===0?"checked":""}><span>${t}</span></label>`).join("")}</div>
      <label class="field fb-detail-field"><span>具体说明</span><textarea name="detail" rows="4" placeholder="请告诉我们哪里做得不好、希望补充哪些内容…" required></textarea></label>
      <div class="modal-actions"><button class="btn" type="button" data-fb="close">取消</button><button class="btn primary" type="submit">提交</button></div>
    </form>
  </div></div>`;
  document.body.classList.add("modal-open");
  requestAnimationFrame(()=>root.querySelector("textarea")?.focus());
}
function closeFeedback() {
  const root=document.querySelector("#modal-root");
  if (root) root.innerHTML="";
  document.body.classList.remove("modal-open");
}
function openDeleteConfirm(username, name) {
  const root=document.querySelector("#modal-root");
  if (!root) return;
  root.innerHTML=`<div class="modal-mask"><div class="modal-card confirm-card" role="alertdialog" aria-modal="true" aria-labelledby="del-title">
    <div class="modal-head"><h2 id="del-title">删除账号</h2><button class="modal-close" type="button" data-del="close" aria-label="关闭">${icon("close")}</button></div>
    <p class="confirm-text">确认删除账号「${e(name)}」吗？删除后该账号将无法登录，此操作不可撤销。</p>
    <div class="modal-actions"><button class="btn" type="button" data-del="close">取消</button><button class="btn danger" type="button" data-del="confirm" data-username="${e(username)}">删除</button></div>
  </div></div>`;
  document.body.classList.add("modal-open");
  requestAnimationFrame(()=>root.querySelector('[data-del="confirm"]')?.focus());
}
async function confirmDelete(username) {
  try {
    await request("accounts/"+encodeURIComponent(username),"DELETE");
    if (state.editing===username) state.editing="";
    state.accounts=state.accounts.filter(a=>a.username!==username);
    closeFeedback();
    render();
  } catch (error) { report(error); }
}
function openDeleteCaseConfirm(id, title) {
  const root=document.querySelector("#modal-root");
  if (!root) return;
  root.innerHTML=`<div class="modal-mask"><div class="modal-card confirm-card" role="alertdialog" aria-modal="true" aria-labelledby="del-case-title">
    <div class="modal-head"><h2 id="del-case-title">删除案例</h2><button class="modal-close" type="button" data-case-del="close" aria-label="关闭">${icon("close")}</button></div>
    <p class="confirm-text">确认删除案例「${e(title)}」吗？删除后该案例将从案例库中移除，此操作不可撤销。</p>
    <div class="modal-actions"><button class="btn" type="button" data-case-del="close">取消</button><button class="btn danger" type="button" data-case-del="confirm" data-id="${e(id)}">删除</button></div>
  </div></div>`;
  document.body.classList.add("modal-open");
  requestAnimationFrame(()=>root.querySelector('[data-case-del="confirm"]')?.focus());
}
async function confirmDeleteCase(id) {
  try {
    await request("cases/"+encodeURIComponent(id),"DELETE");
    cases=cases.filter(c=>c.id!==id);
    if (state.selected===id) state.selected="";
    state.page="library";
    closeFeedback();
    render();
  } catch (error) { report(error); }
}
const modalRoot=document.querySelector("#modal-root");
modalRoot?.addEventListener("click",event=>{
  if (event.target.closest("[data-fb=\"close\"]") || event.target.classList?.contains("modal-mask")) { closeFeedback(); return; }
  const delBtn=event.target.closest("[data-del]");
  if (delBtn) {
    if (delBtn.dataset.del==="close") { closeFeedback(); return; }
    if (delBtn.dataset.del==="confirm") { confirmDelete(delBtn.dataset.username); return; }
  }
  const caseDelBtn=event.target.closest("[data-case-del]");
  if (caseDelBtn) {
    if (caseDelBtn.dataset.caseDel==="close") { closeFeedback(); return; }
    if (caseDelBtn.dataset.caseDel==="confirm") { confirmDeleteCase(caseDelBtn.dataset.id); return; }
  }
  const chip=event.target.closest(".fb-type");
  if (chip) {
    modalRoot.querySelectorAll(".fb-type").forEach(el=>{ el.classList.remove("selected"); const input=el.querySelector("input"); if (input) input.checked=false; });
    chip.classList.add("selected");
    const input=chip.querySelector("input"); if (input) input.checked=true;
  }
});
modalRoot?.addEventListener("submit",event=>{
  if (event.target.id!=="feedback-form") return;
  event.preventDefault();
  const form=event.target;
  const round=Number(form.dataset.round);
  const turn=conversation?.turns[round];
  const detail=String(form.elements.detail?.value||"").trim();
  if (!detail) { form.elements.detail.focus(); return; }
  const fbType=form.querySelector("input[name=\"fb-type\"]:checked")?.value||"其他";
  const recorded=save("am-feedback:"+state.user.username,[...local("am-feedback:"+state.user.username,[]),{
    query:turn?.question||"", type:turn?.response?.kind||"", fbType, detail, at:new Date().toISOString()
  }]);
  closeFeedback();
  // 提交后在原按钮原地变勾，不弹显眼提示（与复制一致）
  const btn=document.querySelector('.tool-btn[data-action="feedback"][data-round="'+round+'"]');
  if (btn) {
    const original=btn.innerHTML;
    btn.innerHTML=icon("check");
    btn.classList.add("copied");
    btn.dataset.tip="已反馈";
    setTimeout(()=>{ if (!btn.isConnected) return; btn.innerHTML=original; btn.classList.remove("copied"); btn.dataset.tip="反馈资料缺口"; },1600);
  }
  if (!recorded) notify("反馈未能保存，请重试");
});
document.addEventListener("keydown",event=>{ if (event.key==="Escape") closeFeedback(); });
function lookupQuestion(question,previous) {
  if (!previous) return question;
  const follows=/^(继续|具体|详细|那|它|再|还有|怎么|只看|补充|改成|这些|其中|第二|第一)/.test(question);
  return follows || previous.response?.kind==="clarify" ? question+"；"+previous.lookup : question;
}
function pinLatest() {
  const thread=document.querySelector(".conversation .thread");
  if (thread) thread.scrollTop=thread.scrollHeight;
}
// 检索中间态：只替换当前这一条 turn 的消息节点和右侧轨迹，不整页重建，避免屏闪
function updateActiveTurn() {
  if (state.page!=="assistant" || !conversation) return;
  const index=conversation.turns.length-1;
  const turn=conversation.turns[index];
  const reading=document.querySelector(".conversation .reading.chat-thread");
  const old=reading?.querySelector(`.chat-turn[data-index="${index}"]`);
  if (!old) return;
  const holder=document.createElement("div");
  holder.innerHTML=turnMarkup(turn,index);
  old.replaceWith(holder.firstElementChild);
  // 右侧轨迹随左侧阶段同步推进：只换面板内容，不重建面板（避免收起状态被重置）
  const panel=document.querySelector("#inspector-panel");
  if (panel && state.tab==="trace") panel.innerHTML=inspectorBody();
}
function drawTurn(scroll=true) {
  if (state.page!=="assistant") return;
  const previousScroll=document.querySelector(".conversation .thread")?.scrollTop || 0;
  const composerBefore=document.querySelector("#ask textarea");
  const draft=composerBefore?.value || "";
  const focused=document.activeElement===composerBefore;
  render();
  const field=document.querySelector("#ask textarea");
  if (field && draft) field.value=draft;
  if (field && focused) field.focus({preventScroll:true});
  if (scroll) pinLatest();
  else document.querySelector(".conversation .thread").scrollTop=previousScroll;
}
function saveConversation() {
  const summary={id:conversation.id,title:conversation.title,questions:conversation.turns.map(t=>t.question)};
  history=[summary,...history.filter(item=>item.id!==summary.id)].slice(0,12);
  save("am-history:"+state.user.username,history);
}
function selectRound(index) {
  round=index;
  state.response=conversation?.turns[index]?.response || null;
  state.selected=state.response?.selected?.[0]?.id || "";
}
function openConversation(saved) {
  if (saved.id===conversation?.id) {
    state.page="assistant";
    render();
    pinLatest();
    return;
  }
  const turns=[];
  for (const question of saved.questions) {
    const lookup=lookupQuestion(question,turns.at(-1));
    turns.push({question,lookup,response:search(lookup)});
  }
  conversation={...saved,turns,pending:false};
  selectRound(turns.length-1);
  Object.assign(state,{query:turns.at(-1)?.question || "",page:"assistant",tab:state.selected?"source":"trace"});
  render();
  pinLatest();
}
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function runQuery(question) {
  const clean=question.trim();
  if (!clean || conversation?.pending) return;
  if (!conversation) conversation={id:crypto.randomUUID(),title:shortTitle(clean),turns:[]};
  const current=conversation;
  const lookup=lookupQuestion(clean,current.turns.at(-1));
  const turn={question:clean,lookup,stage:0,response:null,startedAt:Date.now(),attachments:state.attachments.slice()};
  current.turns.push(turn);
  current.pending=true;
  selectRound(current.turns.length-1);
  Object.assign(state,{query:clean,tab:"trace",page:"assistant",attachments:[]});
  const submitted=document.querySelector("#ask textarea");
  if (submitted) submitted.value="";
  drawTurn();
  try {
    await loadWorkspace();
    if (conversation!==current) return;
    turn.preview=search(lookup);
    const phaseIndexes=turn.preview.kind==="result" ? [1,2,3] : turn.preview.kind==="empty" ? [1,3] : [3];
    for (const i of phaseIndexes) {
      await wait(500);
      if (conversation!==current) return;
      turn.stage=i;
      updateActiveTurn();
    }
    await wait(580);
    if (conversation!==current) return;
    turn.response=turn.preview;
    if (current.turns.length===1 && turn.response.tags?.length) {
      current.title=shortTitle(turn.response.tags.slice(0,2).join(" · ")+"案例");
    }
  } catch (error) {
    if (conversation!==current) return;
    if (error.status===401) { report(error); return; }
    turn.response={kind:"error",steps:[["检索未完成","工作台暂时无法连接"]]};
  }
  turn.seconds=Math.max(1,Math.round((Date.now()-turn.startedAt)/1000));
  current.pending=false;
  selectRound(current.turns.length-1);
  // 检索完成后继续停留在轨迹页，展示每步完成状态与说明，不自动跳到引用
  state.tab="trace";
  saveConversation();
  drawTurn();
}
function focus(selector) {
  document.querySelector(selector)?.focus();
}
// 提取回答正文：克隆节点后移除引用角标，避免把 1/2/3 序号复制进去；保留段落换行
function answerPlainText(node) {
  if (!node) return "";
  const clone=node.cloneNode(true);
  clone.querySelectorAll(".inline-cite").forEach(cite=>cite.remove());
  // innerText 依赖渲染才能保留换行，临时挂到离屏容器读取
  const holder=document.createElement("div");
  holder.style.cssText="position:fixed;left:-99999px;top:0;opacity:0;pointer-events:none;";
  holder.appendChild(clone);
  document.body.appendChild(holder);
  let text="";
  try { text=holder.innerText.trim(); }
  finally { holder.remove(); }
  return text;
}
// 统一复制：优先原生剪贴板，失败降级 execCommand，返回是否成功
async function copyText(text) {
  const legacyCopy=()=>{
    const ta=document.createElement("textarea");
    ta.value=text; ta.setAttribute("readonly","");
    ta.style.position="fixed"; ta.style.top="-9999px"; ta.style.opacity="0";
    document.body.appendChild(ta);
    const sel=document.getSelection();
    const savedRange=sel.rangeCount ? sel.getRangeAt(0).cloneRange() : null;
    ta.select(); ta.setSelectionRange(0,text.length);
    let ok=false;
    try { ok=document.execCommand("copy"); } catch { ok=false; }
    ta.remove();
    if (savedRange) { sel.removeAllRanges(); sel.addRange(savedRange); }
    return ok;
  };
  try {
    if (navigator.clipboard?.writeText) {
      try { await navigator.clipboard.writeText(text); return true; }
      catch { return legacyCopy(); }
    }
    return legacyCopy();
  } catch { return legacyCopy(); }
}
// 按钮原地变成勾，短时后恢复，不弹提示
function flashCopied(button) {
  const original=button.getAttribute("data-original") || button.innerHTML;
  button.setAttribute("data-original",original);
  button.innerHTML=icon("check")+"已复制";
  button.classList.add("copied");
  setTimeout(()=>{
    if (!button.isConnected) return;
    button.innerHTML=original;
    button.classList.remove("copied");
  },1600);
}
// 滚动条默认隐藏，仅在用户滚动时短暂浮现
let scrollIdleTimer;
document.addEventListener("scroll", event => {
  const el = event.target;
  if (!(el instanceof Element) || !el.classList?.contains("scroll")) return;
  el.classList.add("is-scrolling");
  clearTimeout(scrollIdleTimer);
  scrollIdleTimer = setTimeout(() => el.classList.remove("is-scrolling"), 900);
}, true);
async function recoverCase(error) {
  if (error.status===404) {
    try { await loadWorkspace(); }
    catch (failure) { report(failure); return; }
    Object.assign(state,{page:"library",query:"",response:null,selected:""});
    render();
  }
  report(error);
}
app.addEventListener("click",async event=>{
  // 主题下拉：点击选择器以外区域收起
  if (!event.target.closest(".topic-select")) {
    const open=document.querySelector(".topic-select.open");
    if (open) { open.classList.remove("open"); open.querySelector(".topic-trigger")?.setAttribute("aria-expanded","false"); }
  }
  // 通用自定义下拉：点击选择器以外区域收起
  if (!event.target.closest(".custom-select")) {
    const open=document.querySelector(".custom-select.open");
    if (open) { open.classList.remove("open"); open.querySelector(".custom-trigger")?.setAttribute("aria-expanded","false"); }
  }
  // 主题组合框：点击以外区域收起
  if (!event.target.closest(".topic-combo")) {
    const open=document.querySelector(".topic-combo.open");
    if (open) { open.classList.remove("open"); open.querySelector(".topic-combo-arrow")?.setAttribute("aria-expanded","false"); }
  }
  // 面板固定展开时，只有点击这些交互区之外的地方才收起：面板内部、引用角标、"已完成"轨迹按钮、对话框输入区
  // 避免点引用/看轨迹/继续输入时一收一展闪烁
  const keepInspector = event.target.closest(".inspector")
    || event.target.closest(".inline-cite")
    || event.target.closest('[data-action="trace"]')
    || event.target.closest(".composer");
  if (state.inspectPinned && !keepInspector) {
    state.inspectPinned=false;
    const panel=document.querySelector(".inspector");
    if (panel) panel.outerHTML=inspector();
  }
  if (event.target.closest(".scrim") && state.railOpen) {
    state.railOpen=false;
    const shell=document.querySelector(".shell");
    if (shell) shell.classList.remove("rail-open");
    const trigger=document.querySelector(".topbar-icon[data-action=\"toggle-rail\"]");
    if (trigger) trigger.setAttribute("aria-label","打开导航");
    return;
  }
  const btn=event.target.closest("button");
  if (!btn) return;
  const d=btn.dataset;
  if (d.action==="toggle-rail") {
    state.railOpen=!state.railOpen;
    const shell=document.querySelector(".shell");
    if (shell) shell.classList.toggle("rail-open",state.railOpen);
    const trigger=document.querySelector(".topbar-icon[data-action=\"toggle-rail\"]");
    if (trigger) trigger.setAttribute("aria-label",state.railOpen ? "关闭导航" : "打开导航");
    return;
  }
  if (d.action==="toggle-topic-combo") {
    const combo=btn.closest(".topic-combo");
    const willOpen=!combo.classList.contains("open");
    document.querySelectorAll(".topic-combo.open").forEach(c=>{ c.classList.remove("open"); c.querySelector(".topic-combo-arrow")?.setAttribute("aria-expanded","false"); });
    if (willOpen) { combo.classList.add("open"); btn.setAttribute("aria-expanded","true"); }
    return;
  }
  if (d.topicPick !== undefined) {
    const combo=btn.closest(".topic-combo");
    const input=combo.querySelector(".topic-combo-input");
    input.value=d.topicPick;
    combo.querySelectorAll(".topic-combo-option").forEach(o=>{
      const active=o.dataset.topicPick===d.topicPick;
      o.classList.toggle("selected",active);
      o.setAttribute("aria-selected",String(active));
    });
    combo.classList.remove("open");
    combo.querySelector(".topic-combo-arrow")?.setAttribute("aria-expanded","false");
    return;
  }
  if (d.action==="new-topic") {
    const combo=btn.closest(".topic-combo");
    const input=combo.querySelector(".topic-combo-input");
    combo.classList.remove("open");
    combo.querySelector(".topic-combo-arrow")?.setAttribute("aria-expanded","false");
    combo.querySelectorAll(".topic-combo-option").forEach(o=>{ o.classList.remove("selected"); o.setAttribute("aria-selected","false"); });
    input.value="";
    input.focus();
    return;
  }
  if (d.action==="toggle-topic") {
    const sel=btn.closest(".topic-select");
    const willOpen=!sel.classList.contains("open");
    document.querySelectorAll(".topic-select.open").forEach(s=>{ s.classList.remove("open"); s.querySelector(".topic-trigger")?.setAttribute("aria-expanded","false"); });
    if (willOpen) { sel.classList.add("open"); btn.setAttribute("aria-expanded","true"); }
    return;
  }
  if (d.action==="toggle-select") {
    const sel=btn.closest(".custom-select");
    const willOpen=!sel.classList.contains("open");
    document.querySelectorAll(".custom-select.open").forEach(s=>{ s.classList.remove("open"); s.querySelector(".custom-trigger")?.setAttribute("aria-expanded","false"); });
    if (willOpen) { sel.classList.add("open"); btn.setAttribute("aria-expanded","true"); }
    return;
  }
  if (d.selectValue !== undefined) {
    const sel=btn.closest(".custom-select");
    const trigger=sel.querySelector(".custom-trigger");
    sel.querySelectorAll(".custom-option").forEach(opt=>{
      const active=opt.dataset.selectValue===d.selectValue;
      opt.classList.toggle("selected",active);
      opt.setAttribute("aria-selected",String(active));
    });
    trigger.querySelector("span").textContent=btn.textContent.trim();
    trigger.setAttribute("aria-expanded","false");
    sel.classList.remove("open");
    const native=sel.querySelector("select.custom-native");
    if (native) native.value=d.selectValue;
    // 角色切到管理员时，查询级别联动到最高级 L4（管理员可见全部资料）
    if (sel.dataset.select==="role" && d.selectValue==="admin") {
      const form=sel.closest("form");
      const clearance=form?.querySelector('[data-select="clearance"]');
      if (clearance) {
        clearance.querySelectorAll(".custom-option").forEach(opt=>{
          const active=opt.dataset.selectValue==="4";
          opt.classList.toggle("selected",active);
          opt.setAttribute("aria-selected",String(active));
        });
        clearance.querySelector(".custom-trigger span").textContent="L4";
        const nativeClearance=clearance.querySelector("select.custom-native");
        if (nativeClearance) nativeClearance.value="4";
      }
    }
    return;
  }
  if (d.topic !== undefined) {
    state.topic=d.topic;
    const sel=btn.closest(".topic-select");
    const trigger=sel.querySelector(".topic-trigger");
    trigger.querySelector("span").textContent=d.topic || "全部主题";
    trigger.setAttribute("aria-expanded","false");
    sel.classList.remove("open");
    sel.querySelectorAll(".topic-option").forEach(opt=>{
      const active=opt.dataset.topic===d.topic;
      opt.classList.toggle("selected",active);
      opt.setAttribute("aria-selected",String(active));
    });
    document.querySelector("#case-list").innerHTML=caseCards();
    return;
  }
  if (d.action==="attach") {
    document.querySelector("#ask #chat-file")?.click();
    return;
  }
  if (d.action==="remove-attach") {
    state.attachments=state.attachments.filter(a=>a.id!==d.id);
    refreshAttachments();
    return;
  }
  if (d.action==="voice") { toggleVoice(btn); return; }
  if (d.template !== undefined) {
    const field=document.querySelector("#ask textarea");
    field.value=templates[Number(d.template)][1];
    field.rows=3;
    field.focus();
    const first=field.value.match(/【[^】]+】/);
    if (first) field.setSelectionRange(first.index,first.index+first[0].length);
    return;
  }
  if (d.conversation) {
    try { await loadWorkspace(); }
    catch (error) { report(error); return; }
    const saved=history.find(item=>item.id===d.conversation);
    if (saved) { state.railOpen=false; openConversation(saved); }
    return;
  }
  if (d.query) { await runQuery(d.query); return; }
  if (d.action==="create-account") { state.issued=null; usernameEdited=false; state.editing=state.editing==="new"?"":"new"; render(); return; }
  if (d.action==="cancel-account-edit") { state.editing=""; render(); return; }
  if (d.action==="dismiss-credentials") { state.issued=null; render(); return; }
  if (d.action==="copy-credentials" && state.issued) {
    const button=event.target.closest('[data-action="copy-credentials"]');
    const text="登录账号："+state.issued.user.username+"\n初始密码："+state.issued.temporaryPassword;
    await copyText(text);
    // 不做任何提示框：复制后原地变成"✓ 已复制"，与对话区反馈一致
    if (button) flashCopied(button);
    return;
  }
  if (d.deleteAccount) { openDeleteConfirm(d.deleteAccount, btn.dataset.name||d.deleteAccount); return; }
  if (d.deleteCase) { openDeleteCaseConfirm(d.deleteCase, btn.dataset.name||d.deleteCase); return; }
  if (d.account) { state.editing=d.account; render(); return; }
  if (d.page) {
    try {
      if (d.page==="accounts") state.accounts=(await request("accounts")).accounts;
      if (d.page==="library") await loadWorkspace();
    } catch (error) { report(error); return; }
    if (d.page==="assistant" && !state.response?.selected?.some(c=>c.id===state.selected)) {
      state.selected=state.response?.selected?.[0]?.id || "";
    }
    if (d.page!=="accounts") state.issued=null;
    state.settingsEdit="";
    state.page=d.page;
    state.railOpen=false;
    render();
    return;
  }
  if (d.action==="settings-edit") { state.settingsEdit=d.field; render(); return; }
  if (d.action==="settings-cancel") { state.settingsEdit=""; render(); return; }
  if (d.action==="trace") {
    state.tab="trace";
    state.inspectPinned=true;
    const old=document.querySelector(".inspector");
    if (old) old.outerHTML=inspector();
    focus("#tab-trace");
    return;
  }
  if (d.action==="pin-inspect") {
    state.inspectPinned=true;
    const old=document.querySelector(".inspector");
    if (old) old.outerHTML=inspector();
    return;
  }
  if (d.action==="unpin-inspect") {
    state.inspectPinned=false;
    const old=document.querySelector(".inspector");
    if (old) old.outerHTML=inspector();
    return;
  }
  if (d.tab || d.source) {
    if (d.source) {
      if (conversation?.pending) return;
      try { await request("cases/"+d.source); }
      catch (error) { await recoverCase(error); return; }
      selectRound(Number(d.round));
      state.selected=d.source;
    }
    // 点引用角标：固定展开面板并切到引用详情，随后定位到对应那条
    const panelBefore=document.querySelector(".inspector");
    const wasPinned=state.inspectPinned && panelBefore?.classList.contains("pinned");
    if (d.source) { state.tab="source"; state.inspectPinned=true; }
    else state.tab=d.tab || "source";
    if (wasPinned) {
      // 已展开：只局部更新标签选中态与面板内容，不重建整个 aside，避免闪烁
      panelBefore.querySelectorAll(".tabs [data-tab]").forEach(btn=>{
        const on=btn.dataset.tab===state.tab;
        btn.setAttribute("aria-selected",String(on));
        btn.tabIndex=on?0:-1;
      });
      const body=panelBefore.querySelector("#inspector-panel");
      if (body) {
        body.innerHTML=inspectorBody();
        body.setAttribute("aria-labelledby","tab-"+state.tab);
        body.scrollTop=0;
      }
    } else {
      if (panelBefore) panelBefore.outerHTML=inspector();
    }
    if (d.tab) focus(`#tab-${d.tab}`);
    if (d.source) {
      const panel=document.querySelector(".inspector");
      const card=document.querySelector('.reference-card[data-detail="'+CSS.escape(d.source)+'"]');
      card?.scrollIntoView({block:"center"});
      if (matchMedia("(max-width:680px)").matches) panel.scrollIntoView({block:"start"});
    }
    return;
  }
  if (d.detail) {
    try {
      const {record}=await request("cases/"+d.detail);
      cases=cases.map(c=>c.id===record.id?record:c);
      // 从回答引用进入才标注命中位置；从案例库正常查看不高亮
      state.quoteHighlight = state.page === "assistant";
      state.previous=state.page;
      state.page="detail";
      state.selected=record.id;
      render();
    } catch (error) { await recoverCase(error); }
    return;
  }
  if (d.action==="edit-case" && state.user.role==="admin") {
    state.page="edit";
    render();
    focus('#edit-case input[name="title"]');
    return;
  }
  if (d.action==="cancel-edit") { state.page="detail"; render(); return; }
  if (d.action==="back-detail") { state.page=state.previous==="assistant" ? "assistant" : "library"; render(); }
  if (d.action==="fill-login") {
    const form=document.querySelector("#login");
    form.elements.username.value=demoAccount.username;
    form.elements.password.value=demoAccount.password;
    document.querySelector("#login-error").hidden=true;
    focus(".login-submit");
  }
  if (d.action==="logout") {
    try { await request("logout","POST"); }
    catch (error) { report(error); return; }
    resetSession();
    focus('#login input[name="username"]');
  }
  if (d.action==="new") {
    conversation=null;
    round=-1;
    state.railOpen=false;
    Object.assign(state,{page:"assistant",query:"",response:null,selected:"",tab:"trace"});
    render();
    focus("#ask textarea");
  }
  if (d.action==="retry") {
    if (conversation?.pending) return;
    const prior=conversation?.turns.pop();
    if (prior) await runQuery(prior.question);
  }
  if (d.action==="feedback") {
    const turn=conversation?.turns[Number(d.round)];
    if (!turn?.response) return;
    openFeedback(Number(d.round));
  }
  if (d.action==="copy-turn") {
    // 始终复制 Copilot 这条回答的正文，剔除引用角标，与用户是否选中文字无关
    const button=event.target.closest(".tool-btn");
    const node=document.querySelector(`.bubble-assistant[data-round="${d.round}"]`);
    const text=answerPlainText(node);
    if (!text) return;
    const ok=await copyText(text);
    if (ok && button) {
      // 原地变成小勾，不弹任何提示
      const original=button.innerHTML;
      button.innerHTML=icon("check");
      button.classList.add("copied");
      button.dataset.tip="已复制";
      setTimeout(()=>{
        if (!button.isConnected) return;
        button.innerHTML=original;
        button.classList.remove("copied");
        button.dataset.tip="复制回答";
      },1600);
    } else if (!ok) notify("复制失败，请重试");
  }
});
let suggestionTimer, usernameEdited=false;
function suggestAccountName(field) {
  const form=field.form;
  if (!form || form.id!=="account-create") return;
  const name=field.value.trim();
  const usernameField=form.elements.username;
  if (!usernameEdited) usernameField.value="";
  clearTimeout(suggestionTimer);
  if (!name) return;
  suggestionTimer=setTimeout(async ()=>{
    try {
      const {username}=await request("accounts/suggest","POST",{name});
      if (usernameEdited) return; // 用户已手动改过账号，不覆盖
      if (form.isConnected && field.value.trim()===name) usernameField.value=username;
    } catch (error) { if (form.isConnected) report(error); }
  },160);
}
// 输入框顶部把手：拖动调整高度，默认固定、不随文本变化；结果存入 localStorage
let resizeDrag=null;
app.addEventListener("pointerdown",event=>{
  const grip=event.target.closest("[data-action='resize-grip']");
  if (!grip) return;
  const box=grip.closest(".input-box");
  const textarea=box.querySelector("textarea");
  if (!textarea) return;
  event.preventDefault();
  resizeDrag={ startY:event.clientY, startHeight:textarea.getBoundingClientRect().height, textarea, box };
  grip.setPointerCapture?.(event.pointerId);
  document.body.classList.add("is-resizing");
});
app.addEventListener("pointermove",event=>{
  if (!resizeDrag) return;
  const min=40, max=Math.min(360, window.innerHeight*0.6);
  const next=Math.max(min,Math.min(max,resizeDrag.startHeight+(resizeDrag.startY-event.clientY)));
  resizeDrag.textarea.style.height=next+"px";
  resizeDrag.box.classList.toggle("expanded",next>60);
  syncTextareaOverflow(resizeDrag.textarea);
  resizeDrag.currentHeight=next;
});
function endResize() {
  if (!resizeDrag) return;
  document.body.classList.remove("is-resizing");
  if (resizeDrag.currentHeight!=null) {
    state.composerHeight=Math.round(resizeDrag.currentHeight);
    save("am-composer-height",state.composerHeight);
  }
  resizeDrag=null;
}
app.addEventListener("pointerup",endResize);
app.addEventListener("pointercancel",endResize);

app.addEventListener("input",event=>{
  if (event.target.name==="question") syncTextareaOverflow(event.target);
  if (event.target.name==="name" && event.target.form?.id==="account-create" && !event.isComposing) {
    suggestAccountName(event.target);
  }
  if (event.target.name==="username" && event.target.form?.id==="account-create") {
    usernameEdited=true; // 用户手动编辑账号后，不再自动覆盖
  }
  if (event.target.id==="filter") {
    state.filter=event.target.value;
    document.querySelector("#case-list").innerHTML=caseCards();
  }
  if (event.target.id==="raw") state.raw=event.target.value;
});
// 粘贴图片：剪贴板含图片时作为附件加入，文本仍正常粘贴
app.addEventListener("paste",event=>{
  if (event.target.name!=="question") return;
  const files=[...(event.clipboardData?.files||[])].filter(f=>/^image\//i.test(f.type));
  if (!files.length) return;
  event.preventDefault();
  addFiles(files);
});
// 中文输入法选字完成时（isComposing 期间不生成），补一次账号生成
app.addEventListener("compositionend",event=>{
  if (event.target.name==="name" && event.target.form?.id==="account-create") suggestAccountName(event.target);
});
app.addEventListener("change",async event=>{
  if (event.target.id==="chat-file") {
    addFiles([...(event.target.files||[])]);
    event.target.value="";
    return;
  }
  if (event.target.id==="upload") {
    const file=event.target.files[0];
    if (!file) return;
    const ext=(file.name.match(/\.([a-z0-9]+)$/i)||[])[1]?.toLowerCase()||"";
    if (!["txt","md","pdf","doc","docx"].includes(ext)) {
      notify("请选择 PDF / Word / TXT / MD 文件。");
      event.target.value="";
      return;
    }
    if (file.size>10_000_000) {
      notify("文件不能超过 10 MB。");
      event.target.value="";
      return;
    }
    const label=document.querySelector("#upload-label");
    if (label) {
      const nameSpan=label.querySelector("span");
      if (nameSpan) nameSpan.textContent=file.name;
      label.classList.add("has-file");
    }
    const area=document.querySelector("#raw");
    if (!area) return;
    area.value="正在解析文件…";
    try {
      let value="";
      if (ext==="txt" || ext==="md") {
        value=await file.text();
      } else if (ext==="pdf") {
        if (!window.pdfjsLib) throw new Error("PDF 解析组件未加载");
        pdfjsLib.GlobalWorkerOptions.workerSrc="/pdf.worker.min.js";
        const pdf=await pdfjsLib.getDocument({data:await file.arrayBuffer()}).promise;
        const pages=[];
        for (let n=1;n<=pdf.numPages;n++) {
          const page=await pdf.getPage(n);
          const content=await page.getTextContent();
          pages.push(content.items.map(item=>item.str||"").join(""));
        }
        value=pages.join("\n");
      } else {
        // doc / docx：mammoth 主要支持 docx；老式 doc 尝试以文本读取
        if (ext==="docx") {
          if (!window.mammoth) throw new Error("Word 解析组件未加载");
          const result=await mammoth.extractRawText({arrayBuffer:await file.arrayBuffer()});
          value=result.value||"";
        } else {
          value=await file.text();
        }
      }
      if (!value.trim()) throw new Error("未提取到文字内容");
      state.raw=value;
      area.value=value;
    } catch (error) {
      area.value="";
      notify("解析失败："+(error?.message||"请尝试粘贴原文。"));
    }
  }
});
app.addEventListener("keydown",event=>{
  if (event.target.dataset.tab && ["ArrowLeft","ArrowRight","Home","End"].includes(event.key)) {
    event.preventDefault();
    const current=event.target.dataset.tab;
    const next=event.key==="Home" ? "trace" : event.key==="End" ? "source" : current==="trace" ? "source" : "trace";
    document.querySelector(`#tab-${next}`).click();
    return;
  }
  if (event.target.name==="question" && event.key==="Enter" && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    event.target.form.requestSubmit();
  }
});
app.addEventListener("submit",async event=>{
  event.preventDefault();
  const form=event.target;
  const data=new FormData(form);
  if (form.id==="ask") {
    const q=String(data.get("question")).trim();
    if (!q) return;
    const remaining=q.match(/【[^】]*】/);
    if (remaining) {
      const field=form.elements.question;
      field.focus();
      field.setSelectionRange(remaining.index,remaining.index+remaining[0].length);
      notify("请替换模板中的待填写内容。");
      return;
    }
    await runQuery(q);
  }
  if (form.id==="login") {
    const error=document.querySelector("#login-error");
    try {
      await request("login","POST",{username:data.get("username"),password:data.get("password")});
      await loadWorkspace();
      loadHistory();
      state.page=state.user.mustChangePassword ? "password" : "assistant";
      render();
    } catch (failure) {
      error.textContent=failure.status ? failure.message : "暂时无法连接工作台，请重试。";
      error.hidden=false;
      focus('#login input[name="password"]');
    }
  }
  if (form.id==="password-setup") {
    const error=form.querySelector(".form-error");
    const password=String(data.get("password")||"");
    if (password.length<8) { error.textContent="密码长度需要大于等于8个字符"; error.hidden=false; return; }
    try {
      if (password!==data.get("confirmation")) throw new Error("两次输入的密码不一致");
      await request("change-password","POST",{password});
      await loadWorkspace();
      state.page="assistant";
      render();
    } catch (failure) {
      if (failure.status===401) { report(failure); return; }
      error.textContent=failure.message;
      error.hidden=false;
    }
  }
  if (form.id==="profile-name") {
    const error=form.querySelector(".form-error");
    try {
      const result=await request("profile","PATCH",{name:data.get("name")});
      state.user=result.user;
      state.settingsEdit="";
      render();
    } catch (failure) {
      if (failure.status===401) { report(failure); return; }
      error.textContent=failure.message;
      error.hidden=false;
    }
  }
  if (form.id==="profile-password") {
    const error=form.querySelector(".form-error");
    const password=String(data.get("password")||"");
    if (password.length<8) { error.textContent="密码长度需要大于等于8个字符"; error.hidden=false; return; }
    try {
      if (password!==data.get("confirmation")) throw new Error("两次输入的密码不一致");
      await request("profile/password","POST",{current:data.get("current"),password});
      state.settingsEdit="";
      render();
    } catch (failure) {
      if (failure.status===401) { report(failure); return; }
      error.textContent=failure.message;
      error.hidden=false;
    }
  }
  if (form.id==="account-create" || form.id==="account-edit") {
    const create=form.id==="account-create";
    const values=Object.fromEntries(data);
    values.clearance=Number(values.clearance);
    values.enabled=data.get("enabled")==="true";
    try {
      const result=await request(create?"accounts":"accounts/"+state.editing,create?"POST":"PATCH",values);
      if (create) {
        state.issued=result;
        state.accounts.push(result.user);
      } else state.accounts=state.accounts.map(account=>account.username===result.user.username ? result.user : account);
      state.editing="";
      render();
    } catch (error) { report(error); }
  }
  if (form.id==="parse") {
    const raw=state.raw?.trim();
    if (!raw) { notify("请先上传文件或粘贴原文。"); focus("#raw"); return; }
    const aliases={title:"标题|案例标题",leader:"领导人|负责人",city:"城市级别|城市",rank:"职级",topic:"社群类型|主题"};
    const extracted=Object.fromEntries(Object.entries(aliases).map(([key,pattern])=>[key,raw.match(new RegExp(`^\\s*(?:${pattern})\\s*[:：]\\s*(.+)$`,"m"))?.[1].trim() || ""]));
    extracted.title ||= raw.match(/^#{1,6}\s+(.+)$/m)?.[1].trim() || "";
    state.draft={...extracted,quote:raw};
    render();
    focus('#save-case input[name="title"]');
  }
  if (form.id==="edit-case") {
    const button=form.querySelector('[type="submit"]');
    if (button.disabled) return;
    const id=state.selected;
    const values=Object.fromEntries(data);
    values.clearance=Number(values.clearance);
    values.full=values.full==="true";
    const errorText=form.querySelector(".form-error");
    button.disabled=true;
    button.textContent="正在保存";
    errorText.hidden=true;
    try {
      const {record}=await request("cases/"+id,"PATCH",values);
      cases=cases.map(c=>c.id===id?record:c);
      if (conversation) {
        for (const turn of conversation.turns) {
          if (turn.response?.selected?.some(c=>c.id===id)) turn.response=search(turn.lookup);
        }
        selectRound(round);
      }
      if (!form.isConnected) return;
      Object.assign(state,{page:"detail",selected:id});
      render();
    } catch (error) {
      if (error.status===401) { report(error); return; }
      errorText.textContent=error.status ? error.message : "保存失败，请重试。";
      errorText.hidden=false;
    } finally {
      button.textContent="保存修改";
      button.disabled=false;
    }
    return;
  }
  if (form.id==="save-case") {
    const values=Object.fromEntries(data);
    const errorText=form.querySelector(".form-error");
    if (!String(values.title||"").trim() || !String(values.quote||"").trim()) {
      errorText.textContent="请填写案例标题和案例正文。";
      errorText.hidden=false;
      return;
    }
    errorText.hidden=true;
    values.clearance=Number(values.clearance);
    try {
      const {record}=await request("cases","POST",values);
      cases.push(record);
      Object.assign(state,{draft:null,raw:"",page:"detail",previous:"library",selected:record.id});
      render();
    } catch (error) { report(error); }
  }
});
loadWorkspace().then(()=>{
  loadHistory();
  state.page=state.user.mustChangePassword ? "password" : "assistant";
  render();
}).catch(()=>render());
