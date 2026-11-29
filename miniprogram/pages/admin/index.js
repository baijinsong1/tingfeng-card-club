const store = require("../../services/store");
const { getLayoutMetrics, showError } = require("../../utils/ui");

Page({
  data: {
    statusBarHeight: 24,
    bookings: [],
    notifications: [],
    unreadCount: 0,
    counts: { pending: 0, arrived: 0, inProgress: 0 },
    clock: "",
    warning: "",
    verificationCode: "",
    verificationError: "",
    verificationTeam: null,
    verifying: false,
    startingTeam: false,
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

  async startTeam() {
    if (this.data.startingTeam || !this.data.verificationTeam) return;
    this.setData({ startingTeam: true });
    try {
      const team = await store.startTeam(this.data.verificationTeam.id);
      this.setData({
        verificationTeam: team,
        startingTeam: false
      });
      wx.showToast({ title: "牌局已开始", icon: "success" });
      await this.loadOverview();
    } catch (error) {
      this.setData({ startingTeam: false });
      showError(error, "开始牌局失败");
    }
  },

  endTeam(event) {
    const teamId = event.currentTarget.dataset.id;
    if (!teamId) return;
    wx.showModal({
      title: "结束牌局",
      content: "确认这组牌局已经结束吗？结束后成员可以再次预约。",
      confirmText: "结束牌局",
      confirmColor: "#176B56",
      success: async (result) => {
        if (!result.confirm) return;
        try {
          this.setData(await store.endTeam(teamId));
          if (this.data.verificationTeam && this.data.verificationTeam.id === teamId) {
            this.setData({ verificationTeam: null });
          }
          wx.showToast({ title: "牌局已结束", icon: "success" });
        } catch (error) {
          showError(error, "结束牌局失败");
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
