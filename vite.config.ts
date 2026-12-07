import { cloudflare } from '@cloudflare/vite-plugin'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { defineConfig, type Plugin } from 'vite'

import { PLATES } from './src/app/data/florilegium.ts'

const escapeAttr = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

/* 링크 미리보기 크롤러는 상대 주소를 읽지 않으므로 og:url·og:image·canonical 은
   배포 주소까지 붙인 절대 URL 로 내보낸다. 주소는 여기 한 번만 적고, GitHub Pages
   처럼 하위 경로(/portfolio_26/)에 올라가면 config.base 가 그 경로를 채운다. */
const SITE_ORIGIN = (process.env.SITE_ORIGIN ?? 'https://m0n9x3.github.io').replace(/\/$/, '')

/* 배포 위치. 기본은 사이트 루트이고, m0n9x3.kr/portfolio 처럼 하위 경로에
   올릴 때는 BASE_PATH=/portfolio/ 로 넘긴다 — 자산·라우터 basename 이 함께 따라간다. */
const BASE_PATH = process.env.BASE_PATH ?? '/'

/* 링크 미리보기 크롤러는 JS 를 실행하지 않는다. 그래서 작업별 주소
   (/work/<slug>)에 그 작업의 제목·설명·썸네일을 가진 HTML 을 빌드 결과로
   함께 내보낸다 — 화면은 그대로 SPA 가 그리고, 미리보기만 작업별로 달라진다. */
function withMeta(html: string, meta: { title: string; description: string; image: string; url: string }) {
  const title = escapeAttr(meta.title)
  const description = escapeAttr(meta.description)
  const image = escapeAttr(meta.image)
  const url = escapeAttr(meta.url)
  return html
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${title}</title>`)
    .replace(/(<meta name="description" content=")[^"]*"/, `$1${description}"`)
    .replace(/(<meta property="og:title" content=")[^"]*"/, `$1${title}"`)
    .replace(/(<meta property="og:description" content=")[^"]*"/, `$1${description}"`)
    .replace(/(<meta property="og:image" content=")[^"]*"/, `$1${image}"`)
    .replace(/(<meta property="og:url" content=")[^"]*"/, `$1${url}"`)
    .replace(/(<link rel="canonical" href=")[^"]*"/, `$1${url}"`)
}

/* 홈은 제목·설명을 그대로 두고 주소만 절대 URL 로 바꾼다. canonical 은 Vite 의
   HTML 자산 처리(link[href])를 피하려고 소스가 아니라 여기서 넣는다. */
function withLinks(html: string, url: string, image: string) {
  const href = escapeAttr(url)
  const body = html
    .replace(/(<meta property="og:url" content=")[^"]*"/, `$1${href}"`)
    .replace(/(<meta property="og:image" content=")[^"]*"/, `$1${escapeAttr(image)}"`)
  return /<link rel="canonical" href="[^"]*"\s*\/?>/.test(body)
    ? body.replace(/(<link rel="canonical" href=")[^"]*"/, `$1${href}"`)
    : body.replace(/<\/title>/, `</title>\n    <link rel="canonical" href="${href}" />`)
}

function casePages(): Plugin {
  let base = '/'
  return {
    name: 'case-pages',
    apply: 'build',
    configResolved(config) {
      base = config.base
    },
    /* 클라이언트 번들이 다 쓰인 뒤에 파일로 만든다 — index.html 이 완성된
       뒤라야 같은 스크립트 태그를 그대로 복사할 수 있다. */
    writeBundle(options) {
      const dir = options.dir ?? (options.file ? dirname(resolve(options.file)) : null)
      if (!dir) return
      const indexPath = join(dir, 'index.html')
      if (!existsSync(indexPath)) return
      /* asset() 가 이미 base 를 붙였을 수도 있어, 떼었다가 한 번만 다시 붙인다. */
      const root = base.replace(/\/$/, '')
      const withBase = (path: string) => `${root}${path.startsWith(root) ? path.slice(root.length) : path}`
      const absolute = (path: string) => `${SITE_ORIGIN}${withBase(path)}`
      const homeUrl = `${SITE_ORIGIN}${root}/`

      /* 홈부터 절대 주소로 맞춘다 — 작업 페이지는 이 HTML 을 복사해 값만 바꾼다. */
      const built = readFileSync(indexPath, 'utf8')
      const homeImage = /<meta property="og:image" content="([^"]*)"/.exec(built)?.[1] ?? '/images/portrait-960.webp'
      const html = withLinks(built, homeUrl, absolute(homeImage))
      writeFileSync(indexPath, html)

      for (const plate of PLATES) {
        const page = withMeta(html, {
          title: `${plate.title} — DE:SIGN MY LIFE`,
          description: plate.detail?.intro?.[0] ?? plate.note,
          image: absolute(plate.detail?.thumb ?? plate.src),
          url: `${SITE_ORIGIN}${root}/work/${plate.slug}`,
        })
        /* GitHub Pages·Cloudflare 어느 쪽이든 같은 주소로 열리도록 두 형태로 둔다. */
        mkdirSync(join(dir, 'work', plate.slug), { recursive: true })
        writeFileSync(join(dir, 'work', plate.slug, 'index.html'), page)
        writeFileSync(join(dir, 'work', `${plate.slug}.html`), page)
      }

      /* 검색엔진이 작업 페이지까지 찾아가도록 사이트맵을 함께 낸다. */
      const urls = [homeUrl, ...PLATES.map((plate) => `${SITE_ORIGIN}${root}/work/${plate.slug}/`)]
      const sitemap = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        ...urls.map((url) => `  <url><loc>${escapeAttr(url)}</loc></url>`),
        '</urlset>',
        '',
      ].join('\n')
      writeFileSync(join(dir, 'sitemap.xml'), sitemap)
    },
  }
}

export default defineConfig({
  base: BASE_PATH,
  plugins: [react(), tailwindcss(), cloudflare(), casePages()],
  server: { port: 5173, strictPort: false },
})
