const test = require("node:test");
const assert = require("node:assert/strict");

const {
  TEAM_STATUS,
  addMember,
  removeMember,
  canJoinTeam,
  seatCount,
  generateReservationCode
} = require("../miniprogram/utils/team-rules");
const {
  formatDateText,
  formatTime,
  combineDateAndTime
} = require("../miniprogram/utils/date");

function createTeam() {
  const now = new Date("2026-11-29T18:00:00+08:00");
  return {
    id: "team-1",
    startAt: "2026-11-29T20:00:00+08:00",
    joinDeadline: "2026-11-29T19:45:00+08:00",
    status: TEAM_STATUS.RECRUITING,
    members: [
      { id: "u1", name: "山岚", isCaptain: true, state: "ACTIVE" },
      { id: "u2", name: "木野", state: "ACTIVE" },
      { id: "u3", name: "阿青", state: "ACTIVE" }
    ],
    reservationCode: "",
    createdAt: now.toISOString()
  };
}

test("第4人加入后自动成团并生成预约码", () => {
  const team = createTeam();
  const joined = addMember(
    team,
    { id: "u4", name: "我" },
    { now: new Date("2026-11-29T19:00:00+08:00"), generateCode: () => "6837" }
  );
  assert.equal(seatCount(joined), 4);
  assert.equal(joined.status, TEAM_STATUS.SCHEDULED);
  assert.equal(joined.reservationCode, "6837");
});

test("已满牌局不能加入第5人", () => {
  const team = createTeam();
  team.status = TEAM_STATUS.SCHEDULED;
  team.members.push({ id: "u4", name: "第四人", state: "ACTIVE" });
  const result = canJoinTeam(team, "u5", new Date("2026-11-29T19:00:00+08:00"));
  assert.equal(result.ok, false);
});

test("报名截止后不能加入", () => {
  const result = canJoinTeam(createTeam(), "u4", new Date("2026-11-29T19:46:00+08:00"));
  assert.equal(result.ok, false);
  assert.equal(result.reason, "报名已截止");
});

test("队长退出后自动转交队长", () => {
  const team = createTeam();
  const next = removeMember(team, "u1", new Date("2026-11-29T18:30:00+08:00"));
  assert.equal(next.members.length, 2);
  assert.equal(next.members[0].isCaptain, true);
});

test("预约码为四位且避开已用号码", () => {
  const values = [0.5, 0.2];
  let index = 0;
  const code = generateReservationCode(["5500"], () => values[index++]);
  assert.match(code, /^\d{4}$/);
  assert.notEqual(code, "5500");
});

test("日期和时间格式化稳定", () => {
  const value = combineDateAndTime(new Date("2026-11-29T12:00:00+08:00"), "20:00");
  assert.equal(formatTime(value), "20:00");
  assert.equal(formatDateText(value), "11月29日 · 周日");
});
