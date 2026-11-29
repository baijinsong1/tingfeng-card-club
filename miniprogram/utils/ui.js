function getLayoutMetrics() {
  let info;
  if (typeof wx !== "undefined" && wx.getWindowInfo) {
    info = wx.getWindowInfo();
  } else if (typeof wx !== "undefined" && wx.getSystemInfoSync) {
    info = wx.getSystemInfoSync();
  } else {
    info = { statusBarHeight: 24, windowWidth: 390 };
  }
  return {
    statusBarHeight: info.statusBarHeight || 24,
    windowWidth: info.windowWidth || 390
  };
}

function syncTabBar(page, selected) {
  if (page && typeof page.getTabBar === "function") {
    const tabBar = page.getTabBar();
    if (tabBar) tabBar.setData({ selected, hidden: false });
  }
}

function showError(error, fallback = "操作失败，请稍后重试") {
  if (typeof wx !== "undefined") {
    wx.showToast({
      title: error && error.message ? error.message : fallback,
      icon: "none"
    });
  }
}

module.exports = {
  getLayoutMetrics,
  syncTabBar,
  showError
};
