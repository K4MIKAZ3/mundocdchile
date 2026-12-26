import { supabase, isConfigured, getFinalPriceClp, formatClp } from "./supabase.js";
import { escapeHtml, escapeAttr, normalizeInstagramUsername, clampDiscount } from "./dom-safe.js";

const configWarning = document.getElementById("config-warning");
const loginPanel = document.getElementById("login-panel");
const adminApp = document.getElementById("admin-app");
const logoutBtn = document.getElementById("logout-btn");
const loginError = document.getElementById("login-error");
const loginPassword = document.getElementById("login-password");
const tbody = document.getElementById("admin-products-body");

const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

if (!isConfigured) {
  configWarning.style.display = "block";
}

async function checkSession() {
  if (!supabase) return;
  const { data } = await supabase.auth.getSession();
  if (!data.session) {
    loginPanel.style.display = "block";
    adminApp.style.display = "none";
    logoutBtn.style.display = "none";
    return;
  }
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isAdmin) {
    await supabase.auth.signOut();
    loginError.textContent = "Este correo no está autorizado como administrador.";
    return;
  }
  loginPanel.style.display = "none";
  adminApp.style.display = "block";
  logoutBtn.style.display = "inline-flex";
  loadSettings();
  loadProducts();
}

async function loadSettings() {
  const { data } = await supabase.from("store_settings").select("*").eq("id", 1).single();
  if (!data) return;
  document.getElementById("wa-number").value = data.whatsapp_number || "";
  document.getElementById("ig-username").value = data.instagram_username || "";
}

async function loadProducts() {
  const { data } = await supabase.from("products").select("*").order("created_at", { ascending: false });
  tbody.innerHTML = (data || [])
    .map((p) => {
      const finalPrice = getFinalPriceClp(p.price_clp, p.discount_percent);
      const id = escapeAttr(p.id);
      const discount = clampDiscount(p.discount_percent);
      return `
      <tr>
        <td><strong>${escapeHtml(p.title)}</strong><div class="muted">${escapeHtml(p.artist)}</div></td>
        <td>${escapeHtml(p.edition)}</td>
        <td>${formatClp(p.price_clp)}</td>
        <td>
          <input type="number" min="0" max="90" value="${discount}" class="input" style="width:76px;padding:6px;" data-disc-input="${id}" />
        </td>
        <td><strong>${formatClp(finalPrice)}</strong></td>
        <td style="display:flex; gap:6px;">
          <button type="button" class="btn" data-save-disc="${id}">Guardar %</button>
          <button type="button" class="btn btn-danger" data-del="${id}">Eliminar</button>
        </td>
      </tr>`;
    })
    .join("");

  tbody.querySelectorAll("[data-save-disc]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      const id = btn.dataset.saveDisc;
      const val = clampDiscount(tbody.querySelector(`[data-disc-input="${id}"]`)?.value);
      await supabase.from("products").update({ discount_percent: val }).eq("id", id);
      loadProducts();
    })
  );

  tbody.querySelectorAll("[data-del]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      if (!confirm("¿Eliminar este CD del catálogo?")) return;
      await supabase.from("products").delete().eq("id", btn.dataset.del);
      loadProducts();
    })
  );
}

document.getElementById("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  loginError.textContent = "";
  if (!supabase) return;
  const email = document.getElementById("login-email").value.trim().toLowerCase();
  const password = loginPassword.value;
  // Contraseña procesada solo por Supabase Auth (hash en servidor; nunca almacenar en el cliente).
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  loginPassword.value = "";
  if (error) {
    loginError.textContent = "No pudimos iniciar sesión. Revisa tu correo y contraseña.";
    return;
  }
  checkSession();
});

logoutBtn.addEventListener("click", async () => {
  await supabase?.auth.signOut();
  checkSession();
});

document.getElementById("settings-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const digits = document.getElementById("wa-number").value.replace(/\D/g, "");
  const instagramUsername = normalizeInstagramUsername(document.getElementById("ig-username").value);
  document.getElementById("ig-username").value = instagramUsername;
  const { error } = await supabase
    .from("store_settings")
    .update({
      whatsapp_number: digits,
      instagram_username: instagramUsername,
      updated_at: new Date().toISOString(),
    })
    .eq("id", 1);
  document.getElementById("settings-status").textContent = error
    ? error.message
    : "Configuración actualizada.";
});

function readProductPayload() {
  const title = document.getElementById("p-title").value.trim().slice(0, 200);
  const artist = document.getElementById("p-artist").value.trim().slice(0, 200);
  const edition = document.getElementById("p-edition").value;
  const price_clp = Math.max(0, Math.round(Number(document.getElementById("p-price").value) || 0));
  const discount_percent = clampDiscount(document.getElementById("p-discount").value);
  const stock = Math.max(0, Math.round(Number(document.getElementById("p-stock").value) || 0));
  const description = document.getElementById("p-desc").value.trim().slice(0, 500);
  if (!title || !artist) return { error: "El álbum y el artista son obligatorios." };
  return { title, artist, edition, price_clp, discount_percent, stock, description };
}

document.getElementById("product-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const status = document.getElementById("product-status");
  status.textContent = "Guardando CD...";
  const payload = readProductPayload();
  if (payload.error) {
    status.textContent = payload.error;
    return;
  }

  let imageUrl = null;
  const file = document.getElementById("p-image").files[0];
  if (file) {
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      status.textContent = "Solo se permiten imágenes JPG, PNG, WEBP o GIF.";
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      status.textContent = "La imagen no puede superar 5 MB.";
      return;
    }
    const extMap = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" };
    const ext = extMap[file.type] || "jpg";
    const path = `catalog/${crypto.randomUUID()}.${ext}`;
    const { error: upErr } = await supabase.storage.from("product-images").upload(path, file, {
      contentType: file.type,
      upsert: false,
    });
    if (upErr) {
      status.textContent = upErr.message;
      return;
    }
    const { data } = supabase.storage.from("product-images").getPublicUrl(path);
    imageUrl = data.publicUrl;
  }

  const { error } = await supabase.from("products").insert({
    ...payload,
    image_url: imageUrl,
    active: true,
  });

  if (error) {
    status.textContent = error.message;
    return;
  }
  e.target.reset();
  document.getElementById("p-discount").value = "0";
  document.getElementById("p-stock").value = "1";
  status.textContent = "CD publicado correctamente.";
  loadProducts();
});

checkSession();