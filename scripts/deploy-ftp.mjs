// dist/client 를 호스팅의 /portfolio 로 올린다.
// CI 에서는 FTP_SERVER·FTP_USERNAME·FTP_PASSWORD 시크릿으로 실행하고,
// 로컬에서도 같은 환경변수를 주면 그대로 돌릴 수 있다.
//
// 액션(FTP-Deploy-Action)은 이 서버에서 폴더 생성이 550 으로 거부돼 실패했다.
// basic-ftp 의 ensureDir 은 폴더를 하나씩 만들어 그 문제를 피한다.
import { Client } from 'basic-ftp'

const { FTP_SERVER, FTP_USERNAME, FTP_PASSWORD } = process.env

if (!FTP_SERVER || !FTP_USERNAME || !FTP_PASSWORD) {
  console.error('FTP_SERVER·FTP_USERNAME·FTP_PASSWORD 환경변수가 필요합니다.')
  process.exit(1)
}

/* 이 계정의 FTP 로그인 디렉터리가 웹 루트(/www)다. '/portfolio' 처럼 앞에
   슬래시를 붙이면 홈의 다른 폴더로 올라가므로, 로그인 디렉터리 기준
   상대 경로로 둔다. */
const REMOTE_DIR = process.env.FTP_DIR ?? 'portfolio'
const LOCAL_DIR = 'dist/client'

const client = new Client(30_000)
client.ftp.verbose = false

let uploaded = 0
client.trackProgress((info) => {
  if (info.name) {
    uploaded += 1
    if (uploaded % 25 === 0) console.log(`  ... ${uploaded}개 파일`)
  }
})

try {
  await client.access({
    host: FTP_SERVER,
    user: FTP_USERNAME,
    password: FTP_PASSWORD,
    secure: false,
  })

  // 기존 파일(pdf·v1 등)은 건드리지 않고, 필요한 폴더만 만들면서 올린다.
  await client.uploadFromDir(LOCAL_DIR, REMOTE_DIR)
  console.log(`업로드 완료: ${LOCAL_DIR} → ${REMOTE_DIR} (${uploaded}개 파일)`)
} finally {
  client.close()
}
