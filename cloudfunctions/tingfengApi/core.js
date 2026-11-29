const TEAM_STATUS = {
  RECRUITING: "RECRUITING",
  SCHEDULED: "SCHEDULED",
  ARRIVED: "ARRIVED",
  OPEN: "OPEN",
  CANCELLED: "CANCELLED",
  UNFORMED: "UNFORMED",
  NO_SHOW: "NO_SHOW",
  CLOSED: "CLOSED"
};

const ROOM_STATUS = {
  AVAILABLE: "AVAILABLE",
  OCCUPIED: "OCCUPIED"
};

const INACTIVE_STATUSES = [
  TEAM_STATUS.CANCELLED,
  TEAM_STATUS.UNFORMED,
  TEAM_STATUS.CLOSED
];

const CHINA_OFFSET_MS = 8 * 60 * 60 * 1000;

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function operationError(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

function pad(value) {
  return String(value).padStart(2, "0");
}

function chinaDateParts(value) {
  const date = new Date(value);
  const china = new Date(date.getTime() + CHINA_OFFSET_MS);
  return {
    year: china.getUTCFullYear(),
    month: china.getUTCMonth() + 1,
    day: china.getUTCDate(),
    hour: china.getUTCHours(),
    minute: china.getUTCMinutes()
  };
}

function chinaDateKey(value) {
  const parts = chinaDateParts(value);
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`;
}

function chinaTimeLabel(value) {
  const parts = chinaDateParts(value);
  return `${pad(parts.hour)}:${pad(parts.minute)}`;
}

function chinaDateTimeLabel(value) {
  const parts = chinaDateParts(value);
  return `${parts.year}年${pad(parts.month)}月${pad(parts.day)}日 ${pad(parts.hour)}:${pad(parts.minute)}`;
}

function makeRoom(id) {
  const numerals = ["壹", "贰", "叁", "肆", "伍"];
  return {
    id: String(id),
    number: String(id),
    code: pad(id),
    name: `${numerals[id - 1]}号包厢`,
    status: ROOM_STATUS.AVAILABLE,
    currentTeamId: "",
    endsAt: null,
    updatedAt: new Date().toISOString()
  };
}

function createInitialState(now = new Date()) {
  return {
    version: 3,
    rooms: Array.from({ length: 5 }, (_, index) => makeRoom(index + 1)),
    teams: [],
    notifications: [],
    logs: [],
    admins: [],
    subscriptions: [],
    createdAt: now.toISOString(),
    updatedAt: now.toISOString()
  };
}

function makeUser(openid) {
  const suffix = String(openid || "0000").slice(-4).toUpperCase();
  const palette = ["avatar-one", "avatar-two", "avatar-three"];
  const hash = String(openid || "")
    .split("")
    .reduce((sum, character) => sum + character.charCodeAt(0), 0);
  return {
    id: openid,
    name: `牌友${suffix}`,
    initial: "友",
    avatarClass: palette[hash % palette.length]
  };
}

function activeMembers(team) {
  return (team.members || []).filter((member) => member.state !== "LEFT");
}

function hasMember(team, userId) {
  return activeMembers(team).some((member) => member.id === userId);
}

function findActiveTable(teams, userId) {
  return (teams || []).find(
    (team) =>
      hasMember(team, userId) &&
      [TEAM_STATUS.ARRIVED, TEAM_STATUS.OPEN].includes(team.status)
  );
}

function normalizeState(source, now = new Date()) {
  const state = clone(source);
  state.version = 3;
  state.rooms = Array.isArray(state.rooms) ? state.rooms : [];
  state.teams = (Array.isArray(state.teams) ? state.teams : []).map((team) => {
    if (
      team.status === TEAM_STATUS.RECRUITING &&
      now.getTime() >= new Date(team.joinDeadline).getTime()
    ) {
      return { ...team, status: TEAM_STATUS.UNFORMED };
    }
    if (
      team.status === TEAM_STATUS.SCHEDULED &&
      now.getTime() >= new Date(team.startAt).getTime()
    ) {
      return { ...team, status: TEAM_STATUS.NO_SHOW };
    }
    return team;
  });
  state.notifications = Array.isArray(state.notifications)
    ? state.notifications
    : [];
  state.logs = Array.isArray(state.logs) ? state.logs : [];
  state.admins = Array.isArray(state.admins) ? state.admins : [];
  state.subscriptions = Array.isArray(state.subscriptions)
    ? state.subscriptions
    : [];
  return state;
}

function assertCanBook(state, userId, startAt, excludeTeamId = "") {
  const activeTable = findActiveTable(state.teams, userId);
  if (activeTable) {
    throw operationError(
      "ACTIVE_TABLE",
      "你当前有已到店或已开台的牌局，结束后才能再次预约"
    );
  }
  const startTime = new Date(startAt).getTime();
  const sameTimeTeam = state.teams.find(
    (team) =>
      team.id !== excludeTeamId &&
      hasMember(team, userId) &&
      !INACTIVE_STATUSES.includes(team.status) &&
      Math.abs(new Date(team.startAt).getTime() - startTime) < 60000
  );
  if (sameTimeTeam) {
    throw operationError("TIME_CONFLICT", "你在该时段已有牌局");
  }
}

function assertStartTime(startAt, now = new Date()) {
  const start = new Date(startAt);
  if (Number.isNaN(start.getTime())) {
    throw operationError("INVALID_START", "请选择有效的开始时间");
  }
  if (start.getTime() < now.getTime() + 30 * 60000) {
    throw operationError("START_TOO_SOON", "请选择至少30分钟后的时段");
  }
  if (start.getTime() > now.getTime() + 3 * 24 * 60 * 60000) {
    throw operationError("START_TOO_FAR", "仅可预约未来 3 天内的时段");
  }
  const parts = chinaDateParts(start);
  if (
    parts.minute % 30 !== 0 ||
    parts.hour < 18 ||
    parts.hour >= 24
  ) {
    throw operationError("INVALID_SLOT", "请选择营业时间内的整点或半点时段");
  }
  return start;
}

function generateReservationCode(teams, random = Math.random) {
  const used = new Set(
    teams.map((team) => team.reservationCode).filter(Boolean)
  );
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const code = String(1000 + Math.floor(random() * 9000));
    if (!used.has(code)) return code;
  }
  throw operationError("CODE_GENERATION_FAILED", "预约码生成失败，请重试");
}

function addNotification(state, notification, now) {
  state.notifications.unshift({
    id: `notice-${now.getTime()}-${Math.floor(Math.random() * 100000)}`,
    read: false,
    createdAt: now.toISOString(),
    ...notification
  });
  state.notifications = state.notifications.slice(0, 100);
}

function makeEvent(channel, type, team, title, detail, page = "") {
  return {
    channel,
    type,
    teamId: team.id,
    title,
    detail,
    page,
    startAt: team.startAt,
    reservationCode: team.reservationCode || "",
    memberIds: activeMembers(team).map((member) => member.id)
  };
}

function createTeam(state, user, payload, now = new Date()) {
  const start = assertStartTime(payload.startAt, now);
  assertCanBook(state, user.id, start);
  const team = {
    id: `team-${now.getTime()}-${Math.floor(Math.random() * 10000)}`,
    startAt: start.toISOString(),
    joinDeadline: new Date(start.getTime() - 15 * 60000).toISOString(),
    status: TEAM_STATUS.RECRUITING,
    members: [
      {
        ...user,
        isCaptain: true,
        state: "ACTIVE",
        joinedAt: now.toISOString()
      }
    ],
    reservationCode: "",
    roomId: "",
    createdAt: now.toISOString(),
    arrivedAt: "",
    openedAt: ""
  };
  state.teams.push(team);
  addNotification(
    state,
    {
      type: "TEAM_CREATED",
      level: "info",
      teamId: team.id,
      title: "新的组队预约",
      message: `${user.name} 发起 ${chinaDateKey(start)} ${chinaTimeLabel(start)} 的牌局，当前 1/4。`
    },
    now
  );
  return {
    state,
    result: {
      teamId: team.id,
      events: [
        makeEvent(
          "admin",
          "TEAM_CREATED",
          team,
          "新的组队预约",
          `${user.name} 发起了组队，当前 1/4`,
          "/pages/admin/index"
        )
      ]
    }
  };
}

function joinTeam(state, user, payload, now = new Date()) {
  const team = state.teams.find((item) => item.id === payload.teamId);
  if (!team) throw operationError("TEAM_NOT_FOUND", "牌局不存在");
  if (team.status !== TEAM_STATUS.RECRUITING) {
    throw operationError("TEAM_CLOSED", "本局已停止招募");
  }
  if (now.getTime() >= new Date(team.joinDeadline).getTime()) {
    throw operationError("DEADLINE_PASSED", "报名已截止");
  }
  if (activeMembers(team).length >= 4) {
    throw operationError("TEAM_FULL", "本局已满");
  }
  if (hasMember(team, user.id)) {
    throw operationError("ALREADY_JOINED", "你已经在本局中");
  }
  assertCanBook(state, user.id, team.startAt, team.id);

  team.members.push({
    ...user,
    state: "ACTIVE",
    joinedAt: now.toISOString()
  });
  const count = activeMembers(team).length;
  if (count >= 4) {
    team.status = TEAM_STATUS.SCHEDULED;
    team.reservationCode = team.reservationCode || generateReservationCode(state.teams);
  }

  const isFull = count >= 4;
  addNotification(
    state,
    {
      type: isFull ? "TEAM_FULL" : "MEMBER_JOINED",
      level: isFull ? "success" : "info",
      teamId: team.id,
      title: isFull ? "组队成功" : "新的预约",
      message: isFull
        ? `${activeMembers(team)[0].name} 的 ${chinaTimeLabel(team.startAt)} 牌局已满 4 人，预约码 ${team.reservationCode}。`
        : `${user.name} 加入了 ${chinaTimeLabel(team.startAt)} 的牌局，当前 ${count}/4。`
    },
    now
  );

  const events = [
    makeEvent(
      "admin",
      isFull ? "TEAM_FULL" : "MEMBER_JOINED",
      team,
      isFull ? "组队成功" : "新的预约",
      isFull
        ? `预约码 ${team.reservationCode}，请准备接待`
        : `${user.name} 已加入，当前 ${count}/4`,
      "/pages/admin/index"
    )
  ];
  if (isFull) {
    events.push(
      makeEvent(
        "user",
        "TEAM_FULL",
        team,
        "组队成功",
        `预约码 ${team.reservationCode}，请按时到店`,
        "/pages/reservation/index"
      )
    );
  }
  return {
    state,
    result: {
      teamId: team.id,
      events
    }
  };
}

function leaveTeam(state, user, payload, now = new Date()) {
  const team = state.teams.find((item) => item.id === payload.teamId);
  if (!team) throw operationError("TEAM_NOT_FOUND", "牌局不存在");
  if (![TEAM_STATUS.RECRUITING, TEAM_STATUS.SCHEDULED].includes(team.status)) {
    throw operationError("LEAVE_REJECTED", "当前状态不能退出，请联系管理员");
  }
  const before = activeMembers(team);
  const leaving = before.find((member) => member.id === user.id);
  if (!leaving) throw operationError("NOT_A_MEMBER", "你不在本局中");

  team.members = before.filter((member) => member.id !== user.id);
  if (leaving.isCaptain && team.members.length) {
    team.members[0].isCaptain = true;
  }
  if (before.length === 4 && team.members.length === 3) {
    const startAt = new Date(team.startAt).getTime();
    team.joinDeadline = new Date(
      Math.min(startAt, now.getTime() + 15 * 60000)
    ).toISOString();
  }
  team.status =
    team.members.length >= 4
      ? TEAM_STATUS.SCHEDULED
      : TEAM_STATUS.RECRUITING;

  addNotification(
    state,
    {
      type: "MEMBER_LEFT",
      level: "warning",
      teamId: team.id,
      title: "顾客退出组队",
      message: `${user.name} 退出了 ${chinaTimeLabel(team.startAt)} 的牌局，当前 ${team.members.length}/4，请及时跟进补位。`
    },
    now
  );
  return {
    state,
    result: {
      teamId: team.id,
      events: [
        makeEvent(
          "admin",
          "MEMBER_LEFT",
          team,
          "顾客退出组队",
          `${user.name} 已退出，当前 ${team.members.length}/4`,
          "/pages/admin/index"
        )
      ]
    }
  };
}

function findByReservationCode(state, payload) {
  const code = String(payload.code || "").replace(/\D/g, "").slice(0, 4);
  if (code.length !== 4) {
    throw operationError("INVALID_CODE", "请输入四位预约码");
  }
  const team = state.teams.find(
    (item) =>
      item.reservationCode === code &&
      [TEAM_STATUS.SCHEDULED, TEAM_STATUS.ARRIVED, TEAM_STATUS.NO_SHOW].includes(
        item.status
      )
  );
  if (!team) {
    throw operationError("NOT_FOUND", "未找到有效预约，请核对预约码");
  }
  return { state, result: { teamId: team.id } };
}

function confirmArrival(state, payload, now = new Date()) {
  const team = state.teams.find((item) => item.id === payload.teamId);
  if (!team) throw operationError("TEAM_NOT_FOUND", "牌局不存在");
  if (![TEAM_STATUS.SCHEDULED, TEAM_STATUS.NO_SHOW].includes(team.status)) {
    throw operationError("ARRIVAL_REJECTED", "当前预约状态不能确认到店");
  }
  team.status = TEAM_STATUS.ARRIVED;
  team.arrivedAt = now.toISOString();
  return { state, result: { teamId: team.id, events: [] } };
}

function openTeamInRoom(state, payload, now = new Date()) {
  const team = state.teams.find((item) => item.id === payload.teamId);
  const room = state.rooms.find(
    (item) => String(item.id) === String(payload.roomId)
  );
  if (!team) throw operationError("TEAM_NOT_FOUND", "牌局不存在");
  if (!room) throw operationError("ROOM_NOT_FOUND", "包厢不存在");
  if (room.status !== ROOM_STATUS.AVAILABLE) {
    throw operationError("ROOM_OCCUPIED", "该包厢已被占用");
  }
  if (![TEAM_STATUS.SCHEDULED, TEAM_STATUS.ARRIVED].includes(team.status)) {
    throw operationError("OPEN_REJECTED", "当前预约状态不能开台");
  }

  team.status = TEAM_STATUS.OPEN;
  team.roomId = String(room.id);
  team.arrivedAt = team.arrivedAt || now.toISOString();
  team.openedAt = now.toISOString();
  room.status = ROOM_STATUS.OCCUPIED;
  room.currentTeamId = team.id;
  room.endsAt = new Date(now.getTime() + 240 * 60000).toISOString();
  room.updatedAt = now.toISOString();
  state.logs.unshift({
    id: `log-${now.getTime()}`,
    action: "OPEN_TEAM",
    teamId: team.id,
    roomId: room.id,
    at: now.toISOString()
  });
  return {
    state,
    result: {
      teamId: team.id,
      events: [
        makeEvent(
          "user",
          "TEAM_OPEN",
          team,
          "牌局已开台",
          `${room.name}已安排，祝您玩得开心`,
          "/pages/reservation/index"
        )
      ]
    }
  };
}

function setRoomStatus(state, payload, now = new Date()) {
  const room = state.rooms.find(
    (item) => String(item.id) === String(payload.roomId)
  );
  if (!room) throw operationError("ROOM_NOT_FOUND", "包厢不存在");
  if (!Object.values(ROOM_STATUS).includes(payload.status)) {
    throw operationError("INVALID_ROOM_STATUS", "无效的包厢状态");
  }

  const events = [];
  const currentTeamId = room.currentTeamId;
  room.status = payload.status;
  room.currentTeamId =
    payload.status === ROOM_STATUS.AVAILABLE ? "" : room.currentTeamId;
  room.endsAt = payload.status === ROOM_STATUS.AVAILABLE ? null : room.endsAt;
  room.updatedAt = now.toISOString();

  if (payload.status === ROOM_STATUS.AVAILABLE && currentTeamId) {
    const team = state.teams.find((item) => item.id === currentTeamId);
    if (team && team.status === TEAM_STATUS.OPEN) {
      team.status = TEAM_STATUS.CLOSED;
      team.closedAt = now.toISOString();
      events.push(
        makeEvent(
          "user",
          "TEAM_CLOSED",
          team,
          "牌局已结束",
          "包厢已经释放，可再次预约",
          "/pages/reservation/index"
        )
      );
    }
  }
  return { state, result: { events } };
}

function markAdminNotificationsRead(state) {
  state.notifications = state.notifications.map((item) => ({
    ...item,
    read: true
  }));
  return { state, result: {} };
}

function bindAdmin(state, userId) {
  if (!state.admins.includes(userId)) state.admins.push(userId);
  return { state, result: { admin: true } };
}

function addSubscription(state, user, payload, now = new Date()) {
  state.subscriptions.push({
    id: `subscription-${now.getTime()}-${Math.floor(Math.random() * 100000)}`,
    userId: user.id,
    channel: payload.channel,
    templateId: payload.templateId,
    remaining: 1,
    acceptedAt: now.toISOString()
  });
  state.subscriptions = state.subscriptions.slice(-500);
  return { state, result: {} };
}

function publicState(source, userId, includeAdminData = false) {
  const state = clone(source);
  const currentUser = makeUser(userId);
  state.currentUser = currentUser;
  state.teams = state.teams.map((team) => ({
    ...team,
    members: activeMembers(team).map((member, index) => ({
      ...member,
      id: member.id === userId ? currentUser.id : `member-${index}`
    }))
  }));
  delete state.logs;
  delete state.admins;
  delete state.subscriptions;
  if (!includeAdminData) {
    delete state.notifications;
  }
  state.updatedAt = new Date().toISOString();
  return state;
}

function getMyTeam(state, userId) {
  const now = new Date();
  return [...state.teams]
    .filter((team) => hasMember(team, userId))
    .filter((team) =>
      [
        TEAM_STATUS.SCHEDULED,
        TEAM_STATUS.ARRIVED,
        TEAM_STATUS.OPEN,
        TEAM_STATUS.RECRUITING
      ].includes(team.status)
    )
    .filter(
      (team) =>
        new Date(team.startAt).getTime() + 24 * 60 * 60000 >= now.getTime()
    )
    .sort((a, b) => new Date(a.startAt) - new Date(b.startAt))[0];
}

module.exports = {
  TEAM_STATUS,
  ROOM_STATUS,
  chinaDateKey,
  chinaDateTimeLabel,
  chinaTimeLabel,
  createInitialState,
  makeUser,
  activeMembers,
  hasMember,
  findActiveTable,
  normalizeState,
  assertCanBook,
  assertStartTime,
  generateReservationCode,
  createTeam,
  joinTeam,
  leaveTeam,
  findByReservationCode,
  confirmArrival,
  openTeamInRoom,
  setRoomStatus,
  markAdminNotificationsRead,
  bindAdmin,
  addSubscription,
  publicState,
  getMyTeam
};
