import { Course, Exam } from "./ClassEvent.js";
import { clone } from "./FormatManager.js";
import { parseLocalDate, isValidDate } from "./DateManager.js";

/**
 * Global
 */

export default class Global {
    constructor(settings) {
        this._universalSettings = settings || {};
        this._courseData = null;
        this._examData = null;
        this._startDate = parseLocalDate(this._universalSettings.semester_start_date)
            || new Date(NaN);
        this._timetable = [{start: {h: 0, m: 0}, end: {h: 0, m: 0}}]
            .concat(this._universalSettings.timetable || []);
        this.refreshCurrentDate();
    }
    refreshCurrentDate() {
        this._currentDate = new Date();
    }
    currentDate() {
        return this._currentDate;
    }
    startDate() {
        return this._startDate;
    }
    timetable() {
        return this._timetable;
    }
    courseData() {
        return this._courseData;
    }
    examData() {
        return this._examData;
    }
    initializeClassEvents(courses, exams) {
        // 清空旧事件，避免重复初始化时产生重复课程/考试
        $CourseManager.clear();
        $ExamManager.clear();
        this.registerClassEvents(courses, exams);
        this.bindCoursesToExams();
        this.refreshCourses();
        this.refreshExams();
    }
    refreshCourses() {
        $CourseManager.refresh();
    }
    refreshExams() {
        $ExamManager.refresh();
    }
    registerClassEvents(courses, exams) {
        this._courseData = courses;
        this._examData = exams;
        this.registerClassEventsFromData(courses, exams);
    }
    registerClassEventsFromData(courses, exams) {
        if(Array.isArray(courses)) courses.forEach(ce => this.registerCourseFromData(ce));
        if(Array.isArray(exams)) exams.forEach(ce => this.registerExamFromData(ce));
    }
    registerClassEventsFromSetting() { /* 写在ClassSchedule() */ }
    _isValidSlot(day, time) {
        const d = Number(day), t = Number(time);
        return Number.isInteger(d) && d >= 1 && d <= 7
            && Number.isInteger(t) && t >= 1 && t < this._timetable.length;
    }
    registerCourseFromData(course) {
        if(!course || !Array.isArray(course.timetable)) {
            console.warn('[Global] 忽略无效课程数据', course);
            return;
        }
        course.timetable.forEach(timetable => {
            if(!timetable || !this._isValidSlot(timetable.day, timetable.time)) {
                console.warn('[Global] 忽略无效课程时间项', course && course.name, timetable);
                return;
            }
            const { day, time, classroom } = timetable;
            const classtakingType = $StringConvertor
                ? $StringConvertor.convertClassTakingType_private(timetable.classtakingType)
                : (timetable.classtakingType || 0);
            const cc = clone(course);
            cc.ctt = classtakingType;
            cc.classroom = classroom;
            $CourseManager.register(new Course(cc, day, time, classroom, classtakingType));
        });
    }
    registerExamFromData(exam) {
        const timetable = exam && exam.timetable;
        if(!timetable || !this._isValidSlot(timetable.day, timetable.time)) {
            console.warn('[Global] 忽略无效考试数据', exam && exam.name, timetable);
            return;
        }
        const { day, time, classroom } = timetable;
        const cc = clone(exam);
        cc.ctt = 0;
        cc.classroom = classroom;
        $ExamManager.register(new Exam(cc, day, time, classroom));
    }
    /** 注册仅上一次的特殊课（settings.special_class_times） */
    _registerSettingsCourse(plan, weeknumber, day) {
        if(!plan || !this._isValidSlot(day, plan.time)) {
            console.warn('[Global] 忽略无效的特殊课设置', plan);
            return null;
        }
        const course = $CourseManager.course(plan.class_name);
        if(!course) {
            console.warn('[Global] 特殊课未找到对应课程', plan.class_name);
            return null;
        }
        const time = Number(plan.time);
        const classroom = plan.classroom || course.classroom();
        const classtakingType = 3; // class taken once only
        const cc = clone(course.object());
        cc.startWeek = weeknumber;
        cc.endWeek = weeknumber;
        cc.ctt = classtakingType;
        cc.classroom = classroom;
        cc.timetable = [{"classroom": classroom, "day": day, "time": time, "classtakingType": classtakingType}];
        const instance = new Course(cc, day, time, classroom, classtakingType);
        $CourseManager.register(instance);
        instance.setAsFromSettings(plan.note);
        return instance;
    }
    registerCourseByDateFromSetting(plan) {
        if(!plan || !isValidDate(parseLocalDate(plan.date))) return null;
        const temp_date = parseLocalDate(plan.date);
        const weeknumber = $DateManager.getWeekNumberByDate(temp_date);
        const day = $DateManager.getCertainDay(temp_date);
        return this._registerSettingsCourse(plan, weeknumber, day);
    }
    registerCourseByWeekDayFromSetting(plan) {
        if(!plan || !Number.isFinite(Number(plan.week))) return null;
        const weeknumber = Number(plan.week);
        const day = Number(plan.day);
        const instance = this._registerSettingsCourse(plan, weeknumber, day);
        if(instance) instance.object().week = weeknumber;
        return instance;
    }
    bindCoursesToExams() {
        $ExamManager.allEvents().forEach(e => {
            if(e.object().course) {
                const c = $CourseManager.course(e.object().course);
                e.setCourse(c);
            }
        });
    }
};
