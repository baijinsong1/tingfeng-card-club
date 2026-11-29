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

  async onShow() {
    syncTabBar(this, 2);
    await this.loadReservation();
  },

  async loadReservation() {
    try {
      const result = await store.getMyReservation();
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

  async exitTeam() {
    const team = this.data.team;
    if (!team) return;
    const result = await new Promise((resolve) => {
      wx.showModal({
        title: "退出组队",
        content: "退出后会释放你的座位，并通知管理员。若队伍还有三人，将重新等待补位。",
        confirmText: "确认退出",
        confirmColor: "#BD512F",
        success: resolve
      });
    });
    if (!result.confirm) return;
    try {
      await store.leaveTeam(team.id);
      this.setData({ team: null });
      wx.showToast({ title: "已退出并通知管理员", icon: "none" });
      setTimeout(() => {
        wx.switchTab({ url: "/pages/teams/index" });
      }, 500);
    } catch (error) {
      showError(error, "退出组队失败");
    }
  },

  goHome() {
    wx.switchTab({ url: "/pages/home/index" });
  },

  goAdmin() {
    wx.navigateTo({ url: "/pages/admin/index" });
  },

  async enableNotifications() {
    try {
      const result = await store.requestUserSubscription();
      wx.showToast({
        title: result.ok ? "已开启预约通知" : result.reason,
        icon: "none"
      });
    } catch (error) {
      showError(error, "开启通知失败");
    }
  },

  async onPullDownRefresh() {
    await this.loadReservation();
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
