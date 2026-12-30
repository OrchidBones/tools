/**
 * ClassEvent
 */

class ClassEvent {
    constructor(object, day, time, classroom) {
        this._data = object || {};
        this._day = day;
        this._time = time;
        this._classroom = classroom;
        this.refresh();
    }
    _field(key, fallback) {
        const value = this._data[key];
        return value === undefined || value === null ? fallback : value;
    }
    isCourse() {
        return false;
    }
    isExam() {
        return false;
    }
    object() {
        return this._data;
    }
    name() {
        return '';
    }
    type() {
        return '';
    }
    teacher() {
        return '';
    }
    startWeek() {
        return 0;
    }
    endWeek() {
        return 0;
    }
    day() {
        return this._day;
    }
    time() {
        return this._time;
    }
    classroom() {
        return this._classroom;
    }
    takingType() {
        return 0;
    }
    classtakingType() {
        return this.takingType();
    }
    isTemp() { // auto generation for special day's class
        return this._isTemp;
    }
    isCurrent() {
        return this._isCurrent;
    }
    isNext() {
        return this._isNext;
    }
    isFromSettings() {
        return false;
    }
    /** 是否为 settings.json 中调休/调课安排产生的事件 */
    isAdjusted() {
        return this.isFromSettings() || this.isTemp();
    }
    /** 调整类别：day = 调休（借另一天的课），time = 调课（按次增删替换），空 = 常规事件 */
    adjustmentKind() {
        if (this.isTemp()) return 'day';
        if (this.isFromSettings()) return 'time';
        return '';
    }
    /** settings.json 对应条目的备注，用于标记悬浮提示 */
    adjustmentNote() {
        return this._adjustmentNote || '';
    }
    setAdjustmentNote(note) {
        this._adjustmentNote = note || '';
    }
    isSpecial() {
        return false;
    }
    setAsTemp() {
        this._isTemp = true;
    }
    setAsCurrent() {
        this._isCurrent = true;
    }
    setAsNext() {
        this._isNext = true;
    }
    refresh() {
        this._isTemp = false;
        this._isCurrent = false;
        this._isNext = false;
    }
}

/**
 * Course
 */

export class Course extends ClassEvent {
    constructor(object, day, time, classroom, takingType) {
        super(object, day, time, classroom);
        this._takingType = takingType === undefined ? 0 : takingType;
        this._isFromSettings = false;
    }
    isCourse() {
        return true;
    }
    isFromData() {
        return !this._isFromSettings;
    }
    isFromSettings() {
        return this._isFromSettings;
    }
    name() {
        return this._field('name', '');
    }
    type() {
        return this._field('type', '');
    }
    teacher() {
        return this._field('teacher', '');
    }
    startWeek() {
        return Number(this._field('startWeek', 0)) || 0;
    }
    endWeek() {
        return Number(this._field('endWeek', 0)) || 0;
    }
    timetable() {
        return this._field('timetable', []);
    }
    takingType() {
        return this._takingType;
    }
    isOnEveryWeek() {
        return this._takingType === 0;
    }
    isOnOddWeek() {
        return this._takingType === 1;
    }
    isOnEvenWeek() {
        return this._takingType === 2;
    }
    isOnSingleWeek() {
        return this._takingType === 3;
    }
    isSpecial() {
        return this.isOnSingleWeek();
    }
    setAsFromSettings(note) {
        this._isFromSettings = true;
        this.setAdjustmentNote(note);
    }
};

/**
 * Exam
 */

export class Exam extends ClassEvent {
    constructor(object, day, time, classroom) {
        super(object, day, time, classroom);
        this._course = null;
    }
    isExam() {
        return true;
    }
    setCourse(course) {
        this._course = course || null;
    }
    course() {
        return this._course;
    }
    name() {
        return this._field('name', '') || (this._course ? this._course.name() : '');
    }
    type() {
        const source = this._course ? this._course.object() : this._data;
        return source.type || '';
    }
    teacher() {
        const source = this._course ? this._course.object() : this._data;
        return source.teacher || '';
    }
    startWeek() {
        return Number(this._field('week', 0)) || 0;
    }
    endWeek() {
        return this.startWeek();
    }
    timetable() {
        return [this._field('timetable', {})];
    }
};
