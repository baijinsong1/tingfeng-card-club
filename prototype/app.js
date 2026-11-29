const views = [...document.querySelectorAll("[data-view]")];
const screenButtons = [...document.querySelectorAll("[data-screen]")];
const screenNavItems = [...document.querySelectorAll(".screen-nav-item")];
const tabItems = [...document.querySelectorAll(".tab-item")];
const toast = document.querySelector("#toast");
const assignSheet = document.querySelector("#assign-sheet");
const phoneScreen = document.querySelector(".phone-screen");
const params = new URLSearchParams(window.location.search);

const validScreens = new Set(views.map((view) => view.dataset.view));
const requestedScreen = params.get("screen") || window.location.hash.replace("#", "");
let activeScreen = validScreens.has(requestedScreen) ? requestedScreen : "home";
let toastTimer;
let selectedRoom = "2";
let detailMode = "join";

if (params.get("embed") === "1") {
  document.body.classList.add("embed");
}

function viewFor(name) {
  return document.querySelector(`[data-view="${name}"]`);
}

function parentTab(name) {
  if (name === "home") return "home";
  if (["teams", "create", "detail"].includes(name)) return "teams";
  if (["reservation", "admin"].includes(name)) return "reservation";
  return "";
}

function updateChrome(name) {
  screenNavItems.forEach((item) => {
    item.classList.toggle("is-active", item.dataset.screen === name);
  });

  const currentTab = parentTab(name);
  tabItems.forEach((item) => {
    item.classList.toggle("is-active", item.dataset.screen === currentTab);
  });

  const nav = { home: "首页包厢实况", teams: "组队预约列表", create: "创建牌局", detail: "招募详情", reservation: "已成团预约", admin: "管理后台" };
  const stageCaption = document.querySelector(".stage-caption p");
  if (stageCaption) {
    stageCaption.textContent = `${nav[name] || "原型页面"}：关键区域均可点击体验。`;
  }

  phoneScreen.classList.toggle("admin-mode", name === "admin");
}

function showScreen(name, options = {}) {
  if (!validScreens.has(name)) name = "home";
  activeScreen = name;

  views.forEach((view) => {
    const isActive = view.dataset.view === name;
    view.classList.toggle("is-active", isActive);
    view.setAttribute("aria-hidden", String(!isActive));
    if (isActive) view.scrollTop = 0;
  });

  updateChrome(name);

  if (options.updateHistory !== false && !document.body.classList.contains("embed")) {
    history.replaceState(null, "", `#${name}`);
  }
}

function showToast(message) {
  window.clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.add("is-visible");
  toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 2200);
}

function paintSeat(seat, content) {
  seat.classList.toggle("is-empty", Boolean(content.empty));
  seat.innerHTML = content.empty
    ? `<span class="empty-seat-mark">${content.mark || "＋"}</span><b>${content.label}</b><small>${content.note}</small>`
    : `<span class="avatar ${content.avatarClass}">${content.mark}</span><b>${content.label}</b><small>${content.note}</small>`;
}

function resetDetailMode() {
  detailMode = "join";
  const screen = viewFor("detail");
  screen.querySelector(".subpage-header h2").textContent = "牌局详情";
  screen.querySelector("#detail-seat-count").textContent = "3";
  screen.querySelector("#join-seat-copy").textContent = "当前 3 / 4";
  screen.querySelector(".primary-button[data-action]").dataset.action = "join-team";
  screen.querySelector(".primary-button span").textContent = "加入这个牌局";
  const members = [
    { label: "山岚", mark: "岚", avatarClass: "avatar-one", note: "队长" },
    { label: "木野", mark: "野", avatarClass: "avatar-two", note: "已加入" },
    { label: "阿青", mark: "青", avatarClass: "avatar-three", note: "已加入" },
    { empty: true, label: "等待牌友", mark: "＋", note: "还差 1 人" },
  ];
  screen.querySelectorAll(".member-seat").forEach((seat, index) => {
    seat.style.display = "";
    paintSeat(seat, members[index]);
  });
}

function setCreatedDetail() {
  detailMode = "created";
  const screen = viewFor("detail");
  screen.querySelector(".subpage-header h2").textContent = "我的牌局";
  screen.querySelector("#detail-seat-count").textContent = "1";
  screen.querySelector("#join-seat-copy").textContent = "等待牌友加入";

  const seats = [...screen.querySelectorAll(".member-seat")];
  const createdSeats = [
    { label: "我", mark: "你", avatarClass: "avatar-one", note: "队长" },
    { empty: true, label: "等待牌友", mark: "＋", note: "还差 3 人" },
    { empty: true, label: "空闲席位", mark: "＋", note: "待加入" },
  ];
  seats.forEach((seat, index) => {
    seat.style.display = index < 3 ? "" : "none";
    if (index < 3) paintSeat(seat, createdSeats[index]);
  });

  const cta = screen.querySelector(".primary-button[data-action]");
  cta.querySelector("span").textContent = "邀请好友加入";
}

screenButtons.forEach((button) => {
  button.addEventListener("click", (event) => {
    const target = button.dataset.screen;
    if (!validScreens.has(target)) return;
    event.preventDefault();
    if (target === "detail" && event.currentTarget.matches(".team-row")) {
      resetDetailMode();
    }
    showScreen(target);
  });
});

document.querySelector("#reset-prototype").addEventListener("click", () => {
  resetDetailMode();
  selectedRoom = "2";
  const time = document.querySelector(".time-option.is-selected");
  if (time) {
    document.querySelectorAll(".time-option").forEach((item) => {
      const disabled = item.classList.contains("is-disabled");
      item.classList.toggle("is-selected", item.textContent.trim() === "20:00");
      item.setAttribute("aria-checked", String(item.textContent.trim() === "20:00" && !disabled));
    });
  }
  document.querySelectorAll(".date-chip").forEach((chip, index) => {
    chip.classList.toggle("is-active", index === 0);
    if (chip.hasAttribute("role")) chip.setAttribute("aria-selected", String(index === 0));
  });
  document.querySelectorAll(".compact-date").forEach((chip, index) => {
    chip.classList.toggle("is-active", index === 0);
  });
  showScreen("home");
  showToast("演示状态已重置");
});

document.querySelectorAll(".date-chip[role='tab']").forEach((chip) => {
  chip.addEventListener("click", () => {
    document.querySelectorAll(".date-chip[role='tab']").forEach((item) => {
      const isActive = item === chip;
      item.classList.toggle("is-active", isActive);
      item.setAttribute("aria-selected", String(isActive));
    });
  });
});

document.querySelectorAll(".compact-date").forEach((chip) => {
  chip.addEventListener("click", () => {
    document.querySelectorAll(".compact-date").forEach((item) => item.classList.toggle("is-active", item === chip));
  });
});

document.querySelectorAll(".time-option:not(.is-disabled)").forEach((time) => {
  time.addEventListener("click", () => {
    document.querySelectorAll(".time-option").forEach((item) => {
      const isActive = item === time;
      item.classList.toggle("is-selected", isActive);
      if (item.hasAttribute("role")) item.setAttribute("aria-checked", String(isActive));
    });
    const summaryTime = document.querySelector(".selected-summary strong");
    if (summaryTime) summaryTime.textContent = time.textContent.trim();
  });
});

document.querySelectorAll(".room-card").forEach((room) => {
  room.addEventListener("click", () => {
    const number = room.dataset.room;
    const available = room.classList.contains("is-open");
    showToast(
      available
        ? `${number}号包厢当前未开台；组队预约不指定房间，到店后由管理员协调。`
        : `${number}号包厢正在使用，请选择其他房间或发起组队预约。`,
    );
  });
});

document.querySelectorAll(".admin-room").forEach((room) => {
  room.addEventListener("click", () => {
    const number = room.dataset.room;
    const available = room.classList.contains("is-free");
    showToast(available ? `已选中 ${number} 号包厢，等待确认开台。` : `${number} 号包厢正在使用。`);
  });
});

document.querySelectorAll("[data-action='refresh']").forEach((button) => {
  button.addEventListener("click", () => {
    const currentTime = new Intl.DateTimeFormat("zh-CN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date());
    showToast(`已同步现场状态 · ${currentTime}`);
  });
});

document.querySelectorAll("[data-action='share']").forEach((button) => {
  button.addEventListener("click", async () => {
    const shareText = "来听风牌社组一局！20:00 开局，还差一位牌友。";
    try {
      await navigator.clipboard.writeText(shareText);
      showToast("邀请文案已复制，可粘贴到微信");
    } catch {
      showToast("邀请图片已生成，可分享到微信");
    }
  });
});

document.querySelector("[data-action='create-team']").addEventListener("click", () => {
  const selectedTime = document.querySelector(".time-option.is-selected")?.textContent.trim() || "20:00";
  setCreatedDetail();
  showScreen("detail");
  showToast(`已发起 ${selectedTime} 的牌局，接下来邀请牌友`);
});

document.querySelector("[data-action='join-team']").addEventListener("click", () => {
  if (detailMode === "created") {
    showToast("邀请文案已复制，可粘贴到微信");
    return;
  }
  resetDetailMode();
  document.querySelector("#detail-seat-count").textContent = "4";
  const emptySeat = document.querySelector("#empty-seat");
  emptySeat.classList.remove("is-empty");
  emptySeat.querySelector(".empty-seat-mark").textContent = "你";
  emptySeat.querySelector(".empty-seat-mark").classList.add("avatar");
  emptySeat.querySelector(".empty-seat-mark").classList.add("avatar-three");
  emptySeat.querySelector("b").textContent = "我";
  emptySeat.querySelector("small").textContent = "已加入";
  showToast("四位到齐，预约已成团");
  window.setTimeout(() => showScreen("reservation"), 520);
});

document.querySelector("[data-action='copy-code']").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText("6837");
    showToast("预约码 6837 已复制");
  } catch {
    showToast("预约码：6837");
  }
});

function closeAssignSheet() {
  assignSheet.classList.remove("is-open");
  assignSheet.setAttribute("aria-hidden", "true");
}

document.querySelector("[data-action='open-assign']").addEventListener("click", () => {
  assignSheet.classList.add("is-open");
  assignSheet.setAttribute("aria-hidden", "false");
});

document.querySelector("[data-action='close-assign']").addEventListener("click", closeAssignSheet);

document.querySelectorAll(".room-choice").forEach((choice) => {
  choice.addEventListener("click", () => {
    selectedRoom = choice.dataset.roomChoice;
    document.querySelectorAll(".room-choice").forEach((item) => {
      item.classList.toggle("is-selected", item === choice);
    });
    const label = ` ${selectedRoom}号包厢`;
    document.querySelector("[data-action='confirm-assign'] small").textContent = label;
  });
});

document.querySelector("[data-action='confirm-assign']").addEventListener("click", () => {
  const room = document.querySelector(`.admin-room[data-room='${selectedRoom}']`);
  const adminOpenCount = document.querySelector("#admin-open-count");
  if (room && room.classList.contains("is-free")) {
    room.classList.remove("is-free");
    room.classList.add("is-busy");
    room.querySelector("span").textContent = "已开台";
    room.querySelector("small").textContent = "刚刚开台";
    adminOpenCount.textContent = String(Math.max(0, Number(adminOpenCount.textContent) - 1));
  }
  const booking = document.querySelector(".admin-booking.is-now");
  booking.querySelector(".booking-body p").textContent = `${selectedRoom} 号包厢 · 已开台 20:18`;
  const assignButton = booking.querySelector(".assign-button");
  assignButton.textContent = "已开台";
  assignButton.disabled = true;
  closeAssignSheet();
  showToast(`${selectedRoom} 号包厢已开台，预约码 6837 核验完成`);
});

document.querySelector("[data-action='search-booking']").addEventListener("click", () => {
  showToast("输入预约码或手机号后四位即可核验");
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeAssignSheet();
});

window.addEventListener("hashchange", () => {
  const next = window.location.hash.replace("#", "");
  if (validScreens.has(next) && next !== activeScreen) showScreen(next, { updateHistory: false });
});

showScreen(activeScreen, { updateHistory: false });
window.__prototypeReady = true;
