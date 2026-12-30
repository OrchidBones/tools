/**
 * HtmlManager
 */

import { isBetween, simpleFormat, escapeHtml } from "./FormatManager.js";

export default class HtmlManager {
    constructor(settings) {
        this._universalSettings = settings;
    }
    settings() {
        return this._universalSettings;
    }
    maxWeekNumber() {
        return Number(this.settings().max_week_number) || 0;
    }
    applyLayoutSettings() {
        this.applySettingsForTitle();
        this.applySettingsForInput();
        this.applySettingsForPrevNextWeek();
        this.applySettingsForTips();
        this.applySettingsForOutputAreaTitle();
        this.applySettingsForTable();
    }
    applySettingsForTitle() {
        $('h1 strong').html(escapeHtml(this.settings().terms.class_schedule_title_text));
    }
    applySettingsForInput() {
        $('form span.input-group-text').html(escapeHtml(this.settings().terms.weeknumber_customization_text));
    }
    applySettingsForPrevNextWeek() {
        $('.btn-nav-prev span').html(escapeHtml(this.settings().terms.prev_week_text));
        $('.btn-nav-next span').html(escapeHtml(this.settings().terms.next_week_text));
    }
    applySettingsForTips() {
        $('.next-tip .next-text').html(escapeHtml(this.settings().terms.next_class_text));
        $('.current-tip .current-text').html(escapeHtml(this.settings().terms.current_class_text));
    }
    applySettingsForOutputAreaTitle() {
        const terms = this.settings().terms;
        $('.output-area .class-schedule-general-text').html(escapeHtml(terms.class_schedule_output_area_title_text));
        $('.whole-schedule h5 .weeknumber-ordinal-numeral-text').html(
            simpleFormat(terms.weekday_ordinal_numeral_text, 'weeknumber', '<span class="week-number"></span>')
        );
    }
    applySettingsForTable() {
        this.applyTableItemMarkStyles('.next-block', 'next_class_color');
        this.applyTableItemMarkStyles('.current-block', 'current_class_color');
    }
    applyTableItemMarkStyles(selector, colorKey) {
        const mark = this.settings().layout.tableitem_mark;
        const color = mark[colorKey];
        const borderOpacity = Number(mark.special_class_border_opacity_100);
        const backgroundOpacity = Number(mark.special_class_background_opacity_100);
        const diff = borderOpacity - backgroundOpacity;
        $(selector).css({
            "background-color": $StringConvertor.convertCssColorText(color, borderOpacity),
            "border-color": $StringConvertor.convertCssColorText(color, Math.min(borderOpacity + diff, 100))
        });
    }
    renderSemesterStartTip() {
        const style = escapeHtml(this.settings().layout.alert.semester_start_bootstrap_theme);
        const curDate = $DateManager.currentDate();
        const startDate = $DateManager.startDate();
        const dayDif = $DateManager.getDayDifferenceBetween(curDate, startDate) + 1;
        const hourDif = $DateManager.getHourDifferenceBetween(curDate, startDate, true);
        const minDif = $DateManager.getMinuteDifferenceBetween(curDate, startDate, true);
        const intro = simpleFormat(
            simpleFormat(
                simpleFormat(' ' + this.settings().terms.alert_semester_start_text, 'dayDiff', dayDif),
                'hourDiff', hourDif
            ),
            'minDiff', minDif
        );
        $('.sem-start-area').empty();
        if(dayDif > 0) {
            $('.sem-start-area').html(
                `<div class="sem-start-detection alert alert-${style}">` +
                `<i class="fa fa-info-circle"></i><span class="sem-start-intro-text">${intro}</span></div>`
            );
        }
    }
    renderSemesterEndTip() {
        const style = escapeHtml(this.settings().layout.alert.semester_end_bootstrap_theme);
        const intro = escapeHtml(' ' + this.settings().terms.alert_semester_end_text);
        $('.sem-end-area').html(
            `<div class="sem-end-detection alert alert-${style}">` +
            `<i class="fa fa-info-circle"></i><span class="sem-end-intro-text">${intro}</span></div>`
        );
    }
    renderExamReminderTip(exams) {
        if(!exams || exams.length === 0) return;
        const date = $DateManager.currentDate();
        const terms = this.settings().terms;
        const style = escapeHtml(this.settings().layout.alert.exam_reminder_bootstrap_theme);
        let html = `<div class="next-classroom-detection alert alert-${style}">`;
        html += `<i class="fa fa-exclamation-circle"></i><span class="next-exam-intro-text">${simpleFormat(
            escapeHtml(terms.alert_exam_reminder_intro_text),
            'dayDiff', this.settings().exam_reminder_x_days_before
        )}</span>`;
        exams.forEach((e, index) => {
            const d = $DateManager.getExamStartDate(e);
            const {day, hour, minute} = $DateManager.getCountdownParts(date, d);
            const countdown = simpleFormat(
                simpleFormat(
                    simpleFormat(escapeHtml(terms.alert_exam_reminder_countdown_text), 'day', day),
                    'hour', hour
                ),
                'minute', minute
            );
            const countdownHtml = `<span class="next-exam-countdown" id="next-exam-countdown-${index}">${countdown}</span>`;
            const entry = simpleFormat(
                simpleFormat(terms.alert_exam_reminder_body_entry_text, 'countdown', countdownHtml),
                'name', escapeHtml(e.name())
            );
            html += `<br><span class="next-exam-body-text">${entry}</span>`;
        });
        html += `<br><span class="next-exam-suffix-text">${escapeHtml(terms.alert_exam_reminder_suffix_text)}</span>`;
        html += '</div>';
        $('.next-exam-area').empty().html(html);
    }
    renderNextClassroomTooltip(nextClass, timeStr) {
        const terms = this.getNextClassroomTerm(nextClass);
        const style = escapeHtml(this.getNextClassroomBootstrapTheme(nextClass));
        const content = simpleFormat(
            simpleFormat(
                simpleFormat(terms, 'classroom', `<span class="next-classroom-text"><strong>${escapeHtml(nextClass.classroom())}</strong></span>`),
                'time', `<span class="next-classroom-time-text">${escapeHtml(timeStr)}</span>`
            ),
            'name', `<span class="next-class-name-text">${escapeHtml(nextClass.name())}</span>`
        );
        $('.next-classroom-area').empty().append(
            `<div class="next-classroom-detection alert alert-${style}">` +
            `<i class="fa fa-arrow-right"></i>${content}</div>`
        );
    }
    getNextClassroomTerm(nextClass) {
        if(nextClass.isExam()) {
            return this.settings().terms.alert_next_classroom_exam_detection_text;
        }
        return this.settings().terms.alert_next_classroom_detection_text;
    }
    getNextClassroomBootstrapTheme(nextClass) {
        if(nextClass.isExam()) {
            return this.settings().layout.alert.next_classroom_exam_bootstrap_theme;
        }
        return this.settings().layout.alert.next_classroom_bootstrap_theme;
    }
    updateWeekNaviState(wn) {
        $('#weekSwitcher .week-display').html(simpleFormat(
            escapeHtml(this.settings().terms.weekday_ordinal_numeral_text), 'weeknumber', wn
        ));
    }
    updateWeekNumberInputValue(wn) {
        if(isBetween(wn, 1, this.maxWeekNumber())) {
            $('#weeknumber').val(wn);
        } else {
            $('#weeknumber').val('');
        }
    }
    updateWeekNumberSwitcherState(wn) {
        const prev = $('.btn-nav-prev'), next = $('.btn-nav-next');
        prev.prop('disabled', wn === 1);
        next.prop('disabled', wn >= this.maxWeekNumber());
    }
    applyCssStylesAfterwards() {
        const mark = this.settings().layout.tableitem_mark;
        const borderOpacity = mark.special_class_border_opacity_100;
        const backgroundOpacity = mark.special_class_background_opacity_100;
        this.applyTableCellMarkStyles('td.curClass', mark.current_class_color, borderOpacity, backgroundOpacity);
        this.applyTableCellMarkStyles('td.nextClass', mark.next_class_color, borderOpacity, backgroundOpacity);
    }
    applyTableCellMarkStyles(selector, color, borderOpacity, backgroundOpacity) {
        $(selector).css({
            "border-color": $StringConvertor.convertCssColorText(color, borderOpacity),
            "background-color": $StringConvertor.convertCssColorText(color, backgroundOpacity)
        });
    }
    renderDailyTableHeader(timeTag, weekDay, wn) {
        if(!$('.today-schedule .time-tag').html() && !$('.today-schedule .week-day').html()) {
            $('.today-schedule .time-tag').html(escapeHtml(timeTag));
            $('.today-schedule .week-day').html(isBetween(wn, 1, this.maxWeekNumber())
                ? escapeHtml(weekDay)
                : escapeHtml(this.settings().terms.placeholder_data_text));
        }
    }
    renderWeeklyScheduleTable(schedule, wn, spl, hl) {
        const html = this.generateWeeklyTableHTML(schedule, wn, spl, hl);
        if(isBetween(wn, 1, this.maxWeekNumber())) {
            $('.whole-schedule span.week-number').html('<strong>' + escapeHtml(wn) + '</strong>');
            $('.current-week-tag').html(wn === $DateManager.getCurrentWeekNumber()
                ? escapeHtml(this.settings().terms.current_week_schedule_suffix) : '');
        } else {
            $('.whole-schedule span.week-number').html(escapeHtml(this.settings().terms.placeholder_data_text));
            $('.current-week-tag').empty();
        }
        $('.whole-schedule div.table-area').empty().append(html);
    }
    renderWeeklyScheduleTable_Integrated(schedule) {
        const html = this.generateWeeklyTableHTML_Integrated(schedule);
        $('.whole-schedule span.week-number').html(escapeHtml(this.settings().terms.placeholder_data_text));
        $('.current-week-tag').empty();
        $('.whole-schedule div.table-area').empty().append(html);
    }
    renderDailyScheduleTable_Empty() {
        const daySche = [null];
        for(let i = 0; i < this.settings().timetable.length; i++) {
            daySche.push(null);
        }
        const html = this.generateDailyTableHTML_Empty(daySche);
        if(!$('.today-schedule div.table-area').html()) {
            $('.today-schedule div.table-area').append(html);
        }
    }
    renderDailyScheduleTable(nextClassWeekDay, schedule, wn) {
        const html = this.generateDailyTableHTML(nextClassWeekDay, schedule, wn);
        if(!$('.today-schedule div.table-area').html()) {
            $('.today-schedule div.table-area').append(html);
        }
    }
    generateDailyTableHTML_Empty(daySche) {
        return '<table class="table table-bordered table-responsive">' +
            this.makeDailyTableHTML_Empty(daySche) + '</table>';
    }
    generateDailyTableHTML(nextClassWeekDay, schedule, wn) {
        return '<table class="table table-bordered table-responsive">' +
            this.makeDailyTableHTML(nextClassWeekDay, schedule, wn) + '</table>';
    }
    generateWeeklyTableHTML(schedule, wn, spl, hl) {
        return '<table class="table table-bordered table-responsive main-schedule">' +
            this.makeWeeklyTableHeadHTML(wn, spl, hl) +
            this.makeWeeklyTableBodyHTML(schedule, wn) + '</table>';
    }
    generateWeeklyTableHTML_Integrated(schedule) {
        return '<table class="table table-bordered table-responsive main-schedule">' +
            this.makeWeeklyTableHeadHTML_Integrated() +
            this.makeWeeklyTableBodyHTML_Integrated(schedule) + '</table>';
    }
    _makePeriodCell(periodIndex) {
        const t = String(periodIndex * 2 - 1) + '-' + String(periodIndex * 2);
        return '<td>' + simpleFormat(escapeHtml(this.settings().terms.class_quantifier_text), 'classnumber', t) + '</td>';
    }
    makeDailyTableHTML_Empty(daySche) {
        let html = '';
        for(let i = 1; i < daySche.length; i++) {
            html += '<tr>' + this._makePeriodCell(i) + '<td></td></tr>';
        }
        return html;
    }
    makeDailyTableHTML(nextClassWeekDay, schedule, wn) {
        const wd = !nextClassWeekDay ? $DateManager.getCurrentWeekDay() : nextClassWeekDay;
        const daySche = schedule[wd];
        if(!daySche) return '';
        const takenEvents = this._takenEvents(wn);
        let html = '';
        for(let i = 1; i < daySche.length; i++) {
            html += '<tr>' + this._makePeriodCell(i) +
                this.makeClassCellHtml(daySche[i], wd, i, takenEvents, wn) + '</tr>';
        }
        return html;
    }
    makeWeeklyTableHeadHTML(wn, spl, hl) {
        const format = this.settings().terms.table_head_date_format;
        let html = `<thead><tr><th>${escapeHtml(this.settings().terms.time_text)}</th>`;
        for(let day = 1; day <= 7; day++) {
            const suffix = this.getSuffexForHolidays(day, hl) || this.getSuffexForSpecialClassDays(day, spl);
            const dateText = dayjs($DateManager.getWeekdayDateByWeekNumber(day, wn)).format(format);
            html += `<th>${escapeHtml($StringConvertor.convertWeekDayChar(day))}${escapeHtml(suffix)}` +
                `<br><span style="font-weight: normal;">${escapeHtml(dateText)}</span></th>`;
        }
        return html + '</tr></thead>';
    }
    makeWeeklyTableHeadHTML_Integrated() {
        let html = `<thead><tr><th>${escapeHtml(this.settings().terms.time_text)}</th>`;
        for(let day = 1; day <= 7; day++) {
            html += `<th>${escapeHtml($StringConvertor.convertWeekDayChar(day))}</th>`;
        }
        return html + '</tr></thead>';
    }
    _takenEvents(wn) {
        return $CourseManager.filterTakenAtDate($DateManager.currentDate(), wn)
            .concat($ExamManager.filterTakenAtDate($DateManager.currentDate(), wn));
    }
    /** 生成周表/日表共用的课程单元格 HTML */
    makeClassCellHtml(c, day, time, takenEvents, wn) {
        let className = '';
        if(c && c.isCurrent()) className = 'curClass';
        else if(c && c.isNext()) className = 'nextClass';
        if(c && takenEvents.includes(c)) className += (className ? ' ' : '') + 'class-taken';
        if(c && typeof c.isAdjusted === 'function' && c.isAdjusted()) {
            className += (className ? ' ' : '') + 'class-adjusted';
        }
        return `<td id="class-${day}-${time}" class="${className}">` +
            (c ? this.makeTableItemText(c, wn) : ' ') + '</td>';
    }
    /** 生成 settings.json 调休/调课橙色标记，备注作为悬浮提示 */
    makeAdjustmentMark(c) {
        if(!c || typeof c.isAdjusted !== 'function' || !c.isAdjusted()) return '';
        const terms = this.settings().terms || {};
        const kind = typeof c.adjustmentKind === 'function' ? c.adjustmentKind() : '';
        const text = kind === 'day'
            ? (terms.adjusted_class_day_mark_text || '调休')
            : (terms.adjusted_class_mark_text || '调课');
        const note = typeof c.adjustmentNote === 'function' ? c.adjustmentNote() : '';
        const title = note ? ` title="${escapeHtml(note)}"` : '';
        const markSettings = (this.settings().layout || {}).tableitem_mark || {};
        const color = markSettings.adjusted_class_color || 'rgb(255, 140, 0)';
        const toCssColor = opacity => escapeHtml($StringConvertor.convertCssColorText(color, opacity));
        const style = `border-color:${toCssColor(80)};background-color:${toCssColor(14)};`;
        return `<span class="class-adjust-mark class-adjust-mark-${escapeHtml(kind || 'time')}"` +
            `${title} style="${style}">${escapeHtml(text)}</span>`;
    }
    makeWeeklyTableBodyHTML(schedule, wn) {
        const takenEvents = this._takenEvents(wn);
        let html = '<tbody>';
        for(let i = 1; i <= this.settings().timetable.length; i++) {
            html += '<tr>' + this._makePeriodCell(i);
            for(let day = 1; day <= 7; day++) {
                html += this.makeClassCellHtml(schedule[day] ? schedule[day][i] : null, day, i, takenEvents, wn);
            }
            html += '</tr>';
        }
        return html + '</tbody>';
    }
    makeWeeklyTableBodyHTML_Integrated(schedule) {
        let html = '<tbody>';
        for(let i = 1; i <= this.settings().timetable.length; i++) {
            html += '<tr>' + this._makePeriodCell(i);
            for(let day = 1; day <= 7; day++) {
                const classList = schedule[day] ? schedule[day][i] : [];
                html += `<td id="class-${day}-${i}">`;
                classList.forEach((ce, index) => {
                    if(index) html += '<br>';
                    html += this.makeTableItemText_Integrated(ce);
                });
                html += '</td>';
            }
            html += '</tr>';
        }
        return html + '</tbody>';
    }
    makeTableItemText(c, wn) {
        const templates = this.settings().class_table_item_template || [];
        return this.makeAdjustmentMark(c) + templates.map(raw =>
            simpleFormat($FormatManager.formatClassParamString(raw, c), 'weeknumber', escapeHtml(wn)) + '<br>'
        ).join('');
    }
    makeTableItemText_Integrated(c) {
        const template = this.settings().integrated_class_table_item_template;
        return $FormatManager.formatClassParamString(template, c);
    }
    showWeekNavigation() {
        $('.weeknumber-navigation-area').show();
        $('.input-area').show();
    }
    hideWeekNavigation() {
        $('.weeknumber-navigation-area').hide();
        $('.input-area').hide();
    }
    showDailyScheduleTable() {
        $('.today-schedule').show();
    }
    hideDailyScheduleTable() {
        $('.today-schedule').hide();
    }
    showTipBars() {
        $('.tip-bar-area').show();
    }
    hideTipBars() {
        $('.tip-bar-area').hide();
    }
    getSuffexForSpecialClassDays(wd, specialClassDayList) {
        return (specialClassDayList || []).includes(wd) ? this.settings().terms.special_class_days_suffix_text : "";
    }
    getSuffexForHolidays(wd, holidayList) {
        return (holidayList || []).includes(wd) ? this.settings().terms.holidays_suffix_text : "";
    }
}
