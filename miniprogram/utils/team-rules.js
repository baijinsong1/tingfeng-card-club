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

const STATUS_LABELS = {
  RECRUITING: "招募中",
  SCHEDULED: "已预约",
  ARRIVED: "已到店",
  OPEN: "已开台",
  CANCELLED: "已取消",
  UNFORMED: "未成团",
  NO_SHOW: "未到店",
  CLOSED: "已结束"
};

const ROOM_STATUS = {
  AVAILABLE: "AVAILABLE",
  OCCUPIED: "OCCUPIED"
};

function activeMembers(team) {
  return (team.members || []).filter((member) => member.state !== "LEFT");
}

function seatCount(team) {
  return activeMembers(team).length;
}

function remainingSeats(team) {
  return Math.max(0, 4 - seatCount(team));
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

function canJoinTeam(team, userId, now = new Date()) {
  if (!team) return { ok: false, reason: "牌局不存在" };
  if (team.status !== TEAM_STATUS.RECRUITING) return { ok: false, reason: "本局已停止招募" };
  if (new Date(team.joinDeadline).getTime() <= now.getTime()) return { ok: false, reason: "报名已截止" };
  if (remainingSeats(team) <= 0) return { ok: false, reason: "本局已满" };
  if (hasMember(team, userId)) return { ok: false, reason: "你已经在本局中" };
  return { ok: true, reason: "" };
}

function addMember(team, member, options = {}) {
  const now = options.now || new Date();
  const userId = member.id;
  const allowed = canJoinTeam(team, userId, now);
  if (!allowed.ok) {
    const error = new Error(allowed.reason);
    error.code = "JOIN_REJECTED";
    throw error;
  }

  const next = {
    ...team,
    members: [...activeMembers(team), { ...member, state: "ACTIVE", joinedAt: now.toISOString() }]
  };
  const count = activeMembers(next).length;
  next.status = count >= 4 ? TEAM_STATUS.SCHEDULED : TEAM_STATUS.RECRUITING;
  if (next.status === TEAM_STATUS.SCHEDULED && !next.reservationCode) {
    next.reservationCode = options.generateCode ? options.generateCode() : "";
  }
  return next;
}

function removeMember(team, userId, now = new Date()) {
  if ([TEAM_STATUS.OPEN, TEAM_STATUS.CLOSED, TEAM_STATUS.CANCELLED, TEAM_STATUS.UNFORMED].includes(team.status)) {
    const error = new Error("当前牌局不可退出");
    error.code = "LEAVE_REJECTED";
    throw error;
  }

  const members = activeMembers(team).filter((member) => member.id !== userId);
  const leavingMember = activeMembers(team).find((member) => member.id === userId);
  if (!leavingMember) {
    const error = new Error("你不在本局中");
    error.code = "NOT_A_MEMBER";
    throw error;
  }

  if (leavingMember.isCaptain && members.length) {
    members[0].isCaptain = true;
  }

  return {
    ...team,
    members,
    status: now.getTime() >= new Date(team.joinDeadline).getTime() && members.length < 4
      ? TEAM_STATUS.UNFORMED
      : members.length >= 4
        ? TEAM_STATUS.SCHEDULED
        : TEAM_STATUS.RECRUITING
  };
}

function generateReservationCode(existingCodes = [], random = Math.random) {
  const used = new Set(existingCodes.filter(Boolean));
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const code = String(1000 + Math.floor(random() * 9000));
    if (!used.has(code)) return code;
  }
  throw new Error("预约码生成失败");
}

function statusLabel(status) {
  return STATUS_LABELS[status] || status;
}

function sortTeams(teams) {
  return [...teams].sort((a, b) => new Date(a.startAt) - new Date(b.startAt));
}

module.exports = {
  TEAM_STATUS,
  ROOM_STATUS,
  STATUS_LABELS,
  activeMembers,
  seatCount,
  remainingSeats,
  hasMember,
  findActiveTable,
  canJoinTeam,
  addMember,
  removeMember,
  generateReservationCode,
  statusLabel,
  sortTeams
};
