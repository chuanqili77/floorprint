import { createAccount } from "genlayer-js";
import { client, read, address, receipt, final, submit } from "../chain.js";
import assert from "node:assert/strict";
import fs from "node:fs";
const [chair, a, b, c] = Array.from({ length: 4 }, () => createAccount());
const n = 1 + (await read(address, 0)),
  log = [],
  path = "evidence/hearing-" + n + ".json";
assert(!fs.existsSync(path));
const save = () => fs.writeFileSync(path, JSON.stringify(log, null, 2));
const questions = [
  "When will the new library open to the public?",
  "How many bicycle parking spaces will the new library have?",
  "On what date will the new library first welcome visitors?",
];
async function send(user, action, text, expect) {
  const fn = action === "convene" ? "convene" : "ask";
  const args =
    fn === "convene"
      ? [
          n,
          "Opening the new neighbourhood public library",
          a.address,
          b.address,
          c.address,
        ]
      : [n, text];
  const hash = await submit(client(user), fn, args);
  const item = { fn, action, args, hash };
  log.push(item);
  save();
  console.log(action, hash);
  const r = receipt(await final(hash));
  Object.assign(item, r);
  save();
  console.log(
    r.status,
    r.execution,
    r.reason?.payload,
    r.output?.[0]?.payload?.readable,
  );
  const state = await read(address, n);
  item.latestFinal = state;
  save();
  assert.equal(r.status, "FINALIZED");
  assert.equal(r.execution, expect === "reject" ? "ERROR" : "SUCCESS");
  if (expect === "reject") assert.deepEqual(state, log.at(-2).latestFinal);
  else assert.equal(state.ballots.length, expect);
  return state;
}
await send(chair, "convene", "", 0);
const out = await send(
  a,
  "off topic",
  "Which planet has the largest number of moons in our solar system?",
  0,
);
assert(out.returned[a.address.toLowerCase()]);
await send(a, "first", questions[0], 1);
await send(b, "distinct", questions[1], 2);
await send(chair, "unauthorized", questions[2], "reject");
await send(b, "double vote", questions[2], "reject");
await send(c, "missing", "", "reject");
const closed = await send(c, "paraphrase", questions[2], 3);
assert.deepEqual(
  closed.groups.map((g) => g.support),
  [2, 1],
);
assert.equal(closed.floor, 1);
await send(c, "closed", questions[1], "reject");
