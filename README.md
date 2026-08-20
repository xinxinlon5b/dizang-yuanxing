# 地藏愿行

面向手机与桌面的沉浸式地藏法门修学网页，包含供养、地藏三经读诵与研读、占察互动、愿行记录及回向等板块。

## 在线访问

发布地址：<https://xinxinlon5b.github.io/dizang-yuanxing/>

网站由 GitHub Actions 自动发布。每次把 `main` 分支的新版本推送到 GitHub，线上页面都会随之更新，完整源代码与历史版本也会保存在仓库中。

## 本地运行

需要 Node.js 22 或更新版本：

```bash
npm install
npm run dev
```

打开 <http://localhost:3000/>。

## 验证与发布构建

```bash
npm run lint
npm test
npm run build:pages
```

- `npm test`：执行 Vinext 正式构建和经文、占察、讲解映射测试。
- `npm run build:pages`：生成 GitHub Pages 使用的静态文件到 `out/`。
- `.github/workflows/deploy-pages.yml`：负责线上自动发布。

## 手机版

宽度小于 860px 时自动进入手机界面：底部六项主导航、单栏内容、安全区适配和可滚动经文。页面右上角的“竖版 / 横版”按钮可切换手机排版，选择会保存在当前设备。

## 数据说明

用户姓名、供养状态、读诵进度、愿行与回向记录主要保存在浏览器本地存储中；清理浏览器数据或更换设备不会自动同步。经文和用户提供并授权使用的讲解底本位于 `app/data/`。
