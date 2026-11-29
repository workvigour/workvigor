# Workvigor 网站技术架构文档

> 本文档描述 Workvigor 工装站点的技术架构。操作规则速查见 `AGENTS.md`，架构总览见 `README.md`。

## 目录

1. [技术栈](#1-技术栈)
2. [项目结构](#2-项目结构)
3. [构建流程](#3-构建流程)
4. [国际化 (i18n) 系统](#4-国际化-i18n-系统)
5. [产品系统](#5-产品系统)
6. [Cloudflare Workers](#6-cloudflare-workers)
7. [R2 存储与资产管线](#7-r2-存储与资产管线)
8. [部署架构](#8-部署架构)
9. [常见错误及避免方法](#9-常见错误及避免方法)
10. [编辑红线](#10-编辑红线)
11. [验证清单](#11-验证清单)

---

## 1. 技术栈

| 层     | 技术                                                                        |
| ------ | --------------------------------------------------------------------------- |
| 框架   | Astro 7.3（`output: 'static'`，Vite 8 / Rolldown）                          |
| 样式   | Tailwind CSS v4（`@tailwindcss/vite`）                                      |
| 内容   | MDX（@astrojs/mdx）、YAML 页面数据                                          |
| 后台   | Keystatic（GitHub API 读写）+ better-auth（Google OAuth）                   |
| 数据库 | Cloudflare D1（`workvigor-db`：inquiry / news / rate_limit / auth）         |
| 资产   | Cloudflare R2（`workvigor-assets` + `workvigor-data`）                      |
| AI     | Workers AI（bge-m3 嵌入 + llama-3.2）+ Vectorize                            |
| 部署   | Cloudflare Pages（Direct Upload，项目名 `workvigor`）+ 5 个 Workers         |
| CI/CD  | GitHub Actions（`ci.yml` / `deploy.yml` / `ai-index.yml` / `seo-gate.yml`） |

**站点规模：** 34 语言 · ~4,500 页 · 107 产品 · 7 分类。

---

## 2. 项目结构

```
src/
  pages/                  # 路由；[lang]/ 为 34 语言本地化树；keystatic/ 为后台
  components/             # common / ui / widgets / blog / admin / legal
  content/products/       # 107 个产品 MDX（workvigor-*.mdx，生成产物）
  data/
    products.ts           # 产品 SSOT（107 条，生成产物）
    pages/                # 页面 YAML（根 = EN，{lang}/ = 各语言翻译）
    site/                 # 站点级 YAML（categories/about/branding/navigation/seo/i18n-config.json）
    post/                 # 博客文章
  i18n/                   # 语言注册表 + generated/（构建产物，gitignored）
  config/facts.json       # 实体事实唯一来源（JSON-LD @graph 枢纽）
  lib/                    # github.ts / i18n-admin.ts / link-refactor.ts 等
  utils/schema-graph.ts   # 单一 @graph 输出
workers/                  # 5 个 Workers：contact / ai / admin / news / automation
migrations/               # D1 迁移
scripts/                  # 构建管线 + 闸门 + Workvigor 数据生成器
scripts/workvigor-scrape/ # Wix 抓取原始记录（不可变凭证）
tools/                    # i18n 诊断工具
functions/_middleware.ts  # Pages Functions 中间件（语言检测 + R2 资产重定向）
```

---

## 3. 构建流程

`npm run build` 共 15 步（见 `package.json`）：

```
 1. generate-data-json.mjs        # 页面/站点 YAML → src/i18n/generated/（gitignored）
 2. _gen-uiall.cjs                # UI 字符串（34 语言）
 3. _gen-pages.cjs                # 页面内容 TS 模块
 4. gen-icon-svgs.cjs             # 图标 SVG
 5. generate-image-dimensions.mjs # 全部图片宽高（CLS 修复）
 6. astro build                   # 静态站点 → dist/
 7. version-asset-urls.mjs        # R2 资产 URL 追加 ?v=<hash>
 8. mirror-root-en.mjs            # 英文根页面镜像到 /en/
 9. normalize-internal-links.mjs  # dist 内链全部规范化为带斜杠标准形态
10. generate-fallback-redirects.mjs # dist/_redirects（news/rss 回退）
11. generate-sitemaps.mjs         # 各语言 sitemap
12. validate-dist.mjs             # dist 闸门：链接/资产/元数据（硬失败）
13. fold-untranslated-canonical.mjs # 翻译不足的非 EN 页折叠回 EN canonical
14. clean-public-assets.mjs       # 删除 dist/images + dist/files（R2 提供）
15. generate-ai-corpus.mjs        # AI 知识语料 → dist/ai-corpus/
```

**关键陷阱（第 1 步）：** `generate-data-json.mjs` 对解析失败的 YAML **静默跳过**。根目录某个
YAML 坏了不会报构建错误，而是对应 `generated` 模块缺失或陈旧，页面渲染出旧内容。
手工改 YAML 后务必用 `js-yaml` 单独验证；全量重建前先删除 `src/i18n/generated/`。

---

## 4. 国际化 (i18n) 系统

### 4.1 数据链

```
src/data/pages/*.yaml (EN)  +  src/data/pages/{lang}/*.yaml (翻译)
        ↓ generate-data-json.mjs（构建时）
src/i18n/generated/pages/*.ts + site-data.ts + page-content.json（gitignored）
        ↓
getPageContent(lang, page)  ← 页面模板消费，EN 兜底
```

### 4.2 语言清单（34）

en, fr, de, es, pt, ar(RTL), it, ru, pl, nl, sv, no, el, fi, da, cs, th, tl, hr,
hu, ro, sk, bg, sl, sr, lt, lv, et, ja, ko, tr, id, he(RTL), ms。

### 4.3 未翻译页折叠

`fold-untranslated-canonical.mjs`：翻译内容过少的非 EN 页面输出 noindex +
canonical 指向 EN 版本，避免薄重复页进入索引。补齐翻译后重建即自动解除折叠。

### 4.4 UI 字符串

`public/data/i18n-config.json` → `_gen-uiall.cjs` → 每语言 TS 模块 →
`t(key, locale)`。品牌名与技术术语永不翻译。

### 4.5 语言检测（运行时）

`functions/_middleware.ts`（Pages Functions）：Cookie（`x-user-locale`）→
Geo-IP（`cf-ipcountry`）→ Accept-Language → 默认 en。同时把 `/images/*`、
`/files/*` 301 到 `assets.workvigor.com`。

---

## 5. 产品系统

### 5.1 数据来源

产品目录抓取自旧 Wix 店铺。原始记录在 `scripts/workvigor-scrape/`
（`products.jsonl` / `categories.jsonl` / `sitemap-products.json`），**视为不可变凭证，不要修改**。

### 5.2 生成器 `scripts/generate-workvigor-data.mjs`

```
workvigor-scrape/products.jsonl
        ↓ normalizeSlug / normalizeText（WorkVigour/WorkStylePlus/work-style-plus → Workvigor）
src/data/products.ts          # 107 条产品记录
src/content/products/*.mdx    # 107 个产品 MDX
public/images/workvigor/products/{slug}-{n}.webp   # 398 张图
public/images/workvigor/guides/{slug}.webp         # 14 张页面 hero 图
public/images/workvigor/news/{slug}.webp           # 8 张新闻配图（MDX image frontmatter）
scripts/workvigor-scrape/catalog.json              # 中间产物（rawSlug 保留新旧映射）
```

- 重跑不重复下载图像：`node scripts/generate-workvigor-data.mjs --no-images`
  会按 `rawSlug → slug` 映射把已有图像改名后复用。
- 品牌归一化规则在生成器内集中维护：一处改，slug/文件名/图像名/正文全链一致。

### 5.3 分类（7）

men · women · chefwear · medical-wear · flame-resistance · high-visibility · accessories

### 5.4 重爬流程

```
node scripts/scrape-workvigor.mjs      # 抓取（需可访问源站）
node scripts/generate-workvigor-data.mjs
npm run build
```

---

## 6. Cloudflare Workers

| Worker                 | 路由                                                                              | 职责                                                                           |
| ---------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `workvigor-contact`    | `/api/contact*`                                                                   | 询价表单：校验、蜜罐、Turnstile、D1 限流（5 次/IP/时）、Resend 邮件、附件入 R2 |
| `workvigor-ai`         | `/api/chat*` `/api/ask*` `/api/search*` `/api/embed*` `/api/reindex*` `/api/ai/*` | RAG 对话 + 向量检索；每日 03:00 UTC 定时清理                                   |
| `workvigor-admin`      | `/api/admin/*` `/api/auth/*`                                                      | better-auth 登录 + GitHub CRUD（draft 分支）+ 询价读取/导出                    |
| `workvigor-news`       | `/{lang}/news*` `/rss.xml` `/sitemap-news.xml`（16 语言）                         | D1 驱动的新闻 + RSS                                                            |
| `workvigor-automation` | `/api/automation/*`                                                               | 每日 02:00 UTC：D1 清理、IndexNow、GEO 管线                                    |

**3MB 限制：** 所有 Worker 未压缩代码 + 静态资产必须 < 3MB。数据一律放 R2/D1
运行时加载，禁止打包进 Worker。部署前 `npx wrangler deploy --dry-run` 检查。

**GitHub 目标仓库：** `workvigour/workvigor`（`src/lib/github.ts` 与
`workers/admin-worker` 的默认值；wrangler.toml `[vars]` 同步）。

---

## 7. R2 存储与资产管线

| Bucket             | 用途                                          |
| ------------------ | --------------------------------------------- |
| `workvigor-assets` | 静态图片/文件，经 `assets.workvigor.com` 提供 |
| `workvigor-data`   | SEO/GEO 数据、搜索索引、询价附件              |

- **上传：** `npm run deploy:r2`（`scripts/fast-upload-r2.mjs`，只 PUT 不删除）。
- **孤儿清理：** `scripts/r2-prune.mjs`（手动 workflow `r2-prune.yml`，`plan|apply`）。
  判定标准是"没有任何可达引用"（`public/` + 仓库 + `dist/` + 在线新闻），不是
  "不在 public/images 里"——第一版用错标准差点删掉线上 logo。
- **仓库规则：** 页面引用的每个资产必须存在于 `public/images/…`；仓库树是部署
  同步和孤儿判定的依据。直接传 bucket 而不入库的文件会被视为孤儿。

**资产 URL 闸门：** `validate-dist.mjs` 对 `images/`/`files/` 请求做两项硬检查：
URL 不含裸空格、`public/` 中存在对应文件。资产指向 `assets.workvigor.com`，
页面级链接检查永远解析不到，错名就是线上静默 404，必须在构建期拦下。

---

## 8. 部署架构

```
GitHub (workvigour/workvigor, main)
   ↓ push 触发 deploy.yml
npm ci → npm run check → npm run build
   → R2 上传 (fast-upload-r2.mjs)
   → Pages 部署 (wrangler pages deploy dist/ --project-name workvigor)
   → D1 迁移 + 新闻种子
   → wrangler secret bulk（contact + admin）
   → 5 个 Worker 并行部署 (scripts/deploy-workers.mjs)
   → CDN 缓存 purge
   → ai-index.yml：循环 POST /api/reindex 重建向量索引
```

`www` → apex 单跳 301 由 Cloudflare ruleset（`cloudflare-www-redirect.yml`）处理。
Secrets 未配置时部署工作流优雅降级：构建仍执行，仅跳过 Cloudflare 步骤。

---

## 9. 常见错误及避免方法

### 9.1 YAML 解析失败被静默跳过

`generate-data-json.mjs` 对坏 YAML 静默跳过 → 页面渲染陈旧/缺失内容，构建不报错。
**避免：** 手工改 YAML 后 `node -e "require('js-yaml')..."`（或 js-yaml 脚本）单独
验证；发现内容陈旧先删 `src/i18n/generated/` 再重建。

### 9.2 未加引号的 YAML 标量含冒号

`categories: men's pants` 会让整份 YAML 解析失败（见 9.1）。含 `:`、`'`、`#`
的标量一律加双引号。

### 9.3 乱码（U+FFFD）

- 检查：`rg '\uFFFD' src/` — **零容忍**
- 写盘必须 UTF-8 无 BOM（PowerShell 用 `-Encoding UTF8` 会带 BOM，用 node `fs.writeFileSync` 最稳）
- 只替换 U+FFFD 字符本身；不要删非 ASCII（会破坏重音字符/CJK/合法符号）

### 9.4 内链尾斜杠

构建不产生非标准内链（`trailingSlash: 'always'` + `normalize-internal-links.mjs`

- `validate-dist.mjs` 硬闸门）。修复要改链接发射端（`localizeHref`/`createPath`），
  不要用重定向遮盖。

### 9.5 CI `npm ci` 报 EUSAGE

lockfile 未解析到 `package.json` 区间内最新版本。修复：`npm update` →
`npm ci --dry-run` 验证 → 提交 `package-lock.json`。

### 9.6 esbuild "Unexpected token" — import 顺序

所有 import 必须位于文件顶部、任何语句之前；生成器输出的 TS 模块尤其注意。

### 9.7 git push TLS 连接被重置

大 pack（>50MB）推空仓库易被重置。**修复：** 按提交逐个 push
（`git push origin <sha>:refs/heads/main`），最后设 upstream。

### 9.8 PowerShell 陷阱（Windows）

- 路径含 `[lang]` 必须用 `-LiteralPath`
- 字符串方法是 .NET 的：`.Trim()` 可以，`.slice()` 不行（用 `SubString`）
- 内联 `node -e` 里 `||`、正则标志会被 PowerShell 改写，复杂逻辑写成临时 .mjs 文件再运行

### 9.9 `[object Object]` 出现在页面上

对象直接插值进模板。渲染前显式取字段，或用 `JSON.stringify` 调试。

### 9.10 价格信息意外显示

产品页对价格展示有开关逻辑；调试时检查 `products.ts` 记录的 price/comparePrice
字段与模板条件，不要在公开页面硬编码价格。

---

## 10. 编辑红线

1. **品牌统一为 Workvigor。** 禁止在任何 slug/文件名/图像名/内容中引入
   旧品牌时期的任何拼写（GitHub org `workvigour` 属于基础设施命名，不是站点
   品牌内容）。
2. **实体事实以 `src/config/facts.json` 为唯一来源**（Workvigor · VATRAD GROUP
   CO., LTD · 2003 年创立 · info@workvigor.com · +1-279-213-1111 · Montclair, CA）。
   禁止新页面内联 Organization/Brand/Person 声明，一律走 `buildGraph()`。
3. **`scripts/workvigor-scrape/` 原始记录不可修改**（数据来源凭证）。
4. **生成产物不要手改：** `src/i18n/generated/`、`public/sitemap-*.xml`、
   `src/data/products.ts`、`src/content/products/*.mdx`（改生成器再重跑）。
5. **翻译红线：** 品牌名/技术术语不翻译；非 EN 页翻译不足会被折叠回 EN canonical。
6. **Worker < 3MB**，数据放 R2/D1。
7. **新增图片必须先落 `public/images/…`**，否则构建闸门失败。

---

## 11. 验证清单

改动后必须验证：

1. `npm run build` 成功，输出含 `validate-dist` PASS
2. `npm run check` 通过（astro check + ESLint + Prettier + i18n check）
3. `rg '\uFFFD' src/` 零命中
4. 若改了产品数据：先跑 `node scripts/generate-workvigor-data.mjs --no-images` 再构建
5. dist 扫描全部旧品牌拼写（大小写不敏感）零残留（GitHub org 基础设施引用除外）
6. 提交：`git -c user.name=dev -c user.email=dev@workvigor.local commit -m "..."`
