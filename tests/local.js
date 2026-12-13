import { createAccount } from "genlayer-js";
import { selectLocal, disconnect } from "../wallet.js";
export function mount(node) {
  function reset() {
    disconnect();
    const wallets = Array.from({ length: 4 }, () => createAccount());
    node.replaceChildren();
    wallets.forEach((a, i) => {
      const b = document.createElement("button");
      b.textContent = ["Chair", "A", "B", "C"][i];
      b.dataset.account = a.address;
      b.onclick = () => selectLocal(a, b.textContent);
      node.append(b);
    });
    for (const [label, fn] of [
      ["Disconnect", disconnect],
      ["Reset", reset],
    ]) {
      const b = document.createElement("button");
      b.textContent = label;
      b.onclick = fn;
      node.append(b);
    }
    const code = document.createElement("code");
    code.textContent = wallets
      .slice(1)
      .map((a) => a.address)
      .join(" ");
    node.append(code);
  }
  reset();
}
