const { callCloud } = require("../cloud");
const {
  errorResult,
  isValidDateKey,
  isValidTime,
  searchTeams: buildSearch
} = require("../lib");

function createHandler(call = callCloud) {
  return async function searchTeams(input = {}) {
    const dateKey = String(input.dateKey || "").trim();
    const time = String(input.time || "").trim();
    if (dateKey && !isValidDateKey(dateKey)) {
      return errorResult("日期格式应为 YYYY-MM-DD，请重新确认。", "INVALID_DATE");
    }
    if (time && !isValidTime(time)) {
      return errorResult("时间格式应为 HH:mm，例如 20:00。", "INVALID_TIME");
    }

    try {
      const data = await call("getTeams", { selectedDateKey: dateKey });
      const result = buildSearch(data.state || {}, { dateKey, time });
      let message = "没有找到符合条件的可加入牌局。";
      if (result.bookingBlocked) {
        message = "你当前有已到店或正在进行的牌局，结束后才能预约新牌局。";
      } else if (result.teams.length) {
        message = `找到 ${result.teams.length} 个可加入牌局，可按开始时间查看详情。`;
      }
      return {
        isError: false,
        content: [{ type: "text", text: message }],
        structuredContent: result
      };
    } catch (error) {
      return errorResult("组队信息暂时无法查询，请稍后在小程序中重试。", error.code);
    }
  };
}

module.exports = createHandler();
module.exports.createHandler = createHandler;

