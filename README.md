# 电商服装生图工作台

上传自有商品照片，搭配可选的人像、姿势和细节参考，生成商品上身图。默认使用「电商商品展示」预设，着重保留商品颜色、面料、剪裁与图案。

## 本地运行

需要 Node.js 22.12+ 和 pnpm。

```bash
pnpm install --frozen-lockfile
pnpm dev
```

1. 打开命令输出中的本地地址，在「API 接口配置」设置你有权使用的生图服务。支持 Gemini、OpenAI 图像、HK image、Cheap image、通义千问、豆包、PixAI 和本地 ComfyUI。
2. 在「AI 合成台」的服装槽上传你自己的商品照片。可增加人像、动作、面料细节，也可在内置图库选择素材。
3. 编辑画面要求，生成后在结果面板查看和下载。

`pnpm build` 输出 `dist/`。部署静态站时，将应用路由回退至 `index.html`，保留图片和数据的文件路径。需要同源代理的供应商可使用仓库已有的 Cloudflare Worker 或 Pages Functions 配置。

## HK image 和 Cheap image

在「API 接口配置」选对应平台，再填该平台的 API Key。两项密钥独立保存在当前浏览器。回到合成台，选择尺寸并输入提示词。

| 平台 | 默认参数 | 使用方式 |
| --- | --- | --- |
| HK image | gpt-image-2 · 1024×1024 · low | 输入提示词走文生图。选入参考图后自动改用图像编辑。 |
| Cheap image | gpt-image-2 · 1024×1024 · URL 返回 | 输入提示词即可生成。选过的参考图留在配方里，供其他支持图像编辑的接口使用。 |

两项默认使用本站同源代理，只转发到配置的第三方生图端点。API Key 随请求传给所选服务。

## 内置参考

- **服装**有 26 套中国历代服饰，合计 103 个视角。现代商品用自己的产品照片。
- **姿势**有 96 组、470 个视角。包含 91 组经筛选的原版普通姿势（455 个视角）和 5 组原创穿衣人台（15 个视角）。每个视角均可切换姿势示意图和对应灰度图。
- **人像**有 16 张经筛选的正脸参考。

上传的图片、手工提示词和生成结果由使用者及所接入服务管理。使用你有权处理的商品和人物素材，并在发布商品图前核对服装细节和颜色。

## ComfyUI

将项目克隆到 `ComfyUI/custom_nodes/ai-fashion-studio` 后重启 ComfyUI，在「电商服装生图参考」分类中使用四个选图节点。Web 合成台直连本地 ComfyUI 时，可以继续导入自己的 API 工作流。内置三图工作流需要填写人像、服装和姿势三个槽位。

- [本地工作流说明](docs/comfyui-local.md)
- [工作流参数与参考图输入](docs/comfyui-workflow-parameters.md)

## 来源和许可

- 本工作台基于 Anhao 的 [AI 角色参考与合成工作台](https://github.com/anhao/ai-pose-gallery-zh/tree/8b6243fb8d5329f4ed12efa1b1f1137908d49c92)，源代码适用 [MIT](LICENSE)。
- 历代服饰为 Shisei / wquguru 创作的 AI 服装参考图，按 [CC0 1.0](data/shisei/LICENSE-images) 提供。服饰图用于创作参考。
- 所选正脸图来自作者以 CC0 1.0 发布的 [AI 模特脸部图库](https://ai-portrait-gallery.pages.dev/)。
- 恢复的原版姿势图、缩略图和深度图来自ギア，姿势目录来自 Anhao 整理版。本仓库按项目维护者确认的单独授权收录，详见[姿势素材来源与授权](data/POSE-ASSETS-NOTICE.md)。
- 本项目原创的服装人台及灰度示意素材按 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 提供。
