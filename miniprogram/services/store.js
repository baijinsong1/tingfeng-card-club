const config = require("../config/index");
const cloud = require("./cloud-client");
const local = require("./local-store");

function useCloud() {
  return cloud.canUseCloud();
}

function cloudState(result) {
  if (!result || !result.state) {
    throw new Error("云服务返回的数据不完整");
  }
  return result.state;
}

function withLocalFallback(remote, localOperation) {
  return remote.catch((error) => {
    if (!cloud.shouldFallback(error)) throw error;
    console.warn("云开发不可用，已切换到本地演示数据", error);
    return localOperation();
  });
}

async function requestSubscription(channel, templateId) {
  if (!templateId) {
    return {
      ok: false,
      reason: "订阅消息模板尚未配置"
    };
  }
  if (!useCloud()) {
    return {
      ok: false,
      reason: "本地演示模式不发送微信订阅消息"
    };
  }

  const permission = await cloud.requestSubscribeMessage(templateId);
  if (!permission.accepted) {
    return {
      ok: false,
      reason: "未获得订阅授权"
    };
  }
  await cloud.call("subscribe", {
    channel,
    templateId
  });
  return { ok: true, reason: "" };
}

function bootstrap() {
  if (!useCloud()) return local.bootstrap();
  return withLocalFallback(cloud.call("bootstrap"), () => local.bootstrap());
}

function resetDemoData() {
  return local.resetDemoData();
}

function getHomeData() {
  if (!useCloud()) return local.getHomeData();
  return withLocalFallback(
    cloud.call("getHome").then((result) => local.buildHomeData(cloudState(result))),
    () => local.getHomeData()
  );
}

function refreshHomeData() {
  return getHomeData();
}

function getTeams(selectedDateKey) {
  if (!useCloud()) return local.getTeams(selectedDateKey);
  return withLocalFallback(
    cloud
      .call("getTeams", { selectedDateKey })
      .then((result) => local.buildTeamsData(cloudState(result), selectedDateKey)),
    () => local.getTeams(selectedDateKey)
  );
}

function getTeam(teamId) {
  if (!useCloud()) return local.getTeam(teamId);
  return withLocalFallback(
    cloud
      .call("getTeam", { teamId })
      .then((result) => local.buildTeamData(cloudState(result), teamId)),
    () => local.getTeam(teamId)
  );
}

function getMyReservation() {
  if (!useCloud()) return local.getMyReservation();
  return withLocalFallback(
    cloud
      .call("getMyReservation")
      .then((result) => local.buildReservationData(cloudState(result))),
    () => local.getMyReservation()
  );
}

function createTeam(startAt) {
  if (!useCloud()) return local.createTeam(startAt);
  return withLocalFallback(
    cloud.call("createTeam", { startAt }).then((result) =>
      local.buildTeamData(cloudState(result), result.teamId).team
    ),
    () => local.createTeam(startAt)
  );
}

function joinTeam(teamId) {
  if (!useCloud()) return local.joinTeam(teamId);
  return withLocalFallback(
    cloud.call("joinTeam", { teamId }).then((result) =>
      local.buildTeamData(cloudState(result), result.teamId).team
    ),
    () => local.joinTeam(teamId)
  );
}

function leaveTeam(teamId) {
  if (!useCloud()) return local.leaveTeam(teamId);
  return withLocalFallback(
    cloud.call("leaveTeam", { teamId }).then((result) =>
      local.buildTeamData(cloudState(result), result.teamId).team
    ),
    () => local.leaveTeam(teamId)
  );
}

function getAdminOverview(selectedDateKey) {
  if (!useCloud()) {
    return {
      ...local.getAdminOverview(selectedDateKey),
      adminAuthorized: true
    };
  }
  return withLocalFallback(
    cloud.call("getAdminOverview", { selectedDateKey }).then((result) => ({
      ...local.buildAdminOverview(cloudState(result), selectedDateKey),
      adminAuthorized: true,
      adminSubscribed: Boolean(result.adminSubscribed)
    })),
    () => ({
      ...local.getAdminOverview(selectedDateKey),
      adminAuthorized: true
    })
  );
}

function markAdminNotificationsRead() {
  if (!useCloud()) return local.markAdminNotificationsRead();
  return withLocalFallback(
    cloud.call("markAdminNotificationsRead").then((result) =>
      local.buildAdminOverview(cloudState(result), result.dateKey)
    ),
    () => local.markAdminNotificationsRead()
  );
}

function findByReservationCode(code) {
  if (!useCloud()) return local.findByReservationCode(code);
  return withLocalFallback(
    cloud.call("findByReservationCode", { code }).then((result) => {
      const state = cloudState(result);
      return {
        team: local.buildTeamData(state, result.teamId).team,
        rooms: state.rooms.map((room) => ({ ...room }))
      };
    }),
    () => local.findByReservationCode(code)
  );
}

function confirmArrival(teamId) {
  if (!useCloud()) return local.confirmArrival(teamId);
  return withLocalFallback(
    cloud.call("confirmArrival", { teamId }).then((result) =>
      local.buildTeamData(cloudState(result), result.teamId).team
    ),
    () => local.confirmArrival(teamId)
  );
}

function openTeamInRoom(teamId, roomId) {
  if (!useCloud()) return local.openTeamInRoom(teamId, roomId);
  return withLocalFallback(
    cloud.call("openTeamInRoom", { teamId, roomId }).then((result) => {
      const state = cloudState(result);
      return {
        team: local.buildTeamData(state, result.teamId).team,
        room: state.rooms.find((room) => String(room.id) === String(roomId))
      };
    }),
    () => local.openTeamInRoom(teamId, roomId)
  );
}

function setRoomStatus(roomId, status) {
  if (!useCloud()) return local.setRoomStatus(roomId, status);
  return withLocalFallback(
    cloud.call("setRoomStatus", { roomId, status }).then((result) => ({
      ...local.buildAdminOverview(cloudState(result), result.dateKey),
      adminAuthorized: true
    })),
    () => local.setRoomStatus(roomId, status)
  );
}

function bindAdmin(setupCode) {
  if (!useCloud()) return Promise.resolve({ ok: true });
  return withLocalFallback(cloud.call("bindAdmin", { setupCode }), () => ({ ok: true }));
}

function requestAdminSubscription() {
  return requestSubscription("admin", config.subscriptions.adminTemplateId);
}

function requestUserSubscription() {
  return requestSubscription("user", config.subscriptions.teamTemplateId);
}

module.exports = {
  STORAGE_KEY: local.STORAGE_KEY,
  CURRENT_USER: local.CURRENT_USER,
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
  openTeamInRoom,
  setRoomStatus,
  markAdminNotificationsRead,
  bindAdmin,
  requestAdminSubscription,
  requestUserSubscription,
  isCloudMode: useCloud
};
