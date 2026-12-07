// m0n9x3.kr/portfolio 배포용 빌드.
// base 경로와 링크 미리보기용 절대 주소를 여기 한 곳에서 정한다.
// (Git Bash 는 BASE_PATH=/portfolio/ 같은 값을 윈도 경로로 바꿔 버리므로,
//  셸 환경변수에 맡기지 않고 이 스크립트에서 직접 세팅한다.)
process.env.BASE_PATH = '/portfolio/'
process.env.SITE_ORIGIN = process.env.SITE_ORIGIN ?? 'https://m0n9x3.kr'

const { build } = await import('vite')
await build()
await import('./postbuild.mjs')
