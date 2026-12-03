const { callCloud } = require("../cloud");
const {
  buildMyReservation,
  buildReservationHandoff,
  errorResult
} = require("../lib");

function createHandler(call = callCloud) {
  return async function prepareLeaveTeam() {
    try {
      const data = await call("getMyReservation");
      const result = buildMyReservation(data.state || {});
      if (!result.hasReservation) {
        return {
          isError: false,
          content: [{ type: "text", text: "你当前没有可以退出的牌局。" }],
          structuredContent: result
        };
      }
      return {
        isError: false,
        content: [
          {
            type: "text",
            text: `已打开“我的预约”，请在小程序中确认退出 ${result.team.label}。`
          }
        ],
        structuredContent: {
          ...result,
          requiresConfirmation: true
        },
        handoff: () => buildReservationHandoff()
      };
    } catch (error) {
      return errorResult("预约信息暂时无法查询，请稍后重试。", error.code);
    }
  };
}

module.exports = createHandler();
module.exports.createHandler = createHandler;

