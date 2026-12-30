/**
 * FormatManager
 */

const CLASS_PARAM_PATTERN = /\$\{([a-zA-Z_][a-zA-Z0-9_]*)\}/g;
const HTML_ESCAPE_MAP = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
};

/**
 * 安全深拷贝纯数据对象（替代 Object.prototype.clone，不污染原生原型）。
 * 仅复制可序列化的普通对象/数组/基础类型/Date。
 */
export function clone(value) {
    if (value === null || typeof value !== 'object') return value;
    if (value instanceof Date) return new Date(value.getTime());
    if (Array.isArray(value)) return value.map(item => clone(item));
    const result = {};
    Object.keys(value).forEach(key => {
        result[key] = clone(value[key]);
    });
    return result;
}

/**
 * 判断数值是否位于 num1 与 num2 之间（闭区间，自动兼容逆序参数）。
 * 替代 Number.prototype.isBetween；参数缺失或非法时返回 false。
 */
export function isBetween(value, num1, num2) {
    if (num1 === undefined || num2 === undefined) return false;
    const n = Number(value);
    const a = Number(num1);
    const b = Number(num2);
    if (!Number.isFinite(n) || !Number.isFinite(a) || !Number.isFinite(b)) return false;
    return n >= Math.min(a, b) && n <= Math.max(a, b);
}

/**
 * 将模板中所有 ${key} 替换为 value。
 * 使用 split/join 而非 replace(str, str)，避免替换值里的 $&、$' 等特殊序列被解释。
 */
export function simpleFormat(template, key, value) {
    if (typeof template !== 'string') return '';
    const replacement = value === undefined || value === null ? '' : String(value);
    return template.split('${' + key + '}').join(replacement);
}

/** 转义动态文本，防止数据中的特殊字符破坏 HTML 结构 */
export function escapeHtml(value) {
    if (value === undefined || value === null) return '';
    return String(value).replace(/[&<>"']/g, ch => HTML_ESCAPE_MAP[ch]);
}

function toDisplayText(value) {
    return value === undefined || value === null ? '' : String(value);
}

export default class FormatManager {
    constructor(settings) {
        this._universalSettings = settings;
    }
    regularFormat(string, key, value) { // strict: 仅替换首个占位符
        if (typeof string !== 'string') return '';
        const target = '${' + key + '}';
        const index = string.indexOf(target);
        if (index === -1) return string;
        return string.slice(0, index) + toDisplayText(value) + string.slice(index + target.length);
    }
    formatTimeNumString(timeText) {
        return this.padZero(timeText, 2);
    }
    formatClassParamString(sourceStr, course) {
        if (typeof sourceStr !== 'string') return '';
        return sourceStr.replace(CLASS_PARAM_PATTERN, (match, key) => {
            if (!course) return key;
            // 优先调用事件对象的取值方法（如 name()、teacher()、startWeek()），避免 eval
            if (typeof course[key] === 'function') {
                try {
                    return escapeHtml(course[key]());
                } catch (error) {
                    console.warn(`[FormatManager] 无法解析课程方法 ${key}`, error);
                }
            }
            if(course[key] !== undefined) return escapeHtml(course[key]);
            const data = typeof course.object === 'function' ? course.object() : course;
            return data ? escapeHtml(data[key]) : '';
        });
    }
    padZero(number, length, isPadAfterText) {
        const str = toDisplayText(number);
        const targetLength = Math.max(0, Number(length) || 0);
        return isPadAfterText ? str.padEnd(targetLength, '0') : str.padStart(targetLength, '0');
    }
}
