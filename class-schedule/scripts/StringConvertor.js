/**
 * StringConvertor
 */

const TAKING_TYPE_MAP = {
    '0': 0, 'every_week': 0,
    '1': 1, 'odd_week': 1,
    '2': 2, 'even_week': 2
};

export default class StringConvertor {
    constructor(settings) {
        this._universalSettings = settings;
    }
    convertWeekDayChar(wd) {
        const terms = this._universalSettings.terms;
        const suffixes = terms.weekday_suffix_texts || [];
        const index = Number(wd);
        const suffix = Number.isInteger(index) && index >= 1 && index <= suffixes.length
            ? suffixes[index - 1]
            : terms.placeholder_data_text;
        return (terms.weekday_prefix_text || '') + suffix;
    }
    convertClassStartTimeChar(timeIndex) {
        const timetable = $Global.timetable();
        const slot = timetable[timeIndex];
        if(!slot || !slot.start) return this._universalSettings.terms.placeholder_data_text;
        const start = slot.start;
        return this._universalSettings.terms.time_format
            .replace('hh', $FormatManager.formatTimeNumString(start.h))
            .replace('mm', $FormatManager.formatTimeNumString(start.m));
    }
    convertYMDString_private(date) { // for comparison
        const pad = n => String(n).padStart(2, '0');
        return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} 00:00:00`;
    }
    _normalizeOpacity(opacity) {
        const value = Number(opacity);
        if(!Number.isFinite(value)) return 50;
        return Math.min(100, Math.max(0, value));
    }
    convertCssColorText(source, opacity) {
        if(typeof source !== 'string' || !source.trim()) return 'transparent';
        source = source.trim();
        const alpha = this._normalizeOpacity(opacity) / 100;
        if(source.toLowerCase().startsWith('rgba')) { // rgba: 按设置说明忽略不透明度
            return source;
        }
        if(source.toLowerCase().startsWith('rgb')) { // rgb(...) -> rgba(...)，兼容更多浏览器
            const channels = source.replace(/^rgb\s*\(/i, '').replace(/\)$/, '').replace(/;/g, '').trim();
            return `rgba(${channels}, ${alpha})`;
        }
        if(source.startsWith('#')) { // 十六进制颜色附加两位 alpha 通道
            let hex = source.slice(1);
            if(hex.length === 3) hex = hex.split('').map(ch => ch + ch).join('');
            if(!/^[0-9a-fA-F]{6}$/.test(hex)) return source;
            const alphaHex = Math.round(alpha * 255).toString(16).padStart(2, '0');
            return `#${hex}${alphaHex}`;
        }
        // Bootstrap 主题色名称 -> rgba(var(--bs-<theme>-rgb), alpha)
        return `rgba(var(--bs-${source}-rgb), ${alpha})`;
    }
    convertClassTakingType_private(ctt) {
        if(ctt === 0 || ctt === 1 || ctt === 2) return ctt;
        const mapped = TAKING_TYPE_MAP[String(ctt).toLowerCase()];
        return mapped === undefined ? 0 : mapped;
    }
}
