const test = require("node:test");
const assert = require("node:assert/strict");

const lib = require("../miniprogram/agent/teamBooking/lib");
const searchTeams = require("../miniprogram/agent/teamBooking/apis/searchTeams");
const getMyReservation = require("../miniprogram/agent/teamBooking/apis/getMyReservation");
const prepareCreateTeam = require("../miniprogram/agent/teamBooking/apis/prepareCreateTeam");
const prepareJoinTeam = require("../miniprogram/agent/teamBooking/apis/prepareJoinTeam");
const prepareLeaveTeam = require("../miniprogram/agent/teamBooking/apis/prepareLeaveTeam");
const appConfig = require("../miniprogram/app.json");
const mcpConfig = require("../miniprogram/agent/teamBooking/mcp.json");

const NOW = new Date("2026-12-04T01:00:00.000Z");

function team(overrides = {}) {
  return {
    id: "team-a",
    startAt: "2026-12-04T12:00:00.000Z",
    joinDeadline: "2026-12-04T11:45:00.000Z",
    status: "RECRUITING",
    members: [
      { id: "member-1", name: "牌友0001", initial: "友", avatarClass: "avatar-one" }
    ],
    ...overrides
  };
}

function state(teams, userId = "member-1") {
  return {
    currentUser: { id: userId, name: "我", initial: "我", avatarClass: "avatar-three" },
    teams
  };
}

test("AI 查询只返回指定日期和时间的可加入牌局", () => {
  const result = lib.searchTeams(
    state([
      team(),
      team({
        id: "team-wrong-time",
        startAt: "2026-12-04T11:00:00.000Z",
        joinDeadline: "2026-12-04T10:45:00.000Z"
      }),
      team({
        id: "team-full",
        status: "SCHEDULED",
        members: [
          { id: "1", name: "牌友1", initial: "友", avatarClass: "avatar-one" },
          { id: "2", name: "牌友2", initial: "友", avatarClass: "avatar-two" },
          { id: "3", name: "牌友3", initial: "友", avatarClass: "avatar-one" },
          { id: "4", name: "牌友4", initial: "友", avatarClass: "avatar-two" }
        ]
      }),
      team({
        id: "team-expired",
        joinDeadline: "2026-12-04T00:30:00.000Z"
      })
    ], "viewer"),
    { dateKey: "2026-12-04", time: "20:00", now: NOW }
  );

  assert.equal(result.dateKey, "2026-12-04");
  assert.equal(result.time, "20:00");
  assert.deepEqual(result.teams.map((item) => item.teamId), ["team-a"]);
  assert.equal(result.teams[0].remaining, 3);
  assert.equal(result.teams[0].pagePath, "/pages/detail/index?id=team-a");
});

test("AI 查询空结果属于正常结果而不是错误", async () => {
  const handler = searchTeams.createHandler(async (action) => {
    assert.equal(action, "getTeams");
    return { state: state([]) };
  });
  const result = await handler({ dateKey: "2026-12-05" });

  assert.equal(result.isError, false);
  assert.match(result.content[0].text, /没有找到/);
  assert.deepEqual(result.structuredContent.teams, []);
});

test("AI 查询我的有效预约", async () => {
  const scheduled = team({ id: "team-mine", status: "SCHEDULED" });
  const handler = getMyReservation.createHandler(async (action) => {
    assert.equal(action, "getMyReservation");
    return { state: state([scheduled]) };
  });
  const result = await handler({});

  assert.equal(result.isError, false);
  assert.equal(result.structuredContent.team.teamId, "team-mine");
  assert.equal(result.structuredContent.team.pagePath, "/pages/reservation/index");
  assert.deepEqual(result.handoff(), { path: "/pages/reservation/index", query: "" });
});

test("AI 只能接力创建预约，不能直接写库", async () => {
  const calls = [];
  const handler = prepareCreateTeam.createHandler(async (action) => {
    calls.push(action);
  });
  const result = await handler({ dateKey: "2026-12-05", time: "20:00" });

  assert.equal(result.isError, false);
  assert.deepEqual(calls, []);
  assert.match(result.content[0].text, /确认/);
  const handoff = result.handoff();
  assert.equal(handoff.path, "/pages/teams/index");
  assert.equal(handoff.query, "intent=create&dateKey=2026-12-05&time=20%3A00");
});

test("AI 加入牌局前校验状态并接力详情页", async () => {
  const calls = [];
  const handler = prepareJoinTeam.createHandler(async (action, payload) => {
    calls.push({ action, payload });
    return { state: state([team()], "viewer") };
  });
  const result = await handler({ teamId: "team-a" });

  assert.equal(result.isError, false);
  assert.deepEqual(calls, [{ action: "getTeam", payload: { teamId: "team-a" } }]);
  assert.equal(result.handoff().path, "/pages/detail/index");
  assert.equal(result.handoff().query, "id=team-a");
});

test("AI 退出组队前确认存在预约并接力我的预约页", async () => {
  const handler = prepareLeaveTeam.createHandler(async (action) => {
    assert.equal(action, "getMyReservation");
    return { state: state([team({ id: "team-mine", status: "SCHEDULED" })]) };
  });
  const result = await handler({});

  assert.equal(result.isError, false);
  assert.match(result.content[0].text, /确认退出/);
  assert.equal(result.handoff().path, "/pages/reservation/index");
});

test("AI 分包和五个原子接口均已声明", () => {
  assert.equal(appConfig.agent.skills[0].name, "teamBooking");
  assert.equal(appConfig.agent.skills[0].path, "agent/teamBooking");
  assert.ok(
    appConfig.subPackages.some(
      (item) => item.root === "agent" && item.independent === true
    )
  );
  assert.deepEqual(
    mcpConfig.apis.map((item) => item.name),
    [
      "searchTeams",
      "getMyReservation",
      "prepareCreateTeam",
      "prepareJoinTeam",
      "prepareLeaveTeam"
    ]
  );
});

test("AI Skill 入口注册全部原子接口", () => {
  const registered = [];
  let skillPath = "";
  global.wx = {
    modelContext: {
      createSkill(path) {
        skillPath = path;
        return {
          registerAPI(name) {
            registered.push(name);
          }
        };
      }
    }
  };

  const entry = require.resolve("../miniprogram/agent/teamBooking/index");
  delete require.cache[entry];
  require(entry);
  delete global.wx;

  assert.equal(skillPath, "/agent/teamBooking");
  assert.deepEqual(registered, [
    "searchTeams",
    "getMyReservation",
    "prepareCreateTeam",
    "prepareJoinTeam",
    "prepareLeaveTeam"
  ]);
});

