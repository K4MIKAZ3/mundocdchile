import { DEFAULT_WHATSAPP } from "./config.js";
import { supabase, isConfigured, getFinalPriceClp, formatClp } from "./supabase.js";
import { escapeHtml, normalizeInstagramUsername } from "./dom-safe.js";

const SAMPLE_CDS = [
  {
    id: "demo-1",
    title: "Random Access Memories",
    artist: "Daft Punk",
    edition: "Deluxe",
    description: "Edición en CD doble con booklet ilustrado de 24 páginas.",
    price_clp: 24990,
    discount_percent: 15,
    image_url: "",
    stock: 3,
  },
  {
    id: "demo-2",
    title: "OK Computer",
    artist: "Radiohead",
    edition: "Importado",
    description: "CD importado UK en caja jewel case clásica, sellado.",
    price_clp: 18990,
    discount_percent: 0,
    image_url: "",
    stock: 5,
  },
  {
    id: "demo-3",
    title: "Corazones",
    artist: "Los Prisioneros",
    edition: "Estándar",
    description: "Clásico del rock chileno remasterizado en formato CD.",
    price_clp: 14990,
    discount_percent: 10,
    image_url: "",
    stock: 4,
  },
];

let products = [];
let settings = { store_name: "Mundo CD Chile", whatsapp_number: DEFAULT_WHATSAPP, instagram_username: "" };
let cart = [];
let activeEdition = "ALL";
let toastTimer;

const grid = document.getElementById("catalog-grid");
const emptyState = document.getElementById("empty-state");
const resultsCount = document.getElementById("results-count");
const searchInput = document.getElementById("search-input");
const searchInputMobile = document.getElementById("search-input-mobile");
const cartCount = document.getElementById("cart-count");
const cartItemsEl = document.getElementById("cart-items");
const cartTotalEl = document.getElementById("cart-total");
const cartBackdrop = document.getElementById("cart-backdrop");
const cartToolbar = document.getElementById("cart-toolbar");
const cartSelectAll = document.getElementById("cart-select-all");
const cartSelectedCount = document.getElementById("cart-selected-count");
const checkoutBtn = document.getElementById("checkout-wa-btn");
const toast = document.getElementById("toast");
const toastMessage = document.getElementById("toast-message");

function loadCart() {
  try {
    const stored = JSON.parse(localStorage.getItem("mundocd_cart") || "[]");
    if (!Array.isArray(stored)) return [];
    return stored.map((item) => ({ ...item, selected: item.selected !== false }));
  } catch {
    return [];
  }
}

function saveCart() {
  localStorage.setItem("mundocd_cart", JSON.stringify(cart));
  renderCart();
}

function findCartItem(id) {
  return cart.find((item) => String(item.id) === String(id));
}

function getSelectedCart() {
  return cart.filter((item) => item.selected);
}

function getCartItemSubtotal(item) {
  return getFinalPriceClp(item.price_clp, item.discount_percent) * item.qty;
}

function applyStoreSettings() {
  const igBtn = document.getElementById("footer-ig-btn");
  const username = normalizeInstagramUsername(settings.instagram_username);
  if (!igBtn) return;
  if (username) {
    igBtn.href = `https://www.instagram.com/${encodeURIComponent(username)}/`;
    igBtn.removeAttribute("aria-disabled");
  } else {
    igBtn.href = "https://www.instagram.com/";
  }
}

function showToast(message) {
  toastMessage.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2400);
}

function currentQuery() {
  return (searchInput.value || searchInputMobile.value).trim().toLowerCase();
}

function renderCatalog() {
  const q = currentQuery();
  const filtered = products.filter((p) => {
    const matchQ =
      !q ||
      p.title.toLowerCase().includes(q) ||
      p.artist.toLowerCase().includes(q);
    const matchEd = activeEdition === "ALL" || p.edition === activeEdition;
    return matchQ && matchEd;
  });

  resultsCount.textContent = `Mostrando ${filtered.length} ${filtered.length === 1 ? "CD" : "CDs"}${
    activeEdition !== "ALL" ? ` en ${activeEdition}` : ""
  }`;

  if (!filtered.length) {
    grid.innerHTML = "";
    emptyState.hidden = false;
    return;
  }

  emptyState.hidden = true;
  grid.innerHTML = filtered
    .map((p) => {
      const finalPrice = getFinalPriceClp(p.price_clp, p.discount_percent);
      const hasDiscount = Number(p.discount_percent) > 0;
      const coverInner = p.image_url
        ? `<img src="${escapeHtml(p.image_url)}" alt="${escapeHtml(p.title)} - ${escapeHtml(p.artist)}" loading="lazy" />`
        : `<div class="cover-fallback"><small>${escapeHtml(p.artist)}</small><strong>${escapeHtml(p.title)}</strong></div>`;

      return `
      <article class="album-card">
        <div>
          <div class="cover-stage">
            <div class="disc-peek cd-shine" aria-hidden="true"></div>
            <div class="cover-art">
              ${coverInner}
              ${hasDiscount ? `<span class="badge-discount">-${escapeHtml(p.discount_percent)}%</span>` : ""}
              <span class="badge-edition">${escapeHtml(p.edition || "CD")}</span>
            </div>
          </div>
          <div class="card-edition">${escapeHtml(p.edition || "CD")}</div>
          <h3 class="card-title">${escapeHtml(p.title)}</h3>
          <p class="card-artist">${escapeHtml(p.artist)}</p>
          <p class="card-desc">${escapeHtml(p.description || "CD original en formato físico")}</p>
        </div>
        <div class="card-footer">
          <div>
            <p class="price-label">Precio</p>
            <div>
              <span class="price-now">${formatClp(finalPrice)}</span>
              ${hasDiscount ? `<span class="price-old">${formatClp(p.price_clp)}</span>` : ""}
            </div>
          </div>
          <button class="btn-add" data-add="${escapeHtml(p.id)}">Añadir</button>
        </div>
      </article>`;
    })
    .join("");

  grid.querySelectorAll("[data-add]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const item = products.find((x) => String(x.id) === btn.dataset.add);
      if (!item) return;
      const existing = findCartItem(item.id);
      if (existing) {
        existing.qty += 1;
        existing.selected = true;
      } else {
        cart.push({ ...item, qty: 1, selected: true });
      }
      saveCart();
      showToast(`"${item.title}" añadido al carrito`);
      cartBackdrop.classList.add("open");
    });
  });
}

function renderCart() {
  const count = cart.reduce((acc, item) => acc + item.qty, 0);
  const selected = getSelectedCart();
  const selectedCount = selected.reduce((acc, item) => acc + item.qty, 0);
  const total = selected.reduce((acc, item) => acc + getCartItemSubtotal(item), 0);

  cartCount.textContent = count;
  cartToolbar.hidden = cart.length === 0;
  cartSelectAll.checked = cart.length > 0 && selected.length === cart.length;
  cartSelectAll.indeterminate = selected.length > 0 && selected.length < cart.length;
  cartSelectedCount.textContent = cart.length
    ? `${selected.length} de ${cart.length} seleccionados`
    : "";
  cartTotalEl.textContent = formatClp(total);
  checkoutBtn.disabled = selectedCount === 0;

  if (!cart.length) {
    cartItemsEl.innerHTML = `<p class="muted">Tu carrito está vacío. Agrega CDs del catálogo para armar tu pedido.</p>`;
    return;
  }

  cartItemsEl.innerHTML = cart
    .map((item) => {
      const unit = getFinalPriceClp(item.price_clp, item.discount_percent);
      const id = escapeHtml(item.id);
      return `
      <div class="cart-item${item.selected ? "" : " is-unchecked"}">
        <label class="cart-check">
          <input type="checkbox" data-select="${id}" ${item.selected ? "checked" : ""} aria-label="Incluir ${escapeHtml(item.title)} en el pedido" />
        </label>
        <div class="cart-item-info">
          <strong>${escapeHtml(item.title)}</strong>
          <div class="muted">${escapeHtml(item.artist)}, ${formatClp(unit)} c/u</div>
        </div>
        <div class="qty-box">
          <button type="button" data-dec="${id}" aria-label="Quitar una unidad">-</button>
          <span>${item.qty}</span>
          <button type="button" data-inc="${id}" aria-label="Agregar una unidad">+</button>
        </div>
      </div>`;
    })
    .join("");
}

function syncSearch(value, source) {
  if (source !== "desktop") searchInput.value = value;
  if (source !== "mobile") searchInputMobile.value = value;
  renderCatalog();
}

const heroScene = document.querySelector(".hero-escena");
const heroPause = document.getElementById("hero-pause");
if (heroScene && heroPause) {
  heroPause.addEventListener("click", () => {
    const paused = heroScene.classList.toggle("is-paused");
    heroPause.setAttribute("aria-pressed", paused ? "true" : "false");
    heroPause.textContent = paused ? "Reanudar animación" : "Pausar animación";
  });
}

document.getElementById("open-cart-btn").addEventListener("click", () => cartBackdrop.classList.add("open"));
document.getElementById("close-cart-btn").addEventListener("click", () => cartBackdrop.classList.remove("open"));
cartBackdrop.addEventListener("click", (e) => {
  if (e.target === cartBackdrop) cartBackdrop.classList.remove("open");
});
searchInput.addEventListener("input", (e) => syncSearch(e.target.value, "desktop"));
searchInputMobile.addEventListener("input", (e) => syncSearch(e.target.value, "mobile"));

document.getElementById("edition-filters").addEventListener("click", (e) => {
  const btn = e.target.closest("[data-edition]");
  if (!btn) return;
  activeEdition = btn.dataset.edition;
  document.querySelectorAll("#edition-filters .filter-btn").forEach((el) => {
    el.classList.toggle("active", el === btn);
  });
  renderCatalog();
});

document.getElementById("reset-filters-btn").addEventListener("click", () => {
  activeEdition = "ALL";
  searchInput.value = "";
  searchInputMobile.value = "";
  document.querySelectorAll("#edition-filters .filter-btn").forEach((el) => {
    el.classList.toggle("active", el.dataset.edition === "ALL");
  });
  renderCatalog();
});

cartSelectAll.addEventListener("change", () => {
  const selected = cartSelectAll.checked;
  cart.forEach((item) => {
    item.selected = selected;
  });
  saveCart();
});

cartItemsEl.addEventListener("change", (e) => {
  const input = e.target.closest("[data-select]");
  if (!input) return;
  const item = findCartItem(input.dataset.select);
  if (!item) return;
  item.selected = input.checked;
  saveCart();
});

cartItemsEl.addEventListener("click", (e) => {
  const incBtn = e.target.closest("[data-inc]");
  const decBtn = e.target.closest("[data-dec]");
  if (incBtn) {
    const item = findCartItem(incBtn.dataset.inc);
    if (!item) return;
    item.qty += 1;
    saveCart();
    return;
  }
  if (!decBtn) return;
  const idx = cart.findIndex((item) => String(item.id) === String(decBtn.dataset.dec));
  if (idx === -1) return;
  cart[idx].qty -= 1;
  if (cart[idx].qty <= 0) cart.splice(idx, 1);
  saveCart();
});

checkoutBtn.addEventListener("click", () => {
  const selected = getSelectedCart();
  if (!selected.length) {
    showToast("Marca al menos un CD para hacer el pedido");
    return;
  }
  const name = document.getElementById("buyer-name").value.trim();
  const comuna = document.getElementById("buyer-comuna").value.trim();
  const phone = (settings.whatsapp_number || DEFAULT_WHATSAPP).replace(/\D/g, "");

  let total = 0;
  const lines = selected.map((item) => {
    const unit = getFinalPriceClp(item.price_clp, item.discount_percent);
    const sub = unit * item.qty;
    total += sub;
    const badge = item.discount_percent > 0 ? ` (-${item.discount_percent}%)` : "";
    return `• ${item.qty}x ${item.title} - ${item.artist} [${item.edition || "CD"}]${badge} = ${formatClp(sub)}`;
  });

  const message = [
    `Hola *${settings.store_name}*, quiero concretar este pedido de CDs:`,
    ...lines,
    `*Total: ${formatClp(total)}*`,
    name ? `Cliente: ${name}` : null,
    comuna ? `Comuna/Ciudad: ${comuna}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  window.open(`https://wa.me/${phone}?text=${encodeURIComponent(message)}`, "_blank", "noopener");
});

document.getElementById("footer-wa-btn").addEventListener("click", () => {
  const phone = (settings.whatsapp_number || DEFAULT_WHATSAPP).replace(/\D/g, "");
  const msg = encodeURIComponent("Hola Mundo CD Chile, tengo una consulta sobre el catálogo de CDs.");
  window.open(`https://wa.me/${phone}?text=${msg}`, "_blank", "noopener");
});

async function init() {
  cart = loadCart();
  document.getElementById("current-year").textContent = new Date().getFullYear();
  applyStoreSettings();

  if (isConfigured && supabase) {
    const { data: s } = await supabase.from("store_settings").select("*").eq("id", 1).single();
    if (s) {
      settings = s;
      document.getElementById("store-name-header").innerHTML = `Mundo CD <span>Chile</span>`;
      if (s.store_name && s.store_name !== "Mundo CD Chile") {
        document.getElementById("store-name-header").textContent = s.store_name;
      }
    }
    applyStoreSettings();
    const { data: p, error } = await supabase
      .from("products")
      .select("*")
      .eq("active", true)
      .order("created_at", { ascending: false });
    products = !error && Array.isArray(p) ? p : SAMPLE_CDS;
  } else {
    products = SAMPLE_CDS;
  }
  renderCatalog();
  renderCart();
}

init();
