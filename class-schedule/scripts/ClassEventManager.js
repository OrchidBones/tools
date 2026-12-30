/**
 * ClassEventManager
 */

import { isValidDate } from "./DateManager.js";

class ClassEventManager {
    constructor(settings) {
        this._data = [];
        this._universalSettings = settings || {};
    }
    settings() {
        return this._universalSettings;
    }
    allEvents() {
        return this._data;
    }
    clear() {
        this._data = [];
    }
    integritedAll() {  // ClassEvent.object()
        const temp_arr = [];
        const seen = new Set();
        this._data.forEach(elem => {
            const name = elem.name();
            if(!seen.has(name)) {
                seen.add(name);
                temp_arr.push(elem.object());
            }
        });
        return temp_arr;
    }
    register(classEvent) {
        if(classEvent) this._data.push(classEvent);
    }
    filterBy(code, data) {
        if(typeof code !== 'string') return [];
        switch(code.toUpperCase()) {
            case "WEEKNUMBER":
            case "WEEK":
            case "WEEKNUM":
                return this.filterByWeekNum(data);
            case "TEACHER":
                return this.filterByTeacher(data);
            case "TYPE":
                return this.filterByType(data);
        }
        return [];
    }
    filterByWeekNum(wn) {
        const week = Number(wn);
        if(!Number.isFinite(week)) return [];
        return this.allEvents().filter(c => c.startWeek() <= week && c.endWeek() >= week);
    }
    filterByTeacher(teacher) {
        return this.allEvents().filter(c => c.teacher() === teacher); // Array
    }
    filterByType(type) {
        return this.allEvents().filter(c => c.type() === type); // Array
    }
    findCurrent() {
        return this.allEvents().find(c => c.isCurrent()) || null;
    }
    findNext() {
        return this.allEvents().find(c => c.isNext()) || null;
    }
    refresh() {
        // 清理调休生成的临时事件与 settings 中按次注册的特殊课，避免反复刷新时累积
        this._data = this._data.filter(c => !c.isTemp() && !c.isFromSettings());
        this._data.forEach(e => {e.refresh()});
    }
}

/**
 * CourseManager
 */

export class CourseManager extends ClassEventManager {
    constructor(settings) {
        super(settings);
    }
    course(name) {
        return this._data.find(c => c.name() === name && !c.isSpecial() && !c.isTemp()) || null;
    }
    filterActiveAtWeek(wn) {
        const week = Number(wn);
        if(!Number.isFinite(week)) return [];
        return this.filterByWeekNum(week).filter(c => (
            c.isOnEveryWeek()
            || (c.isOnSingleWeek() && c.startWeek() === week)
            || (week % 2 === 1 && c.isOnOddWeek())
            || (week % 2 === 0 && c.isOnEvenWeek())
        ));
    }
    filterActiveWeeklyAtDate(date) {
        if(!isValidDate(date)) return [];
        const wn = $DateManager.getWeekNumberByDate(date);
        return this.filterActiveAtWeek(wn);
    }
    filterActiveDailyAtDate(date) {
        if(!isValidDate(date)) return [];
        const wn = $DateManager.getWeekNumberByDate(date);
        const day = $DateManager.getCertainDay(date);
        return this.filterActiveAtWeek(wn).filter(c => c.day() === day);
    }
    filterTakenAtDate(date, weeknumber) {
        if(!isValidDate(date)) return [];
        const wn = $DateManager.getWeekNumberByDate(date);
        const wd = $DateManager.getCertainDay(date);
        const wtn = date.getHours()*60+date.getMinutes(); // timeNum (hours + minutes)
        const week = Number(weeknumber);
        if(!Number.isFinite(week)) return [];
        return this.allEvents().filter(c => {
            const day = c.day();
            const time = c.time();  // time === class time index
            const timetable = $DateManager.timetable()[time];
            if(!timetable || !timetable.end) return false;
            const tn = timetable.end.h*60+timetable.end.m;
            return week < wn || (week === wn && (wd > day || (wd === day && wtn > tn)));
        });
    }
    filterFromData() {
        return this.allEvents().filter(e => e.isFromData());
    };
};

/**
 * ExamManager
 */

export class ExamManager extends ClassEventManager {
    constructor(settings) {
        super(settings);
    }
    exam(name) {
        return this._data.find(e => (
            !e.isTemp() && (e.name() === name || (e.course() && e.course().name() === name))
        )) || null;
    }
    filterByWeekNum(wn) {
        const week = Number(wn);
        if(!Number.isFinite(week)) return [];
        return this._data.filter(e => e.startWeek() === week);
    }
    filterTakenAtDate(date/** , weeknumber(废弃) */) {
        if(!isValidDate(date)) return [];
        const wn = $DateManager.getWeekNumberByDate(date);
        const wd = $DateManager.getCertainDay(date);
        const wtn = date.getHours()*60+date.getMinutes(); // timeNum (hours + minutes)
        return this.allEvents().filter(c => {
            const day = c.day();
            const time = c.time();  // time === class time index
            const timetable = $DateManager.timetable()[time];
            if(!timetable || !timetable.end) return false;
            const tn = timetable.end.h*60+timetable.end.m;
            return c.startWeek() < wn || (c.startWeek() === wn && (wd > day || (wd === day && wtn > tn)));
        });
    }
}
