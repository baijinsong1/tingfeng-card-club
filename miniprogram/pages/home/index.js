const store = require("../../services/store");
const { getLayoutMetrics, syncTabBar, showError } = require("../../utils/ui");

Page({
  data: {
    statusBarHeight: 24,
    rooms: [],
    availableCount: 0,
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
        bookingTitle: blocked ? "当前牌局进行中" : "找人组队",
        bookingSubtitle: blocked ? "结束后可再次预约" : "选择开始时间 · 还差几人一眼看清"
      });
    } catch (error) {
      this.setData({ loading: false });
      showError(error, "房态加载失败");
    }
  },

  onRoomTap(event) {
    const room = this.data.rooms.find((item) => item.id === event.currentTarget.dataset.id);
    if (!room) return;
    wx.showModal({
      title: `${room.name} · ${room.statusLabel}`,
      content:
        room.status === "AVAILABLE"
          ? "组队预约不指定房间，到店后由管理员根据现场房态协调。"
          : room.endsAtLabel
            ? `包厢正在使用，预计 ${room.endsAtLabel} 结束。`
            : "包厢正在使用，请选择其他包厢或发起组队预约。",
      showCancel: false,
      confirmText: "知道了",
      confirmColor: "#123B34"
    });
  },

  goTeams() {
    wx.switchTab({ url: "/pages/teams/index" });
  },

  startBooking() {
    if (this.data.bookingBlocked) {
      wx.showToast({
        title: "当前牌局进行中，结束后可再次预约",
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
