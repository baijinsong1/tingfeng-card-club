const business = require("./business.generated");

const CHINA_OFFSET_MS = 8 * 60 * 60 * 1000;
const ACTIVE_STATUSES = ["RECRUITING", "SCHEDULED", "ARRIVED", "OPEN"];
const BOOKABLE_STATUSES = ["RECRUITING"];
const WEEKDAYS = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

function pad(value) {
  return String(value).padStart(2, "0");
}

function chinaParts(value) {
  const source = new Date(value);
  const date = new Date(source.getTime() + CHINA_OFFSET_MS);
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
    hour: date.getUTCHours(),
    minute: date.getUTCMinutes(),
    weekday: date.getUTCDay()
  };
}

function formatDateKey(value) {
  const parts = chinaParts(value);
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`;
}

function formatDateLabel(value) {
  const parts = chinaParts(value);
  return `${pad(parts.month)}月${pad(parts.day)}日 ${WEEKDAYS[parts.weekday]}`;
}

function formatTime(value) {
  const parts = chinaParts(value);
  return `${pad(parts.hour)}:${pad(parts.minute)}`;
}

function isValidDateKey(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ""))) return false;
  const parsed = new Date(`${value}T00:00:00+08:00`);
  return !Number.isNaN(parsed.getTime()) && formatDateKey(parsed) === value;
}

function isValidTime(value) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(value || ""));
}

function activeMembers(team) {
  return (team.members || []).filter((member) => member.state !== "LEFT");
}

function hasMember(team, userId) {
  return activeMembers(team).some((member) => member.id === userId);
}

function statusLabel(status) {
  return (
    {
      RECRUITING: "招募中",
      SCHEDULED: "已成团",
      ARRIVED: "已到店",
      OPEN: "进行中",
      CANCELLED: "已取消",
      UNFORMED: "未成团",
      NO_SHOW: "待确认",
      CLOSED: "已结束"
    }[status] || status
  );
}

function findActiveTable(teams, userId) {
  return (teams || []).find(
    (team) => hasMember(team, userId) && ["ARRIVED", "OPEN"].includes(team.status)
  );
}

function normalizeTeam(team, userId, now = new Date()) {
  const members = activeMembers(team);
  const count = members.length;
  const remaining = Math.max(0, business.maxTeamSize - count);
  const beforeDeadline = now.getTime() < new Date(team.joinDeadline).getTime();
  const canJoin =
    team.status === "RECRUITING" &&
    beforeDeadline &&
    remaining > 0 &&
    !hasMember(team, userId);

  return {
    teamId: team.id,
    dateKey: formatDateKey(team.startAt),
    dateLabel: formatDateLabel(team.startAt),
    time: formatTime(team.startAt),
    status: team.status,
    statusLabel: statusLabel(team.status),
    count,
    remaining,
    canJoin,
    captainName: members[0] ? members[0].name : "",
    label: `${formatDateLabel(team.startAt)} ${formatTime(team.startAt)}`,
    pagePath: `/pages/detail/index?id=${encodeURIComponent(team.id)}`
  };
}

function searchTeams(source, options = {}) {
  const teams = Array.isArray(source.teams) ? source.teams : [];
  const userId = source.currentUser && source.currentUser.id;
  const now = options.now || new Date();
  const dateKey = options.dateKey || "";
  const time = options.time || "";
  const activeTable = findActiveTable(teams, userId);
  const results = teams
    .filter((team) => BOOKABLE_STATUSES.includes(team.status))
    .filter((team) => now.getTime() < new Date(team.joinDeadline).getTime())
    .filter((team) => !dateKey || formatDateKey(team.startAt) === dateKey)
    .filter((team) => !time || formatTime(team.startAt) === time)
    .map((team) => normalizeTeam(team, userId, now))
    .filter((team) => team.canJoin)
    .sort((left, right) => left.dateKey.localeCompare(right.dateKey) || left.time.localeCompare(right.time));

  return {
    dateKey,
    time,
    bookingBlocked: Boolean(activeTable),
    activeTable: activeTable ? normalizeTeam(activeTable, userId, now) : null,
    teams: results
  };
}

function findMyTeam(source) {
  const teams = Array.isArray(source.teams) ? source.teams : [];
  const userId = source.currentUser && source.currentUser.id;
  return (
    teams
      .filter((team) => ACTIVE_STATUSES.includes(team.status) && hasMember(team, userId))
      .sort((left, right) => new Date(left.startAt) - new Date(right.startAt))[0] || null
  );
}

function buildMyReservation(source, now = new Date()) {
  const rawTeam = findMyTeam(source);
  if (!rawTeam) return { hasReservation: false };
  const team = normalizeTeam(rawTeam, source.currentUser && source.currentUser.id, now);
  return {
    hasReservation: true,
    team: {
      ...team,
      pagePath:
        rawTeam.status === "RECRUITING"
          ? team.pagePath
          : "/pages/reservation/index"
    }
  };
}

function buildCreateHandoff(dateKey, time) {
  return {
    path: "/pages/teams/index",
    query: `intent=create&dateKey=${encodeURIComponent(dateKey)}&time=${encodeURIComponent(time)}`
  };
}

function buildDetailHandoff(teamId) {
  return {
    path: "/pages/detail/index",
    query: `id=${encodeURIComponent(teamId)}`
  };
}

function buildReservationHandoff() {
  return {
    path: "/pages/reservation/index",
    query: ""
  };
}

function errorResult(message, code = "AGENT_REQUEST_FAILED") {
  return {
    isError: true,
    content: [{ type: "text", text: message }],
    structuredContent: { code }
  };
}

module.exports = {
  ACTIVE_STATUSES,
  formatDateKey,
  formatDateLabel,
  formatTime,
  isValidDateKey,
  isValidTime,
  activeMembers,
  hasMember,
  statusLabel,
  normalizeTeam,
  searchTeams,
  findMyTeam,
  buildMyReservation,
  buildCreateHandoff,
  buildDetailHandoff,
  buildReservationHandoff,
  errorResult
};

