// Read-only network audit. No accounts, signatures or writes.
import { read, address, rpc } from "../chain.js";
import { key, historyFor } from "../record.js";
import fs from "node:fs";
import assert from "node:assert/strict";
assert.equal(await rpc.getChainId(), 61999);
const all = await rpc.request({
  method: "sim_getTransactionsForAddress",
  params: [address],
});
const index = {};
for (const file of ["hearing-1", "browser-2"]) {
  const entries = JSON.parse(fs.readFileSync("evidence/" + file + ".json"));
  let previous;
  for (const row of entries) {
    const tx = all.find((t) => t.hash === row.hash);
    assert.equal(tx.status, "FINALIZED");
    assert.equal(tx.to_address.toLowerCase(), address.toLowerCase());
    assert.equal(tx.from_address.toLowerCase(), row.from.toLowerCase());
    assert.equal(
      tx.consensus_data.leader_receipt[0].execution_result,
      row.execution,
    );
    assert.deepEqual(tx.consensus_data.votes, row.votes);
    assert.equal(row.consensus, "MAJORITY_AGREE");
    const state = row.latestFinal;
    if (row.execution === "ERROR") {
      assert.deepEqual(state, previous);
    } else {
      assert.equal(row.execution, "SUCCESS");
      const author = row.from.toLowerCase();
      const n = state.number;
      if (row.fn === "convene") {
        assert.equal(author, state.chair);
        index[n] = { start: row.hash };
      } else {
        const q = row.args[1];
        const verdict = JSON.parse(row.output[0].payload.readable);
        assert(state.seats.includes(author));
        if (verdict === "OUT") {
          assert.deepEqual(state.ballots, previous.ballots);
          assert.deepEqual(state.groups, previous.groups);
          assert.equal(state.returned[author], q);
        } else {
          const id =
            verdict === "NEW" ? previous.groups.length + 1 : Number(verdict);
          assert.deepEqual(state.ballots.at(-1), {
            author,
            text: q,
            group: id,
          });
          assert.equal(
            state.groups[id - 1].support,
            (previous.groups[id - 1]?.support || 0) + 1,
          );
        }
        index[n][key(author, q)] = row.hash;
      }
    }
    console.log(
      file,
      row.hash,
      tx.status,
      row.execution,
      row.output[0]?.payload.readable || "",
      state.floor,
    );
    previous = state;
  }
  assert.equal(previous.floor, file === "browser-2" ? 2 : 1);
  assert.equal(previous.groups[previous.floor - 1].support, 2);
  assert.deepEqual(await read(address, previous.number), previous);
  assert.deepEqual(await historyFor(previous), index[previous.number]);
}
if (process.argv.includes("--index"))
  fs.writeFileSync("links.json", JSON.stringify(index, null, 2));
else assert.deepEqual(index, JSON.parse(fs.readFileSync("links.json")));
