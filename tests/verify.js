import { rpc, final, receipt, read } from "../chain.js";
import fs from "node:fs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
const path = "evidence/deploy.json";
const info = JSON.parse(fs.readFileSync(path));
const tx = await final(info.hash);
const address = tx.data.contract_address;
const code = await rpc.getContractCode(address);
assert.equal(
  createHash("sha256").update(code).digest("hex"),
  info.sourceSha256,
);
assert.equal(code, fs.readFileSync("floorprint.py", "utf8"));
if (info.address) assert.equal(info.address, address);
const proof = receipt(tx);
assert.equal(proof.status, "FINALIZED");
assert.equal(proof.execution, "SUCCESS");
console.log(proof, await read(address, 0));
fs.writeFileSync(
  path,
  JSON.stringify(
    { ...info, address, chain: 61999, ...proof, sourceMatch: true },
    null,
    2,
  ),
);
