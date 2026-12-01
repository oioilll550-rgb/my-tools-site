document.addEventListener("DOMContentLoaded", async () => {
  const list = document.getElementById("publicRestaurantList");
  const search = document.getElementById("publicRestaurantSearch");
  const category = document.getElementById("publicRestaurantCategory");
  const confidence = document.getElementById("publicRestaurantConfidence");
  const sort = document.getElementById("publicRestaurantSort");
  const more = document.getElementById("publicRestaurantMore");
  const count = document.getElementById("publicRestaurantCount");
  const status = document.getElementById("publicRestaurantStatus");
  if (!list || !search || !category || !confidence || !sort || !more) return;

  const PAGE = 50;
  const jsonUrl = list.dataset.dataUrl;
  let all = [];
  let filtered = [];
  let shown = 0;
  let debounceTimer = 0;
  const initialParams = new URLSearchParams(location.search);
  const uncategorizedOnly = initialParams.get("uncategorized") === "1";

  if (initialParams.get("q")) search.value = initialParams.get("q");
  if (initialParams.get("category") && category.querySelector(`option[value="${CSS.escape(initialParams.get("category"))}"]`)) {
    category.value = initialParams.get("category");
  }
  if (initialParams.get("confidence") && confidence.querySelector(`option[value="${CSS.escape(initialParams.get("confidence"))}"]`)) {
    confidence.value = initialParams.get("confidence");
  }
  if (initialParams.get("sort") && sort.querySelector(`option[value="${CSS.escape(initialParams.get("sort"))}"]`)) {
    sort.value = initialParams.get("sort");
  }

  const normalize = (value) =>
    String(value || "").toLowerCase().replace(/[\s　・･,，.。()（）]/g, "");

  const mapUrl = (r) =>
    "https://www.google.com/maps/search/?api=1&query=" +
    encodeURIComponent(r.name + " " + r.address);

  function labelForConfidence(value) {
    if (value === "official") return "公式";
    if (value === "confirmed") return "確認済み";
    if (value === "high") return "自動判定・高";
    return "自動判定";
  }

  function createCard(r) {
    const article = document.createElement("article");
    article.className = "facility-card restaurant-facility-card";

    const heading = document.createElement("h2");
    heading.textContent = r.name;

    const badge = document.createElement("span");
    badge.className = "restaurant-confidence is-" + (r.confidence || "medium");
    badge.textContent = labelForConfidence(r.confidence);
    heading.appendChild(document.createTextNode(" "));
    heading.appendChild(badge);

    const dl = document.createElement("dl");
    const dtAddr = document.createElement("dt");
    dtAddr.textContent = "住所";
    const ddAddr = document.createElement("dd");
    const a = document.createElement("a");
    a.className = "map-address-link";
    a.href = mapUrl(r);
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.textContent = r.address;
    ddAddr.appendChild(a);
    dl.append(dtAddr, ddAddr);

    if (r.permitDate) {
      const dtPermit = document.createElement("dt");
      dtPermit.textContent = "許可・届出";
      const ddPermit = document.createElement("dd");
      ddPermit.textContent = r.permitDate;
      dl.append(dtPermit, ddPermit);
    }

    if (r.openingDate) {
      const dtOpening = document.createElement("dt");
      dtOpening.textContent = "開店日";
      const ddOpening = document.createElement("dd");
      ddOpening.textContent = r.openingDate;
      dl.append(dtOpening, ddOpening);
    }

    if ((r.tags || []).length) {
      const dtTags = document.createElement("dt");
      dtTags.textContent = "分類";
      const ddTags = document.createElement("dd");
      ddTags.textContent = r.tags.join(" / ");
      dl.append(dtTags, ddTags);
    }

    article.append(heading, dl);
    list.appendChild(article);
  }

  function applyJsonFilters() {
    const q = normalize(search.value);
    const cat = category.value;
    const conf = confidence.value;
    filtered = all.filter((r) => {
      if (q && !normalize(r.name + " " + r.address).includes(q)) return false;
      if (cat && !(r.tags || []).includes(cat)) return false;
      if (conf && r.confidence !== conf) return false;
      if (uncategorizedOnly && (r.tags || []).length) return false;
      return true;
    });

    const byName = (a, b) => String(a.name || "").localeCompare(String(b.name || ""), "ja");
    const byDate = (a, b) => {
      const ad = String(a.permitDate || "");
      const bd = String(b.permitDate || "");
      if (!ad && !bd) return byName(a, b);
      if (!ad) return 1;
      if (!bd) return -1;
      return ad.localeCompare(bd) || byName(a, b);
    };

    if (sort.value === "permit_date_asc") filtered.sort(byDate);
    else if (sort.value === "name_asc") filtered.sort(byName);
    else if (sort.value === "name_desc") filtered.sort((a, b) => -byName(a, b));
    else filtered.sort((a, b) => {
      if (!a.permitDate || !b.permitDate) return byDate(a, b);
      return String(b.permitDate).localeCompare(String(a.permitDate)) || byName(a, b);
    });

    list.innerHTML = "";
    shown = 0;
    renderJsonMore();
  }

  function renderJsonMore() {
    const next = filtered.slice(shown, shown + PAGE);
    next.forEach(createCard);
    shown += next.length;
    more.hidden = shown >= filtered.length;
    if (status) {
      status.textContent =
        filtered.length.toLocaleString("ja-JP") + "件中 " +
        shown.toLocaleString("ja-JP") + "件表示";
    }
    if (!filtered.length) {
      list.innerHTML = '<p class="notice">条件に一致する店舗がありません。</p>';
    }
  }

  async function loadJson() {
    const res = await fetch(jsonUrl, {cache: "no-store"});
    if (!res.ok) throw new Error("data request failed");
    const data = await res.json();
    all = Array.isArray(data.restaurants) ? data.restaurants : [];
    if (count) count.textContent = (data.count || all.length).toLocaleString("ja-JP") + "件";
    applyJsonFilters();
  }

  function refresh() { applyJsonFilters(); }

  try {
    await loadJson();
  } catch (_) {
    list.innerHTML = '<p class="notice">店舗データを取得できませんでした。時間をおいて再度ご確認ください。</p>';
    more.hidden = true;
  }

  search.addEventListener("input", () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(refresh, 300);
  });
  category.addEventListener("change", refresh);
  confidence.addEventListener("change", refresh);
  sort.addEventListener("change", refresh);
  more.addEventListener("click", () => {
    renderJsonMore();
  });
});
