const store = require("../../services/store");
const { getLayoutMetrics, syncTabBar, showError } = require("../../utils/ui");

Page({
  data: {
    statusBarHeight: 24,
    myTeam: null,
    updatedAt: "",
    loading: true,
    bookingBlocked: false,
    bookingTitle: "找人组队",
    bookingSubtitle: "选择开始时间 · 还差几人一眼看清"
  },

  onLoad() {
    this.setData({ statusBarHeight: getLayoutMetrics().statusBarHeight });
  },

  async onShow() {
    this.setData({ statusBarHeight: getLayoutMetrics().statusBarHeight });
    wx.setNavigationBarColor({
      frontColor: "#000000",
      backgroundColor: "#F7F1E6"
    });
    syncTabBar(this, 0);
    await this.refresh();
  },

  async refresh() {
    try {
      const data = await store.refreshHomeData();
      const blocked = Boolean(data.myTeam && (data.myTeam.isArrived || data.myTeam.isOpen));
      this.setData({
        ...data,
        loading: false,
        bookingBlocked: blocked,
        bookingTitle: blocked ? "当前牌局尚未结束" : "找人组队",
        bookingSubtitle: blocked ? "结束后可再次预约" : "选择开始时间 · 还差几人一眼看清"
      });
    } catch (error) {
      this.setData({ loading: false });
      showError(error, "组队数据加载失败");
    }
  },

  goTeams() {
    wx.switchTab({ url: "/pages/teams/index" });
  },

  startBooking() {
    if (this.data.bookingBlocked) {
      wx.showToast({
        title: "当前牌局尚未结束，结束后可再次预约",
        icon: "none"
      });
      return;
    }
    this.goTeams();
  },

  goMyTeam() {
    const team = this.data.myTeam;
    if (!team) return;
    if (team.isFull) {
      wx.switchTab({ url: "/pages/reservation/index" });
      return;
    }
    wx.navigateTo({ url: `/pages/detail/index?id=${team.id}` });
  },

  async onPullDownRefresh() {
    await this.refresh();
    wx.stopPullDownRefresh();
  },

  onShareAppMessage() {
    return {
      title: "来听风牌社组一局",
      path: "/pages/home/index",
      imageUrl: "/assets/tingfeng-share.jpg"
    };
  }
});
