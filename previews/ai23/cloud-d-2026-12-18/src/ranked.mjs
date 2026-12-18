import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";

// 只在 Node 服务导入。签名覆盖原始 UTF-8 串，避免 JS 与 PostgreSQL 的 JSON 排版差异。
function sign(key, purpose, body) {
  return createHmac("sha256", key)
    .update(purpose + ":" + body)
    .digest("hex");
}

export function ticketInfo(key, ticket, now) {
  if (
    typeof ticket?.body !== "string" ||
    typeof ticket.mac !== "string" ||
    !/^[0-9a-f]{64}$/.test(ticket.mac)
  )
    return null;
  const expected = sign(key, "entry", ticket.body);
  if (!timingSafeEqual(Buffer.from(expected), Buffer.from(ticket.mac)))
    return null;
  try {
    const info = JSON.parse(ticket.body);
    if (
      typeof info.uid !== "string" ||
      !info.uid ||
      !Number.isInteger(info.rating) ||
      info.rating < 0 ||
      !Number.isSafeInteger(info.exp) ||
      info.exp <= now ||
      info.exp > now + 120000
    )
      return null;
    return info;
  } catch {
    return null;
  }
}

export function resultReceipt(key, players, winner) {
  const body = JSON.stringify({ id: randomUUID(), players, winner });
  return { body, mac: sign(key, "result", body) };
}

// 同一批候选人优先满足排得最久的玩家。等待一分钟后不再限制分差。
export const band = (ms) =>
  ms >= 60000 ? Infinity : 100 + 100 * Math.floor(ms / 10000);
export function rankedGroups(queue, size, now) {
  const pool = [...queue],
    groups = [];
  for (const lead of pool) {
    if (!queue.has(lead) || queue.size < 2 * size) continue;
    const limit = band(now - lead.q.since);
    const diff = (p) => Math.abs(p.rating - lead.rating);
    const mates = [...queue]
      .filter((p) => p !== lead && diff(p) <= limit)
      .sort((a, b) => diff(a) - diff(b))
      .slice(0, 2 * size - 1);
    if (mates.length + 1 < 2 * size) continue;
    if (size === 2) {
      const total = lead.rating + mates.reduce((sum, p) => sum + p.rating, 0);
      const imbalance = (p) => Math.abs(2 * (lead.rating + p.rating) - total);
      mates.sort((a, b) => imbalance(a) - imbalance(b));
    }
    const group = [lead, ...mates];
    group.forEach((p) => queue.delete(p));
    groups.push(group);
  }
  return groups;
}
