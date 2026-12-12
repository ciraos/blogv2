/**
 * 表单必填标记：一个红色星号。
 *
 * 后台表单以前把「（必填）」写进标签文字里，长短不齐、也不显眼；
 * 统一改成「红 * + 标签」这一种写法（前台友链申请表单早就是这个样式）。
 * 带图标的标签里，星号排在图标**前面**，这样一排字段的星号能对齐在同一条竖线上。
 *
 * `aria-hidden`：必填语义应该由控件自己的 `required` / `aria-required` 承担，
 * 星号只是视觉提示，别让读屏重复念一遍。
 */
export function RequiredMark() {
    return (
        <span className="text-base leading-none font-bold text-red-500" aria-hidden="true">
            *
        </span>
    );
}
