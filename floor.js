import { read, submit, final, receipt, address } from "./chain.js";
import {
  init,
  choices,
  connect,
  disconnect,
  switchChain,
  short,
  wallet as w,
  signer,
} from "./wallet.js";
import { isAddress } from "viem";
import { historyFor, key } from "./record.js";
import deployment from "./evidence/deploy.json";
import published from "./links.json";
const $ = (id) => document.getElementById(id),
  dialog = document.querySelector("dialog");
const escape = (x) =>
  String(x)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const tx = "https://explorer-studio.genlayer.com/tx/";
const link = (h) =>
  /^0x[0-9a-f]{64}$/i.test(h)
    ? '<a target="_blank" href="' + tx + h + '">Receipt</a>'
    : "";
$("deployment").href = tx + deployment.hash;
$("deployment").title = address;
let room,
  total,
  links = {},
  previous,
  busy = false,
  loading = false,
  pending = JSON.parse(sessionStorage.getItem("floorprint-pending") || "null");
const topics = JSON.parse(localStorage.getItem("floorprint-topics") || "{}");
const names = ["A", "B", "C"];
const seat = (a) => names[room?.seats.indexOf(a)];
const who = () => w.address.toLowerCase();
const role = () =>
  !w.address
    ? "Guest"
    : room?.chair === who()
      ? "Chair"
      : seat(who())
        ? "Delegate " + seat(who())
        : "Observer";
const ready = () => w.address && w.network === 61999;
const locked = () => busy || loading || w.busy || total === undefined;
const canAsk = () =>
  room &&
  !room.floor &&
  seat(who()) &&
  !room.ballots.some((b) => b.author === who());
function tell(msg, hash, retry) {
  const box = $("feedback");
  box.hidden = false;
  box.innerHTML =
    escape(msg) +
    " " +
    link(hash) +
    (retry ? "<button>Check again</button>" : "");
  if (retry) box.querySelector("button").onclick = retry;
}
function pop(markup) {
  $("content").innerHTML = markup;
  dialog.showModal();
}
$("close").onclick = () => dialog.close();
async function grant(p) {
  dialog.close();
  try {
    await connect(p);
  } catch {
    pop(
      "<h2>Connection declined</h2><p>No access granted. Close and try again.</p>",
    );
  }
}
function menu() {
  if (!w.address) {
    const options = choices();
    if (!options.length)
      return pop(
        "<h2>No wallet detected</h2><p>Enable MetaMask or OKX Wallet. Public records remain open to everyone.</p>",
      );
    if (options.length === 1) return grant(options[0]);
    pop(
      "<h2>Choose a wallet</h2>" +
        options
          .map((o) => "<button>" + escape(o.brand) + "</button>")
          .join(" "),
    );
    $("content")
      .querySelectorAll("button")
      .forEach((b, i) => (b.onclick = () => grant(options[i])));
    return;
  }
  pop(
    "<small>" +
      role() +
      "</small><h2>" +
      escape(w.name) +
      "</h2><code>" +
      escape(w.address) +
      "</code><p>Network · " +
      (ready() ? "Stable Studionet 61999" : w.network) +
      '</p>Studionet balance <b id="balance">' +
      escape(w.balance) +
      '</b><hr><button id="copy">Copy address</button> <button id="out">Disconnect</button>',
  );
  $("copy").onclick = async () => {
    await navigator.clipboard.writeText(w.address);
    $("copy").textContent = "Copied";
  };
  $("out").onclick = () => {
    dialog.close();
    disconnect();
  };
}
function controls() {
  $("convene").disabled = locked() || (!!w.address && !ready());
  $("reload").disabled = busy || loading;
  for (const b of $("archive").querySelectorAll("button"))
    b.disabled = locked();
  if ($("ask")) $("ask").disabled = locked() || !ready() || !canAsk();
}
function identity() {
  const id = [w.name, w.address, w.network].join();
  $("identity").innerHTML =
    (w.address && !ready()
      ? '<button id="switch">Switch network</button>'
      : "") +
    '<button id="wallet" ' +
    (w.busy ? "disabled" : "") +
    ">" +
    (w.busy
      ? "Connecting…"
      : w.address
        ? short(w.address) + " ▾"
        : "Connect Wallet") +
    "</button>";
  $("wallet").onclick = menu;
  if ($("switch"))
    $("switch").onclick = () =>
      switchChain().catch(() =>
        tell("Select Stable Studionet 61999 to participate."),
      );
  if (previous !== id) {
    dialog.close();
    previous = id;
    paint();
  }
  if ($("balance")) $("balance").textContent = w.balance;
  controls();
}
function archive() {
  $("archive").innerHTML = Array.from({ length: total }, (_, i) => {
    const n = total - i;
    return (
      '<button data-id="' +
      n +
      '" ' +
      (room?.number === n ? 'aria-current="page"' : "") +
      ">Hearing " +
      String(n).padStart(2, "0") +
      (topics[n] ? "<span>" + escape(topics[n]) + "</span>" : "") +
      "</button>"
    );
  }).join("");
  $("archive")
    .querySelectorAll("button")
    .forEach((b) => (b.onclick = () => refresh(+b.dataset.id)));
}
async function load(n) {
  loading = true;
  controls();
  try {
    const count = await read(address, 0);
    if (!Number.isInteger(n) || n < 1 || n > count) n = count;
    const data = n ? await read(address, n) : null;
    room = data;
    total = count;
    links = {
      ...published[n],
      ...JSON.parse(localStorage.getItem("floorprint-" + n) || "{}"),
    };
    if (data) {
      topics[n] = data.topic;
      try {
        localStorage.setItem("floorprint-topics", JSON.stringify(topics));
      } catch {}
    }
    if (n) history.replaceState(null, "", "#" + n);
    archive();
    paint();
    if (room && !published[n])
      historyFor(room)
        .then((found) => {
          if (room !== data) return;
          Object.assign(links, found);
          document
            .querySelectorAll("[data-ref]")
            .forEach((el) => (el.innerHTML = link(links[el.dataset.ref])));
        })
        .catch(() => {});
  } finally {
    loading = false;
    controls();
  }
}
function refresh(n) {
  tell("Reading finalized hearings…");
  load(n)
    .then(() => ($("feedback").hidden = true))
    .catch(() =>
      tell(
        "Final record unavailable. Displayed information may be stale.",
        null,
        () => refresh(n),
      ),
    );
}
$("reload").onclick = () => refresh(room?.number);
function ref(k) {
  return '<span data-ref="' + escape(k) + '">' + link(links[k]) + "</span>";
}
function paint() {
  if (total === undefined) return;
  if (!room) {
    $("room").innerHTML = "<h1>Call the first hearing</h1>";
    return;
  }
  const { number, topic, seats, ballots, groups, returned, floor, chair } =
    room;
  const selected = groups[floor - 1];
  const seatsHTML = seats
    .map((a, i) => {
      const ballot = ballots.find((b) => b.author === a);
      return (
        '<div class="seat ' +
        (ballot ? "filled" : "") +
        '"><strong>' +
        names[i] +
        "</strong><span>" +
        short(a) +
        "<br><b>" +
        (ballot
          ? "Question " + ballot.group
          : returned[a]
            ? "Revise"
            : "Open") +
        "</b></span></div>"
      );
    })
    .join("");
  const explanation = selected
    ? selected.support === 1
      ? "Three distinct questions. The earliest accepted question wins the tie."
      : selected.support + " of 3 delegates asked for the same answer."
    : "Each seat has one accepted question. Related topics count separately when they need different answers.";
  const cue = selected
    ? "Read the selected question aloud or download the chair’s copy."
    : canAsk()
      ? returned[who()]
        ? "Your question was returned. Revise it to use your seat."
        : "Your seat is open. Ask one specific question."
      : !w.address
        ? "Connect with an invited wallet to ask a question."
        : room.chair === who()
          ? "The chair cannot vote or change the order."
          : seat(who())
            ? "Your question has been counted."
            : "Only invited delegates can participate.";
  const stack = groups
    .map((g, i) => {
      const members = ballots.filter((b) => b.group === i + 1);
      return `<details class="cluster" ${floor === i + 1 ? "open" : ""}><summary><span>Q${i + 1}</span><b>${escape(g.question)}</b><em>${g.support} / 3</em></summary>
 ${members.map((b, j) => `<div class="entry"><small>Seat ${seat(b.author)} · ${j ? "Same answer" : "Original"} · ${ref(key(b.author, b.text))}</small><p>${escape(b.text)}</p></div>`).join("")}</details>`;
    })
    .join("");
  const rejected = Object.entries(returned)
    .map(
      ([a, q]) =>
        `<div class="entry"><small>Seat ${seat(a)} · Returned · ${ref(key(a, q))}</small><p>${escape(q)}</p>Outside the single-question scope. No vote was spent.</div>`,
    )
    .join("");
  $("room").innerHTML =
    `<div class="rubric"><small>Public record &nbsp; / &nbsp; ${String(number).padStart(2, "0")}</small><b id="role">${role()}</b></div>
 <h1>${escape(topic)}</h1>
 <div class="seats">${seatsHTML}</div>
 <article><div class="stamp" aria-hidden="true"><i></i><i></i><i></i></div>
 <small>${floor ? "Opening question · Q" + floor : "Collecting questions · " + ballots.length + " of 3"}</small>
 <blockquote>${selected ? "“" + escape(selected.question) + "”" : "Who gets the first question?"}</blockquote>
 <p>${explanation}</p>
 <button id="${floor ? "copyFloor" : "ask"}">${floor ? "Chair’s copy" : "Ask a question"}</button></article>
 <p class="cue">${cue}</p>
 <div class="ledger"><section><h2>Question groups</h2>${stack || "The first accepted question starts a group."}
 ${rejected ? '<details class="returns"><summary>Returned questions (' + Object.keys(returned).length + ")</summary>" + rejected + "</details>" : ""}</section>
 <aside><h3>Seat register</h3>Chair · ${ref("start")}<code>${chair}</code>${seats.map((a, i) => "Delegate " + names[i] + "<code>" + a + "</code>").join("")}<p>GenLayer validators independently compare the answer each question requires. Open a group to read the original wording.</p></aside></div>`;
  if (floor) $("copyFloor").onclick = () => chairCopy(room);
  else $("ask").onclick = ask;
  controls();
}
function chairCopy(r) {
  const g = r.groups[r.floor - 1];
  const text = [
    r.topic,
    "Hearing " + r.number,
    "OPENING QUESTION",
    g.question,
    g.support + " / 3 seats",
    ...r.ballots.map(
      (b) => "Seat " + seat(b.author) + " → Q" + b.group + " · " + b.text,
    ),
    address,
    location.href,
  ].join("\n\n");
  pop(
    "<small>Chair’s copy · " +
      r.number +
      "</small><h2>" +
      escape(g.question) +
      "</h2><p>" +
      g.support +
      ' of 3 delegates · Final</p><button id="download">Download minutes</button>',
  );
  $("download").onclick = () => {
    const a = document.createElement("a");
    a.download = "hearing-" + r.number + ".txt";
    a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
}
$("convene").onclick = () => {
  if (!ready()) return menu();
  pop(
    '<small>Chair · Public on-chain record</small><h2>Convene a hearing</h2><form><label>One topic<input id="topic" required minlength="8" maxlength="140" placeholder="e.g. Reopening the riverside park"></label>' +
      names
        .map(
          (x) =>
            "<label>Delegate " +
            x +
            '<input required id="' +
            x +
            '" placeholder="0x…"></label>',
        )
        .join("") +
      '<p id="error">All three must participate. Seats cannot be replaced.</p><button>Review invitation</button></form>',
  );
  dialog.querySelector("form").onsubmit = (e) => {
    e.preventDefault();
    const t = $("topic").value.trim(),
      seats = names.map((x) => $(x).value.trim());
    if (
      t.length < 8 ||
      seats.some((a) => !isAddress(a) || /^0x0+$/.test(a)) ||
      new Set([who(), ...seats.map((x) => x.toLowerCase())]).size !== 4
    ) {
      $("error").textContent =
        "Use a clear topic and three distinct delegate wallets other than your own.";
      return;
    }
    review("convene", [total + 1, t, ...seats]);
  };
};
function ask() {
  if (!canAsk() || !ready()) return;
  pop(
    "<small>" +
      role() +
      " · One accepted question</small><h2>" +
      escape(room.topic) +
      '</h2><form><label>What do you want answered?<textarea id="question" required minlength="10" maxlength="260" rows="4"></textarea></label><p id="error">All submissions are public, including returns. Do not include personal details.</p><button>Review question</button></form>',
  );
  dialog.querySelector("form").onsubmit = (e) => {
    e.preventDefault();
    const q = $("question").value.trim();
    if (q.length < 10 || /[\r\n]/.test(q) || room.returned[who()] === q) {
      $("error").textContent =
        "Ask a revised question on one line (10–260 characters).";
      return;
    }
    review("ask", [room.number, q]);
  };
}
function review(fn, args) {
  const actor = w.address;
  pop(
    "<small>Stable Studionet · 61999</small><h2>" +
      (fn === "ask" ? "Submit as " + role() : "Seat three delegates") +
      "</h2><code>" +
      actor +
      "</code><p>" +
      escape(args[1]) +
      "</p>" +
      args
        .slice(2)
        .map((a, i) => "<code>" + names[i] + " · " + a + "</code>")
        .join("") +
      "<p>" +
      (fn === "ask"
        ? "An accepted question spends your only vote."
        : "The chair cannot vote or replace seats.") +
      '</p><button id="confirm">Confirm & sign</button>',
  );
  $("confirm").onclick = async () => {
    dialog.close();
    busy = true;
    controls();
    tell("Waiting for wallet signature…");
    try {
      const hash = await submit(await signer(actor), fn, args);
      pending = { hash, actor: actor.toLowerCase(), fn, args };
      tell("Submitted.", hash);
      try {
        sessionStorage.setItem("floorprint-pending", JSON.stringify(pending));
      } catch {}
      await check();
    } catch (e) {
      busy = false;
      controls();
      tell(
        /reject|4001|denied/i.test(e.message)
          ? "Signature declined. Try again when ready."
          : "Could not submit. " + String(e.message).slice(0, 120),
      );
    }
  };
}
async function check() {
  const { hash, actor, fn, args } = pending;
  busy = true;
  controls();
  let r;
  try {
    tell("Submitted. Waiting for consensus and finality…", hash);
    r = receipt(await final(hash));
    if (r.status !== "FINALIZED" || !r.execution) throw Error();
  } catch {
    return tell(
      "Finality not confirmed. Check this transaction before resubmitting.",
      hash,
      check,
    );
  }
  const success = r.execution === "SUCCESS";
  async function verify() {
    try {
      await load(args[0]);
      const ballot = room?.ballots.find(
        (b) => b.author === actor && b.text === args[1],
      );
      const isReturn = room?.returned[actor] === args[1];
      if (
        success &&
        (room?.number !== args[0] ||
          (fn === "convene"
            ? room.chair !== actor || room.topic !== args[1]
            : !ballot && !isReturn))
      )
        throw Error();
      if (success) {
        links[fn === "ask" ? key(actor, args[1]) : "start"] = hash;
        try {
          localStorage.setItem(
            "floorprint-" + room.number,
            JSON.stringify(links),
          );
        } catch {}
        paint();
      }
      if (import.meta.env.MODE === "acceptance")
        window.dispatchEvent(
          new CustomEvent("verified", {
            detail: { ...r, fn, args, latestFinal: room },
          }),
        );
      pending = null;
      sessionStorage.removeItem("floorprint-pending");
      busy = false;
      controls();
      tell(
        success
          ? "FINALIZED · SUCCESS · " +
              (fn === "convene"
                ? "Hearing opened."
                : isReturn
                  ? "Returned. Ask a single question within the topic."
                  : room.floor
                    ? "Opening question selected."
                    : "Counted in group " + ballot.group + ".") +
              " Final record verified."
          : "Execution failed. " +
              (typeof r.reason?.payload === "string"
                ? r.reason.payload.slice(0, 140)
                : "Check your seat and the hearing status."),
        hash,
      );
    } catch {
      tell(
        (success ? "Execution succeeded." : "Execution failed.") +
          " Could not read the final record. Retry reading only.",
        hash,
        verify,
      );
    }
  }
  await verify();
}
init(identity);
identity();
if (import.meta.env.MODE === "acceptance")
  import("./tests/local.js").then((m) => m.mount($("local")));
if (pending) check();
else refresh(+location.hash.slice(1));
