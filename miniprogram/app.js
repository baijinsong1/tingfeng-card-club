const store = require("./services/store");

App({
  onLaunch() {
    store.bootstrap();
  },

  globalData: {
    brandName: "听风牌社",
    adminEntryEnabled: true
  }
});
