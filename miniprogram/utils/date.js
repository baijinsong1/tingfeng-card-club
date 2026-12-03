const WEEKDAYS = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

function pad(value) {
  return String(value).padStart(2, "0");
}

function startOfDay(date) {
  const next = new Date(date);
  next.setHours(0, 0, 0, 0);
  return next;
}

function addDays(date, amount) {
  const next = new Date(date);
  next.setDate(next.getDate() + amount);
  return next;
}

function formatDateKey(value) {
  const date = new Date(value);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function formatMonthDay(value) {
  const date = new Date(value);
  return `${pad(date.getMonth() + 1)}.${pad(date.getDate())}`;
}

function formatDateText(value) {
  const date = new Date(value);
  return `${pad(date.getMonth() + 1)}月${pad(date.getDate())}日 · ${WEEKDAYS[date.getDay()]}`;
}

function formatTime(value) {
  const date = new Date(value);
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function combineDateAndTime(dateValue, timeText) {
  const [hour, minute] = timeText.split(":").map(Number);
  const date = new Date(dateValue);
  date.setHours(hour, minute, 0, 0);
  return date;
}

function getDateOptions(count = 3, baseDate = new Date()) {
  const base = startOfDay(baseDate);
  return Array.from({ length: count }, (_, index) => {
    const date = addDays(base, index);
    return {
      key: formatDateKey(date),
      date: date.toISOString(),
      short: formatMonthDay(date),
      weekday: index === 0 ? "今天" : index === 1 ? "明天" : WEEKDAYS[date.getDay()],
      full: formatDateText(date),
      active: index === 0
    };
  });
}

function buildTimeSlots(dateValue, config, now = new Date()) {
  const { openingHour, closingHour, slotMinutes, minimumLeadMinutes } = config;
  const slots = [];
  const day = new Date(dateValue);
  for (let minutes = openingHour * 60; minutes < closingHour * 60; minutes += slotMinutes) {
    const slot = new Date(day);
    slot.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
    const disabled = slot.getTime() < now.getTime() + minimumLeadMinutes * 60 * 1000;
    slots.push({
      value: formatTime(slot),
      label: formatTime(slot),
      disabled
    });
  }
  return slots;
}

function minimumStartTime(dateValue, config, now = new Date()) {
  const selectedDay = startOfDay(dateValue);
  const earliest = new Date(
    Math.max(
      selectedDay.getTime(),
      now.getTime() + config.minimumLeadMinutes * 60 * 1000
    )
  );
  if (formatDateKey(earliest) !== formatDateKey(selectedDay)) return "";

  const rounded = new Date(earliest);
  const hadPartialMinute = rounded.getSeconds() > 0 || rounded.getMilliseconds() > 0;
  rounded.setSeconds(0, 0);
  if (hadPartialMinute) rounded.setMinutes(rounded.getMinutes() + 1);

  const latestMinute = config.closingHour * 60 - 1;
  const selectedMinute = rounded.getHours() * 60 + rounded.getMinutes();
  if (selectedMinute > latestMinute) return "";
  return formatTime(rounded);
}

function minutesUntil(value, now = new Date()) {
  return Math.max(0, Math.ceil((new Date(value).getTime() - now.getTime()) / 60000));
}

function formatRemaining(value, now = new Date()) {
  const minutes = minutesUntil(value, now);
  if (minutes >= 60) {
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    return rest ? `${hours}小时${rest}分钟` : `${hours}小时`;
  }
  return `${minutes}分钟`;
}

function formatClock(value) {
  return formatTime(value);
}

module.exports = {
  WEEKDAYS,
  pad,
  startOfDay,
  addDays,
  formatDateKey,
  formatMonthDay,
  formatDateText,
  formatTime,
  combineDateAndTime,
  getDateOptions,
  buildTimeSlots,
  minimumStartTime,
  minutesUntil,
  formatRemaining,
  formatClock
};
