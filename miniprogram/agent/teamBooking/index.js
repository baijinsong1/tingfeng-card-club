const searchTeams = require("./apis/searchTeams");
const getMyReservation = require("./apis/getMyReservation");
const prepareCreateTeam = require("./apis/prepareCreateTeam");
const prepareJoinTeam = require("./apis/prepareJoinTeam");
const prepareLeaveTeam = require("./apis/prepareLeaveTeam");

if (wx.modelContext && typeof wx.modelContext.createSkill === "function") {
  const skill = wx.modelContext.createSkill("/agent/teamBooking");
  skill.registerAPI("searchTeams", searchTeams);
  skill.registerAPI("getMyReservation", getMyReservation);
  skill.registerAPI("prepareCreateTeam", prepareCreateTeam);
  skill.registerAPI("prepareJoinTeam", prepareJoinTeam);
  skill.registerAPI("prepareLeaveTeam", prepareLeaveTeam);
}

