/**
 * DateManager
 */

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const MS_PER_HOUR = 60 * 60 * 1000;
const MS_PER_MINUTE = 60 * 1000;

/** 将设置中的 YYYY-MM-DD（可选带时间）解析为本地时间，避免浏览器解析差异 */
export function parseLocalDate(dateText) {
    if (typeof dateText !== 'string') return null;
    const match = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:\s+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?$/.exec(dateText.trim());
    if (!match) return null;
    const [, y, m, d, hh = '0', mm = '0', ss = '0'] = match;
    const year = Number(y), month = Number(m), day = Number(d);
    const date = new Date(year, month - 1, day, Number(hh), Number(mm), Number(ss));
    // 拒绝 2 月 30 日等自动进位的非法日期
    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
    return date;
}

export function isValidDate(date) {
    return date instanceof Date && !Number.isNaN(date.getTime());
}

export default class DateManager {
    constructor(settings) {
        this._universalSettings = settings;
    }
    currentDate() {
        return $Global.currentDate();
    }
    startDate() {
        return $Global.startDate();
    }
    timetable() {
        return $Global.timetable();
    }
    getCurrentWeekNumber() {
        return this.getWeekNumberByDate(this.currentDate());
    }
    getCurrentWeekDay() {
        return this.getCertainDay(this.currentDate());
    }
    getDayDifferenceBetween(startDate, endDate) {
        if (!isValidDate(startDate) || !isValidDate(endDate)) return 0;
        // 补偿夏令时造成的时差，保证按自然日计算已过天数（用于倒计时）
        const offsetDiff = (endDate.getTimezoneOffset() - startDate.getTimezoneOffset()) * MS_PER_MINUTE;
        return Math.floor((endDate.getTime() - startDate.getTime() + offsetDiff) / MS_PER_DAY);
    }
    getHourDifferenceBetween(startDate, endDate, isRemnant) {
        if (!isValidDate(startDate) || !isValidDate(endDate)) return 0;
        const hours = Math.floor((endDate.getTime() - startDate.getTime()) / MS_PER_HOUR);
        return isRemnant ? hours - this.getDayDifferenceBetween(startDate, endDate) * 24 : hours;
    }
    getMinuteDifferenceBetween(startDate, endDate, isRemnant) {
        if (!isValidDate(startDate) || !isValidDate(endDate)) return 0;
        const minutes = Math.ceil((endDate.getTime() - startDate.getTime()) / MS_PER_MINUTE); // 不计算秒，所以用 Math.ceil 向上取整
        return isRemnant ? minutes - this.getHourDifferenceBetween(startDate, endDate) * 60 : minutes;
    }
    /** 返回考试的开考时刻（日期 + 该节次开始时间） */
    getExamStartDate(exam) {
        const date = this.getWeekdayDateByWeekNumber(exam.day(), exam.startWeek());
        const slot = this.timetable()[exam.time()];
        if(slot && slot.start) {
            date.setTime(date.getTime() + slot.start.h * 60 * 60 * 1000 + slot.start.m * 60 * 1000);
        }
        return date;
    }
    /**
     * 将剩余时间按同一基准拆分为天/小时/分钟，供筛选与倒计时共用。
     * totalMinutes 为带符号的原始剩余分钟数（已开考为负数），保证范围判断严格一致。
     */
    getCountdownParts(startDate, endDate) {
        if(!isValidDate(startDate) || !isValidDate(endDate)) {
            return {totalMinutes: 0, day: 0, hour: 0, minute: 0};
        }
        const offsetDiff = (endDate.getTimezoneOffset() - startDate.getTimezoneOffset()) * MS_PER_MINUTE;
        const totalMinutes = Math.ceil((endDate.getTime() - startDate.getTime() + offsetDiff) / MS_PER_MINUTE);
        const clamped = Math.max(0, totalMinutes);
        return {
            totalMinutes,
            day: Math.floor(clamped / 1440),
            hour: Math.floor((clamped % 1440) / 60),
            minute: clamped % 60
        };
    }
    getCertainDay(date) {
        return isValidDate(date) && date.getDay() === 0 ? 7 : (isValidDate(date) ? date.getDay() : 0);
    }
    _calendarDayDifference(startDate, endDate) {
        if(!isValidDate(startDate) || !isValidDate(endDate)) return 0;
        // 统一按本地自然日换算为 UTC 零点，避免夏令时/时分秒影响周次与放假判断
        const startUTC = Date.UTC(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
        const endUTC = Date.UTC(endDate.getFullYear(), endDate.getMonth(), endDate.getDate());
        return Math.round((endUTC - startUTC) / MS_PER_DAY);
    }
    getWeekNumberByDate(date) {
        if (!isValidDate(date)) return 0;
        return Math.ceil(this._calendarDayDifference(this.startDate(), date) / 7);
    }
    getWeekdayDateByWeekNumber(wd, wn) {
        const startDate = this.startDate();
        if(!isValidDate(startDate)) return new Date(NaN);
        // startDate 为开学前一天，故第 wn 周星期 wd 为其后 7*(wn-1)+wd 天
        return new Date(
            startDate.getFullYear(),
            startDate.getMonth(),
            startDate.getDate() + 7 * (wn - 1) + wd
        );
    }
    getClassTimeIndexByDate(date) {
        if (!isValidDate(date)) return -1;
        const timetable = this.timetable(); // timetable[0] 为占位项
        const count = timetable.length - 1;
        const minutes = date.getHours() * 60 + date.getMinutes();
        for(let i = 1; i <= count; i++) {
            const slot = timetable[i];
            if(!slot || !slot.start || !slot.end) continue;
            const start = slot.start.h * 60 + slot.start.m;
            const end = slot.end.h * 60 + slot.end.m;
            if(minutes >= start && minutes <= end) return i;
            if(minutes < start) return i - 0.5; // 第 i 节课之前；i=1 时为 0.5
        }
        return count + 0.5; // 最后一节课之后
    }
}
