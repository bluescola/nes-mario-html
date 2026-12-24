# NES Mario Emulator (HTML)

一个纯前端 HTML 的 NES 模拟器页面，可本地加载 `.nes` ROM（不内置游戏文件）。

## 说明

- 页面已接入 `jsnes` 模拟核心。
- 页面已接入本地翻译插件（中文），翻译文件在工程内，不依赖在线翻译服务。
- 出于版权原因，仓库不包含《超级马里奥》ROM。
- 你可以加载自己合法持有的 `Super Mario Bros.nes` 来运行。

## 运行

```bash
cd /home/zane/samba/nes-mario-html
python3 -m http.server 8090
```

浏览器打开：

`http://127.0.0.1:8090`

## Windows 一键启动

在 Windows 中双击：

`start_nes_emulator_windows.bat`

脚本会自动：

- 通过 `start_nes_emulator_windows.ps1` 执行启动逻辑（更稳定）
- 检测本机是否有 Python 3
- 额外探测常见本地安装路径（防止安装后当前会话未刷新 PATH）
- 如果没有：自动下载安装 Python（优先 `winget --source winget`，失败回退 `python.org`）
- 启动本地 Web 服务（端口 `8090`，仅绑定 `127.0.0.1`）
- 自动打开浏览器 `http://127.0.0.1:8090`

停止方式：

- 关闭弹出的 `NES Emulator Server` 终端窗口

注意：

- 首次自动安装 Python 需要联网。

## 故障排查（Windows）

如果浏览器显示 `ERR_CONNECTION_REFUSED`，并且终端提示：

`Python was not found; run without arguments to install from the Microsoft Store ...`

通常是 Windows 的 `App execution aliases`（商店别名）拦截了 `python`。

处理方式：

1. 使用最新版 `start_nes_emulator_windows.bat`（已自动跳过该别名）。
2. 若仍失败：打开 `Settings > Apps > Advanced app settings > App execution aliases`，关闭 `python.exe` / `python3.exe` 别名开关。
3. 重新双击脚本启动。

如果页面文案仍是英文：

1. 按 `Ctrl + F5` 强制刷新（清缓存）。
2. 确认 `plugins/i18n-zh-plugin.js` 文件存在且可访问。
3. 新版 `app.js` 已内置中文兜底翻译，即使插件未加载也会把页面翻成中文。

## 键位

- 玩家1: `方向键` + `K(B)` + `L(A)` + `Shift(Select)` + `Enter(Start)`
- 玩家2: `W/A/S/D` + `G(B)` + `H(A)` + `U(Select)` + `I(Start)`
- `P`: 暂停/继续

## 文件

- `index.html`: 页面结构与脚本入口
- `styles.css`: 视觉样式
- `app.js`: 模拟器逻辑、键位映射、ROM 加载
- `plugins/i18n-zh-plugin.js`: 本地中文翻译插件
- `start_nes_emulator_windows.bat`: Windows 一键启动入口
- `start_nes_emulator_windows.ps1`: Windows 启动核心逻辑（Python 检测/安装/启动服务）
