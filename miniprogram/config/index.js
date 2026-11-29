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
    environmentId: "",
    functionName: "tingfengApi"
  },
  subscriptions: {
    adminTemplateId: "",
    teamTemplateId: ""
  },
  features: {
    adminEntryEnabled: true,
    localDemoFallback: true
  },
  copy: {
    roomStatusTip: "组队预约不指定房间，到店后由管理员根据现场房态协调。",
    arrivalRule: "请在开始时间前到店"
  }
};
