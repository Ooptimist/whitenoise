# Windows 应用内更新

设置齿轮中包含当前版本和“检查更新”。启动 12 秒后进行后台检查，每天最多成功检查一次；检查失败不影响离线播放。
发现新版本后仅显示提示，用户选择“下载并更新”才会下载、验证、安装并重启。
手动检查时圆环图标旋转；已是最新版或检查失败时在入口原位反馈，仅发现新版本才弹窗。
设置按钮的红点点击后消除；更新入口红点跨重启保留，安装新版后清除。发现另一个新版本会再次提醒。
重启前保存当前场景、混音、宠物、音量和 3D 模式，升级后恢复。

## 发布新版本

1. 同时更新 `package.json`、`src-tauri/Cargo.toml`、`src-tauri/tauri.conf.json` 的版本号。
2. 在 `docs/releases/` 写简短的用户更新说明；构建并验证应用，将说明交给用户确认后才能发布。
3. 获得提交授权后提交并上传相应源码，再发布，使 GitHub 标签与发布源码对应。

```powershell
python -m pip install -r tools/requirements-release.txt
npm run desktop:build
python tools/publish_release.py --notes-file docs/releases/0.3.0.md
# 检查 dist/windows/<版本>/ 中的安装包、签名及 latest.json 后发布：
python tools/publish_release.py --notes-file docs/releases/0.3.0.md --publish
```

发布脚本先创建草稿、上传全部文件，再公开版本。正式客户端固定读取：
`https://github.com/Ooptimist/whitenoise/releases/latest/download/latest.json`。
Windows 优先下载匹配当前版本的增量补丁，在内存中重建完整 NSIS 安装包，再执行原有安装流程；保留应用标识和用户数据目录，安装界面仅显示进度。
签名不符、网络错误或下载不完整时不会覆盖当前应用。不要替换已经发布的版本文件，应增加版本号重新发布。

## 更新签名密钥

当前构建脚本默认从用户主目录的 `.config/whitenoise/updater.key` 读取私钥，公钥已写入 Tauri 配置。
私钥不在仓库中，也不会放进安装包或上传到 Releases；请在安全位置另行备份。
也可以通过 `TAURI_SIGNING_PRIVATE_KEY` 和 `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` 环境变量提供密钥。
密钥丢失会使已安装用户无法验证后续更新；更换密钥需要规划迁移。

GitHub 下载服务或网络不可用时，更新检查会失败；播放和本地场景仍可离线使用。

## 增量更新（从 0.3.0 开始）

旧客户端需要先完整更新到 0.3.0，后续有匹配补丁的更新才会节省下载量。安装成功后，将当前安装包保存在 `%LOCALAPPDATA%/com.ooptimist.whitenoise/updater/installers/<版本>.exe`；只保留当前一个包，约占一个完整安装包的磁盘空间。缓存丢失或不匹配时直接下载完整包，不影响正常使用。

NSIS 使用不压缩的安装包，为二进制差分保留可复用数据。这会增加首次完整下载的大小，但避免已压缩数据发生小改动后产生几乎等大的补丁。生成补丁使用 Zstandard 原始字典，客户端下载后先验证补丁签名，再校验重建结果的大小、SHA-256 和完整包签名。补丁缺失或校验失败会回退完整下载；不会直接修改运行中的应用文件。

发布准备默认为本地 `dist/windows/` 中最近两个支持增量的旧版本生成补丁；也可以重复传入 `--base-version 0.3.0` 指定基础版本。基础包必须是原来发布的准确字节：如果本机没有，请先从对应 GitHub Release 下载并保存为 `dist/windows/<版本>/pixel-whitenoise_<版本>_x64-setup.exe`。已发布基础包不能重新构建替换。补丁达到完整包大小的 80% 时不提供该补丁。跨越更旧版本或没有对应补丁时使用完整更新。

`latest.json` 保留官方完整包字段，并在 `platforms.windows-x86_64.deltas` 中按基础版本记录补丁；发布脚本同时上传补丁及签名。不要单独公开更新清单，所有文件上传完成后才能公开 Release。

验证命令（不安装应用、不访问生产更新服务）：

```powershell
python -m pip install -r tools/requirements-update-tests.txt
cargo test --manifest-path src-tauri/Cargo.toml
python tools/test_delta_transport.py
python tools/test_installer_cache.py
```

HTTPS 测试使用临时签名密钥和仅限测试客户端信任的临时证书，验证增量下载、缓存缺失/损坏、补丁损坏/404、目标哈希错误、目标签名错误和旧清单兼容；不修改系统证书或正式签名配置。

可通过 `--base <旧安装包路径> --target <新安装包路径>` 使用真实安装包测试同一流程；加上 `--production-signatures` 时，验证两个包旁边已有的 `.sig`，使用正式公钥，并通过本地正式密钥给临时补丁签名。该模式不安装、不上传文件。
