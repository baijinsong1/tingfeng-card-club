const config = require("../../config/index");
const store = require("../../services/store");
const date = require("../../utils/date");
const { getLayoutMetrics, showError } = require("../../utils/ui");

Page({
  data: {
    statusBarHeight: 24,
    dateOptions: [],
    selectedDateKey: "",
    selectedDateLabel: "",
    selectedTime: "",
    timeSlots: [],
    submitting: false
  },

  onLoad() {
    const options = date.getDateOptions(config.business.bookingDays);
    const selected = options[0];
    this.setData({
      statusBarHeight: getLayoutMetrics().statusBarHeight,
      dateOptions: options,
      selectedDateKey: selected.key,
      selectedDateLabel: selected.full
    });
    this.buildSlots(selected.date);
  },

  buildSlots(dateValue) {
    const slots = date.buildTimeSlots(dateValue, config.business);
    const firstAvailable = slots.find((slot) => !slot.disabled);
    const selectedTime = firstAvailable ? firstAvailable.value : "";
    this.setData({
      timeSlots: slots.map((slot) => ({ ...slot, selected: slot.value === selectedTime })),
      selectedTime
    });
  },

  selectDate(event) {
    const key = event.currentTarget.dataset.key;
    const option = this.data.dateOptions.find((item) => item.key === key);
    if (!option) return;
    this.setData({
      selectedDateKey: key,
      selectedDateLabel: option.full,
      dateOptions: this.data.dateOptions.map((item) => ({ ...item, active: item.key === key }))
    });
    this.buildSlots(option.date);
  },

  selectTime(event) {
    const value = event.currentTarget.dataset.value;
    const disabled = event.currentTarget.dataset.disabled;
    if (disabled) return;
    this.setData({
      selectedTime: value,
      timeSlots: this.data.timeSlots.map((item) => ({ ...item, selected: item.value === value }))
    });
  },

  goBack() {
    wx.navigateBack();
  },

  createTeam() {
    if (this.data.submitting) return;
    if (!this.data.selectedTime) {
      wx.showToast({ title: "请选择开始时间", icon: "none" });
      return;
    }
    this.setData({ submitting: true });
    try {
      const option = this.data.dateOptions.find((item) => item.key === this.data.selectedDateKey);
      const startAt = date.combineDateAndTime(option.date, this.data.selectedTime);
      const team = store.createTeam(startAt);
      wx.showToast({ title: "牌局已发起", icon: "success" });
      setTimeout(() => {
        wx.redirectTo({ url: `/pages/detail/index?id=${team.id}` });
      }, 350);
    } catch (error) {
      this.setData({ submitting: false });
      showError(error, "发起组队失败");
    }
  }
});
