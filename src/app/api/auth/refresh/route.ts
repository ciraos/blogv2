import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"

import { ACCESS_TOKEN_KEY, ACCESS_TOKEN_MAX_AGE, REFRESH_TOKEN_KEY } from "@/lib/auth"
import { API_URL } from "@/lib/api"

interface RefreshResponse {
    code: number
    message: string
    /** 后端只回新的 accessToken（不轮换 refreshToken，见 swagger /auth/refresh） */
    data: { accessToken: string; expires?: string } | null
}

/**
 * 用 refresh_token 换新的 accessToken（同源路由，供浏览器端在 401 后自愈一次）。
 *
 * 后端约定（scripts/swagger.yaml: /auth/refresh）：
 *   POST /auth/refresh
 *   Authorization: Bearer {refresh_token}      ← 优先走 header
 *   body: { refreshToken }                      ← 兜底
 *   200 → { data: { accessToken, expires } }    ← **不返回新的 refreshToken**
 *   401 → refresh 也过期了，只能重新登录
 *
 * 为什么不直接把 refresh_token 交给浏览器：refresh_token 是 30 天的长期凭据，
 * 一直待在 httpOnly cookie 里，客户端只能通过这个路由间接使用它。
 *
 * 失败语义（客户端据此决定行为）：
 *   401 —— refresh 也失效 → 清 cookie，提示重新登录
 *   502 —— 后端连不上 → **不动 cookie**，这次先当过期处理，下次访问还能再试
 */
export async function POST(request: NextRequest) {
    const refreshToken = request.cookies.get(REFRESH_TOKEN_KEY)?.value
    if (!refreshToken) {
        return NextResponse.json({ code: 401, message: "没有刷新令牌", data: null }, { status: 401 })
    }

    let res: Response
    try {
        res = await fetch(`${API_URL}/auth/refresh`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Accept: "application/json",
                Authorization: `Bearer ${refreshToken}`,
            },
            body: JSON.stringify({ refreshToken }),
            cache: "no-store",
        })
    } catch {
        return NextResponse.json({ code: 502, message: "无法连接后端服务", data: null }, { status: 502 })
    }

    const json: RefreshResponse | null = await res.json().catch(() => null)
    const accessToken = json?.data?.accessToken

    if (!res.ok || !accessToken) {
        // refresh 本身失效：把两个 cookie 都清掉，避免每次渲染都再问一次后端
        if (res.status === 401 || res.status === 403) {
            const response = NextResponse.json(
                { code: 401, message: json?.message || "登录已过期", data: null },
                { status: 401 }
            )
            const attrs = "Path=/; Max-Age=0; HttpOnly; SameSite=Lax"
            response.headers.append("Set-Cookie", `${ACCESS_TOKEN_KEY}=; ${attrs}`)
            response.headers.append("Set-Cookie", `${REFRESH_TOKEN_KEY}=; ${attrs}`)
            return response
        }
        return NextResponse.json(
            { code: json?.code ?? res.status, message: json?.message || "刷新失败", data: null },
            { status: res.status }
        )
    }

    // 续期成功：写回新的 accessToken。refresh_token 不轮换，原样保留。
    // 这里给 7 天 maxAge（与登录时 remember=true 一致）——续期多半发生在「回来接着用」的场景，
    // 再写会话 cookie 会让用户关掉浏览器就掉线。
    const response = NextResponse.json({ code: 200, message: "已续期", data: null })
    response.cookies.set(ACCESS_TOKEN_KEY, accessToken, {
        path: "/",
        maxAge: ACCESS_TOKEN_MAX_AGE,
        httpOnly: true,
        sameSite: "lax",
    })
    return response
}
