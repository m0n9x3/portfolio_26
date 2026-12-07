// dist/client 를 호스팅의 웹 루트 아래 portfolio 로 올린다.
//
// 이 호스팅은 FTP 세션에서 폴더 만들기/조회를 550 으로 거부하고, GitHub 러너의
// 세션은 PWD 부터 막힌다. 같은 계정으로 SFTP(22)는 열려 있어 업로드는 SFTP 로
// 한다. CI 에서는 FTP_SERVER·FTP_USERNAME·FTP_PASSWORD 시크릿을 그대로 쓴다.
import { posix } from 'node:path'
import Sftp from 'ssh2-sftp-client'

const host = process.env.SFTP_SERVER ?? process.env.FTP_SERVER
const username = process.env.SFTP_USERNAME ?? process.env.FTP_USERNAME
const password = process.env.SFTP_PASSWORD ?? process.env.FTP_PASSWORD
const port = Number(process.env.SFTP_PORT ?? 22)

if (!host || !username || !password) {
  console.error('SFTP_SERVER·SFTP_USERNAME·SFTP_PASSWORD(또는 FTP_*) 환경변수가 필요합니다.')
  process.exit(1)
}

const LOCAL_DIR = 'dist/client'

const client = new Sftp()

try {
  await client.connect({ host, port, username, password, readyTimeout: 30_000 })

  /* 원격 경로는 계정 홈 기준이다. 이 계정은 홈(/m0n9x3) 아래 www 가 웹 루트라
     기본값을 <홈>/www/portfolio 로 둔다 — FTP 로그인 디렉터리와 같은 곳. */
  const home = await client.cwd()
  const remoteDir = process.env.SFTP_DIR ?? posix.join(home, 'www/portfolio')

  await client.mkdir(remoteDir, true)

  // 기존 파일(pdf·v1 등)은 지우지 않고, 없는 것만 만들고 있는 것은 덮어쓴다.
  const uploaded = await client.uploadDir(LOCAL_DIR, remoteDir)
  console.log(`업로드 완료: ${LOCAL_DIR} → ${remoteDir} (${uploaded.length}개 파일)`)
} catch (error) {
  console.error(`업로드 실패: ${error.message}`)
  process.exitCode = 1
} finally {
  await client.end().catch(() => {})
}
