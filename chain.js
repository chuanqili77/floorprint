import { createClient } from "genlayer-js";
import { studionet as chain } from "genlayer-js/chains";
export { chain };
export const client = (account, provider) =>
  createClient({ chain, account, provider });
export const rpc = client();
export const read = async (address, n) =>
  JSON.parse(
    await rpc.readContract({
      address,
      functionName: "read",
      args: [n],
      transactionHashVariant: "latest-final",
    }),
  );
export const final = (hash) =>
  rpc.waitForTransactionReceipt({
    hash,
    waitUntil: "finalized",
    interval: 4000,
    retries: 100,
    fullTransaction: true,
  });
export const address = "0xd0d46f504F49b27C60daFd2de91ad3E2D647D153";
export const receipt = (t) => ({
  hash: t.hash,
  status: t.statusName,
  execution: t.consensus_data?.leader_receipt?.[0]?.execution_result,
  consensus: t.result_name,
  from: t.from_address,
  validators: t.num_of_initial_validators,
  votes: t.consensus_data?.votes,
  output: t.consensus_data?.leader_receipt?.[0]?.eq_outputs,
  reason: t.consensus_data?.leader_receipt?.[0]?.result,
});
export const submit = async (c, functionName, args) =>
  c.writeContract({
    address,
    functionName,
    args,
    leaderOnly: false,
    fees: await c.estimateTransactionFees(),
  });
