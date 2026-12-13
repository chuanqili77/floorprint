import { abi } from "genlayer-js";
import { rpc, address } from "./chain.js";
export const key = (actor, text) => JSON.stringify([actor.toLowerCase(), text]);
export async function historyFor(room) {
  const rows = await rpc.request({
    method: "sim_getTransactionsForAddress",
    params: [address],
  });
  const links = {};
  for (const t of rows) {
    if (
      t.to_address?.toLowerCase() !== address.toLowerCase() ||
      t.status !== "FINALIZED" ||
      t.consensus_data?.leader_receipt?.[0]?.execution_result !== "SUCCESS" ||
      !t.data?.calldata
    )
      continue;
    try {
      const call = abi.calldata.decode(
        Uint8Array.from(atob(t.data.calldata), (c) => c.charCodeAt(0)),
      );
      const [n, text] = call.get("args");
      if (Number(n) !== room.number) continue;
      const actor = t.from_address.toLowerCase();
      if (call.get("") === "convene" && actor === room.chair)
        links.start = t.hash;
      if (call.get("") === "ask" && room.seats.includes(actor))
        links[key(actor, text.trim())] = t.hash;
    } catch {
      continue;
    }
  }
  return links;
}
