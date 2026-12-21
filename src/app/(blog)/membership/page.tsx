import type { Metadata } from "next";
import { cookies } from "next/headers";

import { MembershipContent } from "@/components/(blog)/membership-content";
import { getUserInfoApi } from "@/lib/api";
import { getMembershipPlansApi, getMyMembershipServerApi } from "@/lib/api-shop";
import { generateBlogMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
    return generateBlogMetadata("会员");
}

export default async function MembershipPage() {
    let plans: Awaited<ReturnType<typeof getMembershipPlansApi>> = [];
    try {
        // 只展示启用中的套餐（status 1 = 启用，2 = 停用；官方后台的切换口径）
        plans = (await getMembershipPlansApi())
            .filter((plan) => plan.status !== 2)
            .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
    } catch {
        // 商城未开启时按空态处理
    }

    // 服务端读 httpOnly cookie：已登录则预取邮箱与会员信息，游客端不再发会 401 的请求
    const token = (await cookies()).get("token")?.value;
    let loggedIn = false;
    let email = "";
    let initialMembership: Awaited<ReturnType<typeof getMyMembershipServerApi>> = null;
    if (token) {
        try {
            const info = await getUserInfoApi(token);
            loggedIn = true;
            email = info.email || "";
            initialMembership = await getMyMembershipServerApi(token);
        } catch {
            loggedIn = false;
        }
    }

    return (
        <div className="w-full">
            <section className="mb-10">
                <div className="flex items-baseline justify-between gap-4 border-b border-border/70 pb-2 font-mono text-[11px] tabular-nums text-muted-foreground">
                    <span>会员</span>
                    <span>{plans.length} 个套餐</span>
                </div>
                <h1 className="editorial-serif mt-6 text-5xl leading-[1.04] font-bold tracking-tight sm:text-6xl">会员</h1>
                <p className="editorial-serif mt-4 max-w-lg text-[15px] leading-relaxed text-muted-foreground">
                    开通会员后可以看一些只对朋友开放的内容。套餐由站长在后台配置。
                </p>
                <div className="mt-8 border-t-2 border-foreground/85" />
                <div className="mt-1 border-t border-border/70" />
            </section>

            <MembershipContent
                plans={plans}
                loggedIn={loggedIn}
                initialEmail={email}
                initialMembership={initialMembership}
            />
        </div>
    );
}
