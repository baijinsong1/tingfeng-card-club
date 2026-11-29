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

test("云开发初始状态固定创建五间空闲包厢", () => {
  const state = freshState();
  assert.equal(state.rooms.length, 5);
  assert.ok(
    state.rooms.every((room) => room.status === core.ROOM_STATUS.AVAILABLE)
  );
  assert.equal(state.teams.length, 0);
});

test("云端第四人加入后成团并生成唯一预约码", () => {
  const result = createFullTeam();
  const team = result.state.teams.find((item) => item.id === result.teamId);
  assert.equal(core.activeMembers(team).length, 4);
  assert.equal(team.status, core.TEAM_STATUS.SCHEDULED);
  assert.match(team.reservationCode, /^\d{4}$/);
});

test("云端已开台用户不能再次预约，释放包厢后恢复", () => {
  const result = createFullTeam();
  let state = result.state;
  const arrived = core.confirmArrival(state, { teamId: result.teamId }, NOW);
  state = arrived.state;
  const opened = core.openTeamInRoom(
    state,
    { teamId: result.teamId, roomId: "1" },
    NOW
  );
  state = opened.state;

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

  const available = core.setRoomStatus(
    state,
    { roomId: "1", status: core.ROOM_STATUS.AVAILABLE },
    new Date(NOW.getTime() + 60000)
  );
  const created = core.createTeam(
    available.state,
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
