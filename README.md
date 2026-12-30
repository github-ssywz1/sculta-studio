# sculta-studio

给 [Sculta](https://github.com/wrong-nebula/sculta) 用的本地可视化预览工具：左边写 Sculta-Pipe 脚本，右边看渲染结果，不用每次敲命令行。

Sculta 本身是无界面（headless）引擎，这个工具借它的 WASM 版 `sculta-3d`，在本地起一个小服务把渲染结果贴到网页上。

## 需要什么

- Node.js >= 18（自带 npm）
- 不需要 Rust、Python、Blender 或 GPU

## 运行

```powershell
npm install
npm start
```

打开 http://127.0.0.1:5173 。端口可以用环境变量改：

```powershell
$env:PORT=8080; npm start
```

## 用法

页面打开后会自动载入 `examples/flange.sculta` 并渲染。

- 左侧文本框改脚本，点「渲染」或按 `Ctrl+Enter`
- 顶部可切换视角（quad / iso / front / back / right / left / top）、渲染模式（shaded / wire / section / scale）、分辨率（512 / 768 / 1024）
- 右下状态栏显示是否通过、耗时、Sculta 的输出文本、警告，以及每个部件的 `watertight / faces / volume / bbox`

## 接口

| 路由 | 说明 |
|---|---|
| `GET /` | 页面 |
| `GET /api/example` | 返回默认示例脚本 |
| `POST /api/render` | 请求体 `{code, view, mode, size}`，返回 `{ok, elapsed_ms, text, warnings, parts, png}`，`png` 为 base64 |

每次请求新建一个 `ScultaSession`，用完 `free()`，请求之间互不影响。

## 目录

```
sculta-studio/
├─ server.mjs            # Node 原生 http 服务 + sculta-3d WASM 调用
├─ public/index.html     # 单页界面（无构建、无前端框架）
├─ examples/flange.sculta
└─ package.json
```

## 已知限制

- 只做静态预览（PNG），暂不支持交互式旋转
- 还没做 SVG 蓝图、导出 glb/stl、lint 面板
- 服务只监听 127.0.0.1，不对外网开放
