const STORAGE_KEY = "dolap-stok-data-v1";
const COLOR_MEMORY_KEY = "dolap-stok-colors-v1";
const BRAND_MEMORY_KEY = "dolap-stok-brands-v1";
const SOLD_STORAGE_KEY = "dolap-stok-sold-v1";

let cartons = loadCartons();
let sales = loadMemory(SOLD_STORAGE_KEY);
let editingId = null;
let pendingPhotoInput = null;

const $ = (selector) => document.querySelector(selector);
const refs = {
  pageTitle: $("#pageTitle"),
  totalCartons: $("#totalCartons"),
  totalItems: $("#totalItems"),
  totalTypes: $("#totalTypes"),
  recentCartons: $("#recentCartons"),
  cartonList: $("#cartonList"),
  searchInput: $("#searchInput"),
  soldSearchInput: $("#soldSearchInput"),
  soldList: $("#soldList"),
  cartonDialog: $("#cartonDialog"),
  backupDialog: $("#backupDialog"),
  cartonDetailDialog: $("#cartonDetailDialog"),
  cartonForm: $("#cartonForm"),
  itemRows: $("#itemRows"),
  dialogTitle: $("#dialogTitle"),
  photoDialog: $("#photoDialog"),
  photoSourceDialog: $("#photoSourceDialog"),
  photoDialogImage: $("#photoDialogImage"),
  photoDialogTitle: $("#photoDialogTitle"),
  toast: $("#toast")
};

function loadCartons() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function saveCartons() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cartons));
    return true;
  } catch {
    showToast("Depolama alanı doldu. Daha küçük bir fotoğraf seçin.");
    return false;
  }
}

function loadMemory(key) {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

let colorMemory = loadMemory(COLOR_MEMORY_KEY);
let brandMemory = loadMemory(BRAND_MEMORY_KEY);

function rememberValues(items) {
  const normalize = (value) => String(value || "").trim();
  const normalizeKey = (value) => normalize(value).toLocaleLowerCase("tr-TR");

  items.forEach((item) => {
    [colorMemory, brandMemory].forEach((memory, index) => {
      const value = normalize(index === 0 ? item.color : item.brand);
      if (value && !memory.some((entry) => normalizeKey(entry) === normalizeKey(value))) {
        memory.push(value);
      }
    });
  });

  colorMemory.sort((a, b) => a.localeCompare(b, "tr"));
  brandMemory.sort((a, b) => a.localeCompare(b, "tr"));
  localStorage.setItem(COLOR_MEMORY_KEY, JSON.stringify(colorMemory));
  localStorage.setItem(BRAND_MEMORY_KEY, JSON.stringify(brandMemory));
  renderSuggestions();
}

function renderSuggestions() {
  const colorList = $("#colorSuggestions");
  const brandList = $("#brandSuggestions");
  if (!colorList || !brandList) return;
  colorList.innerHTML = colorMemory.map((value) => `<option value="${escapeHtml(value)}"></option>`).join("");
  brandList.innerHTML = brandMemory.map((value) => `<option value="${escapeHtml(value)}"></option>`).join("");
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function compressImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Fotoğraf okunamadı"));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error("Fotoğraf desteklenmiyor"));
      image.onload = () => {
        const maxSize = 900;
        const scale = Math.min(1, maxSize / Math.max(image.width, image.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(image.width * scale);
        canvas.height = Math.round(image.height * scale);
        canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.78));
      };
      image.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function getItemCount(carton) {
  return carton.items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
}

function formatDate(timestamp) {
  if (!timestamp) return "";
  return new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(timestamp));
}

function showToast(message) {
  refs.toast.textContent = message;
  refs.toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => refs.toast.classList.remove("show"), 2200);
}

function switchView(viewName) {
  document.querySelectorAll(".view").forEach((view) => view.classList.remove("active"));
  document.querySelectorAll(".nav-item[data-view]").forEach((item) => item.classList.remove("active"));
  $(`#${viewName}View`)?.classList.add("active");
  document.querySelector(`.nav-item[data-view="${viewName}"]`)?.classList.add("active");
  refs.pageTitle.textContent = viewName === "cartons" ? "Koliler" : viewName === "sold" ? "Satılanlar" : "Genel Bakış";
  $(".sidebar").classList.remove("open");
  if (viewName === "cartons") renderCartons();
  if (viewName === "sold") renderSold();
}

function renderDashboard() {
  const itemCount = cartons.reduce((sum, carton) => sum + getItemCount(carton), 0);
  const types = new Set(cartons.flatMap((carton) => carton.items.map((item) => item.type).filter(Boolean)));

  refs.totalCartons.textContent = cartons.length;
  refs.totalItems.textContent = itemCount;
  refs.totalTypes.textContent = types.size;

  const recent = [...cartons].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 5);
  if (!recent.length) {
    refs.recentCartons.innerHTML = `<div class="empty-state"><div><strong>Henüz koli eklenmedi</strong><br><br><button class="primary-button" type="button" id="emptyNewCarton">İlk Koliyi Ekle</button></div></div>`;
    $("#emptyNewCarton").addEventListener("click", openCartonDialog);
    return;
  }

  refs.recentCartons.innerHTML = recent.map((carton) => `
    <div class="carton-summary dashboard-carton">
      <span class="carton-number">${escapeHtml(carton.code.slice(0, 2).toUpperCase())}</span>
      <span class="carton-name"><strong>${escapeHtml(carton.code)}</strong><span>${getItemCount(carton)} adet ürün</span></span>
      <span class="carton-meta"><strong>Konum</strong>${escapeHtml(carton.location || "Belirtilmedi")}</span>
      <span class="carton-meta"><strong>Güncelleme</strong>${escapeHtml(formatDate(carton.updatedAt))}</span>
      <button class="text-button dashboard-open" type="button" data-open-carton="${escapeHtml(carton.id)}">Aç →</button>
      <button class="icon-button danger" type="button" data-dashboard-delete="${escapeHtml(carton.id)}" aria-label="${escapeHtml(carton.code)} kolisini sil" title="Koliyi sil">×</button>
    </div>
  `).join("");
}

function getCartonProducts(carton, visibleItems = carton.items.map((item, index) => ({ item, index }))) {
  if (!visibleItems.length) return `<div class="carton-products"><span class="carton-name" style="color:var(--muted)">Ürün bulunmuyor</span></div>`;
  return `<div class="carton-products">${visibleItems.map(({ item, index }) => `
    <div class="product-line read-only-product" title="Ürün bilgileri; düzenlemek için kalem düğmesini kullanın">
      <div>
        ${item.photo
          ? `<button class="product-name" type="button" data-photo-carton="${escapeHtml(carton.id)}" data-photo-index="${index}">
              <img src="${escapeHtml(item.photo)}" alt="${escapeHtml(item.type || "Ürün")}" />
              <strong>${escapeHtml(item.type || "Tip belirtilmedi")}</strong>
            </button>`
          : `<strong>${escapeHtml(item.type || "Tip belirtilmedi")}</strong>`}
      </div>
      <div><span>Cinsiyet:</span> <strong>${escapeHtml(item.gender || "-")}</strong></div>
      <div><span>Marka:</span> <strong>${escapeHtml(item.brand || "-")}</strong></div>
      <div><span>Beden:</span> <strong>${escapeHtml(item.size || "-")}</strong></div>
      <div><span>Renk:</span> <strong>${escapeHtml(item.color || "-")}</strong></div>
      <div><span>Adet:</span> <strong>${Number(item.quantity) || 0}</strong></div>
      <label class="sold-check" title="Satıldı olarak işaretle">
        <input type="checkbox" data-sell-carton="${escapeHtml(carton.id)}" data-sell-index="${index}" aria-label="${escapeHtml(item.type || "Ürün")} satıldı" />
        <span>Satıldı</span>
      </label>
    </div>
  `).join("")}</div>`;
}

function markSold(cartonId, itemIndex, checkbox) {
  const carton = cartons.find((entry) => entry.id === cartonId);
  if (!carton) return;
  const item = carton.items[itemIndex];
  if (!item) return;

  const quantity = Number(item.quantity) || 1;
  if (!confirm(`${item.type || "Ürün"} - ${quantity} adet satıldı olarak işaretlensin mi?\nÜrün koli stokundan çıkarılacak.`)) {
    checkbox.checked = false;
    return;
  }

  sales.unshift({
    id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
    soldAt: Date.now(),
    cartonId: carton.id,
    cartonCode: carton.code,
    location: carton.location || "",
    cartonPhoto: carton.photo || "",
    item: { ...item }
  });
  carton.items.splice(itemIndex, 1);
  carton.updatedAt = Date.now();

  localStorage.setItem(SOLD_STORAGE_KEY, JSON.stringify(sales));
  saveCartons();
  renderDashboard();
  renderCartons();
  renderSold();
  showToast(`${quantity} adet ürün Satılanlar bölümüne gönderildi.`);
}

function restoreSale(saleId) {
  const saleIndex = sales.findIndex((sale) => sale.id === saleId);
  if (saleIndex < 0) return;
  const sale = sales[saleIndex];

  if (!confirm(`${sale.item?.type || "Ürün"} ürünü stoklara iade edilsin mi?`)) return;

  let carton = cartons.find((entry) =>
    entry.id === sale.cartonId || entry.code === sale.cartonCode
  );

  if (!carton) {
    carton = {
      id: sale.cartonId || (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`),
      code: sale.cartonCode || getNextCartonCode(),
      location: sale.location || "",
      photo: sale.cartonPhoto || "",
      items: [],
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
    cartons.push(carton);
  }

  carton.items.push({ ...sale.item });
  carton.updatedAt = Date.now();
  sales.splice(saleIndex, 1);

  localStorage.setItem(SOLD_STORAGE_KEY, JSON.stringify(sales));
  saveCartons();
  renderDashboard();
  renderCartons();
  renderSold();
  showToast("Ürün iade edilip koli stokuna geri döndü.");
}

function openPhotoDialog(cartonId, itemIndex) {
  const carton = cartons.find((entry) => entry.id === cartonId);
  if (!carton) return;
  const item = carton.items[Number(itemIndex)];
  if (!item?.photo) return;
  refs.photoDialogTitle.textContent = item.type || "Ürün";
  refs.photoDialogImage.src = item.photo;
  refs.photoDialogImage.alt = `${item.type || "Ürün"} fotoğrafı`;
  refs.photoDialog.showModal();
}

function openCartonPhotoDialog(cartonId) {
  const carton = cartons.find((entry) => entry.id === cartonId);
  if (!carton?.photo) return;
  refs.photoDialogTitle.textContent = `${carton.code} Koli`;
  refs.photoDialogImage.src = carton.photo;
  refs.photoDialogImage.alt = `${carton.code} koli fotoğrafı`;
  refs.photoDialog.showModal();
}

function renderSold() {
  const query = refs.soldSearchInput.value.trim().toLocaleLowerCase("tr-TR");
  const filtered = sales.filter((sale) => {
    if (!query) return true;
    const searchable = [
      sale.cartonCode,
      sale.location,
      sale.item?.type,
      sale.item?.gender,
      sale.item?.brand,
      sale.item?.size,
      sale.item?.color
    ].join(" ").toLocaleLowerCase("tr-TR");
    return searchable.includes(query);
  });

  if (!filtered.length) {
    refs.soldList.innerHTML = `<div class="panel empty-state">${query ? "Satılanlar arasında eşleşme bulunamadı." : "Henüz satılan ürün bulunmuyor."}</div>`;
    return;
  }

  refs.soldList.innerHTML = filtered.map((sale) => `
    <article class="sold-card">
      <div class="sold-main">
        <div>
          <span class="sold-label">Satış</span>
          <strong>${escapeHtml(sale.item?.type || "Ürün")}</strong>
        </div>
        <div><span>Marka</span><strong>${escapeHtml(sale.item?.brand || "-")}</strong></div>
        <div><span>Cinsiyet</span><strong>${escapeHtml(sale.item?.gender || "-")}</strong></div>
        <div><span>Renk</span><strong>${escapeHtml(sale.item?.color || "-")}</strong></div>
        <div><span>Beden</span><strong>${escapeHtml(sale.item?.size || "-")}</strong></div>
        <div><span>Adet</span><strong>${Number(sale.item?.quantity) || 0}</strong></div>
      </div>
      <div class="sold-meta">
        <span>${escapeHtml(sale.cartonCode)}</span>
        <span>${escapeHtml(sale.location || "Konum belirtilmedi")}</span>
        <span>${escapeHtml(formatDate(sale.soldAt))}</span>
        <button class="restore-button" type="button" data-restore-sale="${escapeHtml(sale.id)}">↶ İadeyi Geri Al</button>
      </div>
    </article>
  `).join("");
}

function renderCartons() {
  const query = refs.searchInput.value.trim().toLocaleLowerCase("tr-TR");
  const filtered = cartons
    .map((carton) => {
      if (!query) return { carton, visibleItems: carton.items.map((item, index) => ({ item, index })) };

      const cartonMatches = [carton.code, carton.location]
        .join(" ").toLocaleLowerCase("tr-TR").includes(query);
      const visibleItems = carton.items
        .map((item, index) => ({ item, index }))
        .filter(({ item }) => [item.type, item.gender, item.brand, item.size, item.color]
          .join(" ").toLocaleLowerCase("tr-TR").includes(query));

      return cartonMatches || visibleItems.length ? { carton, visibleItems: cartonMatches ? carton.items.map((item, index) => ({ item, index })) : visibleItems } : null;
    })
    .filter(Boolean)
    .sort((a, b) => b.carton.updatedAt - a.carton.updatedAt);

  if (!filtered.length) {
    refs.cartonList.innerHTML = `<div class="panel empty-state">${query ? "Aramanızla eşleşen koli bulunamadı." : "Henüz koli eklenmedi. Yeni koli oluşturarak başlayın."}</div>`;
    return;
  }

  refs.cartonList.innerHTML = filtered.map(({ carton, visibleItems }) => `
    <article class="carton-card">
      <div class="carton-summary">
        ${carton.photo
          ? `<button class="carton-photo-button" type="button" data-carton-photo="${escapeHtml(carton.id)}" aria-label="${escapeHtml(carton.code)} koli fotoğrafı"><img src="${escapeHtml(carton.photo)}" alt="${escapeHtml(carton.code)} koli fotoğrafı" /></button>`
          : `<span class="carton-number">${escapeHtml(carton.code.slice(0, 2).toUpperCase())}</span>`}
        <span class="carton-name"><strong>${escapeHtml(carton.code)}</strong><span>${visibleItems.reduce((sum, entry) => sum + (Number(entry.item.quantity) || 0), 0)} adet ürün${query ? " eşleşti" : ""}</span></span>
        <span class="carton-meta"><strong>Konum</strong>${escapeHtml(carton.location || "Belirtilmedi")}</span>
        <span class="carton-meta"><strong>Güncelleme</strong>${escapeHtml(formatDate(carton.updatedAt))}</span>
        <span class="card-actions">
          <button class="icon-button" type="button" data-edit="${escapeHtml(carton.id)}" aria-label="Düzenle">✎</button>
          <button class="icon-button danger" type="button" data-delete="${escapeHtml(carton.id)}" aria-label="Sil">×</button>
        </span>
      </div>
      ${getCartonProducts(carton, visibleItems)}
    </article>
  `).join("");
}

function addItemRow(item = {}) {
  const row = document.createElement("div");
  const isExisting = Object.keys(item).length > 0;
  row.className = isExisting ? "item-row existing-item" : "item-row new-item";
  row.innerHTML = `
    <label>Ürün Cinsi
      <input class="item-type" maxlength="50" placeholder="Örn. Tişört" value="${escapeHtml(item.type || "")}" />
    </label>
    <label>Renk
      <input class="item-color" list="colorSuggestions" maxlength="30" placeholder="Örn. Lacivert" value="${escapeHtml(item.color || "")}" />
    </label>
    <label>Marka
      <input class="item-brand" list="brandSuggestions" maxlength="50" placeholder="Örn. Nike" value="${escapeHtml(item.brand || "")}" />
    </label>
    <label>Cinsiyet
      <select class="item-gender">
        ${["", "Kadın", "Erkek", "Unisex", "Kız Çocuk", "Erkek Çocuk"].map((gender) =>
          `<option value="${gender}" ${item.gender === gender ? "selected" : ""}>${gender || "Seçiniz"}</option>`
        ).join("")}
      </select>
    </label>
    <label>Beden
      <select class="item-size">
        ${["", "XS", "S", "M", "L", "XL", "XXL", "XXXL", "1-2 Yaş", "2-3 Yaş", "3-4 Yaş", "4-5 Yaş", "5-6 Yaş", "Tek Beden"].map((size) =>
          `<option value="${size}" ${item.size === size ? "selected" : ""}>${size || "Seçiniz"}</option>`
        ).join("")}
      </select>
    </label>
    <label>Adet
      <input class="item-quantity" type="number" min="1" max="9999" value="${Number(item.quantity) || 1}" />
    </label>
    <div class="photo-picker">
      <span>Fotoğraf</span>
      <button type="button" class="photo-preview open-item-photo-source" aria-label="Ürün fotoğrafı seç">
        ${item.photo ? `<img src="${escapeHtml(item.photo)}" alt="Ürün fotoğrafı" />` : `<span class="photo-placeholder" aria-hidden="true">＋</span>`}
      </button>
      <input class="item-photo-file" type="file" accept="image/*" />
    </div>
    <div class="item-row-actions">
      ${isExisting ? `<button class="icon-button edit-item" type="button" aria-label="Ürünü düzelt" title="Ürünü düzelt">✎</button>` : ""}
      <button class="icon-button danger remove-item" type="button" aria-label="Ürünü kaldır" title="Ürünü kaldır">×</button>
    </div>
  `;
  if (item.photo) row.dataset.photo = item.photo;
  refs.itemRows.appendChild(row);
  const photoInput = row.querySelector(".item-photo-file");
  const editableFields = [...row.querySelectorAll("input, select")];

  if (isExisting) {
    editableFields.forEach((field) => {
      field.disabled = true;
    });
    row.classList.add("locked-item");

    row.querySelector(".edit-item").addEventListener("click", () => {
      const isLocked = row.classList.contains("locked-item");
      editableFields.forEach((field) => {
        field.disabled = isLocked ? false : true;
      });
      row.classList.toggle("locked-item", !isLocked);
      row.querySelector(".edit-item").classList.toggle("active", isLocked);
      if (isLocked) row.querySelector(".item-type").focus();
    });
  }

  photoInput.addEventListener("change", async () => {
    const file = photoInput.files[0];
    if (!file) return;
    try {
      const photo = await compressImage(file);
      row.dataset.photo = photo;
      row.querySelector(".photo-preview").innerHTML = `<img src="${escapeHtml(photo)}" alt="Seçilen ürün fotoğrafı" />`;
      showToast("Fotoğraf eklendi.");
    } catch {
      showToast("Fotoğraf eklenemedi.");
    }
  });
  row.querySelector(".remove-item").addEventListener("click", () => {
    row.remove();
  });
  row.querySelector(".item-type").focus();
}

function getNextCartonCode() {
  const usedNumbers = cartons
    .map((carton) => /^KOLI-(\d+)$/i.exec(String(carton.code).trim()))
    .filter(Boolean)
    .map((match) => Number(match[1]))
    .filter((number) => Number.isFinite(number));
  const nextNumber = usedNumbers.length ? Math.max(...usedNumbers) + 1 : 1;
  return `KOLI-${String(nextNumber).padStart(3, "0")}`;
}

function openCartonDialog(cartonId = null) {
  editingId = cartonId;
  refs.itemRows.innerHTML = "";
  const carton = cartons.find((entry) => entry.id === cartonId);
  refs.dialogTitle.textContent = carton ? "Koliyi Düzenle" : "Yeni Koli";
  $("#cartonCode").value = carton?.code || getNextCartonCode();
  $("#cartonLocation").value = carton?.location || "";
  $("#cartonPhotoFile").value = "";
  refs.cartonDialog.dataset.photo = carton?.photo || "";
  $("#cartonPhotoPreview").innerHTML = carton?.photo
    ? `<img src="${escapeHtml(carton.photo)}" alt="Koli fotoğrafı" />`
    : `<span class="photo-placeholder" aria-hidden="true">＋</span>`;

  if (carton?.items?.length) {
    carton.items.forEach(addItemRow);
  } else {
    addItemRow();
  }
  refs.cartonDialog.showModal();
  $("#cartonCode").select();
}

function openCartonDetailDialog(cartonId) {
  const carton = cartons.find((entry) => entry.id === cartonId);
  if (!carton) return;

  refs.cartonDetailDialog.dataset.cartonId = carton.id;
  $("#detailCartonCode").textContent = carton.code;
  $("#detailCartonLocation").textContent = carton.location || "Belirtilmedi";
  $("#detailCartonCount").textContent = `${getItemCount(carton)} adet`;
  $("#detailCartonPhoto").innerHTML = carton.photo
    ? `<button type="button" class="detail-photo-button" data-detail-photo="${escapeHtml(carton.id)}"><img src="${escapeHtml(carton.photo)}" alt="${escapeHtml(carton.code)} koli fotoğrafı" /></button>`
    : "";

  $("#detailProducts").innerHTML = carton.items.length
    ? carton.items.map((item) => `
      <article class="detail-product">
        ${item.photo ? `<img src="${escapeHtml(item.photo)}" alt="${escapeHtml(item.type || "Ürün")}" />` : `<div class="detail-product-placeholder" aria-hidden="true">D</div>`}
        <div class="detail-product-info">
          <strong>${escapeHtml(item.type || "Ürün tipi belirtilmedi")}</strong>
          <span>${escapeHtml(item.gender || "-")} · ${escapeHtml(item.brand || "-")} · ${escapeHtml(item.size || "-")} · ${escapeHtml(item.color || "-")} · ${Number(item.quantity) || 0} adet</span>
        </div>
      </article>
    `).join("")
    : `<div class="empty-state detail-empty">Bu kolide henüz ürün bulunmuyor.</div>`;

  refs.cartonDetailDialog.showModal();
}

function closeCartonsDialog() {
  refs.cartonDialog.close();
  editingId = null;
}

function submitCarton(event) {
  event.preventDefault();
  const wasEditing = Boolean(editingId);
  const code = $("#cartonCode").value.trim();
  if (!code) return;

  const duplicate = cartons.find((carton) => carton.code.toLocaleLowerCase("tr-TR") === code.toLocaleLowerCase("tr-TR") && carton.id !== editingId);
  if (duplicate) {
    showToast("Bu koli numarası zaten kullanılıyor.");
    $("#cartonCode").focus();
    return;
  }

  const items = [...refs.itemRows.querySelectorAll(".item-row")].map((row) => ({
    type: row.querySelector(".item-type").value.trim(),
    color: row.querySelector(".item-color").value.trim(),
    brand: row.querySelector(".item-brand").value.trim(),
    gender: row.querySelector(".item-gender").value,
    size: row.querySelector(".item-size").value,
    quantity: Math.max(1, Number(row.querySelector(".item-quantity").value) || 1),
    photo: row.dataset.photo || ""
  })).filter((item) => item.type || item.color || item.brand || item.gender || item.size || item.photo);

  rememberValues(items);

  if (editingId) {
    const index = cartons.findIndex((carton) => carton.id === editingId);
    cartons[index] = {
      ...cartons[index],
      code,
      location: $("#cartonLocation").value.trim(),
      photo: refs.cartonDialog.dataset.photo || "",
      items,
      updatedAt: Date.now()
    };
  } else {
    cartons.push({
      id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
      code,
      location: $("#cartonLocation").value.trim(),
      photo: refs.cartonDialog.dataset.photo || "",
      items,
      createdAt: Date.now(),
      updatedAt: Date.now()
    });
  }

  if (!saveCartons()) return;
  closeCartonsDialog();
  renderDashboard();
  renderCartons();
  switchView("cartons");
  showToast(wasEditing ? "Koli güncellendi." : "Koli kaydedildi.");
}

function deleteCarton(cartonId) {
  const carton = cartons.find((entry) => entry.id === cartonId);
  if (!carton) return;
  if (!confirm(`${carton.code} kolisini silmek istediğinize emin misiniz?`)) return;
  if (!confirm(`Son onay: ${carton.code} kolisi ve içindeki tüm ürünler kalıcı olarak silinecek. Devam edilsin mi?`)) return;
  cartons = cartons.filter((entry) => entry.id !== cartonId);
  saveCartons();
  renderDashboard();
  renderCartons();
  showToast("Koli silindi.");
}

document.querySelectorAll("[data-view]").forEach((button) => {
  button.addEventListener("click", () => switchView(button.dataset.view));
});

$("#newCartonTop").addEventListener("click", () => openCartonDialog());
$("#closeDialog").addEventListener("click", closeCartonsDialog);
$("#cancelDialog").addEventListener("click", closeCartonsDialog);
$("#addItem").addEventListener("click", () => addItemRow());
$("#cartonPhotoFile").addEventListener("change", async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const photo = await compressImage(file);
    refs.cartonDialog.dataset.photo = photo;
    $("#cartonPhotoPreview").innerHTML = `<img src="${escapeHtml(photo)}" alt="Koli fotoğrafı" />`;
    showToast("Koli fotoğrafı eklendi.");
  } catch {
    showToast("Koli fotoğrafı eklenemedi.");
  }
});
refs.cartonForm.addEventListener("submit", submitCarton);
refs.searchInput.addEventListener("input", renderCartons);
$("#clearFilters").addEventListener("click", () => {
  refs.searchInput.value = "";
  renderCartons();
  refs.searchInput.focus();
});

document.addEventListener("click", (event) => {
  const editButton = event.target.closest("[data-edit]");
  const deleteButton = event.target.closest("[data-delete]");
  const dashboardDeleteButton = event.target.closest("[data-dashboard-delete]");
  const openButton = event.target.closest("[data-open-carton]");
  const sellCheckbox = event.target.closest("[data-sell-carton]");
  const photoButton = event.target.closest("[data-photo-carton]");
  const cartonPhotoButton = event.target.closest("[data-carton-photo]");
  const restoreButton = event.target.closest("[data-restore-sale]");
  const detailPhotoButton = event.target.closest("[data-detail-photo]");
  const photoSourceButton = event.target.closest("[data-open-photo-source], .open-item-photo-source");
  if (editButton) openCartonDialog(editButton.dataset.edit);
  if (deleteButton) deleteCarton(deleteButton.dataset.delete);
  if (dashboardDeleteButton) deleteCarton(dashboardDeleteButton.dataset.dashboardDelete);
  if (openButton) {
    openCartonDetailDialog(openButton.dataset.openCarton);
  }
  if (photoButton) {
    openPhotoDialog(photoButton.dataset.photoCarton, photoButton.dataset.photoIndex);
  }
  if (cartonPhotoButton) {
    openCartonPhotoDialog(cartonPhotoButton.dataset.cartonPhoto);
  }
  if (restoreButton) {
    restoreSale(restoreButton.dataset.restoreSale);
  }
  if (detailPhotoButton) {
    openCartonPhotoDialog(detailPhotoButton.dataset.detailPhoto);
  }
  if (photoSourceButton) {
    if (photoSourceButton.dataset.openPhotoSource === "carton") {
      pendingPhotoInput = $("#cartonPhotoFile");
    } else {
      pendingPhotoInput = photoSourceButton.closest(".photo-picker")?.querySelector(".item-photo-file");
    }
    if (pendingPhotoInput) refs.photoSourceDialog.showModal();
  }
  if (sellCheckbox && sellCheckbox.checked) {
    markSold(sellCheckbox.dataset.sellCarton, Number(sellCheckbox.dataset.sellIndex), sellCheckbox);
  }
});

refs.soldSearchInput.addEventListener("input", renderSold);
$("#clearSoldFilters").addEventListener("click", () => {
  refs.soldSearchInput.value = "";
  renderSold();
  refs.soldSearchInput.focus();
});

$("#menuButton").addEventListener("click", () => $(".sidebar").classList.toggle("open"));
const sidebar = $(".sidebar");
let sidebarTouchStartX = null;

sidebar.addEventListener("touchstart", (event) => {
  sidebarTouchStartX = event.changedTouches[0]?.clientX ?? null;
}, { passive: true });

sidebar.addEventListener("touchend", (event) => {
  if (sidebarTouchStartX === null) return;
  const endX = event.changedTouches[0]?.clientX ?? sidebarTouchStartX;
  if (endX - sidebarTouchStartX < -45) {
    sidebar.classList.remove("open");
  }
  sidebarTouchStartX = null;
}, { passive: true });

document.addEventListener("pointerdown", (event) => {
  if (!sidebar.classList.contains("open")) return;
  if (sidebar.contains(event.target) || event.target.closest("#menuButton")) return;
  sidebar.classList.remove("open");
});
$("#openBackup").addEventListener("click", () => refs.backupDialog.showModal());
$("#closeBackup").addEventListener("click", () => refs.backupDialog.close());
$("#closePhotoDialog").addEventListener("click", () => refs.photoDialog.close());
$("#closePhotoSource").addEventListener("click", () => refs.photoSourceDialog.close());
$("#chooseCamera").addEventListener("click", () => {
  if (!pendingPhotoInput) return;
  pendingPhotoInput.setAttribute("capture", "environment");
  pendingPhotoInput.click();
  refs.photoSourceDialog.close();
});
$("#chooseGallery").addEventListener("click", () => {
  if (!pendingPhotoInput) return;
  pendingPhotoInput.removeAttribute("capture");
  pendingPhotoInput.click();
  refs.photoSourceDialog.close();
});
$("#closeCartonDetail").addEventListener("click", () => refs.cartonDetailDialog.close());
$("#editCartonDetail").addEventListener("click", () => {
  const cartonId = refs.cartonDetailDialog.dataset.cartonId;
  refs.cartonDetailDialog.close();
  openCartonDialog(cartonId);
});

$("#exportData").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify({ version: 1, exportedAt: Date.now(), cartons, sales }, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `dolap-stok-yedek-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(url);
  showToast("Yedek dosyası indirildi.");
});

$("#importFile").addEventListener("change", async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    if (!Array.isArray(parsed.cartons)) throw new Error("Geçersiz yedek");
    if (!confirm("Mevcut verilerin üzerine yedek yükleniyor. Devam edilsin mi?")) return;
    cartons = parsed.cartons;
    sales = Array.isArray(parsed.sales) ? parsed.sales : [];
    saveCartons();
    localStorage.setItem(SOLD_STORAGE_KEY, JSON.stringify(sales));
    renderDashboard();
    renderCartons();
    renderSold();
    refs.backupDialog.close();
    showToast("Yedek başarıyla yüklendi.");
  } catch {
    showToast("Yedek dosyası okunamadı.");
  } finally {
    event.target.value = "";
  }
});

rememberValues(cartons.flatMap((carton) => carton.items || []));
renderDashboard();
renderCartons();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}
