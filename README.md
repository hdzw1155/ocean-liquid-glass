# Ocean Liquid Glass

全新“海洋”为题材的跨端液态玻璃设计系统与零依赖原生光学引擎，提取自[WearEars](https://github.com/hdzw1155/WearEars)手机与Wear OS手表视觉体系。全部页面采用原生HTML、CSS、Canvas与SVG实现，使用系统原生字体栈，零外部CDN、零框架依赖，双击`index.html`即可离线运行。

- **在线试玩（GitHub Pages）**：https://hdzw1155.github.io/ocean-liquid-glass/
- **直链体验**：[偏光](https://hdzw1155.github.io/ocean-liquid-glass/showcases/mobile-controller.html?preset=crystal&appearance=dark) · [声浪](https://hdzw1155.github.io/ocean-liquid-glass/showcases/mobile-controller.html?preset=soundwave&appearance=dark) · [蔚蓝](https://hdzw1155.github.io/ocean-liquid-glass/showcases/mobile-controller.html?preset=deepsea&appearance=dark) · [透镜](https://hdzw1155.github.io/ocean-liquid-glass/showcases/mobile-controller.html?preset=lens&appearance=dark) · [下潜长卷](https://hdzw1155.github.io/ocean-liquid-glass/showcases/mobile-controller.html?preset=deepsea&appearance=dive) · [圆表与2×2微件](https://hdzw1155.github.io/ocean-liquid-glass/showcases/watch-and-widget.html) · [组件七态实验室](https://hdzw1155.github.io/ocean-liquid-glass/showcases/component-lab.html)
- **单文件离线大展厅**：可在[Releases](https://github.com/hdzw1155/ocean-liquid-glass/releases)直接下载单文件`液态玻璃参考UI展厅.html`，无需解压即可发给他人双击预览。

## 设计体系与四种材质灵感

整套界面以“海洋”为视觉主线，提供**偏光、声浪、蔚蓝、透镜**四种光学材质与**浅海、深海、下潜**三种外观：

- **偏光**：灵感来自于光学，通过7波长柯西色散窄束模拟棱镜折射与彩虹散射。
- **声浪**：灵感来自于音学，由多股丝绸声波曲线与音量驱动的气泡湍流构成律动反馈。
- **蔚蓝**：灵感来自大海，浅海呈现明亮水面折光，深海与下潜呈现上浅下深的长卷深海光柱与微粒海雪。
- **透镜**：灵感来自手表背面的菲涅尔透镜，结合厚壁凸透镜高光、2.6px同心微槽与洁净二氧化硅磨砂质感。

## 目录结构

| 路径 | 说明 |
| --- | --- |
| `index.html` | 交互式光学总览首页，支持浅海/深海切换、四材质活体预览与三大实战页导航 |
| `design-system/tokens.css` | 四材质×双外观变量Token、三档性能降级、0.00px水滴滑块与下潜静态背景层 |
| `design-system/backdrop.js` | 浅海/深海与连续潜深氛围背景及深海海雪渲染 |
| `design-system/bubbles.js` | 先锋气泡入场、顶部两阶段表面张力消散、声浪音量湍流与点触戳破 |
| `design-system/glass-engine.js` | `ResizeObserver` 1:1同步SVG边缘折射、凸透镜微槽与纯白二氧化硅磨砂贴图 |
| `design-system/optical-prism-light.js` | 0.5×离屏缓冲、柯西7波长窄束棱镜色散、海洋体积光与气泡明暗干涉 |
| `design-system/soundwave.js` | 音量与模式联动的丝绸多股声波曲线引擎 |
| `design-system/light-sensor.js` | 陀螺仪、触控指针、滚动微扫与静置呼吸四层光角驱动 |
| `showcases/mobile-controller.html` | 旗舰手机端液态玻璃主控参考页（四材质×浅海/深海/下潜、七态演示与水滴滑块） |
| `showcases/watch-and-widget.html` | Wear OS圆表核心UI与安卓2×2液态玻璃桌面微件参考页 |
| `showcases/component-lab.html` | 15章实战规范交互组件实验室（水晶/凸透镜对照、七态切换、三档降级、200%大字与320px压测） |
| `docs/handbook.md` | 全15章液态玻璃与高质感UI实战规范、光学公式与逐屏验收清单 |

## 快速复用

1. 引入`design-system/tokens.css`与所需引擎脚本，在页面根容器设置`data-theme="light"|"dark"`和`data-preset="crystal"|"soundwave"|"deepsea"|"lens"`。
2. 给玻璃卡片加上`.glass`，通过`new WearEarsGlassEngine()`注册需要1:1边缘折射的节点；父容器已启用SVG折射时，内部滑块仅在滑动瞬间启用`.is-gliding`以规避Skia发灰问题。
3. 支持无障碍与老机降级开关：`.reduce-transparency`（高对比实色）、`.reduce-motion`（冻结动效）与`data-tier="flagship"|"standard"|"legacy"`。

## 许可协议

本项目采用 **[MIT + No Capture License (MITNC-1.1)](LICENSE)**（原 **MIT + No Claude / mitnoClaude**，现已随上游升级为`MITNC-1.1`，`SPDX-License-Identifier: LicenseRef-MITNC-1.1`，Source-Available源码可用协议，非OSI认证开源协议）。非排除对象（包括个人开发者、社区项目及合规企业）可免费使用、修改、分发与商用，独立开发者在普通开发流程中使用第三方AI服务进行临时会话推理亦在许可第2(d)条明确豁免范围内；详见[LICENSE](LICENSE)。

关联主项目[WearEars](https://github.com/hdzw1155/WearEars)仍继续采用标准MIT开源协议。
