const test = require("node:test");
const assert = require("node:assert/strict");

const core = require("../cloudfunctions/tingfengApi/core");

const NOW = new Date("2026-11-29T18:00:00+08:00");
const START = "2026-11-29T20:00:00+08:00";

function freshState() {
  return core.createInitialState(NOW);
}

function createFullTeam() {
  let state = freshState();
  const users = [1, 2, 3, 4].map((index) =>
    core.makeUser(`openid-user-${index}`)
  );
  let output = core.createTeam(state, users[0], { startAt: START }, NOW);
  state = output.state;
  for (let index = 1; index < users.length; index += 1) {
    output = core.joinTeam(
      state,
      users[index],
      { teamId: output.result.teamId },
      new Date(NOW.getTime() + index * 60000)
    );
    state = output.state;
  }
  return { state, users, teamId: output.result.teamId };
}

test("云开发初始状态不创建包厢数据", () => {
  const state = freshState();
  assert.equal("rooms" in state, false);
  assert.equal(state.teams.length, 0);
});

test("云端第四人加入后自动成团且不生成预约码", () => {
  const result = createFullTeam();
  const team = result.state.teams.find((item) => item.id === result.teamId);
  assert.equal(core.activeMembers(team).length, 4);
  assert.equal(team.status, core.TEAM_STATUS.SCHEDULED);
  assert.equal("reservationCode" in team, false);
});

test("云端进行中用户不能再次预约，结束牌局后恢复", () => {
  const result = createFullTeam();
  let state = result.state;
  const arrived = core.confirmArrival(state, { teamId: result.teamId }, NOW);
  state = arrived.state;
  const started = core.startTeam(state, { teamId: result.teamId }, NOW);
  state = started.state;

  assert.throws(
    () =>
      core.createTeam(
        state,
        result.users[0],
        { startAt: "2026-11-29T21:00:00+08:00" },
        NOW
      ),
    (error) => error.code === "ACTIVE_TABLE"
  );

  const ended = core.endTeam(
    state,
    { teamId: result.teamId },
    new Date(NOW.getTime() + 60000)
  );
  const created = core.createTeam(
    ended.state,
    result.users[0],
    { startAt: "2026-11-29T21:00:00+08:00" },
    new Date(NOW.getTime() + 120000)
  );
  assert.equal(created.state.teams.at(-1).status, core.TEAM_STATUS.RECRUITING);
});

test("云端返回给顾客的数据不暴露其他用户 OpenID", () => {
  const result = createFullTeam();
  const publicState = core.publicState(result.state, result.users[0].id);
  const team = publicState.teams.find((item) => item.id === result.teamId);
  assert.equal(team.members[0].id, result.users[0].id);
  assert.ok(
    team.members
      .slice(1)
      .every((member) => member.id.startsWith("member-"))
  );
  assert.equal("admins" in publicState, false);
  assert.equal("subscriptions" in publicState, false);
});

test("云端允许全天整点和半点开始时间", () => {
  const midnight = core.createInitialState(new Date("2026-12-03T15:00:00.000Z"));
  const user = core.makeUser("openid-midnight");
  assert.equal(
    core.assertStartTime(
      "2026-12-04T00:00:00+08:00",
      new Date("2026-12-03T15:00:00.000Z")
    ).toISOString(),
    "2026-12-03T16:00:00.000Z"
  );
  assert.equal(
    core.assertStartTime(
      "2026-12-03T23:30:00+08:00",
      new Date("2026-12-03T15:00:00.000Z")
    ).toISOString(),
    "2026-12-03T15:30:00.000Z"
  );
  assert.throws(
    () =>
      core.createTeam(
        midnight,
        user,
        { startAt: "2026-12-04T08:15:00+08:00" },
        new Date("2026-12-03T15:00:00.000Z")
      ),
    (error) => error.code === "INVALID_SLOT"
  );
});
