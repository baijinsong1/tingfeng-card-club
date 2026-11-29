const config = require("../../config/index");
const store = require("../../services/store");
const date = require("../../utils/date");
const { getLayoutMetrics, syncTabBar, showError } = require("../../utils/ui");

Page({
  data: {
    statusBarHeight: 24,
    dateOptions: [],
    selectedDateKey: "",
    dateLabel: "今天",
    teams: [],
    activeTable: null,
    createPanelVisible: false,
    createDateKey: "",
    createDateLabel: "",
    createDateOptions: [],
    createTimeSlots: [],
    createTime: "",
    creating: false
  },

  onLoad() {
    this.setData({ statusBarHeight: getLayoutMetrics().statusBarHeight });
  },

  async onShow() {
    syncTabBar(this, 1);
    await this.loadTeams(this.data.selectedDateKey);
  },

  async loadTeams(dateKey) {
    try {
      const data = await store.getTeams(dateKey);
      const selected = data.dateOptions.find((item) => item.active) || data.dateOptions[0];
      this.setData({
        ...data,
        selectedDateKey: selected ? selected.key : ""
      });
    } catch (error) {
      showError(error, "组队列表加载失败");
    }
  },

  async changeDate(event) {
    await this.loadTeams(event.currentTarget.dataset.key);
  },

  openTeam(event) {
    wx.navigateTo({ url: `/pages/detail/index?id=${event.currentTarget.dataset.id}` });
  },

  goHome() {
    wx.switchTab({ url: "/pages/home/index" });
  },

  openCreatePanel() {
    if (this.data.activeTable) {
      wx.showToast({
        title: "当前牌局尚未结束，结束后可再次预约",
        icon: "none"
      });
      return;
    }
    const options = date.getDateOptions(config.business.bookingDays);
    const selected = options.find((item) => item.key === this.data.selectedDateKey) || options[0];
    this.setData({
      createPanelVisible: true,
      createDateOptions: options,
      createDateKey: selected.key,
      createDateLabel: selected.full,
      creating: false
    });
    this.setCreatePanelTabBarHidden(true);
    this.buildCreateSlots(selected.date);
  },

  closeCreatePanel() {
    this.setData({ createPanelVisible: false });
    this.setCreatePanelTabBarHidden(false);
  },

  setCreatePanelTabBarHidden(hidden) {
    const tabBar = this.getTabBar && this.getTabBar();
    if (tabBar) tabBar.setData({ hidden });
  },

  noop() {},

  selectCreateDate(event) {
    const key = event.currentTarget.dataset.key;
    const option = this.data.createDateOptions.find((item) => item.key === key);
    if (!option) return;
    this.setData({
      createDateKey: key,
      createDateLabel: option.full,
      createDateOptions: this.data.createDateOptions.map((item) => ({
        ...item,
        active: item.key === key
      }))
    });
    this.buildCreateSlots(option.date);
  },

  buildCreateSlots(dateValue) {
    const slots = date
      .buildTimeSlots(dateValue, config.business)
      .filter((item) => !item.disabled)
      .slice(0, 9);
    const selected = slots[0] ? slots[0].value : "";
    this.setData({
      createTimeSlots: slots.map((item) => ({
        ...item,
        selected: item.value === selected
      })),
      createTime: selected
    });
  },

  selectCreateTime(event) {
    const value = event.currentTarget.dataset.value;
    this.setData({
      createTime: value,
      createTimeSlots: this.data.createTimeSlots.map((item) => ({
        ...item,
        selected: item.value === value
      }))
    });
  },

  async createTeam() {
    if (this.data.creating) return;
    if (!this.data.createTime) {
      wx.showToast({ title: "请选择开始时间", icon: "none" });
      return;
    }
    const selectedDate = this.data.createDateOptions.find(
      (item) => item.key === this.data.createDateKey
    );
    this.setData({ creating: true });
    try {
      try {
        await store.requestUserSubscription();
      } catch (subscriptionError) {
        console.warn("Subscribe message request skipped", subscriptionError);
      }
      const team = await store.createTeam(
        date.combineDateAndTime(selectedDate.date, this.data.createTime)
      );
      this.setData({ createPanelVisible: false, creating: false });
      this.setCreatePanelTabBarHidden(false);
      wx.navigateTo({ url: `/pages/detail/index?id=${team.id}` });
    } catch (error) {
      this.setData({ creating: false });
      showError(error, "发起组队失败");
    }
  },

  async onPullDownRefresh() {
    await this.loadTeams(this.data.selectedDateKey);
    wx.stopPullDownRefresh();
  }
});
