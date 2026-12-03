const { callCloud } = require("../cloud");
const {
  buildDetailHandoff,
  errorResult,
  normalizeTeam
} = require("../lib");

function createHandler(call = callCloud) {
  return async function prepareJoinTeam(input = {}) {
    const teamId = String(input.teamId || "").trim();
    if (!teamId) {
      return errorResult("请先选择要加入的牌局。", "MISSING_TEAM_ID");
    }

    try {
      const data = await call("getTeam", { teamId });
      const source = data.state || {};
      const rawTeam = (source.teams || []).find((team) => team.id === teamId);
      if (!rawTeam) {
        return errorResult("该牌局不存在，请重新查询。", "TEAM_NOT_FOUND");
      }
      const team = normalizeTeam(rawTeam, source.currentUser && source.currentUser.id);
      if (!team.canJoin) {
        return errorResult("该牌局已停止招募或已满员，请选择其他牌局。", "TEAM_CLOSED");
      }
      return {
        isError: false,
        content: [
          {
            type: "text",
            text: `已打开 ${team.label} 的牌局详情，请在小程序中确认加入。`
          }
        ],
        structuredContent: {
          ...team,
          requiresConfirmation: true
        },
        handoff: () => buildDetailHandoff(teamId)
      };
    } catch (error) {
      return errorResult("牌局信息暂时无法查询，请稍后重试。", error.code);
    }
  };
}

module.exports = createHandler();
module.exports.createHandler = createHandler;

