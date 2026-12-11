
const $ = id => document.getElementById(id);

const STORE = "evMoney.v1";

let state = {
  entries: [],
  deletedEntries: [],
  otherAssets: 0,
  liabilities: 0,
  currency: "SSP"
};

try {
  state = {
    ...state,
    ...JSON.parse(localStorage.getItem(STORE) || "{}")
  };
} catch (_) {}
if (!Array.isArray(state.deletedEntries)) {
  state.deletedEntries = [];
}

if (state.currency === "USD") {
  state.currency = "SSP";
}
const today = new Date();

$("todayLabel").textContent = today.toLocaleDateString(
  undefined,
  { month: "short", day: "numeric", year: "numeric" }
);

$("entryDate").value = today.toISOString().slice(0, 10);
$("currency").value = state.currency || "SSP";

const money = n =>
  `${(state.currency || "USD").toUpperCase()} ${
    Number(n || 0).toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })
  }`;

const total = type =>
  state.entries
    .filter(x => x.type === type)
    .reduce((s, x) => s + x.amount, 0);

function save() {
  localStorage.setItem(STORE, JSON.stringify(state));
  render();
}

function sums() {
  const income =
    total("income") + total("gift_received");

  const expenses =
    total("expense") + total("gift_given");

  const savings =
    total("saving") - total("saving_withdraw");

  const cash =
    income - expenses -
    total("saving") + total("saving_withdraw");

  const net =
    cash + savings +
    Number(state.otherAssets || 0) -
    Number(state.liabilities || 0);

  return { income, expenses, savings, cash, net };
}

function render() {
  const s = sums();

  $("incomeTotal").textContent = money(s.income);
  $("expenseTotal").textContent = money(s.expenses);
  $("savingsTotal").textContent = money(s.savings);
  $("cashTotal").textContent = money(s.cash);
  $("netWorth").textContent = money(s.net);

  $("giftReceived").textContent =
    money(total("gift_received"));

  $("giftGiven").textContent =
    money(total("gift_given"));

  const list = $("transactions");

  if (!state.entries.length) {
    list.innerHTML =
      '<div class="empty-state">No records yet. Add your first money record above.</div>';
    renderDeleted();
    return;
  }

  const names = {
    income: "Income received",
    expense: "Expense paid",
    saving: "Added to savings",
    saving_withdraw: "Savings withdrawn",
    gift_received: "Gift received",
    gift_given: "Gift given"
  };

  const symbols = {
    income: "↗",
    expense: "↘",
    saving: "◇",
    saving_withdraw: "⇲",
    gift_received: "✧",
    gift_given: "♡"
  };

  list.innerHTML = [...state.entries]
    .sort((a, b) =>
      b.date.localeCompare(a.date) || b.id - a.id
    )
    .slice(0, 40)
    .map(x => {
      const plus = [
        "income",
        "gift_received",
        "saving_withdraw"
      ].includes(x.type);

      const cls = [
        "saving",
        "saving_withdraw"
      ].includes(x.type)
        ? "neutral"
        : plus ? "positive" : "negative";

      const sign = plus ? "+" : "−";

      return `
        <div class="transaction">
          <div class="tx-symbol">
            ${symbols[x.type]}
          </div>

          <div class="tx-main">
            <strong>${escapeHtml(x.description)}</strong>
            <small>
              ${names[x.type]} · ${x.date}
            </small>
          </div>

        <div class="tx-amount ${cls}">
  ${sign}${money(x.amount)}
</div>

<button class="delete-entry" data-id="${x.id}">
  Delete
</button>

</div>
      `;
  }).join("");

renderDeleted();
}

function escapeHtml(v) {
  return String(v).replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));
}

// ADD MONEY RECORD
$("entryForm").addEventListener("submit", e => {
  e.preventDefault();

  const type = $("entryType").value;
  const amount = Number($("amount").value);
  const description = $("description").value.trim();
  const date = $("entryDate").value;

  if (
    !Number.isFinite(amount) ||
    amount <= 0 ||
    !description ||
    !date
  ) return;

  if (
    type === "saving_withdraw" &&
    amount > sums().savings
  ) {
    alert("You cannot withdraw more than your current savings balance.");
    return;
  }

  state.entries.push({
    id: Date.now(),
    type,
    amount,
    description,
    date
  });

  save();

  $("entryForm").reset();
  $("entryDate").value = today.toISOString().slice(0, 10);
});

// NET WORTH EDITOR
$("editNetBtn").addEventListener("click", () => {
  $("otherAssets").value = state.otherAssets || "";
  $("liabilities").value = state.liabilities || "";

  $("netDialog").showModal();
});

$("saveNetBtn").addEventListener("click", e => {
  e.preventDefault();

  state.otherAssets = Math.max(
    0,
    Number($("otherAssets").value) || 0
  );

  state.liabilities = Math.max(
    0,
    Number($("liabilities").value) || 0
  );

  $("netDialog").close();
  save();
});

// CURRENCY SETTINGS
$("currency").addEventListener("change", () => {
  state.currency = $("currency").value.trim() || "USD";
  save();
});

// CLEAR RECORDS
$("clearBtn").addEventListener("click", () => {
  if (confirm(
    "Delete all EV Money records and reset the estimate? This cannot be undone."
  )) {
    state.entries = [];
    state.otherAssets = 0;
    state.liabilities = 0;
    save();
  }
});

// NOTIFICATION PERMISSION
async function requestNotifications() {
  if (!("Notification" in window)) {
    alert("This browser does not support notifications.");
    return;
  }

  try {
    const permission =
      await Notification.requestPermission();

    $("notificationStatus").textContent =
      "Permission status: " + permission + ".";

    $("permissionBtn").textContent =
      permission === "granted"
        ? "Allowed"
        : permission === "denied"
          ? "Blocked"
          : "Enable";

    if (permission === "granted") {
      new Notification("EV Money", {
        body: "Notifications are enabled on this device. Your money journey, your control.",
        icon: "icon-192.png"
      });
    }
  } catch (err) {
    $("notificationStatus").textContent =
      "Could not request permission in this browser.";
  }
}

$("permissionBtn").addEventListener(
  "click",
  requestNotifications
);

$("notifyBtn").addEventListener("click", () => {
  const p = ("Notification" in window)
    ? Notification.permission
    : "unsupported";

  $("notificationStatus").textContent =
    "Permission status: " + p + ".";

  $("notifyDialog").showModal();
});

$("askPermission").addEventListener("click", e => {
  e.preventDefault();
  requestNotifications();
});

if ("Notification" in window) {
  $("permissionBtn").textContent =
    Notification.permission === "granted"
      ? "Allowed"
      : Notification.permission === "denied"
        ? "Blocked"
        : "Enable";
}

// SERVICE WORKER
if (
  "serviceWorker" in navigator &&
  location.protocol !== "file:"
) {
  navigator.serviceWorker
    .register("./sw.js")
    .catch(() => {});
}

// START APPLICATION
function renderDeleted() {
  const bin = $("deletedTransactions");

  if (!state.deletedEntries.length) {
    bin.innerHTML =
      '<div class="empty-state">Your recycle bin is empty.</div>';
    return;
  }

  bin.innerHTML = state.deletedEntries.map(x => `
    <div class="transaction">
      <div class="tx-main">
        <strong>${escapeHtml(x.description)}</strong>
        <small>Deleted record · ${x.date}</small>
      </div>
      <div class="trash-actions">
        <button class="restore-entry"
          data-id="${x.id}">Restore</button>
        <button class="permanent-delete"
          data-id="${x.id}">Delete forever</button>
      </div>
    </div>
  `).join("");
}

$("transactions").addEventListener("click", e => {
  const btn = e.target.closest(".delete-entry");
  if (!btn) return;

  const index = state.entries.findIndex(
    x => x.id === Number(btn.dataset.id)
  );

  if (index < 0) return;

  state.deletedEntries.push(
    state.entries.splice(index, 1)[0]
  );

  save();
});

$("deletedTransactions").addEventListener("click", e => {
  const restore = e.target.closest(".restore-entry");
  const remove = e.target.closest(".permanent-delete");

  if (restore) {
    const index = state.deletedEntries.findIndex(
      x => x.id === Number(restore.dataset.id)
    );

    if (index < 0) return;

    state.entries.push(
      state.deletedEntries.splice(index, 1)[0]
    );

    save();
  }

  if (remove) {
    if (!confirm("Permanently delete this record?")) return;

    state.deletedEntries = state.deletedEntries.filter(
      x => x.id !== Number(remove.dataset.id)
    );

    save();
  }
});

function moveAllToTrash() {
  if (!state.entries.length) return;

  if (!confirm("Move all active records to the Recycle Bin?")) {
    return;
  }

  state.deletedEntries.push(...state.entries);
  state.entries = [];

  save();
}

render();
    
