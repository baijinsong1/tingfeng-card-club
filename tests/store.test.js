const test = require("node:test");
const assert = require("node:assert/strict");

const storage = new Map();
global.wx = {
  getStorageSync(key) {
    return storage.get(key);
  },
  setStorageSync(key, value) {
    storage.set(key, JSON.parse(JSON.stringify(value)));
  }
};

const store = require("../miniprogram/services/store");
const { TEAM_STATUS, ROOM_STATUS } = require("../miniprogram/utils/team-rules");

test.beforeEach(() => {
  storage.clear();
  store.resetDemoData();
});

test("首页固定返回五间包厢", () => {
  const home = store.getHomeData();
  assert.equal(home.rooms.length, 5);
  assert.equal(home.rooms.filter((room) => room.status === ROOM_STATUS.AVAILABLE).length, 2);
});

test("我的预约返回四人已预约牌局和预约码", () => {
  const reservation = store.getMyReservation();
  assert.ok(reservation.team);
  assert.equal(reservation.team.status, TEAM_STATUS.SCHEDULED);
  assert.equal(reservation.team.count, 4);
  assert.equal(reservation.team.reservationCode, "6837");
  assert.equal(reservation.team.roomId, "");
});

test("管理端可按预约码查询、确认到店并分房开台", () => {
  const found = store.findByReservationCode("6837");
  assert.equal(found.team.reservationCode, "6837");
  assert.equal(found.team.roomId, "");

  const arrived = store.confirmArrival(found.team.id);
  assert.equal(arrived.status, TEAM_STATUS.ARRIVED);

  const opened = store.openTeamInRoom(found.team.id, "2");
  assert.equal(opened.team.status, TEAM_STATUS.OPEN);
  assert.equal(opened.room.status, ROOM_STATUS.OCCUPIED);

  const admin = store.getAdminOverview();
  assert.equal(admin.counts.available, 1);
});

test("错误预约码会给出明确错误", () => {
  assert.throws(
    () => store.findByReservationCode("0000"),
    /未找到有效预约/
  );
  assert.throws(
    () => store.findByReservationCode("12"),
    /请输入四位预约码/
  );
});

test("组队创建不写入任何包厢", () => {
  const before = store.getHomeData();
  const startAt = new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString();
  const team = store.createTeam(startAt);
  const after = store.getHomeData();
  assert.equal(team.roomId, "");
  assert.equal(team.status, TEAM_STATUS.RECRUITING);
  assert.deepEqual(
    before.rooms.map((room) => room.status),
    after.rooms.map((room) => room.status)
  );
  assert.equal(store.getAdminOverview().notifications[0].type, "TEAM_CREATED");
});

test("用户退出已预约牌局后释放座位并通知管理员", () => {
  const before = store.getMyReservation().team;
  assert.equal(before.status, TEAM_STATUS.SCHEDULED);

  const updated = store.leaveTeam(before.id);
  assert.equal(updated.count, 3);
  assert.equal(updated.status, TEAM_STATUS.RECRUITING);

  const admin = store.getAdminOverview();
  assert.equal(admin.notifications[0].type, "MEMBER_LEFT");
  assert.equal(admin.unreadCount, 1);

  admin.notifications[0].read = true;
  assert.ok(store.markAdminNotificationsRead().notifications.every((item) => item.read));
});

test("四人成团时通知管理员组队成功", () => {
  const options = store.getTeams().dateOptions;
  const recruiting = options
    .flatMap((option) => store.getTeams(option.key).teams)
    .find((team) => team.isRecruiting && team.remaining === 1);
  assert.ok(recruiting);
  store.joinTeam(recruiting.id);
  const admin = store.getAdminOverview();
  assert.ok(admin.notifications.some((item) => item.type === "TEAM_FULL"));
});

test("已开台用户不能创建或加入其他牌局，散场后恢复预约", () => {
  const myTeam = store.getMyReservation().team;
  store.confirmArrival(myTeam.id);
  store.openTeamInRoom(myTeam.id, "2");

  const futureStart = new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString();
  assert.throws(
    () => store.createTeam(futureStart),
    /已到店或已开台/
  );

  const options = store.getTeams().dateOptions;
  const recruiting = options
    .flatMap((option) => store.getTeams(option.key).teams)
    .find((team) => team.isRecruiting && !team.isMine);
  if (recruiting) {
    assert.throws(
      () => store.joinTeam(recruiting.id),
      /已到店或已开台/
    );
  }

  store.setRoomStatus("2", "AVAILABLE");
  const created = store.createTeam(futureStart);
  assert.equal(created.status, TEAM_STATUS.RECRUITING);
});
