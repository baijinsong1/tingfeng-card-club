async function callCloud(action, payload = {}) {
  if (!wx.cloud || typeof wx.cloud.callFunction !== "function") {
    throw new Error("云服务暂时不可用");
  }

  const response = await wx.cloud.callFunction({
    name: "tingfengApi",
    data: {
      action,
      ...payload
    }
  });
  const result = response && response.result;
  if (!result || result.ok !== true) {
    const error = new Error(
      (result && result.message) || "云服务请求失败，请稍后重试"
    );
    error.code = (result && result.code) || "CLOUD_REQUEST_FAILED";
    throw error;
  }
  return result.data || {};
}

module.exports = {
  callCloud
};

