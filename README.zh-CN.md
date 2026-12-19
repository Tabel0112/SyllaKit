# SyllaKit

[![许可证 MIT](https://img.shields.io/badge/License-MIT-11685b.svg)](LICENSE)

[English](README.md) · [示例课程](examples/map) · [编写指南](docs/authoring.md) · [AI 辅助流程](skills/study-guide/SKILL.md)

**用 Markdown 写课文，用 YAML 安排课程，最后生成一个能离线使用的 HTML 文件。** 学生双击打开，就能在原文里查定义、做练习、标记难题，最后做一次限时自测。阅读时无需注册账号、安装应用或启动服务器。

![SyllaKit 地图课示例，左侧是章节导航，右侧有可点击的术语和计算示范](docs/reading.png)

## 先试一节地图课

如果你已经收到了成品，用浏览器打开 HTML 文件即可。想自己生成这套两节课的示例，需要 Node.js 22.13 或更高版本和 npm。

```sh
git clone https://github.com/Tabel0112/SyllaKit.git
cd SyllaKit
npm ci
npm run build
```

打开 **`dist/map.html`**，在第一课 *How far is the walk?* 里试一遍。

1. 点击 **ratio** 查看定义，按 Escape 回到刚才读的地方。
2. 比例尺为 1∶2000 时，图上 3 厘米代表实际的 60 米。换成 1∶4000 会怎样？先猜一下，再拖动滑块验证。
3. 进入 **Solo**，试着从实际距离反推图上长度。做完再展开解答，拿不准就点 **Revisit** 留到之后重做。
4. 试试 **Timed check**。给错题打分后，返回课文并打开 **Review**。点 **Review the method** 看对应例题，再点 **Back to retry** 回到原题继续写。

<details>
<summary>查看练习和比例尺互动示例</summary>

![图上长度固定为 3 厘米，拖动滑块改变比例尺，距离条和计算结果同步更新](docs/scale.png)

![地图课练习，第一题已核对，第二题仅展开提示](docs/practice.png)

</details>

## 制作自己的指南

把 [examples/map](examples/map) 文件夹复制到 `.local/my-course/`。先在 [course.yml](examples/map/course.yml) 中给新课程取一个独立的 ID，避免与示例共用进度。接着修改[课文和练习](examples/map/scale.md)，在仓库根目录运行以下命令。

```sh
npm run build -- .local/my-course outputs/my-guide.html
```

课程大纲把**考什么、在哪学、在哪练**连起来。例如，练习第 1b 小题要求从实际距离反推图上长度。下面这行把它关联到 `scale` 这节课和 `return` 这道题。

```yaml
- {source: field, part: 1b, skill: Reverse a scale, lesson: scale, practice: return}
```

构建时会根据你列出的题目检查这些关联。整份资料漏列、讲解跳步、解答有误，仍需要对照原始材料并独立做题才能发现。

- [编写格式](docs/authoring.md)介绍章节、公式、术语链接、练习类型、反馈与版本更新。
- [组件选择](docs/components.md)说明什么情况下适合用图解、交互练习或简单对照。

### 让 AI 助手参与编写

在项目根目录打开支持文件操作的助手，提供你有权使用的材料。[AGENTS.md](AGENTS.md) 让 Codex 找到仓库里的 [study-guide 技能](skills/study-guide/SKILL.md) 和 [编写指南](docs/authoring.md)，[CLAUDE.md](CLAUDE.md) 引用同一个入口。无需全局安装。如果助手没有读取项目说明，请让它先读这两个指南。

> 用 materials 里的笔记和练习卷做一份零基础复习指南。我今天有 90 分钟。告诉我从哪里开始，教我怎么判断题型，给我一道需要换思路的变式。请按原卷的答题要求核对解答，并标明无法核实的部分。课程源文件放在 `.local/my-course/`，离线成品放在 `outputs/my-guide.html`。

构建工具在本地运行，无需模型或 API 密钥。输入是写好的课文与课程大纲。它不会直接解析 PDF 或登录教学平台。

### 独立审核

[多人审核流程](skills/study-guide/references/multi-agent.md)要求独立评审核对原始资料、逐题求解、检查评分要求。在条件允许时，另一个没有看过题目的助手先阅读关键章节，固定笔记后再做变式。评审会确认关键步骤在课文中有依据。模拟结果无法替代真实学生反馈。

助手能否分工、隔离题目取决于运行环境和权限。新会话仍可能共享文件和日志。请查看交付说明里实际完成的审核、未验证的范围和自查结果。

用[审核命令](docs/authoring.md#verify-review-evidence)为特定版本的 HTML 记录依据、找出尚未解决的问题，并在修改后比较版本。审核记录只留在本地。

## 分享与学习进度

- 分享前检查 HTML 的内容。**折叠的答案和资料引用也在文件里**，限时功能适合自测。
- 浏览器允许本地存储时，笔记与进度保存在当前浏览器。移动文件或更换设备前，请导出并妥善保管进度备份。
- 私人资料放在 `.local/`，生成的指南放在 `outputs/`。Git 默认忽略这两个目录。

## 开发与验证

安装依赖后，依次运行 `npm run check`、`npm test` 和 `npm run build`。[编译器](scripts/compile.ts)检查课程数据，[构建脚本](scripts/build.ts)把 [React 阅读器](src/Reader.tsx)、课程内容、样式和数学字体打包进同一个 HTML 文件。

要验证离线交互，请安装 Google Chrome 和 Python 的 `playwright` 包，生成示例后运行以下命令。

```sh
npm run browser
python3 tests/navigation.py
python3 tests/reading.py
python3 tests/formulas.py
python3 tests/recovery.py
```

## 许可证

框架、study-guide 技能和原创地图示例采用 [MIT 许可证](LICENSE)。你可以使用、修改、分发和商用。分发副本或其中的实质性部分时，请保留版权和许可声明。

构建工具会自动把 SyllaKit 阅读器的 MIT 声明和第三方声明写入 HTML，分享时请保留。你编写的课文仍按自己的授权条款使用。加入他人的课程资料前，请确认你有权分享。
