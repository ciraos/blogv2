"use client";
import { useState } from "react";
import { Loader2, PencilLine, Plus, Send } from "lucide-react";

import { RequiredMark } from "@/components/ui/required-mark";
import { useCaptcha } from "@/components/ui/captcha-field";
import { toast } from "sonner";
import { ApiError, LinkApplyPayload, submitLinkApplyApi } from "@/lib/api";

interface LinkApplyFormProps {
    /** 提交成功后回调 */
    onSubmitted?: () => void;
    /**
     * 各输入框的占位文案，来自站点配置 FRIEND_LINK_PLACEHOLDER_*（后台「友链 → 表单占位文案」）。
     * 某项为空时回退到下面的默认文案，保证表单不会出现空占位。
     */
    placeholders?: ApplyPlaceholders;
}

/** 申请表单里 5 个可配置占位的字段（邮箱 / RSS 后端没有对应配置键，仍用固定文案） */
export interface ApplyPlaceholders {
    name?: string;
    url?: string;
    logo?: string;
    description?: string;
    siteshot?: string;
}

/** 占位文案兜底（配置为空时用） */
const DEFAULT_PLACEHOLDERS: Required<ApplyPlaceholders> = {
    name: "你的网站名称",
    url: "https://example.com",
    logo: "https://example.com/logo.png",
    description: "一句话介绍你的网站",
    siteshot: "https://example.com/shot.png",
};

type ApplyMode = "create" | "update";

/** 公共表单字段（新增/修改共用） */
interface BaseForm {
    name: string;
    url: string;
    logo: string;
    description: string;
    siteshot: string;
    email: string;
    rss: string;
}

const EMPTY_BASE: BaseForm = {
    name: "",
    url: "",
    logo: "",
    description: "",
    siteshot: "",
    email: "",
    rss: "",
};

/** 输入框包装（label + input） */
function Field({
    label,
    required,
    optional,
    value,
    onChange,
    placeholder,
    type = "text",
}: {
    label: string;
    required?: boolean;
    optional?: boolean;
    value: string;
    onChange: (v: string) => void;
    placeholder?: string;
    type?: string;
}) {
    return (
        <label className="block">
            <span className="mb-1.5 block text-sm font-medium">
                {/* 与后台表单同一套必填标记：红星在标签前、16px 加粗 */}
                {required && <RequiredMark />}
                {label}
                {optional && <span className="ml-1.5 text-xs font-normal text-muted-foreground">（可选）</span>}
            </span>
            <input
                type={type}
                value={value}
                onChange={(e) => onChange(e.target.value)}
                placeholder={placeholder}
                className="h-10 w-full rounded-lg border bg-background px-3 text-sm outline-none transition-colors focus:border-primary"
            />
        </label>
    );
}

/** 公共 7 字段表单（网站名称/Logo/链接/简介/截图/邮箱 + RSS 单独行） */
function BaseFields({
    form,
    onChange,
    placeholders,
}: {
    form: BaseForm;
    onChange: <K extends keyof BaseForm>(key: K, value: string) => void;
    placeholders: Required<ApplyPlaceholders>;
}) {
    return (
        <>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="网站名称" required value={form.name} onChange={(v) => onChange("name", v)} placeholder={placeholders.name} />
                <Field label="网站链接" required value={form.url} onChange={(v) => onChange("url", v)} placeholder={placeholders.url} />
                <Field label="Logo链接" required value={form.logo} onChange={(v) => onChange("logo", v)} placeholder={placeholders.logo} />
                <Field label="网站简介" required value={form.description} onChange={(v) => onChange("description", v)} placeholder={placeholders.description} />
                <Field label="网站截图" optional value={form.siteshot} onChange={(v) => onChange("siteshot", v)} placeholder={placeholders.siteshot} />
                <Field label="联系邮箱" required type="email" value={form.email} onChange={(v) => onChange("email", v)} placeholder="you@example.com" />
            </div>

            {/* RSS 单独一行（下方带说明小字） */}
            <div className="mt-4">
                <Field label="RSS地址" optional value={form.rss} onChange={(v) => onChange("rss", v)} placeholder="https://example.com/feed.xml" />
                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                    如果你的 RSS 不在常见路径，可填写完整 RSS/Atom 地址；未填写时系统自动发现。
                </p>
            </div>
        </>
    );
}

/**
 * 友链申请块：标题「友链申请」+ 类型切换（新增申请 / 修改信息）。
 * 新增申请与修改信息共用同一表单字段，修改信息额外多「原友链URL（可选）」「修改原因」两项。
 */
export function LinkApplyForm({ onSubmitted, placeholders }: LinkApplyFormProps) {
    const [mode, setMode] = useState<ApplyMode>("create");
    const [form, setForm] = useState<BaseForm>(EMPTY_BASE);
    const [originalUrl, setOriginalUrl] = useState("");
    const [reason, setReason] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const captcha = useCaptcha();

    /** 配置项逐个兜底：后台把某一项清空时，该字段仍显示默认文案 */
    const resolvedPlaceholders: Required<ApplyPlaceholders> = {
        name: placeholders?.name?.trim() || DEFAULT_PLACEHOLDERS.name,
        url: placeholders?.url?.trim() || DEFAULT_PLACEHOLDERS.url,
        logo: placeholders?.logo?.trim() || DEFAULT_PLACEHOLDERS.logo,
        description: placeholders?.description?.trim() || DEFAULT_PLACEHOLDERS.description,
        siteshot: placeholders?.siteshot?.trim() || DEFAULT_PLACEHOLDERS.siteshot,
    };

    function set<K extends keyof BaseForm>(key: K, value: string) {
        setForm((prev) => ({ ...prev, [key]: value }));
    }

    // 必填校验：网站名称/Logo/链接/简介/邮箱（修改模式额外：修改原因），缺失时阻止提交
    function validate(): boolean {
        const required: [keyof BaseForm, string][] = [
            ["name", "网站名称"],
            ["url", "网站链接"],
            ["logo", "Logo链接"],
            ["description", "网站简介"],
            ["email", "联系邮箱"],
        ];
        for (const [key, label] of required) {
            if (!form[key].trim()) {
                toast.error(`请填写${label}`);
                return false;
            }
        }
        if (mode === "update" && !reason.trim()) {
            toast.error("请填写修改原因");
            return false;
        }
        const captchaError = captcha.validate();
        if (captchaError) {
            toast.error(captchaError);
            return false;
        }
        return true;
    }

    // 提交：新增走 type=NEW，修改走 type=UPDATE（后端 POST /public/links 支持两种类型）
    async function handleSubmit() {
        if (!validate()) return;
        setSubmitting(true);
        try {
            const payload: LinkApplyPayload = {
                type: mode === "create" ? "NEW" : "UPDATE",
                name: form.name.trim(),
                url: form.url.trim(),
                logo: form.logo.trim(),
                description: form.description.trim(),
                siteshot: form.siteshot.trim() || undefined,
                email: form.email.trim(),
                rss_url: form.rss.trim() || undefined,
                ...(mode === "update"
                    ? {
                          original_url: originalUrl.trim() || undefined,
                          update_reason: reason.trim(),
                      }
                    : {}),
                ...captcha.payload,
            };
            await submitLinkApplyApi(payload);
            toast.success(mode === "create" ? "友链申请已提交，等待管理员审核" : "修改申请已提交，等待管理员审核");
            onSubmitted?.();
        } catch (err) {
            toast.error(err instanceof ApiError ? err.message : "提交失败，请稍后重试");
        } finally {
            setSubmitting(false);
            captcha.reset();
        }
    }

    return (
        <div className="soft-surface p-5">
            {/* 标题 */}
            <h3 className="text-lg font-semibold">友链申请</h3>

            {/* 类型切换：新增申请 / 修改信息（两个按钮各占一半宽度） */}
            <div className="mt-3 flex w-full gap-1 rounded-lg bg-muted p-1">
                <button
                    type="button"
                    onClick={() => setMode("create")}
                    className={`flex h-9 flex-1 items-center justify-center gap-1.5 rounded-md text-sm font-medium transition-colors ${mode === "create" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                        }`}
                >
                    <Plus className="size-4" />
                    新增申请
                </button>
                <button
                    type="button"
                    onClick={() => setMode("update")}
                    className={`flex h-9 flex-1 items-center justify-center gap-1.5 rounded-md text-sm font-medium transition-colors ${mode === "update" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                        }`}
                >
                    <PencilLine className="size-4" />
                    修改信息
                </button>
            </div>

            {/* 公共表单字段 */}
            <BaseFields form={form} onChange={set} placeholders={resolvedPlaceholders} />

            {/* 修改信息额外字段：原友链URL（可选）+ 修改原因 */}
            {mode === "update" && (
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field
                        label="原友链URL"
                        optional
                        value={originalUrl}
                        onChange={setOriginalUrl}
                        placeholder="https://example.com"
                    />
                    <Field
                        label="修改原因"
                        required
                        value={reason}
                        onChange={setReason}
                        placeholder="请说明需要修改哪些信息及原因"
                    />
                </div>
            )}

            {captcha.element && <div className="mt-4">{captcha.element}</div>}

            {/* 底部提交（两种模式都有） */}
            <button
                type="button"
                onClick={handleSubmit}
                disabled={submitting}
                className="mt-5 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-primary text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
            >
                {submitting ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
                {mode === "create" ? "提交申请" : "提交修改"}
            </button>
        </div>
    );
}
