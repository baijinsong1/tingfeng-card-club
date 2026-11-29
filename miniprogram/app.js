const store = require("./services/store");

App({
  onLaunch() {
    Promise.resolve(store.bootstrap()).catch((error) => {
      console.error("云开发初始化失败", error);
    });
  },

  globalData: {
    brandName: "听风牌社",
    adminEntryEnabled: true
  }
});
