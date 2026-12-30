import DateManager from "./DateManager.js";
import Global from "./Global.js";
import { CourseManager, ExamManager } from "./ClassEventManager.js";
import StringConvertor from "./StringConvertor.js";
import FormatManager, { escapeHtml } from "./FormatManager.js";
import HtmlManager from "./HtmlManager.js";
import ClassSchedule from "./ClassSchedule.js";
import ClassSchedule_Integrated from "./ClassSchedule_Integrated.js";

const AUTO_REFRESH_INTERVAL_MS = 30 * 1000;
let isWeekInputFocused = false;

function showLoadError(message) {
    console.error('[课表] ' + message);
    $('.tip-area').html('<div class="alert alert-danger">课表加载失败：' + escapeHtml(message) + '</div>');
}

/** 刷新当前日期并重绘课表，使本堂课/下一堂课高亮与考试倒计时随时间更新 */
function refreshCurrentView() {
    if(!window.$Global || !window.$ClassSchedule) return;
    const input = $('#weeknumber');
    const previousValue = input.val();
    $Global.refreshCurrentDate();
    $ClassSchedule.refresh();
    // 用户正在输入自定义周数时，不覆盖其输入内容
    if(isWeekInputFocused) input.val(previousValue);
}

function startAutoRefresh() {
    const timer = setInterval(refreshCurrentView, AUTO_REFRESH_INTERVAL_MS);
    if(typeof timer.unref === 'function') timer.unref(); // 便于在非浏览器环境结束时退出
    // 浏览器会节流后台标签页的定时器，切回前台时立即补一次刷新
    if(typeof document.addEventListener === 'function') {
        document.addEventListener('visibilitychange', () => {
            if(!document.hidden) refreshCurrentView();
        });
    }
    if(typeof window.addEventListener === 'function') {
        window.addEventListener('focus', refreshCurrentView);
    }
}

function bindWeekControls(schedule) {
    $('#weeknumber').focus(() => {
        isWeekInputFocused = true;
        $('#weeknumber').val('');
    });
    $('form').submit(event => {
        if(event && event.preventDefault) event.preventDefault();
        $('#weeknumber').blur();
    });
    $('#weeknumber').blur(() => {
        try {
            const raw = String($('#weeknumber').val() || '').trim();
            const wn = raw === '' ? NaN : Number(raw);
            if(Number.isInteger(wn) && schedule.isWeekNumberValid(wn)) {
                schedule.changeToWeek(wn);
                return;
            }
            const current = schedule.weekNumber();
            $('#weeknumber').val(schedule.isWeekNumberValid(current) ? current : '');
        } finally {
            isWeekInputFocused = false;
        }
    });

    $('.btn-nav-prev').click(() => {
        for(let w = schedule.weekNumber() - 1; w >= 1; w--) {
            if(schedule.isWeekNumberValid(w)) {
                schedule.changeToWeek(w);
                break;
            }
        }
    });
    $('.btn-nav-next').click(() => {
        for(let w = schedule.weekNumber() + 1, max = schedule.maxWeekNumber(); w <= max; w++) {
            if(schedule.isWeekNumberValid(w)) {
                schedule.changeToWeek(w);
                break;
            }
        }
    });
}

$(document).ready(() => {

    $.getJSON('settings.json', settings => {

        /**
         * <Start>
         */

        window.$ClassSchedule = null;
        window.$DateManager = new DateManager(settings);
        window.$StringConvertor = new StringConvertor(settings);
        window.$FormatManager = new FormatManager(settings);
        window.$CourseManager = new CourseManager(settings);
        window.$ExamManager = new ExamManager(settings);
        window.$HtmlManager = new HtmlManager(settings);
        window.$Global = new Global(settings);
        $HtmlManager.applyLayoutSettings();

        $.getJSON('data_course.json', courseData => {
            $.getJSON('data_exam.json', examData => {
                try {
                    $Global.initializeClassEvents(courseData, examData);

                    /**
                     * 开学前生成一表通式课表 (ClassSchedule_Integrated 实例)，
                     * 开学后生成按周分配的课表（ClassSchedule 实例）
                     */
                    const schedule = $DateManager.getCurrentWeekNumber() < 1
                        ? new ClassSchedule_Integrated(settings)
                        : new ClassSchedule(settings);
                    window.$ClassSchedule = schedule;

                    // 周次查询及页首导航仅在按周课表模式下启用
                    if(schedule instanceof ClassSchedule) {
                        bindWeekControls(schedule);
                    }
                    startAutoRefresh();
                } catch(error) {
                    showLoadError(error && error.message ? error.message : String(error));
                }
            }).fail(() => showLoadError('无法加载 data_exam.json'));
        }).fail(() => showLoadError('无法加载 data_course.json'));
    }).fail(() => showLoadError('无法加载 settings.json'));
});
