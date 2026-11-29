const config = require("../../config/index");
const store = require("../../services/store");
const { getLayoutMetrics, syncTabBar, showError } = require("../../utils/ui");

Page({
  data: {
    statusBarHeight: 24,
    team: null,
    loading: true,
    adminEntryEnabled: config.features.adminEntryEnabled
  },

  onLoad() {
    this.setData({ statusBarHeight: getLayoutMetrics().statusBarHeight });
  },

  onShow() {
    syncTabBar(this, 2);
    this.loadReservation();
  },

  loadReservation() {
    try {
      const result = store.getMyReservation();
      this.setData({
        team: result.team,
        loading: false
      });
    } catch (error) {
      this.setData({ loading: false });
      showError(error, "预约加载失败");
    }
  },

  copyCode() {
    if (!this.data.team || !this.data.team.reservationCode) return;
    wx.setClipboardData({
      data: this.data.team.reservationCode
    });
  },

  contactStore() {
    wx.showModal({
      title: "联系听风牌社",
      content: "到店后向前台出示预约码。如需调整预约，请联系现场管理员。",
      showCancel: false,
      confirmText: "知道了",
      confirmColor: "#123B34"
    });
  },

  goTeams() {
    wx.switchTab({ url: "/pages/teams/index" });
  },

  goHome() {
    wx.switchTab({ url: "/pages/home/index" });
  },

  goAdmin() {
    wx.navigateTo({ url: "/pages/admin/index" });
  },

  onPullDownRefresh() {
    this.loadReservation();
    wx.stopPullDownRefresh();
  },

  onShareAppMessage() {
    const team = this.data.team;
    return {
      title: team ? `${team.dateShort} ${team.timeLabel}，来听风牌社开局` : "来听风牌社组一局",
      path: "/pages/home/index",
      imageUrl: "/assets/tingfeng-share.jpg"
    };
  }
});
