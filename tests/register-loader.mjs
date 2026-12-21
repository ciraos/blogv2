import { register } from "node:module";

// 给 node --test 注册 TS 解析钩子：让测试可以直接 import 应用里的 @/ 别名与无扩展名相对路径。
register("./ts-loader.mjs", import.meta.url);
