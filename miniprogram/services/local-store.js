const config = require("../config/index");
const date = require("../utils/date");
const {
  TEAM_STATUS,
  activeMembers,
  seatCount,
  remainingSeats,
  hasMember,
  findActiveTable,
  addMember,
  removeMember,
  generateReservationCode,
  statusLabel,
  sortTeams
} = require("../utils/team-rules");

const STORAGE_KEY = "tingfeng_club_state_v1";
const CURRENT_USER = {
  id: "u-me",
  name: "我",
  initial: "我",
  avatarClass: "avatar-three"
};

const MEMBER_LIBRARY = {
  shanlan: {
    id: "u-shanlan",
    name: "山岚",
    initial: "岚",
    avatarClass: "avatar-one"
  },
  muye: {
    id: "u-muye",
    name: "木野",
    initial: "野",
    avatarClass: "avatar-two"
  },
  aqing: {
    id: "u-aqing",
    name: "阿青",
    initial: "青",
    avatarClass: "avatar-three"
  },
  lin: {
    id: "u-lin",
    name: "林间",
    initial: "林",
    avatarClass: "avatar-one"
  }
};

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function makeMember(source, isCaptain = false) {
  return {
    ...source,
    isCaptain,
    state: "ACTIVE",
    joinedAt: new Date().toISOString()
  };
}

function nextSlot(offsetMinutes, base = new Date()) {
  const slot = new Date(base.getTime() + offsetMinutes * 60000);
  slot.setSeconds(0, 0);
  slot.setMinutes(Math.ceil(slot.getMinutes() / 30) * 30);
  return slot;
}

function deadlineFor(startAt, minutes = config.business.joinCutoffMinutes) {
  return new Date(new Date(startAt).getTime() - minutes * 60000);
}

function buildSeed() {
  const now = new Date();
  const firstStart = nextSlot(90, now);
  const secondStart = nextSlot(150, now);
  const thirdStart = nextSlot(210, now);
  const fourthStart = nextSlot(270, now);

  const firstTeam = {
    id: "team-demo-1",
    startAt: firstStart.toISOString(),
    joinDeadline: deadlineFor(firstStart).toISOString(),
    status: TEAM_STATUS.RECRUITING,
    members: [
      makeMember(MEMBER_LIBRARY.shanlan, true),
      makeMember(MEMBER_LIBRARY.muye),
      makeMember(MEMBER_LIBRARY.aqing)
    ],
    reservationCode: "",
    createdAt: now.toISOString(),
    arrivedAt: "",
    openedAt: ""
  };

  const secondTeam = {
    id: "team-demo-2",
    startAt: secondStart.toISOString(),
    joinDeadline: deadlineFor(secondStart).toISOString(),
    status: TEAM_STATUS.RECRUITING,
    members: [makeMember(MEMBER_LIBRARY.muye, true), makeMember(MEMBER_LIBRARY.lin)],
    reservationCode: "",
    createdAt: now.toISOString(),
    arrivedAt: "",
    openedAt: ""
  };

  const myTeamMembers = [
    makeMember(MEMBER_LIBRARY.shanlan, true),
    makeMember(MEMBER_LIBRARY.muye),
    makeMember(MEMBER_LIBRARY.aqing),
    makeMember(CURRENT_USER)
  ];
  const thirdTeam = {
    id: "team-demo-3",
    startAt: thirdStart.toISOString(),
    joinDeadline: deadlineFor(thirdStart).toISOString(),
    status: TEAM_STATUS.SCHEDULED,
    members: myTeamMembers,
    reservationCode: "6837",
    createdAt: now.toISOString(),
    arrivedAt: "",
    openedAt: ""
  };

  const fourthTeam = {
    id: "team-demo-4",
    startAt: fourthStart.toISOString(),
    joinDeadline: deadlineFor(fourthStart).toISOString(),
    status: TEAM_STATUS.RECRUITING,
    members: [makeMember(MEMBER_LIBRARY.shanlan, true)],
    reservationCode: "",
    createdAt: now.toISOString(),
    arrivedAt: "",
    openedAt: ""
  };

  return {
    version: 2,
    seedDay: date.formatDateKey(now),
    currentUser: { ...CURRENT_USER },
    teams: [firstTeam, secondTeam, thirdTeam, fourthTeam],
    notifications: [],
    logs: []
  };
}

function assertWx() {
  if (typeof wx === "undefined") {
    throw new Error("小程序存储 API 不可用");
  }
}

function writeState(state) {
  assertWx();
  wx.setStorageSync(STORAGE_KEY, state);
}

function normalizeState(state) {
  const now = new Date();
  const next = clone(state);
  next.version = 2;
  delete next.rooms;
  next.notifications = Array.isArray(next.notifications) ? next.notifications : [];
  next.teams = (next.teams || []).map((team) => {
    const { roomId, ...teamWithoutRoom } = team;
    if (team.status === TEAM_STATUS.RECRUITING && now >= new Date(team.joinDeadline)) {
      return { ...teamWithoutRoom, status: TEAM_STATUS.UNFORMED };
    }
    if (team.status === TEAM_STATUS.SCHEDULED && now >= new Date(team.startAt)) {
      return { ...teamWithoutRoom, status: TEAM_STATUS.NO_SHOW };
    }
    return teamWithoutRoom;
  });
  return next;
}

function notifyAdmin(state, notification) {
  state.notifications = Array.isArray(state.notifications) ? state.notifications : [];
  state.notifications.unshift({
    id: `notice-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    read: false,
    createdAt: new Date().toISOString(),
    ...notification
  });
  state.notifications = state.notifications.slice(0, 50);
}

function readState() {
  assertWx();
  let state = wx.getStorageSync(STORAGE_KEY);
  const today = date.formatDateKey(new Date());
  if (!state || state.version !== 2 || state.seedDay !== today) {
    state = buildSeed();
    writeState(state);
    return state;
  }
  const normalized = normalizeState(state);
  writeState(normalized);
  return normalized;
}

function bootstrap() {
  readState();
}

function resetDemoData() {
  const state = buildSeed();
  writeState(state);
  return state;
}

function createSeatModel(team) {
  const members = activeMembers(team).map((member, index) => ({
    ...member,
    isCaptain: member.isCaptain || index === 0,
    captainLabel: member.isCaptain || index === 0 ? "队长" : "已加入"
  }));
  const seats = Array.from({ length: 4 }, (_, index) => {
    if (members[index]) return { ...members[index], empty: false };
    return {
      id: `empty-${index}`,
      empty: true,
      name: "等待牌友",
      initial: "＋",
      caption: index === members.length ? "还差 1 人" : "空闲席位"
    };
  });
  return { members, seats };
}

function decorateTeam(team, state, currentUser = state.currentUser || CURRENT_USER) {
  const now = new Date();
  const { members, seats } = createSeatModel(team);
  const count = members.length;
  const mine = hasMember(team, currentUser.id);
  const { roomId, ...teamWithoutRoom } = team;
  return {
    ...teamWithoutRoom,
    members,
    seats,
    count,
    remaining: remainingSeats(team),
    statusLabel: statusLabel(team.status),
    dateLabel: date.formatDateText(team.startAt),
    dateShort: date.formatMonthDay(team.startAt),
    timeLabel: date.formatTime(team.startAt),
    startLabel: date.formatTime(team.startAt),
    joinDeadlineLabel: date.formatTime(team.joinDeadline),
    countdownLabel: date.formatRemaining(team.startAt, now),
    deadlineRemainingLabel: date.formatRemaining(team.joinDeadline, now),
    isMine: mine,
    isFull: count >= 4,
    seatDots: Array.from({ length: 4 }, (_, index) => ({
      index,
      filled: index < count
    })),
    arrivedAtLabel: team.arrivedAt ? date.formatClock(team.arrivedAt) : "",
    openedAtLabel: team.openedAt ? date.formatClock(team.openedAt) : "",
    isRecruiting: team.status === TEAM_STATUS.RECRUITING,
    isScheduled: team.status === TEAM_STATUS.SCHEDULED,
    isArrived: team.status === TEAM_STATUS.ARRIVED,
    isOpen: team.status === TEAM_STATUS.OPEN,
    isNoShow: team.status === TEAM_STATUS.NO_SHOW,
    ctaLabel:
      team.status === TEAM_STATUS.RECRUITING
        ? "加入牌局"
        : team.status === TEAM_STATUS.SCHEDULED || team.status === TEAM_STATUS.ARRIVED || team.status === TEAM_STATUS.OPEN
          ? "查看预约"
          : "查看详情"
  };
}

function buildHomeData(state) {
  const myTeam = getMyTeamRaw(state);
  return {
    myTeam: myTeam ? decorateTeam(myTeam, state, state.currentUser) : null,
    currentUser: state.currentUser || CURRENT_USER,
    updatedAt: date.formatClock(new Date())
  };
}

function buildTeamsData(state, selectedDateKey) {
  const today = new Date();
  const options = date.getDateOptions(config.business.bookingDays, today);
  const currentDateKey = selectedDateKey || options[0].key;
  const visibleStatuses = [
    TEAM_STATUS.RECRUITING,
    TEAM_STATUS.SCHEDULED,
    TEAM_STATUS.ARRIVED,
    TEAM_STATUS.OPEN
  ];
  const teams = sortTeams(state.teams)
    .filter((team) => date.formatDateKey(team.startAt) === currentDateKey)
    .filter((team) => visibleStatuses.includes(team.status))
    .map((team) => decorateTeam(team, state, state.currentUser));
  const activeTable = findActiveTable(state.teams, (state.currentUser || CURRENT_USER).id);
  return {
    dateOptions: options.map((item) => ({
      ...item,
      active: item.key === currentDateKey
    })),
    teams,
    activeTable: activeTable
      ? decorateTeam(activeTable, state, state.currentUser)
      : null,
    currentUser: state.currentUser || CURRENT_USER,
    dateLabel: options.find((item) => item.key === currentDateKey)?.weekday || "今天"
  };
}

function buildTeamData(state, teamId) {
  const team = teamId ? getTeamRaw(state, teamId) : getMyTeamRaw(state);
  const activeTable = findActiveTable(
    state.teams,
    (state.currentUser || CURRENT_USER).id
  );
  if (!team) {
    return {
      team: null,
      activeTable: activeTable
        ? decorateTeam(activeTable, state, state.currentUser)
        : null,
      currentUser: state.currentUser || CURRENT_USER
    };
  }
  return {
    team: decorateTeam(team, state, state.currentUser),
    activeTable: activeTable
      ? decorateTeam(activeTable, state, state.currentUser)
      : null,
    currentUser: state.currentUser || CURRENT_USER
  };
}

function buildReservationData(state) {
  const team = getMyTeamRaw(state);
  return {
    team: team ? decorateTeam(team, state, state.currentUser) : null,
    currentUser: state.currentUser || CURRENT_USER
  };
}

function buildAdminOverview(state, selectedDateKey) {
  const currentDateKey = selectedDateKey || date.formatDateKey(new Date());
  const bookings = sortTeams(state.teams)
    .filter((team) => date.formatDateKey(team.startAt) === currentDateKey)
    .filter((team) =>
      [
        TEAM_STATUS.RECRUITING,
        TEAM_STATUS.SCHEDULED,
        TEAM_STATUS.ARRIVED,
        TEAM_STATUS.NO_SHOW,
        TEAM_STATUS.OPEN
      ].includes(team.status)
    )
    .map((team) => decorateTeam(team, state, state.currentUser));
  const pendingCount = bookings.filter((team) =>
    [TEAM_STATUS.SCHEDULED, TEAM_STATUS.NO_SHOW].includes(team.status)
  ).length;
  const arrivedCount = bookings.filter(
    (team) => team.status === TEAM_STATUS.ARRIVED
  ).length;
  const inProgressCount = bookings.filter(
    (team) => team.status === TEAM_STATUS.OPEN
  ).length;
  const notifications = (state.notifications || []).map((item) => ({
    ...item,
    timeLabel: date.formatTime(item.createdAt)
  }));
  return {
    bookings,
    notifications,
    unreadCount: notifications.filter((item) => !item.read).length,
    counts: {
      pending: pendingCount,
      arrived: arrivedCount,
      inProgress: inProgressCount
    },
    clock: date.formatClock(new Date()),
    warning: pendingCount ? `当前有 ${pendingCount} 组待到店，请及时核验预约码。` : ""
  };
}

function getHomeData() {
  return buildHomeData(readState());
}

function refreshHomeData() {
  return getHomeData();
}

function getTeams(selectedDateKey) {
  return buildTeamsData(readState(), selectedDateKey);
}

function getTeamRaw(state, teamId) {
  return state.teams.find((team) => team.id === teamId);
}

function getMyTeamRaw(state) {
  const now = new Date();
  const currentUser = state.currentUser || CURRENT_USER;
  return sortTeams(state.teams)
    .filter((team) => hasMember(team, currentUser.id))
    .filter((team) => [TEAM_STATUS.SCHEDULED, TEAM_STATUS.ARRIVED, TEAM_STATUS.OPEN, TEAM_STATUS.RECRUITING].includes(team.status))
    .filter((team) => new Date(team.startAt).getTime() + 24 * 60 * 60 * 1000 >= now.getTime())
    .find((team) => team.status !== TEAM_STATUS.UNFORMED);
}

function getTeam(teamId) {
  return buildTeamData(readState(), teamId);
}

function getMyReservation() {
  return buildReservationData(readState());
}

function assertCanBook(state, userId, startAt, excludeTeamId = "") {
  const activeTable = findActiveTable(state.teams, userId);
  if (activeTable) {
    throw new Error("你当前有已到店或正在进行的牌局，结束后才能再次预约");
  }
  const startTime = new Date(startAt).getTime();
  const sameTimeTeam = state.teams.find(
    (team) =>
      team.id !== excludeTeamId &&
      hasMember(team, userId) &&
      ![TEAM_STATUS.CANCELLED, TEAM_STATUS.UNFORMED, TEAM_STATUS.CLOSED].includes(team.status) &&
      Math.abs(new Date(team.startAt).getTime() - startTime) < 60000
  );
  if (sameTimeTeam) {
    throw new Error("你在该时段已有牌局");
  }
}

function createTeam(startAt) {
  const state = readState();
  const currentUser = state.currentUser || CURRENT_USER;
  const start = new Date(startAt);
  const joinDeadline = deadlineFor(start);
  if (Number.isNaN(start.getTime())) throw new Error("请选择有效的开始时间");
  if (start.getTime() < Date.now() + config.business.minimumLeadMinutes * 60000) {
    throw new Error("请选择至少30分钟后的时段");
  }
  assertCanBook(state, currentUser.id, start);

  const team = {
    id: `team-${Date.now()}`,
    startAt: start.toISOString(),
    joinDeadline: joinDeadline.toISOString(),
    status: TEAM_STATUS.RECRUITING,
    members: [makeMember(currentUser, true)],
    reservationCode: "",
    createdAt: new Date().toISOString(),
    arrivedAt: "",
    openedAt: ""
  };
  state.teams.push(team);
  notifyAdmin(state, {
    type: "TEAM_CREATED",
    level: "info",
    teamId: team.id,
    title: "新的组队预约",
    message: `${currentUser.name} 发起 ${date.formatDateText(team.startAt)} ${date.formatTime(team.startAt)} 的牌局，当前 1/4。`
  });
  writeState(state);
  return decorateTeam(team, state, state.currentUser);
}

function joinTeam(teamId) {
  const state = readState();
  const currentUser = state.currentUser || CURRENT_USER;
  const index = state.teams.findIndex((team) => team.id === teamId);
  if (index < 0) throw new Error("牌局不存在");
  const team = state.teams[index];
  assertCanBook(state, currentUser.id, team.startAt, team.id);
  const codes = state.teams.map((item) => item.reservationCode);
  const updated = addMember(team, currentUser, {
    generateCode: () => generateReservationCode(codes)
  });
  state.teams[index] = updated;
  const isFull = activeMembers(updated).length >= 4;
  notifyAdmin(state, {
    type: isFull ? "TEAM_FULL" : "MEMBER_JOINED",
    level: isFull ? "success" : "info",
    teamId: updated.id,
    title: isFull ? "组队成功" : "新的预约",
    message: isFull
      ? `${updated.members[0].name} 的 ${date.formatTime(updated.startAt)} 牌局已满 4 人，预约码 ${updated.reservationCode}。`
      : `${currentUser.name} 加入了 ${date.formatTime(updated.startAt)} 的牌局，当前 ${updated.members.length}/4。`
  });
  writeState(state);
  return decorateTeam(updated, state, state.currentUser);
}

function leaveTeam(teamId) {
  const state = readState();
  const currentUser = state.currentUser || CURRENT_USER;
  const index = state.teams.findIndex((team) => team.id === teamId);
  if (index < 0) throw new Error("牌局不存在");
  const current = state.teams[index];
  if (![TEAM_STATUS.RECRUITING, TEAM_STATUS.SCHEDULED].includes(current.status)) {
    throw new Error("当前状态不能退出，请联系管理员");
  }
  const previousCount = activeMembers(current).length;
  const updated = removeMember(current, currentUser.id);
  if (previousCount === 4 && activeMembers(updated).length === 3) {
    const startAt = new Date(updated.startAt).getTime();
    const extendedDeadline = Math.min(startAt, Date.now() + 15 * 60000);
    updated.status = TEAM_STATUS.RECRUITING;
    updated.joinDeadline = new Date(extendedDeadline).toISOString();
  }
  state.teams[index] = updated;
  notifyAdmin(state, {
    type: "MEMBER_LEFT",
    level: "warning",
    teamId: updated.id,
    title: "顾客退出组队",
    message: `${currentUser.name} 退出了 ${date.formatTime(updated.startAt)} 的牌局，当前 ${activeMembers(updated).length}/4，请及时跟进补位。`
  });
  writeState(state);
  return decorateTeam(updated, state, state.currentUser);
}

function getAdminOverview(selectedDateKey) {
  return buildAdminOverview(readState(), selectedDateKey);
}

function markAdminNotificationsRead() {
  const state = readState();
  state.notifications = (state.notifications || []).map((item) => ({
    ...item,
    read: true
  }));
  writeState(state);
  return getAdminOverview();
}

function findByReservationCode(code) {
  const normalized = String(code || "").replace(/\D/g, "").slice(0, 4);
  if (normalized.length !== 4) throw new Error("请输入四位预约码");
  const state = readState();
  const team = state.teams.find(
    (item) =>
      item.reservationCode === normalized &&
      [TEAM_STATUS.SCHEDULED, TEAM_STATUS.ARRIVED, TEAM_STATUS.NO_SHOW].includes(item.status)
  );
  if (!team) throw new Error("未找到有效预约，请核对预约码");
  return {
    team: decorateTeam(team, state, state.currentUser)
  };
}

function confirmArrival(teamId) {
  const state = readState();
  const team = getTeamRaw(state, teamId);
  if (!team) throw new Error("牌局不存在");
  if (![TEAM_STATUS.SCHEDULED, TEAM_STATUS.NO_SHOW].includes(team.status)) {
    throw new Error("当前预约状态不能确认到店");
  }
  team.status = TEAM_STATUS.ARRIVED;
  team.arrivedAt = new Date().toISOString();
  writeState(state);
  return decorateTeam(team, state, state.currentUser);
}

function startTeam(teamId) {
  const state = readState();
  const team = getTeamRaw(state, teamId);
  if (!team) throw new Error("牌局不存在");
  if (team.status !== TEAM_STATUS.ARRIVED) {
    throw new Error("请先确认顾客到店");
  }

  const now = new Date();
  team.status = TEAM_STATUS.OPEN;
  team.openedAt = now.toISOString();
  state.logs.unshift({
    id: `log-${Date.now()}`,
    action: "START_TEAM",
    teamId,
    at: now.toISOString()
  });
  writeState(state);
  return decorateTeam(team, state, state.currentUser);
}

function endTeam(teamId) {
  const state = readState();
  const team = getTeamRaw(state, teamId);
  if (!team) throw new Error("牌局不存在");
  if (team.status !== TEAM_STATUS.OPEN) {
    throw new Error("只有进行中的牌局可以结束");
  }
  const now = new Date();
  team.status = TEAM_STATUS.CLOSED;
  team.closedAt = now.toISOString();
  state.logs.unshift({
    id: `log-${now.getTime()}`,
    action: "END_TEAM",
    teamId,
    at: now.toISOString()
  });
  writeState(state);
  return getAdminOverview(date.formatDateKey(new Date()));
}

module.exports = {
  STORAGE_KEY,
  CURRENT_USER,
  readState,
  buildHomeData,
  buildTeamsData,
  buildTeamData,
  buildReservationData,
  buildAdminOverview,
  bootstrap,
  resetDemoData,
  getHomeData,
  refreshHomeData,
  getTeams,
  getTeam,
  getMyReservation,
  createTeam,
  joinTeam,
  leaveTeam,
  getAdminOverview,
  findByReservationCode,
  confirmArrival,
  startTeam,
  endTeam,
  markAdminNotificationsRead
};
