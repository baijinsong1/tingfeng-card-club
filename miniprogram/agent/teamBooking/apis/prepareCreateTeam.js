const {
  buildCreateHandoff,
  errorResult,
  isValidDateKey,
  isValidTime
} = require("../lib");

function createHandler() {
  return async function prepareCreateTeam(input = {}) {
    const dateKey = String(input.dateKey || "").trim();
    const time = String(input.time || "").trim();
    if (!isValidDateKey(dateKey)) {
      return errorResult("请先提供有效的开始日期，格式为 YYYY-MM-DD。", "INVALID_DATE");
    }
    if (!isValidTime(time)) {
      return errorResult("请先提供有效的开始时间，例如 20:00。", "INVALID_TIME");
    }

    const handoff = buildCreateHandoff(dateKey, time);
    return {
      isError: false,
      content: [
        {
          type: "text",
          text: `已打开 ${dateKey} ${time} 的组队创建页面，请在小程序中确认发起。`
        }
      ],
      structuredContent: {
        dateKey,
        time,
        label: `${dateKey} ${time}`,
        requiresConfirmation: true,
        pagePath: "/pages/teams/index"
      },
      handoff: () => handoff
    };
  };
}

module.exports = createHandler();
module.exports.createHandler = createHandler;

