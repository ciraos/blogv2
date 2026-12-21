import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = process.cwd();
const extensions = ["", ".ts", ".tsx", ".js", ".mjs"];

function resolveFile(basePath) {
    for (const ext of extensions) {
        const candidate = basePath + ext;
        if (existsSync(candidate)) return candidate;
    }
    return null;
}

/**
 * Node 的 ESM 解析器不认识 tsconfig 的 `@/*` 别名，也不会自动补全 `.ts`；
 * 应用源码大量使用这两种写法，测试里通过这个小钩子保持与 Next 一致的解析行为。
 */
export async function resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
        const target = path.join(root, "src", specifier.slice(2));
        const file = resolveFile(target);
        if (file) return nextResolve(pathToFileURL(file).href, context);
    }
    if ((specifier.startsWith("./") || specifier.startsWith("../")) && context.parentURL?.startsWith("file:")) {
        const parentDir = path.dirname(fileURLToPath(context.parentURL));
        const target = path.resolve(parentDir, specifier);
        if (!existsSync(target)) {
            const file = resolveFile(target);
            if (file) return nextResolve(pathToFileURL(file).href, context);
        }
    }
    return nextResolve(specifier, context);
}

/** 测试环境没有打包器处理 CSS 导入：把 .css 变成空模块，让 markdown 渲染器能在 Node 里跑通 */
export async function load(url, context, nextLoad) {
    if (url.endsWith(".css")) {
        return { format: "module", source: "", shortCircuit: true };
    }
    return nextLoad(url, context);
}
