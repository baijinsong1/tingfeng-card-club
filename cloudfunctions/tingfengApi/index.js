const cloud = require("wx-server-sdk");
const core = require("./core");

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const COLLECTION = "club_states";
const DOCUMENT_ID = "main";

function responseError(error) {
  return {
    ok: false,
    code: error.code || "SERVER_ERROR",
    message: error.message || "服务暂时不可用，请稍后重试"
  };
}

function operationError(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

function isNotFound(error) {
  return Boolean(
    error &&
      (error.errCode === -1 ||
        error.errCode === "DATABASE_DOCUMENT_NOT_FOUND" ||
        /not exist|not found|不存在/i.test(error.message || ""))
  );
}

async function ensureState() {
  try {
    const result = await db.collection(COLLECTION).doc(DOCUMENT_ID).get();
    if (result.data && result.data.payload) return;
  } catch (error) {
    if (!isNotFound(error)) throw error;
  }

  try {
    await db.collection(COLLECTION).doc(DOCUMENT_ID).set({
      data: {
        payload: core.createInitialState(),
        revision: 1,
        updatedAt: new Date().toISOString()
      }
    });
  } catch (error) {
    // Another cold instance may have initialized the document concurrently.
    console.warn("Cloud state initialization raced", error);
  }
}

async function readState() {
  await ensureState();
  const result = await db.collection(COLLECTION).doc(DOCUMENT_ID).get();
  return core.normalizeState(result.data.payload);
}

async function transact(mutator) {
  await ensureState();
  return db.runTransaction(async (transaction) => {
    const snapshot = await transaction
      .collection(COLLECTION)
      .doc(DOCUMENT_ID)
      .get();
    const state = core.normalizeState(snapshot.data.payload);
    const output = mutator(state);
    const revision = Number(snapshot.data.revision || 0) + 1;
    await transaction
      .collection(COLLECTION)
      .doc(DOCUMENT_ID)
      .update({
        data: {
          payload: output.state,
          revision,
          updatedAt: new Date().toISOString()
        }
      });
    return {
      state: output.state,
      result: output.result || {}
    };
  });
}

function isAdmin(state, userId) {
  return state.admins.includes(userId);
}

function assertAdmin(state, userId) {
  if (!isAdmin(state, userId)) {
    throw operationError(
      "NOT_ADMIN",
      "当前微信不是门店管理员，请先使用管理员绑定码完成绑定"
    );
  }
}

function configuredTemplateId(channel) {
  return channel === "admin"
    ? process.env.ADMIN_SUBSCRIBE_TEMPLATE_ID || ""
    : process.env.USER_SUBSCRIBE_TEMPLATE_ID || "";
}

function fieldKey(name, fallback) {
  return process.env[name] || fallback;
}

function clampThing(value, length = 20) {
  return Array.from(String(value || "")).slice(0, length).join("");
}

function templateData(event) {
  const keys = {
    title: fieldKey("SUBSCRIBE_TITLE_FIELD", "thing1"),
    time: fieldKey("SUBSCRIBE_TIME_FIELD", "time2"),
    detail: fieldKey("SUBSCRIBE_DETAIL_FIELD", "thing3"),
    code: fieldKey("SUBSCRIBE_CODE_FIELD", "thing4")
  };
  const data = {
    [keys.title]: { value: clampThing(event.title) },
    [keys.time]: { value: core.chinaDateTimeLabel(event.startAt) },
    [keys.detail]: { value: clampThing(event.detail) }
  };
  data[keys.code] = {
    value: clampThing(
      event.reservationCode ? `预约码${event.reservationCode}` : "到店核验"
    )
  };
  return data;
}

async function claimSubscription(userId, channel) {
  const templateId = configuredTemplateId(channel);
  if (!templateId) return "";
  return transact((state) => {
    const subscription = [...state.subscriptions]
      .reverse()
      .find(
        (item) =>
          item.userId === userId &&
          item.channel === channel &&
          item.templateId === templateId &&
          Number(item.remaining || 0) > 0
      );
    if (!subscription) return { state, result: { claimed: "" } };
    subscription.remaining = 0;
    subscription.usedAt = new Date().toISOString();
    return { state, result: { claimed: templateId } };
  }).then((result) => result.result.claimed);
}

async function restoreSubscription(userId, channel, templateId) {
  if (!templateId) return;
  await transact((state) => {
    const subscription = [...state.subscriptions]
      .reverse()
      .find(
        (item) =>
          item.userId === userId &&
          item.channel === channel &&
          item.templateId === templateId
      );
    if (subscription) {
      subscription.remaining = 1;
      delete subscription.usedAt;
    }
    return { state, result: {} };
  });
}

async function sendSubscription(userId, channel, event) {
  const templateId = await claimSubscription(userId, channel);
  if (!templateId) return { sent: false, reason: "NO_SUBSCRIPTION" };
  try {
    await cloud.openapi.subscribeMessage.send({
      touser: userId,
      templateId,
      page: String(event.page || "pages/home/index").replace(/^\//, ""),
      data: templateData(event),
      miniprogramState: process.env.MINIPROGRAM_STATE || "developer"
    });
    return { sent: true };
  } catch (error) {
    await restoreSubscription(userId, channel, templateId);
    console.error("Subscribe message delivery failed", error);
    return { sent: false, reason: error.message };
  }
}

async function deliverEvents(events, state) {
  for (const event of events || []) {
    const recipients =
      event.channel === "admin" ? state.admins : event.memberIds || [];
    const uniqueRecipients = [...new Set(recipients)];
    for (const userId of uniqueRecipients) {
      await sendSubscription(userId, event.channel, event);
    }
  }
}

async function dispatch({ action, payload, userId }) {
  if (action === "bootstrap") {
    await ensureState();
    return {};
  }

  if (action === "bindAdmin") {
    const setupCode = process.env.ADMIN_SETUP_CODE || "";
    if (!setupCode) {
      throw operationError(
        "ADMIN_SETUP_UNAVAILABLE",
        "云函数尚未配置管理员绑定码"
      );
    }
    const current = await readState();
    if (isAdmin(current, userId)) return { admin: true };
    if (String(payload.setupCode || "") !== setupCode) {
      throw operationError("INVALID_ADMIN_CODE", "管理员绑定码不正确");
    }
    const transaction = await transact((state) => core.bindAdmin(state, userId));
    return transaction.result;
  }

  if (action === "subscribe") {
    const channel = payload.channel;
    if (!["admin", "user"].includes(channel)) {
      throw operationError("INVALID_CHANNEL", "无效的订阅类型");
    }
    const expectedTemplate = configuredTemplateId(channel);
    if (!expectedTemplate) {
      throw operationError(
        "TEMPLATE_NOT_CONFIGURED",
        "订阅消息模板尚未在云函数中配置"
      );
    }
    if (payload.templateId !== expectedTemplate) {
      throw operationError("TEMPLATE_MISMATCH", "订阅消息模板不匹配");
    }
    const current = await readState();
    if (channel === "admin") assertAdmin(current, userId);
    const transaction = await transact((state) =>
      core.addSubscription(state, core.makeUser(userId), {
        channel,
        templateId: expectedTemplate
      })
    );
    return transaction.result;
  }

  if (action === "getHome" || action === "getMyReservation") {
    const state = await readState();
    return {
      state: core.publicState(state, userId)
    };
  }

  if (action === "getTeams") {
    const state = await readState();
    return {
      state: core.publicState(state, userId)
    };
  }

  if (action === "getTeam") {
    const state = await readState();
    return {
      state: core.publicState(state, userId)
    };
  }

  if (
    ["createTeam", "joinTeam", "leaveTeam"].includes(action)
  ) {
    const transaction = await transact((state) => {
      const user = core.makeUser(userId);
      if (action === "createTeam") {
        return core.createTeam(state, user, payload);
      }
      if (action === "joinTeam") {
        return core.joinTeam(state, user, payload);
      }
      return core.leaveTeam(state, user, payload);
    });
    await deliverEvents(transaction.result.events, transaction.state);
    return {
      state: core.publicState(transaction.state, userId),
      teamId: transaction.result.teamId
    };
  }

  const adminState = await readState();
  assertAdmin(adminState, userId);

  if (action === "getAdminOverview") {
    const templateId = configuredTemplateId("admin");
    const adminSubscribed = adminState.subscriptions.some(
      (item) =>
        item.userId === userId &&
        item.channel === "admin" &&
        item.templateId === templateId &&
        Number(item.remaining || 0) > 0
    );
    return {
      state: core.publicState(adminState, userId, true),
      adminSubscribed
    };
  }

  if (action === "markAdminNotificationsRead") {
    const transaction = await transact((state) =>
      core.markAdminNotificationsRead(state)
    );
    return {
      state: core.publicState(transaction.state, userId, true),
      dateKey: core.chinaDateKey(new Date())
    };
  }

  if (action === "findByReservationCode") {
    const output = core.findByReservationCode(adminState, payload);
    return {
      state: core.publicState(output.state, userId, true),
      teamId: output.result.teamId
    };
  }

  if (!["confirmArrival", "openTeamInRoom", "setRoomStatus"].includes(action)) {
    throw operationError("UNKNOWN_ACTION", "未知操作");
  }

  const transaction = await transact((state) => {
    if (action === "confirmArrival") {
      return core.confirmArrival(state, payload);
    }
    if (action === "openTeamInRoom") {
      return core.openTeamInRoom(state, payload);
    }
    return core.setRoomStatus(state, payload);
  });
  await deliverEvents(transaction.result.events, transaction.state);
  return {
    state: core.publicState(transaction.state, userId, true),
    teamId: transaction.result.teamId || payload.teamId,
    dateKey: core.chinaDateKey(new Date())
  };
}

exports.main = async (event) => {
  try {
    const context = cloud.getWXContext();
    if (!context.OPENID) {
      throw operationError("UNAUTHENTICATED", "无法识别当前微信用户");
    }
    return {
      ok: true,
      data: await dispatch({
        action: event.action,
        payload: event,
        userId: context.OPENID
      })
    };
  } catch (error) {
    console.error("tingfengApi failed", error);
    return responseError(error);
  }
};
