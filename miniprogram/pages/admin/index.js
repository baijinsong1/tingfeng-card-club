const store = require("../../services/store");
const { getLayoutMetrics, showError } = require("../../utils/ui");

Page({
  data: {
    statusBarHeight: 24,
    rooms: [],
    bookings: [],
    notifications: [],
    unreadCount: 0,
    counts: { available: 0, occupied: 0, pending: 0 },
    clock: "",
    warning: "",
    verificationCode: "",
    verificationError: "",
    verificationTeam: null,
    availableRooms: [],
    selectedRoomId: "",
    verifying: false,
    confirmingOpen: false,
    adminAuthorized: true,
    adminError: "",
    adminSetupCode: "",
    bindingAdmin: false,
    adminSubscribed: false
  },

  onLoad() {
    this.setData({ statusBarHeight: getLayoutMetrics().statusBarHeight });
    wx.setNavigationBarColor({
      frontColor: "#000000",
      backgroundColor: "#F5F7F4"
    });
  },

  async onShow() {
    await this.loadOverview();
  },

  async loadOverview() {
    try {
      this.setData({
        ...(await store.getAdminOverview()),
        adminAuthorized: true,
        adminError: ""
      });
    } catch (error) {
      if (error.code === "NOT_ADMIN") {
        this.setData({
          adminAuthorized: false,
          adminError: error.message
        });
        return;
      }
      showError(error, "管理数据加载失败");
    }
  },

  goBack() {
    if (getCurrentPages().length > 1) {
      wx.navigateBack();
    } else {
      wx.switchTab({ url: "/pages/home/index" });
    }
  },

  async markNotificationsRead() {
    try {
      this.setData(await store.markAdminNotificationsRead());
    } catch (error) {
      showError(error, "消息状态更新失败");
    }
  },

  onCodeInput(event) {
    this.setData({
      verificationCode: String(event.detail.value || "").replace(/\D/g, "").slice(0, 4),
      verificationError: "",
      verificationTeam: null
    });
  },

  fillCode(event) {
    this.setData({
      verificationCode: event.currentTarget.dataset.code || "",
      verificationError: "",
      verificationTeam: null
    });
    wx.showToast({ title: "预约码已填入", icon: "none" });
  },

  async verifyCode() {
    if (this.data.verifying) return;
    this.setData({ verifying: true, verificationError: "" });
    try {
      const result = await store.findByReservationCode(this.data.verificationCode);
      this.setData({
        verificationTeam: result.team,
        availableRooms: result.rooms.filter((room) => room.status === "AVAILABLE"),
        selectedRoomId: "",
        verifying: false
      });
    } catch (error) {
      this.setData({
        verifying: false,
        verificationTeam: null,
        verificationError: error.message
      });
    }
  },

  async confirmArrival() {
    if (!this.data.verificationTeam) return;
    try {
      const team = await store.confirmArrival(this.data.verificationTeam.id);
      this.setData({ verificationTeam: team });
      wx.showToast({ title: "已确认到店", icon: "success" });
      await this.loadOverview();
    } catch (error) {
      showError(error, "确认到店失败");
    }
  },

  selectRoom(event) {
    this.setData({ selectedRoomId: String(event.currentTarget.dataset.id) });
  },

  async confirmOpen() {
    if (this.data.confirmingOpen || !this.data.verificationTeam) return;
    if (!this.data.selectedRoomId) {
      wx.showToast({ title: "请选择空闲包厢", icon: "none" });
      return;
    }
    this.setData({ confirmingOpen: true });
    try {
      let team = this.data.verificationTeam;
      if (team.status === "SCHEDULED" || team.status === "NO_SHOW") {
        team = await store.confirmArrival(team.id);
      }
      const result = await store.openTeamInRoom(team.id, this.data.selectedRoomId);
      this.setData({
        verificationTeam: result.team,
        confirmingOpen: false
      });
      wx.showToast({ title: `${result.room.name}已开台`, icon: "success" });
      await this.loadOverview();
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
    wx.showModal({
      title: "修改包厢状态",
      content: `确认将 ${room.name} 设为“${nextStatus === "AVAILABLE" ? "未开台" : "已开台"}”吗？`,
      confirmText: "确认",
      confirmColor: "#176B56",
      success: async (result) => {
        if (!result.confirm) return;
        try {
          this.setData(await store.setRoomStatus(id, nextStatus));
          wx.showToast({ title: "已更新", icon: "success" });
        } catch (error) {
          showError(error, "更新失败");
        }
      }
    });
  },

  onAdminCodeInput(event) {
    this.setData({
      adminSetupCode: String(event.detail.value || ""),
      adminError: ""
    });
  },

  async bindAdmin() {
    if (this.data.bindingAdmin) return;
    if (!this.data.adminSetupCode) {
      wx.showToast({ title: "请输入管理员绑定码", icon: "none" });
      return;
    }
    this.setData({ bindingAdmin: true, adminError: "" });
    try {
      await store.bindAdmin(this.data.adminSetupCode);
      this.setData({ bindingAdmin: false, adminSetupCode: "" });
      wx.showToast({ title: "管理员绑定成功", icon: "none" });
      await this.loadOverview();
    } catch (error) {
      this.setData({
        bindingAdmin: false,
        adminError: error.message
      });
    }
  },

  async enableAdminNotifications() {
    try {
      const result = await store.requestAdminSubscription();
      this.setData({ adminSubscribed: result.ok });
      wx.showToast({
        title: result.ok ? "已开启管理通知" : result.reason,
        icon: "none"
      });
    } catch (error) {
      showError(error, "开启管理通知失败");
    }
  },

  async onPullDownRefresh() {
    await this.loadOverview();
    wx.stopPullDownRefresh();
  }
});
