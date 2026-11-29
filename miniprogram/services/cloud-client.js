const config = require("../config/index");

let initialized = false;
let fallbackActive = false;
let hasSuccessfulCall = false;

function canUseCloud() {
  return Boolean(
    config.cloud.enabled &&
      !fallbackActive &&
      typeof wx !== "undefined" &&
      wx.cloud &&
      typeof wx.cloud.callFunction === "function"
  );
}

function initialize() {
  if (!canUseCloud() || initialized) return canUseCloud();
  const options = {};
  if (config.cloud.environmentId) {
    options.env = config.cloud.environmentId;
  } else if (wx.cloud.DYNAMIC_CURRENT_ENV) {
    options.env = wx.cloud.DYNAMIC_CURRENT_ENV;
  }
  wx.cloud.init(options);
  initialized = true;
  return true;
}

function normalizeCloudError(error) {
  if (error && error.code) return error;
  const normalized = new Error(
    error && error.message
      ? error.message
      : "云服务暂时不可用，请稍后重试"
  );
  normalized.code = "CLOUD_CALL_FAILED";
  return normalized;
}

function isInfrastructureError(error) {
  const message = String((error && (error.message || error.errMsg)) || "");
  return [
    "Environment not found",
    "environment not found",
    "未选择环境",
    "环境不存在",
    "cloud API isn't enabled",
    "Cloud API isn't enabled",
    "FunctionName",
    "function not found",
    "Function not found",
    "cloud.callFunction:fail",
    "CLOUD_UNAVAILABLE",
    "-501000",
    "-604100"
  ].some((fragment) => message.includes(fragment));
}

function shouldFallback(error) {
  return !hasSuccessfulCall && isInfrastructureError(error);
}

async function call(action, payload = {}) {
  try {
    if (!initialize()) {
      const error = new Error("当前运行环境未启用微信云开发");
      error.code = "CLOUD_UNAVAILABLE";
      throw error;
    }
  } catch (error) {
    throw normalizeCloudError(error);
  }

  let response;
  try {
    response = await wx.cloud.callFunction({
      name: config.cloud.functionName,
      data: {
        action,
        ...payload
      }
    });
  } catch (error) {
    const normalized = normalizeCloudError(error);
    if (shouldFallback(normalized)) fallbackActive = true;
    throw normalized;
  }

  const result = response && response.result;
  hasSuccessfulCall = true;
  if (!result || result.ok !== true) {
    const error = new Error(
      (result && result.message) || "云服务请求失败，请稍后重试"
    );
    error.code = (result && result.code) || "CLOUD_REQUEST_FAILED";
    if (shouldFallback(error)) fallbackActive = true;
    throw error;
  }
  return result.data || {};
}

function requestSubscribeMessage(templateId) {
  return new Promise((resolve, reject) => {
    if (!templateId) {
      resolve({ configured: false, accepted: false });
      return;
    }
    if (typeof wx === "undefined" || typeof wx.requestSubscribeMessage !== "function") {
      resolve({ configured: true, accepted: false });
      return;
    }
    wx.requestSubscribeMessage({
      tmplIds: [templateId],
      success(result) {
        resolve({
          configured: true,
          accepted: result[templateId] === "accept"
        });
      },
      fail(error) {
        reject(error);
      }
    });
  });
}

module.exports = {
  canUseCloud,
  initialize,
  call,
  requestSubscribeMessage,
  shouldFallback
};
