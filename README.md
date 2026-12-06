# 逆转五丈原 · 七章合并体验版

本仓库是 2026-12-06 七章合并版的独立源码快照。整合 Sirui 12 月 5 日的街亭、山麓驻营与夷陵更新，以及第三、五、六、七章扩写、统一对话输入与润色修复。

## 下载体验

进入本仓库 **Releases**，下载 `Wuzhangyuan-20261206-seven-chapters-mac-web.tar.gz`。解压后双击“启动游戏.command”，浏览器访问 `http://127.0.0.1:18812/`。

启动新版前先关闭旧版启动终端，保留浏览器数据即可沿用存档。AI 密钥由玩家自行在本机设置，下载包不包含真实密钥。Mac 包同时含 Apple Silicon 和 Intel 运行时；本次已验证 Apple Silicon + Chrome，未验证 Intel、Safari 或 Windows 安装器。

## 开发

安装 Node.js 24 或更新版本及 Git LFS：

```sh
git clone https://github.com/yifei0322/wuzhangyuan-game.git
cd wuzhangyuan-game
git lfs pull
npm ci
npm run build
npm run open
```

从舆图可直接进入七章。第二章的“山麓驻营”完成后回到街亭主线；第四章保持新版八路八轮营救，并可衔接第五章。

常用检查：

```sh
npm run check
npm run test:game
npm run test:rescue
node --test demos/jieting-camp-lab/*.test.mjs
npm run check:assets
```

Mac 构建可使用 `npm run build:mac-web`。复用已校验体验包的运行时时可传入 `-- --runtime-source=/path/to/Wuzhangyuan-Mac-Web`。构建产物仅上传 Release，不提交 Git。

## 来源与范围

- 上游：[Sirui0124/wuzhangyuan-game](https://github.com/Sirui0124/wuzhangyuan-game)，版本 `v2026.12.05-jieting-yiling`，提交 `28031594dfde518ab37d639bca69d6032d21cc29`。
- 本地七章扩写基线：`9f519c5e3ab149aef49655e145cce21bca71c538`。
- 合并来源：`cae36e4191c5762dffc7dc40b28de0d37b6868b8`，分支 `codex/merge-sirui-1205-seven-chapters`。

本仓库保留游戏源码、剧情、正式发布所需素材、测试及必要构建依赖；不导入旧 Git 历史、Unity 试验工程、素材生成流水、聊天记录、个人配置、真实存档和测试输出。未投入正式发布的历史素材不在此快照中；相关原始工程仍保留在本地与上游。旧庞统独立试玩的历史美术不包含在本发行范围内，正式第七章使用扩写版。

上传前执行密钥扫描、个人路径/聊天链接检查及发布文件哈希核验。扫描不能替代人工审查；配置、测试数据和资源需要持续按本仓库忽略规则维护。
