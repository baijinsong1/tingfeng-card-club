const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const storage = new Map();
const calls = {
  toasts: [],
  navigations: []
};

global.wx = {
  getStorageSync(key) {
    return storage.get(key);
  },
  setStorageSync(key, value) {
    storage.set(key, JSON.parse(JSON.stringify(value)));
  },
  getWindowInfo() {
    return { statusBarHeight: 24, windowWidth: 390 };
  },
  setNavigationBarColor() {},
  showToast(options) {
    calls.toasts.push(options);
  },
  showModal(options) {
    if (options && options.success) options.success({ confirm: true, cancel: false });
  },
  switchTab(options) {
    calls.navigations.push({ type: "switchTab", url: options.url });
  },
  navigateTo(options) {
    calls.navigations.push({ type: "navigateTo", url: options.url });
  },
  redirectTo(options) {
    calls.navigations.push({ type: "redirectTo", url: options.url });
  },
  navigateBack() {
    calls.navigations.push({ type: "navigateBack" });
  },
  setClipboardData(options) {
    calls.navigations.push({ type: "clipboard", data: options.data });
  },
  showShareMenu() {},
  stopPullDownRefresh() {}
};

global.getCurrentPages = () => [{}, {}];
const realSetTimeout = global.setTimeout;

const store = require("../miniprogram/services/store");
const date = require("../miniprogram/utils/date");

function loadPage(relativePath) {
  const absolute = path.resolve(__dirname, "../miniprogram", relativePath);
  let config;
  global.Page = (pageConfig) => {
    config = pageConfig;
  };
  delete require.cache[absolute];
  require(absolute);
  const instance = {
    ...config,
    data: JSON.parse(JSON.stringify(config.data)),
    setData(patch) {
      Object.assign(this.data, patch);
    },
    getTabBar() {
      return { setData() {} };
    }
  };
  return instance;
}

test.beforeEach(() => {
  storage.clear();
  calls.toasts.length = 0;
  calls.navigations.length = 0;
  global.setTimeout = (callback) => {
    callback();
    return 0;
  };
  store.resetDemoData();
});

test.after(() => {
  global.setTimeout = realSetTimeout;
});

test("首页只加载独立组队入口", async () => {
  const page = loadPage("pages/home/index.js");
  page.onLoad();
  await page.onShow();
  assert.equal("rooms" in page.data, false);
  page.goTeams();
  assert.equal(calls.navigations[0].url, "/pages/teams/index");
});

test("组队页可切换日期并打开牌局", async () => {
  const page = loadPage("pages/teams/index.js");
  page.onLoad();
  await page.onShow();
  if (!page.data.teams.length) {
    await page.changeDate({
      currentTarget: { dataset: { key: page.data.dateOptions[1].key } }
    });
  }
  assert.ok(page.data.teams.length >= 1);
  const nextDate = page.data.dateOptions[1];
  await page.changeDate({ currentTarget: { dataset: { key: nextDate.key } } });
  assert.equal(page.data.selectedDateKey, nextDate.key);
});

test("组队页可以用快捷面板创建牌局", async () => {
  const page = loadPage("pages/teams/index.js");
  page.onLoad();
  await page.onShow();
  page.openCreatePanel();
  assert.equal(page.data.createPanelVisible, true);
  assert.ok(page.data.createTimeSlots.length > 0);
  assert.ok(page.data.createTime);
  await page.selectCreateDate({
    currentTarget: { dataset: { key: page.data.createDateOptions[1].key } }
  });
  assert.deepEqual(
    page.data.createTimeSlots.map((item) => item.value),
    [
      "18:00",
      "18:30",
      "19:00",
      "19:30",
      "20:00",
      "20:30",
      "21:00",
      "21:30",
      "22:00",
      "22:30",
      "23:00",
      "23:30"
    ]
  );
  await page.createTeam();
  assert.ok(calls.navigations.some((item) => item.type === "navigateTo" && item.url.includes("/pages/detail/index")));
});

test("组队页可接收 AI 创建预约接力并预选时间", async () => {
  const targetDate = date.getDateOptions(3)[1];
  const page = loadPage("pages/teams/index.js");
  page.onLoad({ intent: "create", dateKey: targetDate.key, time: "20:00" });
  await page.onShow();

  assert.equal(page.data.createPanelVisible, true);
  assert.equal(page.data.createDateKey, targetDate.key);
  assert.equal(page.data.createTime, "20:00");
  assert.equal(
    page.data.createTimeSlots.find((item) => item.selected).value,
    "20:00"
  );

  page.closeCreatePanel();
  await page.onShow();
  assert.equal(page.data.createPanelVisible, false);
});

test("第四位顾客加入后进入我的预约", async () => {
  const options = store.getTeams().dateOptions;
  const recruiting = options
    .flatMap((option) => store.getTeams(option.key).teams)
    .find((team) => team.isRecruiting && team.remaining === 1);
  assert.ok(recruiting);
  const page = loadPage("pages/detail/index.js");
  page.onLoad({ id: recruiting.id });
  await page.onShow();
  assert.equal(page.data.team.count, 3);
  await page.joinTeam();
  assert.ok(calls.navigations.some((item) => item.type === "switchTab" && item.url === "/pages/reservation/index"));

  const reservation = loadPage("pages/reservation/index.js");
  reservation.onLoad();
  await reservation.onShow();
  assert.equal(reservation.data.team.count, 4);
  assert.equal("reservationCode" in reservation.data.team, false);
});

test("我的预约可以退出组队并通知管理员", async () => {
  const page = loadPage("pages/reservation/index.js");
  page.onLoad();
  await page.onShow();
  assert.equal(page.data.team.status, "SCHEDULED");
  await page.exitTeam();
  assert.equal(page.data.team, null);
  assert.ok(
    store
      .getAdminOverview()
      .notifications.some((item) => item.type === "MEMBER_LEFT")
  );
  assert.ok(
    calls.navigations.some(
      (item) => item.type === "switchTab" && item.url === "/pages/teams/index"
    )
  );
});

test("进行中用户在首页和组队页都被阻止再次预约", async () => {
  const myTeam = store.getMyReservation().team;
  store.confirmArrival(myTeam.id);
  store.startTeam(myTeam.id);

  const home = loadPage("pages/home/index.js");
  home.onLoad();
  await home.onShow();
  assert.equal(home.data.bookingBlocked, true);
  const navigationCount = calls.navigations.length;
  home.startBooking();
  assert.equal(calls.navigations.length, navigationCount);

  const teams = loadPage("pages/teams/index.js");
  teams.onLoad();
  await teams.onShow();
  assert.ok(teams.data.activeTable);
  teams.openCreatePanel();
  assert.equal(teams.data.createPanelVisible, false);
});

test("管理端直接确认到店、开始和结束牌局", async () => {
  const page = loadPage("pages/admin/index.js");
  page.onLoad();
  await page.onShow();
  assert.equal("rooms" in page.data, false);
  assert.equal(page.data.notifications.length, 0);

  const scheduled = page.data.bookings.find((item) => item.status === "SCHEDULED");
  assert.ok(scheduled);
  assert.equal("reservationCode" in scheduled, false);

  const event = { currentTarget: { dataset: { id: scheduled.id } } };
  await page.confirmArrival(event);
  let booking = page.data.bookings.find((item) => item.id === scheduled.id);
  assert.equal(booking.status, "ARRIVED");

  await page.startTeam(event);
  booking = page.data.bookings.find((item) => item.id === scheduled.id);
  assert.equal(booking.status, "OPEN");
  assert.ok(calls.toasts.some((item) => String(item.title).includes("已开始")));

  page.endTeam(event);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(
    page.data.bookings.some((item) => item.id === scheduled.id),
    false
  );
});
