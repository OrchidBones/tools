import { Course, Exam } from "./ClassEvent.js";
import { clone, isBetween, simpleFormat } from "./FormatManager.js";
import { parseLocalDate, isValidDate } from "./DateManager.js";

/**
 * ClassSchedule
 */

export default class ClassSchedule {
    constructor(settings) {
        this._schedule = null;
        this._universalSettings = settings;
        this.initWeekNumber();
        this.refresh();
    }
    weekNumber() {
        return this._weekNumber;
    }
    maxWeekNumber() {
        return Number(this.settings().max_week_number) || 0;
    }
    settings() {
        return this._universalSettings;
    }
    setWeekNumber(wn) {
        const week = Number(wn);
        this._weekNumber = Number.isFinite(week) ? week : 0;
    }
    initWeekNumber() {
        this.setWeekNumber($DateManager.getCurrentWeekNumber());
    }
    changeToWeek(wn) {
        this.setWeekNumber(wn);
        this.refresh();
    }
    initNextClassWeekDay() {
        this._nextClassWeekDay = 0;
    }
    initSpecialClassDayList() {
        this._specialClassDayList = [];
    }
    initHolidayList() {
        this._holidayList = [];
    }
    initLeftClassEventList() {
        this._leftClassEventList = [];
    }
    isWeekNumberValid(wn) {
        return isBetween(Number(wn), 1, this.maxWeekNumber());
    }
    isScheduleOnCurrentWeek() {
        return this.weekNumber() === $DateManager.getCurrentWeekNumber();
    }
    isSemesterEnd() {
        return this.weekNumber() > this.maxWeekNumber();
    }
    isSemesterPrepared() {
        return this.weekNumber() < 1;
    }
    hasNoClassEventLeftThisWeek() {
        return !this._nextClass && !this._currentClass;
    }
    isTodayOffClass() {
        return !this._nextClass || this._nextClass.day() > $DateManager.getCurrentWeekDay();
    }
    needsExamReminderTip() {
        return $ExamManager.allEvents().length > 0;
    }
    needsNextClassroomTooltip() {
        return !this.isTodayOffClass();
    }
    refreshClassEvents() {
        $Global.refreshCourses();
        $Global.refreshExams();
    }
    refreshSchedule() {
        this._schedule = this.assignSchedule(this.weekNumber());
        this.applySpecialClassEvents();
    }
    _isValidSlot(day, time) {
        return Number.isInteger(day) && day >= 1 && day <= 7
            && Number.isInteger(time) && time >= 1 && time <= this.settings().timetable.length;
    }
    assignSchedule(wn) {
        const schedule = this.getEmptySchedule();
        const courses = $CourseManager.filterActiveAtWeek(wn);
        const exams = $ExamManager.filterByWeekNum(wn);
        courses.concat(exams).forEach(ce => {
            const day = ce.day();
            const time = ce.time();
            if(!this._isValidSlot(day, time)) {
                console.warn('[ClassSchedule] 忽略超出课表范围的事件', ce.name(), day, time);
                return;
            }
            if(schedule[day][time]) {
                console.warn('[ClassSchedule] 同一时段存在多个事件，后者覆盖前者', day, time, ce.name());
            }
            schedule[day][time] = ce;
        });
        return schedule;
    }
    getEmptySchedule() {
        const data = [null];
        for(let i = 0; i < 7; i++) {
            const dayData = [null]; // dayData[0] should not be used in generating HTML
            for(let j = 0; j < this.settings().timetable.length; j++) {
                dayData.push(null);
            }
            data.push(dayData);
        }
        return data;
    }
    applySpecialClassEvents() {
        this.performSpecialClassDaySetting();
        this.performSpecialClassTimeSetting();
        this.performHolidaySetting();
    }
    /** 解析 ori_date / ori_week&ori_day（或 tar_*）形式的日期设置 */
    _resolveWeekDayFromPlan(plan, prefix) {
        const dateText = plan[prefix + '_date'];
        if(dateText) {
            const date = parseLocalDate(dateText);
            if(!isValidDate(date)) {
                console.warn('[ClassSchedule] 无效的设置日期', dateText);
                return null;
            }
            return {
                week: $DateManager.getWeekNumberByDate(date),
                day: $DateManager.getCertainDay(date)
            };
        }
        const week = Number(plan[prefix + '_week']);
        const day = Number(plan[prefix + '_day']);
        if(Number.isInteger(week) && Number.isInteger(day) && day >= 1 && day <= 7) {
            return {week, day};
        }
        return null;
    }
    performSpecialClassDaySetting() {
        const list = this.settings().special_class_days || [];
        const schedule = this._schedule;
        list.forEach(plan => {
            const ori = this._resolveWeekDayFromPlan(plan, 'ori');
            const tar = this._resolveWeekDayFromPlan(plan, 'tar');
            if(!ori || !tar || !schedule[ori.day]) return;
            if(ori.week === this.weekNumber()) {
                const daySchedule = schedule[ori.day];
                const tempSche = this.assignSchedule(tar.week);
                const tempDaySchedule = tempSche[tar.day];
                if(!tempDaySchedule) return;
                for(let i = 1; i < daySchedule.length; i++) {
                    const obj = tempDaySchedule[i];
                    let ce = null;
                    if(obj) {
                        if(obj.isCourse()) {
                            ce = new Course(obj.object(), ori.day, obj.time(), obj.classroom(), obj.takingType());
                            $CourseManager.register(ce);
                        } else if(obj.isExam()) {
                            ce = new Exam(obj.object(), ori.day, obj.time(), obj.classroom());
                            $ExamManager.register(ce);
                        }
                        if(ce) {
                            ce.setAsTemp();
                            ce.setAdjustmentNote(plan.note);
                        }
                    }
                    daySchedule[i] = ce;
                }
                const specialClassDayList = this._specialClassDayList;
                if(!specialClassDayList.includes(ori.day)) specialClassDayList.push(ori.day);
            }
        });
    }
    performHolidaySetting() {
        const list = this.settings().holidays || [];
        const integritedList = [];
        list.forEach(plan => {
            let startDate = plan.startDate ? parseLocalDate(plan.startDate) : $DateManager.getWeekdayDateByWeekNumber(plan.startDay, plan.startWeek);
            let endDate = plan.endDate ? parseLocalDate(plan.endDate) : $DateManager.getWeekdayDateByWeekNumber(plan.endDay, plan.endWeek);
            if(!isValidDate(startDate) || !isValidDate(endDate)) {
                console.warn('[ClassSchedule] 忽略无效的放假设置', plan);
                return;
            }
            startDate = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
            endDate = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate());
            if(startDate.getTime() > endDate.getTime()) [startDate, endDate] = [endDate, startDate];
            integritedList.push({startDate, endDate});
        });
        const schedule = this._schedule;
        for(let i = 1; i < schedule.length; i++) {
            const classList = schedule[i];
            const rawDate = $DateManager.getWeekdayDateByWeekNumber(i, this.weekNumber());
            const date = new Date(rawDate.getFullYear(), rawDate.getMonth(), rawDate.getDate());
            for(let j = 0; j < integritedList.length; j++) {
                const d = integritedList[j];
                if(isBetween(date.getTime(), d.startDate.getTime(), d.endDate.getTime())) {
                    schedule[i] = classList.map(() => null);
                    const holidayList = this._holidayList;
                    if(!holidayList.includes(i)) holidayList.push(i);
                    break;
                }
            }
        }
    }
    performSpecialClassTimeSetting() {
        const list = this.settings().special_class_times || [];
        list.forEach(plan => {
            switch(typeof plan.action === 'string' ? plan.action.toUpperCase() : '') {
                case "ADD":
                    this.performSpecialClassTime_ADD(plan);
                    break;
                case "TRY_ADD":
                    this.performSpecialClassTime_TRY_ADD(plan);
                    break;
                case "REMOVE":
                    this.performSpecialClassTime_REMOVE(plan);
                    break;
                default:
                    console.warn('[ClassSchedule] 忽略未知的特殊课操作', plan);
            }
        });
    }
    /** 统一解析特殊课时间设置，兼容 date 与 week/day 两种形式 */
    _resolveSpecialClassTimePlan(plan) {
        if(!plan) return null;
        let week, day;
        if(plan.date) {
            const date = parseLocalDate(plan.date);
            if(!isValidDate(date)) {
                console.warn('[ClassSchedule] 忽略无效的特殊课日期', plan.date);
                return null;
            }
            week = $DateManager.getWeekNumberByDate(date);
            day = $DateManager.getCertainDay(date);
        } else if(plan.week !== undefined && plan.day !== undefined) {
            week = Number(plan.week);
            day = Number(plan.day);
        } else {
            console.warn('[ClassSchedule] 特殊课设置缺少日期或周/星期', plan);
            return null;
        }
        if(!Number.isFinite(week) || week !== this.weekNumber()) return null;
        const time = Number(plan.time);
        if(!this._isValidSlot(day, time)) {
            console.warn('[ClassSchedule] 忽略超出范围的特殊课设置', plan);
            return null;
        }
        return {week, day, time};
    }
    performSpecialClassTime_ADD(plan) {
        const resolved = this._resolveSpecialClassTimePlan(plan);
        if(!resolved || resolved.week !== this.weekNumber()) return;
        const courseInstance = plan.date
            ? $Global.registerCourseByDateFromSetting(plan)
            : $Global.registerCourseByWeekDayFromSetting(plan);
        if(courseInstance) this._schedule[resolved.day][resolved.time] = courseInstance;
    }
    performSpecialClassTime_TRY_ADD(plan) {
        const resolved = this._resolveSpecialClassTimePlan(plan);
        if(!resolved || resolved.week !== this.weekNumber()) return;
        if(this._schedule[resolved.day][resolved.time]) return;
        const courseInstance = plan.date
            ? $Global.registerCourseByDateFromSetting(plan)
            : $Global.registerCourseByWeekDayFromSetting(plan);
        if(courseInstance) this._schedule[resolved.day][resolved.time] = courseInstance;
    }
    performSpecialClassTime_REMOVE(plan) {
        const resolved = this._resolveSpecialClassTimePlan(plan);
        if(resolved && resolved.week === this.weekNumber()) {
            this._schedule[resolved.day][resolved.time] = null;
        }
    }
    setCurrentClassEvent() {
        this._currentClass = null;
        if(!this.isScheduleOnCurrentWeek()) return;
        const currentDate = $DateManager.currentDate();
        const schedule = this._schedule;
        const wd = $DateManager.getCurrentWeekDay();
        const wt = $DateManager.getClassTimeIndexByDate(currentDate);
        const ce = schedule[wd] ? schedule[wd][wt] : null;
        if(ce) {
            ce.setAsCurrent();
            this._currentClass = ce;
        }
    }
    setNextClassEvent() {
        this._nextClass = null;
        if(this._currentClass || !this.isScheduleOnCurrentWeek()) return;
        const currentDate = $DateManager.currentDate();
        const week = $DateManager.getWeekNumberByDate(currentDate);
        if(week !== this.weekNumber()) return;
        const day = $DateManager.getCurrentWeekDay();
        const time = $DateManager.getClassTimeIndexByDate(currentDate);
        const schedule = this._schedule;
        for(let i = day; i < schedule.length; i++) {
            const daySchedule = schedule[i];
            if(!daySchedule) continue;
            for(let j = 1; j < daySchedule.length; j++) {
                const ce = daySchedule[j];
                if(ce && (i === day && j > time || i > day)) {
                    if(!this._nextClassWeekDay) {
                        ce.setAsNext();
                        this._nextClass = ce;
                        this._nextClassWeekDay = i;
                    }
                    this._leftClassEventList.push(ce);
                }
            }
        }
    }
    render() {
        this.renderSemesterEndTip();
        this.renderExamReminderTip();
        this.renderNextClassroomTip();
        this.renderWeeklyScheduleTable();
        this.renderDailyScheduleTable();
        this.applyTommorrowClassList();
        this.updateWeekNumberNaviState();
        this.updateWeekNumberInputValue();
        this.updateWeekNumberSwitcherState();
        this.applyCssStylesAfterwards();
    }
    renderSemesterEndTip() {
        if(this.isSemesterEnd()) {
            $HtmlManager.renderSemesterEndTip();
        }
    }
    renderExamReminderTip() {
        if(this.needsExamReminderTip()) {
            const date = $DateManager.currentDate();
            const taken = $ExamManager.filterTakenAtDate(date);
            const maxDaysBefore = Number(this.settings().exam_reminder_x_days_before);
            const exams = $ExamManager.allEvents().filter(e => {
                if(taken.includes(e)) return false;
                const d = $DateManager.getExamStartDate(e);
                const {totalMinutes, day} = $DateManager.getCountdownParts(date, d);
                // 仅提醒尚未开考、且开考倒计时不足 x 天的考试（0天~x-1天xx小时xx分钟）
                return totalMinutes > 0 && day < maxDaysBefore;
            });
            $HtmlManager.renderExamReminderTip(exams);
        }
    }
    renderNextClassroomTip() {
        if(this.needsNextClassroomTooltip()) {
            const nextClass = this._nextClass;
            const timeStr = $StringConvertor.convertClassStartTimeChar(nextClass.time());
            $HtmlManager.renderNextClassroomTooltip(nextClass, timeStr);
        }
    }
    renderWeeklyScheduleTable() {
        $HtmlManager.showTipBars();
        $HtmlManager.showWeekNavigation();
        $HtmlManager.renderWeeklyScheduleTable(this._schedule, this.weekNumber(), this._specialClassDayList, this._holidayList);
    }
    renderDailyScheduleTable() {
        $HtmlManager.showDailyScheduleTable();
        $HtmlManager.renderDailyScheduleTable(this._nextClassWeekDay, this._schedule, this.weekNumber());
    }
    applyTommorrowClassList() {
        const currentDay = $DateManager.getCurrentWeekDay();
        const nextClassDay = this._nextClassWeekDay;
        let timeTag, weekDay;
        if(!nextClassDay || nextClassDay - currentDay === 0) {// today
            const suffix = this.getSuffexForHolidays(currentDay) || this.getSuffexForSpecialClassDays(currentDay);
            timeTag = this.settings().terms.time_tag_today_text;
            weekDay = $StringConvertor.convertWeekDayChar(currentDay) + suffix;
        } else if(nextClassDay - currentDay === 1) {//tomorrow
            const suffix = this.getSuffexForHolidays(nextClassDay) || this.getSuffexForSpecialClassDays(nextClassDay);
            timeTag = this.settings().terms.time_tag_tommorrow_text;
            weekDay = $StringConvertor.convertWeekDayChar(nextClassDay) + suffix;
        } else if(nextClassDay - currentDay > 1) {
            const text = this.settings().terms.time_tag_x_days_later_text;
            timeTag = simpleFormat(text, 'day', nextClassDay - currentDay);
            weekDay = $StringConvertor.convertWeekDayChar(nextClassDay);
        }
        if(this.hasNoClassEventLeftThisWeek()) {
            const suffix = this.getSuffexForHolidays(currentDay) || this.getSuffexForSpecialClassDays(currentDay) || this.settings().terms.no_class_left_suffix_text;
            timeTag = this.settings().terms.time_tag_today_text;
            weekDay = $StringConvertor.convertWeekDayChar(currentDay) + suffix;
        }
        $HtmlManager.renderDailyTableHeader(timeTag, weekDay, this.weekNumber());
    }
    updateWeekNumberNaviState() {
        $HtmlManager.updateWeekNaviState(this.weekNumber());
    }
    updateWeekNumberInputValue() {
        $HtmlManager.updateWeekNumberInputValue(this.weekNumber());
    }
    updateWeekNumberSwitcherState() {
        $HtmlManager.updateWeekNumberSwitcherState(this.weekNumber());
    }
    applyCssStylesAfterwards() {
        $HtmlManager.applyCssStylesAfterwards();
    }
    getSuffexForSpecialClassDays(wd) {
        return (this._specialClassDayList || []).includes(wd)
            ? this.settings().terms.special_class_days_suffix_text : "";
    }
    getSuffexForHolidays(wd) {
        return (this._holidayList || []).includes(wd)
            ? this.settings().terms.holidays_suffix_text : "";
    }
    refresh() {
        this.initMembers();
        this.refreshClassEvents();
        this.refreshSchedule();
        this.setCurrentClassEvent();
        this.setNextClassEvent();
        this.render();
    }
    initMembers() {
        this._currentClass = null;
        this._nextClass = null;
        this.initNextClassWeekDay();
        this.initLeftClassEventList();
        this.initSpecialClassDayList();
        this.initHolidayList();
    }
}
