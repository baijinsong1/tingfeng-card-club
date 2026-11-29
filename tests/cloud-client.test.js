const test = require("node:test");
const assert = require("node:assert/strict");

const storage = new Map();
let functionCalls = 0;

global.wx = {
  cloud: {
    DYNAMIC_CURRENT_ENV: "test-environment",
    init() {},
    async callFunction() {
      functionCalls += 1;
      const error = new Error(
        "cloud.callFunction:fail Error: errCode: -601034 没有权限，请先开通云开发或者云托管"
      );
      throw error;
    }
  },
  getStorageSync(key) {
    return storage.get(key);
  },
  setStorageSync(key, value) {
    storage.set(key, JSON.parse(JSON.stringify(value)));
  }
};

const store = require("../miniprogram/services/store");

test("首次云连接未开通时自动回退本地演示数据", async () => {
  const originalWarn = console.warn;
  console.warn = () => {};
  try {
    assert.equal(store.isCloudMode(), true);
    const home = await store.getHomeData();
    assert.equal("rooms" in home, false);
    assert.equal(functionCalls, 1);
    assert.equal(store.isCloudMode(), false);

    const secondHome = await store.getHomeData();
    assert.equal("rooms" in secondHome, false);
    assert.equal(functionCalls, 1);
  } finally {
    console.warn = originalWarn;
  }
});
