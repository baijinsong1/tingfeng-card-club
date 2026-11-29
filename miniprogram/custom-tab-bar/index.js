Component({
  data: {
    selected: 0,
    hidden: false,
    items: [
      { pagePath: "/pages/home/index", text: "首页", icon: "home" },
      { pagePath: "/pages/teams/index", text: "组队", icon: "users" },
      { pagePath: "/pages/reservation/index", text: "我的", icon: "user" }
    ]
  },

  methods: {
    switchTab(event) {
      const index = Number(event.currentTarget.dataset.index);
      const item = this.data.items[index];
      if (!item || index === this.data.selected) return;
      this.setData({ selected: index });
      wx.switchTab({ url: item.pagePath });
    }
  }
});
