// 云服务统一入口：微信登录 + 排位赛数据。endpoint/publishableKey 来自开通云服务时的 publicConfig。
// 这些是客户端公开配置（publishableKey 本身无权限，服务端按 Origin 校验），可随前端发布。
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

// 发起微信网页授权登录；signInWithOAuth 只返回 URL，需同标签页跳转。
export async function signInWeChat() {
  const keep = new URL(location.href);
  for (const k of ["code", "state", "provider"]) keep.searchParams.delete(k);
  const { data, error } = await cloud.auth.signInWithOAuth({
    provider: "wechat",
    redirectTo: keep.origin + "/?rank=1",
  });
  if (error) throw error;
  location.assign(data.url);
}

// 应用启动时处理登录回调；普通访问则恢复会话。返回 { session, error }。
export async function restoreAuth() {
  const url = new URL(location.href);
  if (!url.searchParams.has("code") && !url.searchParams.has("error")) {
    return { session: await session(), error: null };
  }
  const provider = url.searchParams.get("provider");
  if (provider !== "wechat" && provider !== "workbuddy") {
    return { session: null, error: "授权回调缺少有效的登录方式" };
  }
  const fn =
    provider === "wechat"
      ? cloud.auth.handleWechatWebCallback
      : cloud.auth.handleWorkBuddyCallback;
  if (typeof fn !== "function") {
    return { session: null, error: "登录组件版本不匹配，请刷新重试" };
  }
  const { data, error } = await fn.call(cloud.auth);
  for (const k of ["code", "state", "provider"]) url.searchParams.delete(k);
  history.replaceState(null, "", url.pathname + url.search + url.hash);
  return { session: error ? null : data, error: error?.message || null };
}

export async function signOut() {
  await cloud.auth.signOut();
}

// 确保当前登录用户在 players 表有记录（首次登录时建档）。
export async function ensurePlayer(name, avatar) {
  const s = await session();
  if (!s) return null;
  const { data: existing } = await cloud.database
    .from("players")
    .select("owner_id")
    .eq("owner_id", s.user.id)
    .maybeSingle();
  if (existing) return existing;
  const { data, error } = await cloud.database
    .from("players")
    .insert({ owner_name: name || null, avatar: avatar || 0 })
    .select("owner_id")
    .maybeSingle();
  if (error) throw error;
  return data;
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

export async function myRank() {
  const s = await session();
  if (!s) return null;
  const { data } = await cloud.database
    .from("players")
    .select("owner_name, avatar, rating, wins, losses")
    .eq("owner_id", s.user.id)
    .maybeSingle();
  return data || null;
}

// 结算一场对局。opponentId 为对手 owner_id，score: 1 胜 / 0 负 / 0.5 平。
export async function settle(opponentId, score) {
  const { data, error } = await cloud.database.rpc("settle_match", {
    p_opponent: opponentId,
    p_score: score,
  });
  if (error) throw error;
  return data?.[0] || null;
}
