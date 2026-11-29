module.exports = {
  appName: "听风牌社",
  business: {
    openingHour: 18,
    closingHour: 24,
    slotMinutes: 30,
    minimumLeadMinutes: 30,
    joinCutoffMinutes: 15,
    bookingDays: 3
  },
  cloud: {
    enabled: true,
    environmentId: "cloud1-d5gdgyl78084d8db9",
    functionName: "tingfengApi"
  },
  subscriptions: {
    adminTemplateId: "YXTcx8oHKe-_tQUrqTiLmlC7RJ6-231C0Fn04ercMsI",
    teamTemplateId: "7zb6jt4BIWo8ocXkop52rG95vDUd6_bmo2l3dx5BHQg"
  },
  features: {
    adminEntryEnabled: true,
    localDemoFallback: true
  },
  copy: {
    arrivalRule: "请在开始时间前到店"
  }
};
