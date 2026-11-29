const store = require("../../services/store");
const { getLayoutMetrics, showError } = require("../../utils/ui");

Page({
  data: {
    statusBarHeight: 24,
    rooms: [],
    bookings: [],
    counts: { available: 0, occupied: 0, pending: 0 },
    clock: "",
    warning: "",
    sheetVisible: false,
    verificationCode: "",
    verificationError: "",
    verificationTeam: null,
    availableRooms: [],
    selectedRoomId: "",
    verifying: false,
    confirmingOpen: false
  },

  onLoad() {
    this.setData({ statusBarHeight: getLayoutMetrics().statusBarHeight });
    wx.setNavigationBarColor({
      frontColor: "#ffffff",
      backgroundColor: "#071d19"
    });
  },

  onShow() {
    this.loadOverview();
  },

  loadOverview() {
    try {
      this.setData(store.getAdminOverview());
    } catch (error) {
      showError(error, "管理数据加载失败");
    }
  },

  goBack() {
    const pages = getCurrentPages();
    if (pages.length > 1) {
      wx.navigateBack();
    } else {
      wx.switchTab({ url: "/pages/home/index" });
    }
  },

  noop() {},

  openVerification(event) {
    const code = event && event.currentTarget && event.currentTarget.dataset
      ? event.currentTarget.dataset.code || ""
      : "";
    this.setData({
      sheetVisible: true,
      verificationCode: code,
      verificationError: "",
      verificationTeam: null,
      availableRooms: [],
      selectedRoomId: ""
    });
    if (code) {
      setTimeout(() => this.verifyCode(), 120);
    }
  },

  closeVerification() {
    this.setData({
      sheetVisible: false,
      verificationCode: "",
      verificationError: "",
      verificationTeam: null,
      availableRooms: [],
      selectedRoomId: ""
    });
  },

  onCodeInput(event) {
    const code = String(event.detail.value || "").replace(/\D/g, "").slice(0, 4);
    this.setData({
      verificationCode: code,
      verificationError: ""
    });
  },

  verifyCode() {
    if (this.data.verifying) return;
    this.setData({ verifying: true, verificationError: "" });
    try {
      const result = store.findByReservationCode(this.data.verificationCode);
      this.setData({
        verificationTeam: result.team,
        availableRooms: result.rooms.filter((room) => room.status === "AVAILABLE"),
        selectedRoomId: "",
        verifying: false
      });
    } catch (error) {
      this.setData({
        verifying: false,
        verificationError: error.message
      });
    }
  },

  confirmArrival() {
    if (!this.data.verificationTeam) return;
    try {
      const team = store.confirmArrival(this.data.verificationTeam.id);
      this.setData({
        verificationTeam: team,
        verificationError: ""
      });
      wx.showToast({ title: "已确认到店", icon: "success" });
      this.loadOverview();
    } catch (error) {
      showError(error, "确认到店失败");
    }
  },

  selectRoom(event) {
    this.setData({ selectedRoomId: String(event.currentTarget.dataset.id) });
  },

  confirmOpen() {
    if (this.data.confirmingOpen) return;
    if (!this.data.verificationTeam) return;
    if (!this.data.selectedRoomId) {
      wx.showToast({ title: "请先选择未开台包厢", icon: "none" });
      return;
    }
    this.setData({ confirmingOpen: true });
    try {
      let team = this.data.verificationTeam;
      if (team.status === "SCHEDULED" || team.status === "NO_SHOW") {
        team = store.confirmArrival(team.id);
      }
      const result = store.openTeamInRoom(team.id, this.data.selectedRoomId);
      this.setData({
        verificationTeam: result.team,
        confirmingOpen: false,
        verificationError: ""
      });
      wx.showToast({ title: `${result.room.name}已开台`, icon: "success" });
      this.loadOverview();
      setTimeout(() => this.closeVerification(), 900);
    } catch (error) {
      this.setData({ confirmingOpen: false });
      showError(error, "开台失败");
    }
  },

  toggleRoom(event) {
    const id = event.currentTarget.dataset.id;
    const room = this.data.rooms.find((item) => String(item.id) === String(id));
    if (!room) return;
    const nextStatus = room.status === "AVAILABLE" ? "OCCUPIED" : "AVAILABLE";
    const nextLabel = nextStatus === "AVAILABLE" ? "未开台" : "已开台";
    wx.showModal({
      title: "调整包厢状态",
      content: `确认将 ${room.name} 设为“${nextLabel}”吗？`,
      confirmText: "确认调整",
      confirmColor: "#123B34",
      success: (result) => {
        if (!result.confirm) return;
        try {
          const overview = store.setRoomStatus(id, nextStatus);
          this.setData(overview);
          wx.showToast({ title: "包厢状态已更新", icon: "success" });
        } catch (error) {
          showError(error, "状态更新失败");
        }
      }
    });
  },

  onPullDownRefresh() {
    this.loadOverview();
    wx.stopPullDownRefresh();
  }
});
