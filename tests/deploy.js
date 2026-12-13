import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { createAccount } from "genlayer-js";
import { client } from "../chain.js";
const path = "evidence/deploy.json";
if (existsSync(path)) throw Error("Already submitted");
const code = readFileSync("floorprint.py", "utf8"),
  a = createAccount(),
  c = client(a);
if ((await c.getChainId()) !== 61999) throw Error("Wrong network");
const fees = await c.estimateTransactionFees();
console.log(fees.feeValue);
const hash = await c.deployContract({
  fees,
  code,
  args: [],
  leaderOnly: false,
});
const info = {
  hash,
  sourceSha256: createHash("sha256").update(code).digest("hex"),
  from: a.address,
};
const save = () => writeFileSync(path, JSON.stringify(info, null, 2));
save();
console.log(hash);

await import("./verify.js");
