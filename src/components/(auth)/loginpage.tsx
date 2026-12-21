"use client";

import { useState } from "react";
import { useRouter } from "nextjs-toploader/app";
import Link from "next/link";
import { Eye, EyeOff } from "lucide-react";

import {
    Field,
    FieldGroup,
    FieldLabel,
    FieldSet,
} from "@/components/ui/field";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useCaptcha } from "@/components/ui/captcha-field";

import { ApiError, loginApi } from "@/lib/api";
import { OAuthButtons, type OAuthProviderOption } from "@/components/(auth)/oauth-buttons";

export function LoginPage({
    registered = false,
    oauthProviders = [],
}: {
    registered?: boolean;
    /** 站点开启的第三方登录（服务端按 site-config 算好传进来） */
    oauthProviders?: OAuthProviderOption[];
}) {
    const router = useRouter();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    // 「记住我」：勾选 → cookie 持久 7 天；不勾 → 会话 cookie（关浏览器即退出）
    const [remember, setRemember] = useState(true);
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const captcha = useCaptcha();

    async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setError("");

        if (!email.trim() || !password) {
            setError("请输入邮箱和密码");
            return;
        }
        const captchaError = captcha.validate();
        if (captchaError) {
            setError(captchaError);
            return;
        }

        setLoading(true);
        try {
            // 登录走本应用同源路由 /api/auth/login（服务端转发 + 写入 httpOnly cookie）
            await loginApi(email.trim(), password, remember, captcha.payload);
            router.replace("/admin/dashboard");
        } catch (err) {
            if (err instanceof ApiError) {
                setError(err.message);
            } else {
                setError("登录失败，请稍后重试");
            }
            // 图形验证码无论对错都只允许消费一次，失败后换一张
            captcha.reset();
        } finally {
            setLoading(false);
        }
    }

    return (
        <form onSubmit={handleSubmit} className="w-full">
            <FieldSet>
                <div>
                    <h1 className="text-xl font-semibold tracking-tight">登录</h1>
                    <p className="mt-2 text-sm text-muted-foreground">欢迎回来，请登录你的账号</p>
                </div>

                {/* 注册成功提示 */}
                {registered && (
                    <p className="rounded-lg bg-green-500/10 px-3 py-2 text-center text-sm text-green-600">
                        注册成功，请登录
                    </p>
                )}

                <FieldGroup>
                    <Field>
                        <FieldLabel htmlFor="email">邮箱</FieldLabel>
                        <Input
                            id="email"
                            type="text"
                            autoComplete="email"
                            placeholder="请在此输入您的邮箱······"
                            value={email}
                            onChange={(event) => setEmail(event.target.value)}
                        />
                    </Field>
                    <Field>
                        <div className="flex items-center justify-between gap-2">
                            <FieldLabel htmlFor="password">密码</FieldLabel>
                            {/* 找回密码：邮箱收重置信 → /reset-password?publicUserId=&sign= */}
                            <Link
                                href="/forgot-password"
                                className="text-xs text-muted-foreground underline-offset-4 transition-colors hover:text-primary hover:underline"
                            >
                                忘记密码？
                            </Link>
                        </div>
                        <div className="relative">
                            <Input
                                id="password"
                                type={showPassword ? "text" : "password"}
                                autoComplete="current-password"
                                placeholder="••••••••"
                                value={password}
                                onChange={(event) => setPassword(event.target.value)}
                                className="pr-9"
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword((v) => !v)}
                                aria-label={showPassword ? "隐藏密码" : "显示密码"}
                                title={showPassword ? "隐藏密码" : "显示密码"}
                                className="absolute right-1.5 top-1/2 flex size-6 -translate-y-1/2 items-center justify-center rounded text-muted-foreground transition-colors hover:text-foreground"
                            >
                                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                            </button>
                        </div>
                    </Field>
                    {captcha.element}
                </FieldGroup>

                {/* 记住我：勾选 → cookie 持久 7 天；不勾 → 会话 cookie（关浏览器即退出） */}
                <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground select-none">
                    <Checkbox
                        checked={remember}
                        onCheckedChange={(checked) => setRemember(checked === true)}
                        aria-label="记住我"
                    />
                    记住我
                </label>

                {error && <p className="text-sm text-destructive">{error}</p>}

                <Button type="submit" className="w-full" disabled={loading}>
                    {loading ? "登录中…" : "登 录"}
                </Button>

                {/* 第三方登录（后台「第三方登录」里开启哪个就显示哪个） */}
                <OAuthButtons providers={oauthProviders} />

                <p className="mt-0 text-center text-sm text-muted-foreground">
                    没有账号，{" "}
                    <Link href="/register" className="text-foreground underline underline-offset-4 hover:text-primary">
                        前去注册！
                    </Link>
                </p>
            </FieldSet>
        </form>
    )
}
