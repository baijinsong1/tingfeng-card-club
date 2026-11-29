const store = require("../../services/store");
const { getLayoutMetrics, syncTabBar, showError } = require("../../utils/ui");

Page({
  data: {
    statusBarHeight: 24,
    dateOptions: [],
    selectedDateKey: "",
    dateLabel: "今天",
    teams: [],
    loading: true
  },

  onLoad() {
    this.setData({ statusBarHeight: getLayoutMetrics().statusBarHeight });
  },

  onShow() {
    syncTabBar(this, 1);
    this.loadTeams(this.data.selectedDateKey);
  },

  loadTeams(dateKey) {
    try {
      const data = store.getTeams(dateKey);
      const selected = data.dateOptions.find((item) => item.active) || data.dateOptions[0];
      this.setData({
        ...data,
        selectedDateKey: selected ? selected.key : "",
        loading: false
      });
    } catch (error) {
      this.setData({ loading: false });
      showError(error, "组队列表加载失败");
    }
  },

  changeDate(event) {
    const key = event.currentTarget.dataset.key;
    this.loadTeams(key);
  },

  openTeam(event) {
    const id = event.currentTarget.dataset.id;
    wx.navigateTo({ url: `/pages/detail/index?id=${id}` });
  },

  goCreate() {
    wx.navigateTo({ url: "/pages/create/index" });
  },

  goHome() {
    wx.switchTab({ url: "/pages/home/index" });
  },

  onPullDownRefresh() {
    this.loadTeams(this.data.selectedDateKey);
    wx.stopPullDownRefresh();
  }
});
