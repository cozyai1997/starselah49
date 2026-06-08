const menuButton = document.querySelector("[data-menu-button]");
const mobileNav = document.querySelector("[data-mobile-nav]");
const reservationModal = document.querySelector("[data-reservation-modal]");
const reservationForm = document.querySelector("[data-reservation-form]");
const reservationStatus = document.querySelector("[data-reservation-status]");
const openReservationButtons = document.querySelectorAll("[data-open-reservation]");
const closeReservationButtons = document.querySelectorAll("[data-close-reservation]");
const adminPanel = document.querySelector("[data-admin-panel]");
const adminTable = document.querySelector("[data-admin-table]");
const selectAll = document.querySelector("[data-select-all]");
const totalStat = document.querySelector("[data-stat-total]");
const todayStat = document.querySelector("[data-stat-today]");
const typeStat = document.querySelector("[data-stat-type]");
const exportButton = document.querySelector("[data-export-csv]");
const deleteSelectedButton = document.querySelector("[data-delete-selected]");
const deleteAllButton = document.querySelector("[data-delete-all]");
const floatingMenu = document.querySelector("[data-floating-menu]");

const RESERVATIONS_API = "/api/reservations";
const ADMIN_PIN_KEY = "starselah49_admin_pin";
const DUPLICATE_RESERVATION_MESSAGE = "이미 방문예약 접수된 고객입니다.";
let memoryLeads = [];
let floatingMenuTimer;
let lastFloatingScrollY = window.scrollY;

menuButton?.addEventListener("click", () => {
  const isOpen = mobileNav?.classList.toggle("is-open");
  document.body.classList.toggle("menu-open", Boolean(isOpen));
  menuButton.setAttribute("aria-label", isOpen ? "메뉴 닫기" : "메뉴 열기");
});

mobileNav?.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    mobileNav.classList.remove("is-open");
    document.body.classList.remove("menu-open");
    menuButton?.setAttribute("aria-label", "메뉴 열기");
  });
});

const normalizePhone = (phone) => String(phone || "").replace(/\D/g, "");

const formatPhone = (phone) => {
  const digits = normalizePhone(phone);
  if (digits.length === 11) {
    return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`;
  }
  return phone || "-";
};

const formatDate = (value) => {
  if (!value) return "-";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("ko-KR");
};

const getSmsLabel = (status) =>
  ({
    not_configured: "문자 미설정",
    pending: "문자 대기",
    sent: "문자 발송",
    failed: "문자 실패",
    skipped: "문자 생략",
  }[status] || "문자 생략");

const setFormStatus = (message, isError = false) => {
  if (!reservationStatus) return;
  reservationStatus.textContent = message;
  reservationStatus.classList.toggle("is-error", isError);
};

const loadLeads = () => memoryLeads;

const mapReservation = (reservation) => ({
  id: reservation.id,
  name: reservation.name,
  phone: reservation.phone || reservation.normalized_phone,
  type: reservation.interest_type,
  visitDate: reservation.visit_date,
  visitTime: reservation.visit_time,
  createdAt: reservation.created_at,
  source: reservation.source,
  status: reservation.status || "접수",
  smsStatus: reservation.sms_status || "skipped",
  smsSentAt: reservation.sms_sent_at || null,
  smsError: reservation.sms_error || null,
  smsMessageId: reservation.sms_message_id || null,
});

const getStoredAdminPin = () => {
  try {
    return sessionStorage.getItem(ADMIN_PIN_KEY) || "";
  } catch {
    return "";
  }
};

const storeAdminPin = (pin) => {
  try {
    sessionStorage.setItem(ADMIN_PIN_KEY, pin);
  } catch {
    // Session storage can be blocked in some embedded previews.
  }
};

const clearAdminPin = () => {
  try {
    sessionStorage.removeItem(ADMIN_PIN_KEY);
  } catch {
    // Nothing to clear when storage is unavailable.
  }
};

const requestAdminPin = () => {
  const storedPin = getStoredAdminPin();
  if (storedPin) return storedPin;

  const pin = window.prompt("관리자 PIN을 입력하세요.");
  if (!pin) {
    throw new Error("관리자 PIN이 필요합니다.");
  }
  storeAdminPin(pin.trim());
  return pin.trim();
};

const requestReservations = async (method, body, pin) => {
  const headers = {
    "Content-Type": "application/json",
  };

  if (pin) {
    headers["X-Admin-Pin"] = pin;
  }

  let response;
  try {
    response = await fetch(RESERVATIONS_API, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (error) {
    throw Object.assign(new Error("예약 서버에 연결할 수 없습니다. Vercel 배포 환경에서 다시 확인해주세요."), {
      cause: error,
    });
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw Object.assign(new Error(data.message || "요청 처리 중 오류가 발생했습니다."), {
      status: response.status,
      data,
    });
  }

  return data;
};

const fetchLeads = async () => {
  const pin = requestAdminPin();
  const data = await requestReservations("GET", null, pin);
  memoryLeads = Array.isArray(data.reservations) ? data.reservations.map(mapReservation) : [];
  return memoryLeads;
};

const deleteLeads = async (payload) => {
  const pin = requestAdminPin();
  const data = await requestReservations("DELETE", payload, pin);
  memoryLeads = Array.isArray(data.reservations) ? data.reservations.map(mapReservation) : memoryLeads;
  return data;
};

const openReservation = (event) => {
  event?.preventDefault();
  hideFloatingMenu();
  reservationModal?.setAttribute("aria-hidden", "false");
  document.body.classList.add("modal-open");
  setFormStatus("");
  reservationForm?.querySelector("input[name='name']")?.focus();
};

const closeReservation = () => {
  reservationModal?.setAttribute("aria-hidden", "true");
  document.body.classList.remove("modal-open");
};

openReservationButtons.forEach((button) => {
  button.addEventListener("click", openReservation);
});

closeReservationButtons.forEach((button) => {
  button.addEventListener("click", closeReservation);
});

const hideFloatingMenu = () => {
  if (!floatingMenu) return;
  floatingMenu.classList.remove("is-visible");
  floatingMenu.setAttribute("aria-hidden", "true");
};

const showFloatingMenu = () => {
  if (!floatingMenu || document.body.classList.contains("modal-open")) return;

  window.clearTimeout(floatingMenuTimer);
  if (window.scrollY > 120) {
    floatingMenu.classList.add("is-visible");
    floatingMenu.setAttribute("aria-hidden", "false");
    floatingMenuTimer = window.setTimeout(hideFloatingMenu, 1600);
  } else {
    hideFloatingMenu();
  }
};

window.addEventListener("scroll", showFloatingMenu, { passive: true });
window.addEventListener("wheel", showFloatingMenu, { passive: true });
window.addEventListener("touchmove", showFloatingMenu, { passive: true });
hideFloatingMenu();

const trackFloatingScroll = () => {
  if (window.scrollY !== lastFloatingScrollY) {
    lastFloatingScrollY = window.scrollY;
    showFloatingMenu();
  }
  const scheduleNextFrame = window.requestAnimationFrame || ((callback) => window.setTimeout(callback, 100));
  scheduleNextFrame(trackFloatingScroll);
};

(window.requestAnimationFrame || ((callback) => window.setTimeout(callback, 100)))(trackFloatingScroll);

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && reservationModal?.getAttribute("aria-hidden") === "false") {
    closeReservation();
  }
});

const getTopType = (leads) => {
  const counts = leads.reduce((acc, lead) => {
    if (!lead.type) return acc;
    acc[lead.type] = (acc[lead.type] || 0) + 1;
    return acc;
  }, {});
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  return top ? top[0] : "-";
};

const escapeHtml = (value) =>
  String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");

const updateAdminStats = (leads) => {
  const today = new Date().toISOString().slice(0, 10);

  if (totalStat) totalStat.textContent = String(leads.length);
  if (todayStat) {
    todayStat.textContent = String(leads.filter((lead) => lead.createdAt?.startsWith(today)).length);
  }
  if (typeStat) typeStat.textContent = getTopType(leads);
};

async function renderAdmin({ refresh = false } = {}) {
  if (!adminTable) return;

  if (refresh || document.body.classList.contains("admin-mode")) {
    adminTable.innerHTML = `<tr><td colspan="7">예약 목록을 불러오는 중입니다.</td></tr>`;
    try {
      await fetchLeads();
    } catch (error) {
      if (error.status === 401) clearAdminPin();
      updateAdminStats([]);
      adminTable.innerHTML = `<tr><td colspan="7">${escapeHtml(error.message)}</td></tr>`;
      if (selectAll) selectAll.checked = false;
      return;
    }
  }

  const leads = loadLeads();
  updateAdminStats(leads);

  if (!leads.length) {
    adminTable.innerHTML = `<tr><td colspan="7">아직 접수된 예약이 없습니다.</td></tr>`;
    if (selectAll) selectAll.checked = false;
    return;
  }

  adminTable.innerHTML = leads
    .map(
      (lead) => `
        <tr>
          <td><input type="checkbox" value="${escapeHtml(lead.id)}" data-lead-check aria-label="${escapeHtml(lead.name)} 선택" /></td>
          <td>${formatDate(lead.createdAt)}</td>
          <td>${escapeHtml(lead.name)}</td>
          <td>${escapeHtml(formatPhone(lead.phone))}</td>
          <td>${escapeHtml(lead.type || "-")}</td>
          <td>${escapeHtml(`${lead.visitDate || "-"} ${lead.visitTime || ""}`.trim())}</td>
          <td>
            <span class="lead-status">${escapeHtml(lead.status || "접수")}</span>
            <small class="lead-sms">${escapeHtml(getSmsLabel(lead.smsStatus))}</small>
          </td>
        </tr>
      `
    )
    .join("");

  if (selectAll) selectAll.checked = false;
}

reservationForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const formData = new FormData(reservationForm);
  const phone = normalizePhone(formData.get("phone"));
  const submitButton = reservationForm.querySelector(".form-submit");
  const originalText = submitButton?.textContent || "예약 접수하기";

  if (phone.length < 9) {
    setFormStatus("연락처를 다시 확인해주세요.", true);
    return;
  }

  submitButton?.setAttribute("disabled", "true");
  if (submitButton) submitButton.textContent = "접수 중...";

  try {
    const data = await requestReservations("POST", {
      name: String(formData.get("name") || "").trim(),
      phone,
      type: String(formData.get("type") || "").trim(),
      visitDate: String(formData.get("visitDate") || "").trim(),
      visitTime: String(formData.get("visitTime") || "").trim(),
      privacy: Boolean(formData.get("privacy")),
      source: "landing-page",
    });

    if (data.reservation) {
      memoryLeads = [mapReservation(data.reservation), ...memoryLeads.filter((lead) => lead.id !== data.reservation.id)];
    }

    setFormStatus("예약이 접수되었습니다. 담당자가 순차적으로 연락드리겠습니다.");
    reservationForm.reset();

    if (document.body.classList.contains("admin-mode")) {
      await renderAdmin({ refresh: true });
    }

    window.setTimeout(() => {
      closeReservation();
      submitButton?.removeAttribute("disabled");
      if (submitButton) submitButton.textContent = originalText;
    }, 1100);
  } catch (error) {
    const message = error.status === 409 ? DUPLICATE_RESERVATION_MESSAGE : error.message || "예약 접수 중 오류가 발생했습니다.";
    setFormStatus(message, true);
    submitButton?.removeAttribute("disabled");
    if (submitButton) submitButton.textContent = originalText;
  }
});

const syncAdminMode = () => {
  const isAdmin = window.location.hash === "#admin";
  document.body.classList.toggle("admin-mode", isAdmin);
  if (adminPanel) adminPanel.hidden = !isAdmin;
  if (isAdmin) void renderAdmin({ refresh: true });
};

window.addEventListener("hashchange", syncAdminMode);
syncAdminMode();

selectAll?.addEventListener("change", () => {
  document.querySelectorAll("[data-lead-check]").forEach((checkbox) => {
    checkbox.checked = selectAll.checked;
  });
});

const escapeCsv = (value) => `"${String(value ?? "").replaceAll('"', '""')}"`;

const ensureAdminLeads = async () => {
  if (!memoryLeads.length && document.body.classList.contains("admin-mode")) {
    await fetchLeads();
  }
  return loadLeads();
};

exportButton?.addEventListener("click", async () => {
  try {
    const leads = await ensureAdminLeads();
    const header = ["접수일", "이름", "연락처", "관심타입", "방문일", "방문시간", "상태", "문자상태", "유입"];
    const rows = leads.map((lead) => [
      lead.createdAt,
      lead.name,
      formatPhone(lead.phone),
      lead.type,
      lead.visitDate,
      lead.visitTime,
      lead.status,
      getSmsLabel(lead.smsStatus),
      lead.source,
    ]);
    const csv = [header, ...rows].map((row) => row.map(escapeCsv).join(",")).join("\r\n");
    const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `starselah49-reservations-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  } catch (error) {
    alert(error.message);
  }
});

deleteSelectedButton?.addEventListener("click", async () => {
  const selected = [...document.querySelectorAll("[data-lead-check]:checked")].map((checkbox) => checkbox.value);
  if (!selected.length) return;
  if (!confirm("선택한 예약을 삭제할까요?")) return;

  try {
    await deleteLeads({ ids: selected });
    await renderAdmin({ refresh: true });
  } catch (error) {
    if (error.status === 401) clearAdminPin();
    alert(error.message);
  }
});

deleteAllButton?.addEventListener("click", async () => {
  const leads = loadLeads();
  if (!leads.length) return;
  if (!confirm("전체 예약을 삭제할까요?")) return;

  try {
    await deleteLeads({ all: true });
    await renderAdmin({ refresh: true });
  } catch (error) {
    if (error.status === 401) clearAdminPin();
    alert(error.message);
  }
});
