import { formatEther, isAddress } from "viem";
import { rpc, client, chain } from "./chain.js";
const providers = [],
  key = "floorprint-wallet";
export const short = (a) => a.slice(0, 6) + "…" + a.slice(-4);
const family = (n, p) =>
  /okx|okex/i.test(n) || p.isOkxWallet || p.isOKExWallet
    ? "OKX Wallet"
    : /metamask/i.test(n) || p.isMetaMask
      ? "MetaMask"
      : n;
function add(p, name, id, legacy = false) {
  if (!p?.request) return;
  const brand = family(name, p);
  if (
    providers.some(
      (x) => x.p === p || (id && id === x.id) || (legacy && brand === x.brand),
    )
  )
    return;
  const i = providers.findIndex((x) => x.legacy && x.brand === brand);
  const entry = { p, brand, id, legacy };
  if (i >= 0) providers[i] = entry;
  else providers.push(entry);
}
window.addEventListener("eip6963:announceProvider", (e) => {
  const { info, provider } = e.detail;
  if (info?.uuid && info.name) add(provider, info.name, info.uuid);
});
function discover() {
  window.dispatchEvent(new Event("eip6963:requestProvider"));
  add(window.okxwallet, "OKX Wallet", null, true);
  for (const p of window.ethereum?.providers || [window.ethereum]) {
    if (
      p &&
      (p.isMetaMask || p.isOkxWallet || p.isOKExWallet || !providers.length)
    )
      add(p, "Browser wallet", null, true);
  }
}
export const wallet = {
  address: "",
  local: undefined,
  network: 0,
  name: "",
  balance: "…",
  busy: false,
};
let current,
  cleanup = () => {},
  generation = 0,
  draw = () => {};
const ask = (p, method, params = []) => p.request({ method, params });
function clear() {
  generation++;
  cleanup();
  cleanup = () => {};
  current = null;
  localStorage.removeItem(key);
  Object.assign(wallet, {
    address: "",
    local: undefined,
    network: 0,
    name: "",
    balance: "…",
    busy: false,
  });
  draw();
}
export function disconnect() {
  clear();
}
async function sync(entry, accounts, net, local) {
  const account = accounts?.[0];
  if (!isAddress(account || "")) {
    clear();
    return;
  }
  const token = ++generation;
  cleanup();
  current = entry;
  Object.assign(wallet, {
    address: account,
    network: Number(net),
    balance: "…",
    name: entry.brand,
    busy: false,
    local,
  });
  if (!local) {
    localStorage.setItem(key, entry.brand);
    const p = entry.p;
    const events = {
      accountsChanged: (a) => sync(entry, a, wallet.network),
      chainChanged: (n) => sync(entry, [wallet.address], n),
      disconnect: clear,
      connect: () => connect(entry, true),
    };
    for (const [k, f] of Object.entries(events)) p.on?.(k, f);
    cleanup = () => {
      for (const [k, f] of Object.entries(events)) p.removeListener?.(k, f);
    };
  } else cleanup = () => {};
  draw();
  try {
    const b = await rpc.getBalance({ address: account });
    if (generation === token) wallet.balance = formatEther(b) + " GEN";
  } catch {
    if (generation === token) wallet.balance = "Unavailable";
  }
  draw();
}
export function init(render) {
  draw = render;
  discover();
  setTimeout(() => {
    const options = providers.filter(
      (x) => x.brand === localStorage.getItem(key),
    );
    if (options.length === 1 && !wallet.address && !wallet.busy)
      connect(options[0], true).catch(clear);
  }, 300);
}
export function choices() {
  discover();
  return providers;
}
export async function connect(entry, silent = false) {
  if (wallet.busy) return;
  clear();
  wallet.busy = true;
  draw();
  try {
    const accounts = await ask(
      entry.p,
      silent ? "eth_accounts" : "eth_requestAccounts",
    );
    const net = await ask(entry.p, "eth_chainId");
    if (!isAddress(accounts?.[0] || "")) throw Error("No account authorized");
    void sync(entry, accounts, net);
  } catch (e) {
    clear();
    throw e;
  }
}
export function selectLocal(a, name) {
  clear();
  void sync({ brand: name }, [a.address], 61999, a);
}
export async function switchChain() {
  const p = current.p,
    chainId = "0xf22f";
  try {
    await ask(p, "wallet_switchEthereumChain", [{ chainId }]);
  } catch (e) {
    if (e.code !== 4902) throw e;
    await ask(p, "wallet_addEthereumChain", [
      {
        chainId,
        chainName: "Stable Studionet",
        nativeCurrency: chain.nativeCurrency,
        rpcUrls: chain.rpcUrls.default.http,
        blockExplorerUrls: ["https://explorer-studio.genlayer.com"],
      },
    ]);
    await ask(p, "wallet_switchEthereumChain", [{ chainId }]);
  }
  if (current?.p === p) await connect(current, true);
}
export async function signer(expected) {
  const entry = current;
  if (!entry || wallet.address !== expected || wallet.network !== 61999)
    throw Error("Check your wallet and network");
  if (wallet.local) return client(wallet.local);
  async function verify() {
    const [a, n] = await Promise.all([
      ask(entry.p, "eth_accounts"),
      ask(entry.p, "eth_chainId"),
    ]);
    if (
      current !== entry ||
      Number(n) !== 61999 ||
      a[0]?.toLowerCase() !== expected.toLowerCase()
    )
      throw Error("Wallet changed. Review again.");
  }
  await verify();
  return client(expected, {
    request: async (req) => {
      if (req.method === "eth_sendTransaction") await verify();
      return entry.p.request(req);
    },
  });
}
