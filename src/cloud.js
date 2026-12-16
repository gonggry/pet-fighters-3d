// 云服务统一入口：验证码账号、排位积分与排行榜。
// endpoint/publishableKey 来自开通云服务时的 publicConfig（公开配置，服务端按 Origin 校验）。
import { createWorkBuddyCloud } from "@tencent-ai/workbuddy-cloud-sdk";

const PUBLIC_CONFIG = {
  endpoint: "https://pet-fighters-3d.app.workbuddy.host",
  oauthRelayBaseUrl: "https://www.workbuddy.cn/v2/as/genie-baas/oauth",
  publishableKey: "wbpk_Vdzboe1NQ5CRuvjsI62wWs_Flgn1E0Os2x7hTkBwAVklxDELKj54aEq",
};

export const cloud = createWorkBuddyCloud(PUBLIC_CONFIG);

export async function session() {
  const { data, error } = await cloud.auth.getSession();
  return error ? null : data;
}

// 发送邮箱或短信验证码。返回的 challenge 要跨事件保存，登录时原样传给 verifyCode。
export async function sendCode(kind, target) {
  const credentials = kind === "phone" ? { phone: target } : { email: target };
  const { data, error } = await cloud.auth.sendOtp(credentials);
  if (error) throw error;
  return {
    kind,
    target,
    verificationId: data.verificationId,
    isExistingUser: data.isExistingUser,
  };
}

// 输入验证码完成登录或注册；新老用户由发码结果决定，不在前端猜测。
export async function verifyCode(challenge, token) {
  const params = {
    verificationId: challenge.verificationId,
    isExistingUser: challenge.isExistingUser,
    token,
  };
  params[challenge.kind === "phone" ? "phone" : "email"] = challenge.target;
  const { data, error } = await cloud.auth.verifyOtp(params);
  if (error) throw error;
  return data;
}

// 兼容旧入口：只恢复既有会话，不再处理扫码回调。
export async function restoreAuth() {
  return { session: await session(), error: null };
}

export async function signOut() {
  await cloud.auth.signOut();
}

// 读取当前账号的云端档案（昵称、头像、积分）。
export async function myRank() {
  const s = await session();
  if (!s) return null;
  const { data } = await cloud.database
    .from("players")
    .select("owner_id, owner_name, avatar, rating, wins, losses")
    .eq("owner_id", s.user.id)
    .maybeSingle();
  return data || null;
}

// 登录后把本机游客身份与云端账号对齐：已有档案沿用云端昵称头像（换设备找回），
// 首次登录则用本机昵称头像建档。返回云端 players 行。
export async function attachPlayer(localName, localAvatar) {
  const s = await session();
  if (!s) return null;
  const existing = await myRank();
  if (existing) return existing;
  const { data, error } = await cloud.database
    .from("players")
    .insert({ owner_name: localName || null, avatar: localAvatar || 0 })
    .select("owner_id, owner_name, avatar, rating, wins, losses")
    .maybeSingle();
  if (error) throw error;
  return data;
}

// 登录状态下修改昵称或头像时同步云端，保证换设备能带回最新资料。
export async function syncProfile(name, avatar) {
  const s = await session();
  if (!s) return false;
  const { error } = await cloud.database
    .from("players")
    .update({ owner_name: name, avatar: avatar })
    .eq("owner_id", s.user.id);
  if (error) throw error;
  return true;
}

// 读取排行榜：积分降序，取前 N 名。
export async function leaderboard(limit = 50) {
  const { data, error } = await cloud.database
    .from("players")
    .select("owner_name, avatar, rating, wins, losses")
    .order("rating", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data || [];
}

// 1v1 结算。opponentId 为对手 owner_id，score: 1 胜 / 0 负 / 0.5 平。
export async function settle(opponentId, score) {
  const { data, error } = await cloud.database.rpc("settle_match", {
    p_opponent: opponentId,
    p_score: score,
  });
  if (error) throw error;
  return data?.[0] || null;
}

// 2v2 结算：与对方两名成员的平均分计算同一套 ELO，1v1/2v2 共用积分。
// 需要先执行 cloud/rank-2v2.sql 创建 settle_team。
export async function settleTeam(opponentIds, score) {
  const { data, error } = await cloud.database.rpc("settle_team", {
    p_opponents: opponentIds,
    p_score: score,
  });
  if (error) throw error;
  return data?.[0] || null;
}

export async function rankTicket() {
  const { data, error } = await cloud.database.rpc("arena_entry", {});
  if (error || !data?.mac || !data?.body) throw error || Error("排位凭证不可用");
  return data;
}

export async function settleReceipt({ body, mac }) {
  // 只有按整场去重的新接口才能安全重试。旧版结算不重发。
  for (let attempt = 0; ; attempt++) {
    try {
      const { data, error } = await cloud.database.rpc("arena_settle", {
        p_body: body, p_mac: mac,
      });
      if (error || !data) throw error || Error("未收到结算结果");
      return data;
    } catch (err) {
      if (attempt) throw err;
      await new Promise(resolve => setTimeout(resolve, 800));
    }
  }
}

export async function syncCareer(owner,revision=0,profile=null){
 const {data,error}=await cloud.database.rpc("arena_career",{p_owner:owner,p_revision:revision,p_data:profile});
 if(error||!data)throw error||Error("成长同步暂不可用");
 return data;
}
