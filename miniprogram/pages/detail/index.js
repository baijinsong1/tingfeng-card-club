const store = require("../../services/store");
const { getLayoutMetrics, showError } = require("../../utils/ui");

Page({
  data: {
    statusBarHeight: 24,
    teamId: "",
    team: null,
    activeTable: null,
    loading: true,
    joining: false
  },

  onLoad(options) {
    this.setData({
      statusBarHeight: getLayoutMetrics().statusBarHeight,
      teamId: options.id || ""
    });
    wx.showShareMenu({ menus: ["shareAppMessage"] });
  },

  async onShow() {
    await this.loadTeam();
  },

  async loadTeam() {
    try {
      const result = await store.getTeam(this.data.teamId);
      this.setData({
        team: result.team,
        activeTable: result.activeTable,
        teamId: result.team ? result.team.id : "",
        loading: false
      });
    } catch (error) {
      this.setData({ loading: false });
      showError(error, "牌局加载失败");
    }
  },

  goBack() {
    const pages = getCurrentPages();
    if (pages.length > 1) {
      wx.navigateBack();
    } else {
      wx.switchTab({ url: "/pages/teams/index" });
    }
  },

  async joinTeam() {
    if (this.data.joining || !this.data.team) return;
    if (this.data.activeTable) {
      wx.showToast({
        title: "当前牌局进行中，结束后可再次预约",
        icon: "none"
      });
      return;
    }
    if (!this.data.team.isRecruiting) return;
    this.setData({ joining: true });
    try {
      try {
        await store.requestUserSubscription();
      } catch (subscriptionError) {
        console.warn("Subscribe message request skipped", subscriptionError);
      }
      const team = await store.joinTeam(this.data.team.id);
      wx.showToast({
        title: team.isFull ? "四位到齐，预约已成团" : "已加入牌局",
        icon: "none"
      });
      if (team.isFull) {
        setTimeout(() => {
          wx.switchTab({ url: "/pages/reservation/index" });
        }, 420);
      } else {
        this.setData({ team, joining: false });
      }
    } catch (error) {
      this.setData({ joining: false });
      showError(error, "加入牌局失败");
    }
  },

  openReservation() {
    wx.switchTab({ url: "/pages/reservation/index" });
  },

  shareTeam() {
    wx.showToast({ title: "请点击右上角分享", icon: "none" });
  },

  onShareAppMessage() {
    const team = this.data.team;
    return {
      title: team
        ? `${team.dateShort} ${team.timeLabel}，还差 ${team.remaining} 位牌友，来听风牌社开局`
        : "来听风牌社组一局",
      path: team ? `/pages/detail/index?id=${team.id}` : "/pages/home/index",
      imageUrl: "/assets/tingfeng-share.jpg"
    };
  }
});
