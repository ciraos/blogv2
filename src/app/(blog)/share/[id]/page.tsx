import type { Metadata } from "next";

import { SharePage } from "@/components/(blog)/share-page";
import { generateBlogMetadata } from "@/lib/seo";

/** 分享页不进搜索结果：内容是别人给的临时链接 */
export async function generateMetadata(): Promise<Metadata> {
    const metadata = await generateBlogMetadata("文件分享");
    return { ...metadata, robots: { index: false, follow: false } };
}

/**
 * 分享下载页（`/share/{id}`）。
 *
 * 与官方主题的分享链接同形（后端创建分享返回的 link 就是 `<站点>/share/<id>`），
 * 所以这里直接接住那条链接，不需要额外跳转页。
 * 数据全部在客户端取（带密码的分享要先换 sign），服务端只出壳。
 */
export default async function ShareRoutePage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    return (
        <div className="mx-auto w-full py-10">
            <SharePage shareId={id} />
        </div>
    );
}
