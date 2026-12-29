# 会话工具

- **任务完成通知**：任务结束后发送浏览器通知，点击通知可打开对应会话。在「设置 → 通用」中开启；可选择窗口处于焦点时是否仍通过 Web Push 发送通知（默认不发送，窗口不聚焦时始终发送）。
- **独立对话目录**：选择「不在工作区工作」时，为每个新会话创建独立目录。指定项目的会话仍使用项目目录。
- **自动归档**：按最后活动时间归档闲置会话，时限可在「设置 → 通用」中调整。运行中和置顶会话会被跳过，归档后可恢复。
- **PWA 窗口复用**：在支持 Launch Handler 的 Chrome、Edge 等浏览器中，再次从应用图标启动已安装的 DSH 会聚焦已有窗口，保留当前会话。已安装的应用需由浏览器更新清单后生效。

## 插件源中的其他插件

| 插件 | 功能 |
| --- | --- |
| [反重力会话接入](https://github.com/yu1745/dsh-agy-acp) | 接入反重力模型，支持原生会话与工具调用 |
| [网页读取](https://github.com/yu1745/dsh-web-reader) | 渲染网页并提取正文，支持截图 |
| [Codex 快速模式](https://github.com/yu1745/dsh-codex-fast) | 在模型选择器中切换普通与快速模式 |
| [会话切换快捷键](https://github.com/yu1745/dsh-session-shortcuts) | 按侧栏顺序前后循环切换会话 |

[插件源地址](https://raw.githubusercontent.com/yu1745/dsh-session-tools/main/market/index.json)
