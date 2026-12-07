# Windows 应用内更新

设置齿轮中包含当前版本和“检查更新”。启动 12 秒后进行后台检查，每天最多成功检查一次；检查失败不影响离线播放。
发现新版本后仅显示提示，用户选择“下载并更新”才会下载、验证、安装并重启。
手动检查时圆环图标旋转；已是最新版或检查失败时在入口原位反馈，仅发现新版本才弹窗。
设置按钮的红点点击后消除；更新入口红点跨重启保留，安装新版后清除。发现另一个新版本会再次提醒。
重启前保存当前场景、混音、宠物、音量和 3D 模式，升级后恢复。

## 发布新版本

1. 同时更新 `package.json`、`src-tauri/Cargo.toml`、`src-tauri/tauri.conf.json` 的版本号。
2. 在 `docs/releases/` 写本次更新说明；构建并验证应用。
3. 提交并上传相应源码后发布，使 GitHub 标签与发布源码对应。

```powershell
npm run desktop:build
python tools/publish_release.py --notes-file docs/releases/0.2.1.md
# 检查 dist/windows/<版本>/ 中的安装包、签名及 latest.json 后发布：
python tools/publish_release.py --notes-file docs/releases/0.2.1.md --publish
```

发布脚本先创建草稿、上传全部文件，再公开版本。正式客户端固定读取：
`https://github.com/Ooptimist/whitenoise/releases/latest/download/latest.json`。
Windows 更新使用完整 NSIS 安装包，保留应用标识和用户数据目录，安装界面仅显示进度。
签名不符、网络错误或下载不完整时不会覆盖当前应用。不要替换已经发布的版本文件，应增加版本号重新发布。

## 更新签名密钥

当前构建脚本默认从用户主目录的 `.config/whitenoise/updater.key` 读取私钥，公钥已写入 Tauri 配置。
私钥不在仓库中，也不会放进安装包或上传到 Releases；请在安全位置另行备份。
也可以通过 `TAURI_SIGNING_PRIVATE_KEY` 和 `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` 环境变量提供密钥。
密钥丢失会使已安装用户无法验证后续更新；更换密钥需要规划迁移。

GitHub 下载服务或网络不可用时，更新检查会失败；播放和本地场景仍可离线使用。
