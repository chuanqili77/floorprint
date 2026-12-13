# Floorprint

[Open the public hearing](https://chuanqili77.github.io/floorprint/) · [Deployment receipt](https://explorer-studio.genlayer.com/tx/0xcec138835b8b0c3ea38702ed17ec16c4295de83356398c89859d60df4c6f176c)

Floorprint assigns the opening question at a three-delegate public hearing. Two people may ask for the same information using different words. A chair who groups them manually can change which issue is heard first. Here the chair fixes the topic and three wallets before any question is submitted. Validators independently classify questions. The contract counts one voice per seat and publishes the opening question without a final moderator action.

## Read a hearing

Open Hearing 02 and compare the two questions about the park reopening. Expand a group to inspect the exact wording, authors and receipts. Returned questions show why a seat remained available. Choose **Chair’s copy** to download the minutes. Public reading and export require no wallet.

## Hold a hearing

1. Use **Connect Wallet** with MetaMask or OKX Wallet on Stable Studionet, chain 61999. Choose **Convene hearing**. Set one narrow public topic and three distinct delegate wallets. The chair cannot hold a seat. Confirm the addresses before signing.
2. Share the hearing URL with the three delegates. Each delegate connects their assigned address, selects **Ask a question**, reviews the public text and signs. Never submit private information. Even a returned question is public.
3. Each delegate gets one accepted question. A returned question may be rewritten. The chair cannot replace a seat, override a group or select the winner. Refresh to see another delegate’s finalized submission.
4. After the third accepted question, the contract awards the floor to the largest group. The first accepted wording represents that group. Three different questions produce a tie, resolved by acceptance order.

## Decision protocol

The contract stores a numbered hearing, fixed chair and seats, accepted ballots, canonical group questions, latest return per seat and a one-based floor index. Zero means collecting. Each call reads the current canonical questions. It never trusts a group ID supplied by the browser.

GenVM runs a non-deterministic prompt on the signed hearing material. Validators independently repeat the classification under strict equality. The output is restricted to OUT, NEW or an existing group number. OUT records a return without consuming the seat. NEW creates a group. An existing number adds one unit of support to that group. Missing, malformed or disagreeing classifications cannot directly assign the floor. No web oracle is required because the question is whether the submitted texts demand the same answer, not whether any proposed answer is true.

The browser uses the pinned genlayer-js 2.2.1 client at https://studio.genlayer.com/api. External writes route eth_sendTransaction to the chosen provider, with identity and network checked before signing. A hash alone does not complete an action. The page waits for finality, checks execution, then reads latest-final. The two example hearings include an indexed set of verified receipt links. For later hearings the browser also matches successful call arguments and senders via the Studio history endpoint. History availability does not affect contract state.

## Reproduce

Use Node 24 and npm ci. Run npm run dev for local development or npm run build for production. GitHub Pages publishes dist with dependency notices. The acceptance signer module is compiled only in acceptance mode.

- Contract address `0xd0d46f504F49b27C60daFd2de91ad3E2D647D153`
- Install genvm-linter==0.11.0 and run `genvm-lint setup -c floorprint.py`, `genvm-lint lint floorprint.py --json`, then `genvm-lint check floorprint.py --json`. The declared SDK is pinned in the first source line. The linter reports a newer runner is available.
- Run `node tests/verify.js` to check deployment finality and byte equality with the retrieved contract. Run `node tests/reconcile.js` to check recorded votes, receipts, transitions, floor and final reads. Neither command signs a transaction.
- Run `python tests/rules.py` for local fault injection and boundary tests. With Python Playwright and Chromium installed, `python tests/views.py` checks the hosted interface. Set CHROME to a custom browser executable if needed.
- Only for a new live hearing, `node tests/hearing.js` sends real testnet transactions. For independent browser signing run `npm run build -- --mode acceptance --outDir .browser` followed by `python tests/browser.py`. The test wallets are generated in memory and discarded. The deployment script refuses to overwrite an existing deployment.

## Scope and limitations

This is a public agenda procedure for small panels. The chair is trusted to appoint distinct people. Wallet uniqueness alone cannot establish that. All three must participate. A lost seat can stall the hearing. There is no deadline, appeal or withdrawal after acceptance. Semantic classifications may be wrong despite agreement. Shared model biases and adversarial wording remain risks. Only the most recent return per seat is shown in storage. Earlier transactions remain public. Stable Studionet data and services may be reset.

[Contract](floorprint.py) · [Evidence](evidence/) · [License](LICENSE)
