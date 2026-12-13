"use strict";
const { createServer } = require("node:http");
const { readFileSync, writeFileSync, renameSync, mkdirSync } = require("node:fs");
const { join } = require("node:path");
const { randomBytes, randomUUID, scryptSync, timingSafeEqual } = require("node:crypto");
const seedCases = require("./sample-cases.cjs");

const port = Number(process.argv[2] || 4180);
const directory = join(__dirname, ".data");
const databasePath = join(directory, "workspace.json");
const sessions = new Map();
const sessionLifetime = 8 * 60 * 60 * 1000;
const publicFiles = new Map([
  ["/", ["index.html", "text/html; charset=utf-8"]],
  ["/index.html", ["index.html", "text/html; charset=utf-8"]],
  ["/app.js", ["app.js", "text/javascript; charset=utf-8"]],
  ["/styles.css", ["styles.css", "text/css; charset=utf-8"]],
  ["/amway-logo.png", ["amway-logo.png", "image/png"]],
  ["/amway-pattern.jpg", ["amway-pattern.jpg", "image/jpeg"]],
  ["/pinyon-script.ttf", ["pinyon-script.ttf", "font/ttf"]],
  ["/ximo-bianzhou.woff2", ["ximo-bianzhou.woff2", "font/woff2"]],
  ["/pdf.min.js", ["pdf.min.js", "text/javascript; charset=utf-8"]],
  ["/pdf.worker.min.js", ["pdf.worker.min.js", "text/javascript; charset=utf-8"]],
  ["/mammoth.browser.min.js", ["mammoth.browser.min.js", "text/javascript; charset=utf-8"]],
]);
const fallbackSalt = randomBytes(16).toString("hex");
function passwordHash(password, salt) { return scryptSync(password, salt, 32); }
function account(username, name, password, clearance, role = "employee") {
  const salt = randomBytes(16).toString("hex");
  return { username, name, clearance, role, enabled:true, salt, hash:passwordHash(password,salt).toString("hex") };
}
function persist(next) {
  mkdirSync(directory,{recursive:true});
  const temporary = databasePath + ".tmp";
  writeFileSync(temporary,JSON.stringify(next,null,2),{mode:0o600});
  renameSync(temporary,databasePath);
}
let data;
try { data=JSON.parse(readFileSync(databasePath,"utf8")); }
catch (error) {
  if (error.code !== "ENOENT") throw error;
  data = {
    users: [
      account("am.admin","演示管理员","AMadmin2026",4,"admin"),
      account("am.demo","演示员工","AMdemo2026",1),
    ],
    cases: seedCases.map((record,index)=>({...record, clearance:[1,2,1,3][index]})),
  };
  persist(data);
}
if (data.users.some(user=>user.role==="admin" && user.clearance!==4)) {
  data={...data,users:data.users.map(user=>user.role==="admin" ? {...user,clearance:4} : user)};
  persist(data);
}
function commit(next) { persist(next); data=next; }
function profile({username,name,clearance,role,enabled,mustChangePassword=false}) {
  return {username,name,clearance,role,enabled,mustChangePassword};
}
function availableUsername(name) {
  const { pinyin }=require("pinyin-pro");
  const slug=pinyin(name,{toneType:"none",type:"array",mode:"surname"})
    .join("").normalize("NFKD").toLowerCase().replace(/[^a-z0-9]/g,"").slice(0,26);
  const base=slug || "employee";
  const existing=new Set(data.users.map(user=>user.username));
  let candidate=base;
  for (let suffix=1; existing.has(candidate); suffix++) {
    candidate=base+String(suffix).padStart(2,"0");
  }
  return candidate;
}
function reply(res, status, body) {
  res.writeHead(status,{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"});
  res.end(JSON.stringify(body));
}
function error(status, message) { return Object.assign(new Error(message),{status}); }
async function readBody(req) {
  if (!req.headers["content-type"]?.startsWith("application/json")) throw error(415,"请求格式不正确。");
  const chunks=[];
  let size=0;
  for await (const chunk of req) {
    size+=chunk.length;
    if (size>6_000_000) throw error(413,"资料超出大小限制。");
    chunks.push(chunk);
  }
  try {
    const parsed=JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (!parsed || Array.isArray(parsed) || typeof parsed!=="object") throw new Error();
    return parsed;
  } catch { throw error(400,"请求格式不正确。"); }
}
function setCookie(res, token, maxAge) {
  res.setHeader("Set-Cookie","am_session="+token+"; Path=/; HttpOnly; SameSite=Strict; Max-Age="+maxAge);
}
function text(value, maximum) { return typeof value==="string" ? value.trim().slice(0,maximum) : ""; }
function level(value) {
  if (![1,2,3,4].includes(value)) throw error(400,"请选择 L1 至 L4。");
  return value;
}
function findCase(id, user) {
  const item=data.cases.find(c=>c.id===id && c.clearance<=user.clearance);
  if (!item) throw error(404,"未找到可访问的案例。");
  return item;
}
async function handle(req,res) {
  const route=new URL(req.url,"http://127.0.0.1").pathname;
  if (req.method==="GET" && publicFiles.has(route)) {
    const [name,type]=publicFiles.get(route);
    res.writeHead(200,{"Content-Type":type,"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"});
    res.end(readFileSync(join(__dirname,name)));
    return;
  }
  if (!route.startsWith("/api/")) throw error(404,"页面不存在。");
  if (req.method!=="GET" && req.headers.origin && req.headers.origin !== "http://"+req.headers.host) throw error(403,"请求来源无效。");
  const cookie=req.headers.cookie?.match(/(?:^|;\s*)am_session=([a-f0-9]+)/)?.[1];
  if (route==="/api/login" && req.method==="POST") {
    const values=await readBody(req);
    const found=data.users.find(u=>u.username===text(values.username,64).toLowerCase());
    const incoming=passwordHash(typeof values.password==="string" ? values.password.slice(0,256) : "",found?.salt || fallbackSalt);
    if (!found || !found.enabled || !timingSafeEqual(incoming,Buffer.from(found.hash,"hex"))) throw error(401,"账号或密码不正确，或账号已停用。");
    for (const [key,session] of sessions) if (session.expires<=Date.now()) sessions.delete(key);
    sessions.delete(cookie);
    const token=randomBytes(32).toString("hex");
    sessions.set(token,{username:found.username,expires:Date.now()+sessionLifetime});
    setCookie(res,token,sessionLifetime/1000);
    return reply(res,200,{user:profile(found)});
  }
  if (route==="/api/logout" && req.method==="POST") {
    sessions.delete(cookie);
    setCookie(res,"",0);
    return reply(res,200,{});
  }
  const session=sessions.get(cookie);
  const currentUser=session && session.expires>Date.now() && data.users.find(u=>u.username===session.username && u.enabled);
  if (!currentUser) throw error(401,"请重新登录。");
  if (route==="/api/workspace" && req.method==="GET") {
    return reply(res,200,{user:profile(currentUser),cases:currentUser.mustChangePassword ? [] : data.cases.filter(c=>c.clearance<=currentUser.clearance)});
  }
  if (route==="/api/change-password" && req.method==="POST") {
    const {password}=await readBody(req);
    const user=data.users.find(u=>u.username===currentUser.username && u.enabled && u.mustChangePassword);
    if (!user) throw error(403,"该账号已完成初始密码设置。");
    if (typeof password!=="string" || password.length<8 || password.length>128) throw error(400,"请输入 8–128 位新密码。");
    if (timingSafeEqual(passwordHash(password,user.salt),Buffer.from(user.hash,"hex"))) throw error(400,"新密码需要与初始密码不同。");
    const salt=randomBytes(16).toString("hex");
    const updated={...user,salt,hash:passwordHash(password,salt).toString("hex"),mustChangePassword:false};
    commit({...data,users:data.users.map(u=>u.username===updated.username?updated:u)});
    for (const [key,entry] of sessions) if (key!==cookie && entry.username===updated.username) sessions.delete(key);
    return reply(res,200,{user:profile(updated)});
  }
  if (currentUser.mustChangePassword) throw error(403,"请先设置新密码。");
  if (route==="/api/profile" && req.method==="PATCH") {
    const {name}=await readBody(req);
    const clean=text(name,80);
    if (!clean) throw error(400,"请输入昵称。");
    const updated={...currentUser,name:clean};
    commit({...data,users:data.users.map(u=>u.username===updated.username?updated:u)});
    return reply(res,200,{user:profile(updated)});
  }
  if (route==="/api/profile/password" && req.method==="POST") {
    const fields=await readBody(req);
    const current=typeof fields.current==="string" ? fields.current : "";
    const password=fields.password;
    if (!timingSafeEqual(passwordHash(current,currentUser.salt),Buffer.from(currentUser.hash,"hex"))) throw error(400,"当前密码不正确。");
    if (typeof password!=="string" || password.length<8 || password.length>128) throw error(400,"请输入 8–128 位新密码。");
    if (timingSafeEqual(passwordHash(password,currentUser.salt),Buffer.from(currentUser.hash,"hex"))) throw error(400,"新密码需要与当前密码不同。");
    const salt=randomBytes(16).toString("hex");
    const updated={...currentUser,salt,hash:passwordHash(password,salt).toString("hex")};
    commit({...data,users:data.users.map(u=>u.username===updated.username?updated:u)});
    for (const [key,entry] of sessions) if (key!==cookie && entry.username===updated.username) sessions.delete(key);
    return reply(res,200,{user:profile(updated)});
  }
  if (route==="/api/cases" && req.method==="POST") {
    const fields=await readBody(req);
    const clearance=level(fields.clearance);
    if (clearance>currentUser.clearance) throw error(403,"请选择账号可访问的资料密级。");
    const quote=text(fields.quote,2_000_000);
    const title=text(fields.title,160);
    if (!title || !quote) throw error(400,"请填写案例标题和正文。");
    if (data.cases.some(c=>c.quote===quote && c.clearance<=currentUser.clearance)) throw error(409,"此正文已在案例库中。");
    const record={id:"CASE-"+randomUUID().slice(0,8).toUpperCase(),title,quote,clearance,
      leader:text(fields.leader,80)||"资料未注明",city:text(fields.city,80)||"资料未注明",
      rank:text(fields.rank,40).toUpperCase()||"资料未注明",topic:text(fields.topic,80)||"资料未注明",
      full:true,summary:quote.split(/\r?\n/).filter(line=>line.trim()).at(-1).slice(0,100)};
    commit({...data,cases:[...data.cases,record]});
    return reply(res,201,{record});
  }
  const caseMatch=route.match(/^\/api\/cases\/([a-z0-9-]+)$/i);
  if (caseMatch && req.method==="GET") return reply(res,200,{record:findCase(caseMatch[1],currentUser)});
  if (caseMatch && req.method==="PATCH") {
    if (currentUser.role!=="admin") throw error(403,"需要管理员权限。");
    const fields=await readBody(req);
    const latestUser=data.users.find(u=>u.username===currentUser.username && u.enabled && u.role==="admin");
    if (!latestUser) throw error(403,"需要管理员权限。");
    const previous=findCase(caseMatch[1],latestUser);
    const record={...previous};
    for (const [key,limit] of Object.entries({title:160,leader:80,city:80,rank:40,topic:80,summary:1000,quote:2_000_000})) {
      if (!(key in fields)) continue;
      if (typeof fields[key]!=="string" || fields[key].length>limit) throw error(400,"请检查所填内容的格式和长度。");
      const value=text(fields[key],limit);
      record[key]=key==="rank" ? value.toUpperCase() || "资料未注明"
        : ["leader","city","topic"].includes(key) ? value || "资料未注明" : value;
    }
    if ("clearance" in fields) record.clearance=level(fields.clearance);
    if (record.clearance>latestUser.clearance) throw error(403,"请选择账号可访问的资料密级。");
    if ("full" in fields) {
      if (typeof fields.full!=="boolean") throw error(400,"请选择资料类型。");
      record.full=fields.full;
    }
    if (!record.title || !record.quote) throw error(400,"请填写案例标题和资料内容。");
    if (record.focus && !record.quote.includes(record.focus)) delete record.focus;
    commit({...data,cases:data.cases.map(c=>c.id===record.id?record:c)});
    return reply(res,200,{record});
  }
  if (caseMatch && req.method==="DELETE") {
    if (currentUser.role!=="admin") throw error(403,"需要管理员权限。");
    const target=findCase(caseMatch[1],currentUser);
    if (!target) throw error(404,"未找到该案例。");
    commit({...data,cases:data.cases.filter(c=>c.id!==target.id)});
    return reply(res,200,{ok:true});
  }
  if (route==="/api/accounts" || route.startsWith("/api/accounts/")) {
    if (currentUser.role!=="admin") throw error(403,"需要管理员权限。");
    if (route==="/api/accounts" && req.method==="GET") return reply(res,200,{accounts:data.users.map(profile)});
    if (route==="/api/accounts/suggest" && req.method==="POST") {
      const fields=await readBody(req);
      const name=text(fields.name,80);
      if (!name) throw error(400,"请填写员工姓名。");
      return reply(res,200,{username:availableUsername(name)});
    }
    if (route==="/api/accounts" && req.method==="POST") {
      const fields=await readBody(req);
      const name=text(fields.name,80);
      if (!name) throw error(400,"请填写员工姓名。");
      const existing=new Set(data.users.map(u=>u.username));
      const custom=text(fields.username,40);
      let username;
      if (custom) {
        if (!/^[a-z0-9._-]{2,40}$/.test(custom)) throw error(400,"登录账号只能包含小写字母、数字、. _ -，长度 2–40。");
        if (existing.has(custom)) throw error(400,"该登录账号已存在，请更换。");
        username=custom;
      } else username=availableUsername(name);
      const role=fields.role==="admin" ? "admin" : "employee";
      const clearance=role==="admin" ? 4 : level(fields.clearance);
      const password=randomBytes(12).toString("base64url");
      const user={...account(username,name,password,clearance,role),mustChangePassword:true};
      commit({...data,users:[...data.users,user]});
      return reply(res,201,{user:profile(user),temporaryPassword:password});
    }
    const match=route.match(/^\/api\/accounts\/([a-z0-9._-]+)$/);
    if (match && req.method==="PATCH") {
      const user=data.users.find(u=>u.username===match[1] && u.role==="employee");
      if (!user) throw error(404,"未找到可管理的员工账号。");
      const fields=await readBody(req);
      if (typeof fields.enabled!=="boolean") throw error(400,"请选择账号状态。");
      const updated={...user,clearance:level(fields.clearance),enabled:fields.enabled};
      commit({...data,users:data.users.map(u=>u.username===user.username ? updated : u)});
      if (!updated.enabled) for (const [key,entry] of sessions) if (entry.username===user.username) sessions.delete(key);
      return reply(res,200,{user:profile(updated)});
    }
    if (match && req.method==="DELETE") {
      if (match[1]===currentUser.username) throw error(400,"不能删除当前登录的账号。");
      const user=data.users.find(u=>u.username===match[1] && u.role==="employee");
      if (!user) throw error(404,"未找到可删除的员工账号。");
      commit({...data,users:data.users.filter(u=>u.username!==user.username)});
      for (const [key,entry] of sessions) if (entry.username===user.username) sessions.delete(key);
      return reply(res,200,{ok:true});
    }
  }
  throw error(404,"页面不存在。");
}
createServer((req,res)=>{
  void handle(req,res).catch(failure=>{
    if (!failure.status) console.error(failure);
    if (!res.headersSent) reply(res,failure.status||500,{error:failure.status?failure.message:"操作未完成，请重试。"});
  });
}).listen(port,"127.0.0.1",()=>console.log("AM Copilot listening at http://127.0.0.1:"+port+"/"));
