const { callCloud } = require("../cloud");
const { buildMyReservation, errorResult } = require("../lib");

function createHandler(call = callCloud) {
  return async function getMyReservation() {
    try {
      const data = await call("getMyReservation");
      const result = buildMyReservation(data.state || {});
      const [path, query = ""] = result.hasReservation
        ? result.team.pagePath.split("?")
        : [];
      return {
        isError: false,
        content: [
          {
            type: "text",
            text: result.hasReservation
              ? `你有一个${result.team.statusLabel}牌局：${result.team.label}，当前 ${result.team.count}/4 人。`
              : "你当前没有有效预约。"
          }
        ],
        structuredContent: result,
        ...(result.hasReservation
          ? {
              handoff: () => ({ path, query })
            }
          : {})
      };
    } catch (error) {
      return errorResult("预约信息暂时无法查询，请稍后在“我的预约”中重试。", error.code);
    }
  };
}

module.exports = createHandler();
module.exports.createHandler = createHandler;

