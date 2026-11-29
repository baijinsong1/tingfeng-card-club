const config = require("../../config/index");
const store = require("../../services/store");
const { getLayoutMetrics, syncTabBar, showError } = require("../../utils/ui");

Page({
  data: {
    statusBarHeight: 24,
    rooms: [],
    availableCount: 0,
    myTeam: null,
    updatedAt: "",
    adminEntryEnabled: config.features.adminEntryEnabled,
    loading: true
  },

  onLoad() {
    this.setData({ statusBarHeight: getLayoutMetrics().statusBarHeight });
  },

  onShow() {
    this.setData({ statusBarHeight: getLayoutMetrics().statusBarHeight });
    wx.setNavigationBarColor({
      frontColor: "#000000",
      backgroundColor: "#F7F1E6"
    });
    syncTabBar(this, 0);
    this.refresh();
  },

  refresh() {
    try {
      const data = store.refreshHomeData();
      this.setData({
        ...data,
        loading: false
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
          ? config.copy.roomStatusTip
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

  goMyTeam() {
    const team = this.data.myTeam;
    if (!team) return;
    if (team.isFull) {
      wx.switchTab({ url: "/pages/reservation/index" });
      return;
    }
    wx.navigateTo({ url: `/pages/detail/index?id=${team.id}` });
  },

  goAdmin() {
    if (!config.features.adminEntryEnabled) return;
    wx.navigateTo({ url: "/pages/admin/index" });
  },

  onPullDownRefresh() {
    this.refresh();
    wx.stopPullDownRefresh();
  },

  onShareAppMessage() {
    return {
      title: "来听风牌社组一局",
      path: "/pages/home/index",
      imageUrl: "/assets/tingfeng-avatar-512.png"
    };
  }
});
