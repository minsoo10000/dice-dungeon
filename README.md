# 주사위 던전

주사위를 굴려 카드에 놓아 싸우는 턴제 로그라이트 웹 게임입니다. **모험 지도**의 6장 48스테이지를 1-1부터 쓰러질 때까지 이어 가거나, **오늘의 판**·**이번 주 도전**(10층 던전 한 판)으로 보스를 쓰러뜨립니다. 예전의 자유 10층 던전 모드와 승천 고르기는 2026-12-21에 빠졌고(`68e1f47`), 그때 저장돼 있던 10층 판은 지워지지 않고 백업에 남습니다.

## 플레이 방법

- 매 턴 주사위 5개를 굴립니다. **다시 굴리기**는 턴마다 2번. 지킬 주사위는 한 번 더 눌러 🔒 잠급니다.
- 주사위를 골라 카드에 놓으면(누르기 또는 끌어다 놓기) 바로 효과가 납니다. 카드마다 받을 수 있는 눈이 정해져 있고(아무 눈, 짝수, 홀수, 3 이하, 4 이상, 6일 때, 1일 때), 한 턴에 한 번씩 씁니다.
- **연계**: 방금 놓은 주사위와 같은 눈이나 1 큰 눈을 이어 놓으면 연계가 쌓여 효과 수치가 +1씩 커집니다(최대 +4). 예: 3 → 4 → 4 → 5.
- **남은 주사위 알아서 놓기**(키보드 `A`): 주사위를 고르지 않았을 때 주사위 아래에 나오는 버튼입니다. 연계 순서와 다음 적 공격을 보고 남은 주사위를 하나씩 놓습니다(`src/engine.js`의 `suggest`, 앞으로 나올 주사위는 보지 않음). 다시 굴리기와 턴 끝내기는 하지 않고, 아무 데나 누르면 멈춥니다. 놓는 중에 **턴 끝내기**를 누르면 남은 주사위를 마저 놓고 턴을 끝냅니다. 강화는 길게 누르면 계속 올라갑니다(`src/hold.js`).
- 적은 **다음 행동**(공격, 연속 공격, 방어, 힘, 회복, 독, **봉인**)을 미리 보여 줍니다. 봉인은 다음 턴 주사위 몇 개를 얼려 못 쓰게 합니다.
- 일부 적은 특성이 있습니다: 시작 방어, 재생, 가시(때리면 내 체력 −1), 보스의 분노(체력 절반 이하에서 힘 증가).
- 오늘의 판·이번 주 도전(10층 던전)에서는 층을 깨면 골드와 보상 하나: 새 카드, 카드 강화(최대 Lv.3), 유물, 회복. 카드 칸은 6개.
- 2·4·5·7·8층은 **갈림길**: 두 문 중 하나를 고릅니다. 전투, 정예(유물), 상점(카드·유물·강화·카드 버리기·물약), 모닥불(회복 또는 강화), 수수께끼 이벤트.
- 3·6·9층은 정예, 10층은 보스(2종 중 하나).
- **오늘의 판**: 날짜로 고정된 시드라 같은 날에는 모두 같은 판을 합니다(캐릭터는 모험가로 고정).
- 키보드: `1`~`6` 주사위, `Q W E R T Y` 카드, `L` 잠금, `Space` 다시 굴리기, `Enter` 턴 끝, `M` 소리

## 한국어와 영어 (10번째 개편)

- 브라우저 언어가 한국어면 한국어, 그 밖에는 영어로 열립니다. 설정의 **언어**에서 바꾸면 그 선택을 기억합니다.
- 게임은 한국어로 쓰여 있고, 영어일 때는 화면에 그려지는 글자를 바로 영어로 바꿉니다(`src/i18n.js`). 카드·유물·적 같은 게임 데이터의 영어는 `src/i18n-data.js`, 화면 문장은 `src/i18n-ui.js`에 있습니다. 공유 글, 개인정보 페이지, 홈 화면 아이콘 이름도 두 언어입니다. 공유 코드와 확인 링크는 언어와 상관없이 같습니다.
- 번역이 빠진 문장은 테스트가 잡습니다: `tools/i18n-scan.js`(소스의 모든 한글 문장), `tests/i18n-test.js`(영어 브라우저로 모든 화면을 돌며 남은 한글 찾기, 언어 바꾸기와 기억), `tools/i18n-data-check.js`(게임 데이터).

## 족보와 유물 칸 (10번째 개편)

- 모험 지도에서는 턴에 처음 주사위를 놓을 때 굴린 주사위로 **족보**가 정해집니다(원 페어, 투 페어, 트리플, 스트레이트, 풀하우스, 큰 스트레이트, 포카드, 다섯 같은 눈). 그 턴의 공격은 (기본 피해 + 족보 보너스) × 배율로 한꺼번에 터지는 연출이 나옵니다.
- 보상의 **족보 책**으로 족보 레벨을 올립니다. 레벨에 끝이 없습니다.
- 유물은 **5칸**에서 시작하고, 꽉 차면 하나와 바꿉니다. 강화의 **유물 칸**으로 끝없이 늘립니다. 함께 가지면 켜지는 유물 짝이 4개 늘었습니다.

## 처음 화면 (10번째 개편)

- 큰 **시작하기** 버튼 하나로 바로 1-1부터 시작합니다(저장된 판이 있으면 이어하기). 나머지는 둥근 아이콘(지도, 오늘의 판, 이번 주, 업적, 도감, 하는 법, 설정, 친구 도전 중이면 친구 도전 이어하기)으로 정리했습니다.
- 광고는 게임 중에는 나오지 않고 쓰러졌을 때, 스테이지 사이, 결과 화면에서만 나옵니다(`ADS.md`).

## 모험 지도 (스테이지)

- 처음 화면의 **모험 지도**에 6장 × 8스테이지 = 48개가 있습니다: 이끼 동굴, 잊힌 지하묘지, 불타는 심연, 시계탑 그늘, 군주의 왕좌, 혼돈의 탑.
- 모험 지도는 **한 판**입니다(8차부터). 1-1에서 시작해 스테이지를 차례로 깨 나가고, 체력·카드·강화·유물이 쓰러질 때까지 계속 이어집니다. 6-8을 깨면 **끝없는 탑**(탑 1층, 2층 …)으로 이어지고, 쓰러질 때까지 끝이 없습니다.
- 스테이지 하나는 전투 1~3번입니다. 전투마다 보상 하나(카드, 강화, 유물, 회복, 체력이 가득하거나 모자란 양이 단련치보다 적으면 회복 대신 **체력 단련**으로 최대 체력 +4)를 고르고, 갈림길·상점·골드는 없습니다. 6·7번째에는 정예, 8번째에는 그 장의 보스가 나옵니다.
- 스테이지를 깨면 최대 체력의 15%를 회복하고, 장 보스 뒤에는 50%를 회복하며 그 보상에는 유물이 들어 있습니다.
- 쓰러지면 다음 도전은 **1-1부터** 다시 합니다. 별, 최고 기록, 열린 캐릭터는 남고, 이것이 **시작 보너스**가 됩니다: 별 4개마다 최대 체력 +1, 장 보스를 처음 쓰러뜨릴 때마다 시작 카드 강화와 시작 유물이 번갈아 하나씩. 모든 캐릭터는 체력 50 이상으로 시작합니다.
- **별 3개**: 깨기, 체력 3분의 1 이상 남기고 깨기, 스테이지마다 다른 목표(연계 만들기, 한 번에 피해 주기, 몇 턴 안에 깨기, 체력을 잃지 않고 전투 이기기). 별은 스테이지를 깨는 순간 저장되고, 도전마다 합쳐져서 줄지 않습니다.
- **룬과 강화 (9차)**: 스테이지를 깰 때마다 룬을 얻고(멀리 갈수록 많이), 쓰러져도 룬은 남습니다. 룬으로 공격력·최대 체력·방어·회복·룬 찾기 다섯 가지를 영구 강화합니다. 단계마다 +10%, 값은 점점 올라가고 **마지막 단계가 없습니다**. 강화 없이 첫 판은 4분의 1쯤에서 끝나고, 봇 기준으로 8번째 판쯤 48스테이지를 다 깹니다(`node tools/meta-tune.js`).
- **영웅 레벨 (9차)**: 스테이지를 깨면 경험치가 쌓이고, 레벨마다 피해와 최대 체력이 4% 늘어납니다. 레벨에도 끝이 없습니다.
- **한계 없음 (9차)**: 모험 지도에서는 카드 레벨, 연계, 시작 보너스, 탑 층수, 룬, 강화, 레벨에 위쪽 한계가 없습니다. 아주 큰 수는 만·억·조·경 … 극(10^48)으로, 그보다 크면 1.2e60처럼 보여 줍니다. 모든 수는 자바스크립트가 담을 수 있는 가장 큰 수 안에서 멈추고, 저장에는 Infinity나 NaN이 들어가지 않습니다. 화면 공간 때문에 손에 드는 카드는 6장, 화면의 불꽃 개수만 줄여서 그립니다. 10층 던전 판은 확인 코드가 그대로 재생되도록 규칙을 바꾸지 않았습니다.
- 진행 중인 모험 지도 판은 10층 던전 판과 따로 저장됩니다(`diceDungeon.map`). 창을 닫았다가 지도에서 **이어하기**로 돌아옵니다.
- 장 보스는 캐릭터도 엽니다(1장 수호기사, 2장 도박사, 3장 연금술사).
- 모험 지도는 10층 던전의 최고 층·클리어·점수에 섞이지 않고, 업적과 도감은 함께 키웁니다. 판이 끝나면 지도 점수와 `DD3` 확인 코드가 나와 공유할 수 있습니다.

## 캐릭터

| 캐릭터 | 체력 | 시작 카드 | 특징 | 여는 법 |
|---|---|---|---|---|
| 모험가 | 50 | 칼날, 칼날, 방패, 약초 | 균형 잡힌 시작 | 처음부터 |
| 수호기사 | 54 | 칼날, 칼날, 방패, 가시 갑옷 | 전투 시작 때 방어 5 | 4층 도달 또는 모험 지도 1장 보스 |
| 도박사 | 42 | 도박꾼, 칼날, 방패, 행운 동전 | 다시 굴리기 +1, 상점 15% 할인 | 7층 도달 또는 2장 보스 |
| 연금술사 | 40 | 독침, 칼날, 방패, 약초 | 독을 걸 때마다 +1 | 1회 클리어 또는 3장 보스 |

## 처음 하는 사람을 위한 것

- 첫 판에는 5단계 안내가 나옵니다(건너뛰기 가능, 메뉴에서 다시 보기).
- 진행 중인 판은 매 행동마다 자동 저장됩니다. 창을 닫거나 새로고침해도 처음 화면의 **이어하기**로 계속합니다.
- 판이 끝나면 점수(깊이, 처치, 연계, 골드, 클리어 보너스)와 지나온 길이 나오고, **기록 공유하기**로 이런 글을 보낼 수 있습니다:

```
🎲 주사위 던전
모험가 · ☠️ 6층 · 590점
⚔️⚔️👹🔥🔥👹☠️
처치 3 · 최고 연계 0
```

- 메뉴(☰)에서 소리, 진동, 빠른 연출, 화면 흔들림을 켜고 끌 수 있습니다.

## 다시 하고 싶게 만드는 것

- **출발 전 축복**: 판마다 7가지 중 3개가 나오고 하나를 고릅니다. 무작위 유물, 골드 60, 최대 체력 +8, 시작 카드 강화, 새 카드, 최대 체력 −10 대신 유물 2개, 1~5층 다시 굴리기 +1.
- **업적 19개**: 판이 끝날 때(모험 지도는 스테이지를 깰 때마다) 확인하고 처음 화면의 **업적** 버튼에서 봅니다. 11번째 개편부터 모험 지도도 같은 업적을 키웁니다: 6층/9층/10층 업적은 지도 1장/3장/6장으로도 이루고, 전설의 족보, 파이브 다이스, 끝없는 탑, 특별한 발견, 계절 여행자 5개가 새로 생겼습니다. 5개는 이루면 새 카드가 보상과 상점에 나오기 시작합니다.

| 업적 | 조건 | 여는 카드 |
|---|---|---|
| 연계의 달인 | 한 판에 연계 4 | 사슬 갑옷 (눈만큼 방어, 연계마다 더 단단해짐) |
| 한 방 | 한 번에 30 피해 | 관통창 |
| 독 장인 | 한 판에 독으로 50 피해 | 맹독 (걸린 독만큼 독 추가) |
| 정예 사냥꾼 | 한 판에 정예 2번 처치 | 지진 |
| 던전 정복 | 10층 보스 처치 | 피의 칼 |

- **오늘의 판**은 모두 같은 판이 되도록 업적 카드를 넣지 않습니다.
- 새 유물 2개(납 주사위, 흡혈 이빨), 새 이벤트 2개(떠돌이 대장장이, 수상한 보물상자). 상자를 열면 절반은 유물, 절반은 미믹이 튀어나오고 미믹을 이기면 유물을 꼭 얻습니다.
- **바로 다시 하기**: 결과 화면에 **한 번 더**(Enter나 R)가 있고, 같은 종류의 판을 곧바로 시작합니다. 친구 도전이면 같은 판을 다시 합니다.
- **아까웠던 점과 다음 목표**: 진 판에서는 적에게 남은 체력, 최고 기록까지 남은 점수, 친구 기록과의 차이를 보여 줍니다. 그 아래에 다음 해금, 가장 가까운 업적, 못 찾은 조합 수, 승천 단계 중 하나를 다음 목표로 보여 줍니다.
- **조합 14개와 도감**: 카드나 유물 두 개를 함께 가지면 작은 보너스가 켜집니다(예: 독침 + 칼날이면 독 걸린 적에게 칼날 +2). 켜진 조합은 유물 줄에 보이고, 처음 켜진 조합은 처음 화면의 **도감**에 남습니다. 못 찾은 조합은 재료 하나만 보입니다.
- **이번 주 도전**: 월요일마다 모두가 같은 던전을 같은 규칙 하나로 돕니다. 규칙 6가지(연계 축제, 유리 대포, 부자 출발, 무거운 주사위, 서두르는 손, 유물 사냥)가 주마다 차례로 바뀝니다. 서버 없이 날짜로만 정해지고, 주별 최고 점수를 남깁니다.
- **친구 도전**: 결과 화면의 **친구에게 도전장 보내기**가 확인 링크를 공유합니다. 받은 사람은 기록을 확인한 뒤 **이 판 도전하기**로 같은 시드·캐릭터·승천·해금 카드로 같은 판을 하고, 끝나면 점수를 견줍니다.
- **손맛**: 주사위마다 떨어지는 소리, 연계가 오를수록 높아지는 음, 15 이상 피해에 짧은 멈춤과 번쩍임, 22 이상이면 "강타!".
- 일부러 넣지 않은 것: 연속 출석 벌칙, 뽑기, 광고를 봐야 열리는 진행. 놓친 날이나 주가 있어도 잃는 것은 없습니다.

- **잘했을 때 칭찬 (12번째 개편)**: 마지막 공격이 적의 남은 체력과 딱 같으면 "딱 맞췄다!", 그 전투에서 체력을 하나도 안 잃었으면 "무피해!"가 위쪽에 잠깐 뜹니다. 같은 칭찬은 4초에 한 번만 뜨고, 설정의 **칭찬 문구**로 끌 수 있습니다(`praise`). 모험 지도에서 지난 최고 스테이지를 넘는 순간 깃발과 "신기록!"이 뜨고 스테이지 정리 화면에도 남습니다. 모두 글자, 빛, 소리만 쓰고 카메라 이동이나 흔들림은 없습니다.

## 내용

카드 34장(5장은 업적으로 열림), 유물 20개, 조합 14개, 주간 규칙 6가지, 일반·정예 적 15종 + 보스 2종 + 미믹, 이벤트 7종, 출발 축복 7종, 업적 14개.

## 그래픽

- **3D 화면**: 던전, 캐릭터 4명, 적 18종, 주사위를 WebGL 2로 그립니다(`src/dungeon3d.js`). 규칙과 저장은 건드리지 않습니다. 모델은 모두 코드로 직접 만들었고, 엔진은 three.js(MIT, `3d/LICENSE-three.txt`)입니다. `3d/`의 파일은 작은 게임 상자 저장소 `games/3d/`의 사본입니다.
- 카메라는 고정이고 3D에서는 화면 흔들림이 없습니다. WebGL 2나 그래픽 칩이 없거나 너무 느린 기기, 주소 끝 `?flat`에서는 아래의 예전 그림이 나옵니다. 확인: `npm run test:3d`.

- 캐릭터 4종·몬스터 17종, 카드·유물·상태 아이콘, 던전 배경은 모두 이 저장소에서 코드(SVG)로 직접 그린 것입니다. 외부 이미지 파일은 없습니다.
- 지역 4곳(이끼 동굴, 잊힌 지하묘지, 불타는 심연, 군주의 왕좌)마다 배경 색과 불씨가 바뀝니다.
- 3D로 굴러가는 주사위, 타격·피해 숫자·화면 흔들림·입자 효과, 적 행동 연출, 처치·보스 배너.
- 제목 글꼴: [Black Han Sans](https://github.com/zesstype/Black-Han-Sans) (SIL Open Font License 1.1, `fonts/OFL.txt`). 게임에 쓰는 글자만 남긴 46KB 파일을 `index.html` 안에 넣어서 외부에서 아무것도 불러오지 않습니다.
- `prefers-reduced-motion`을 켜 두면 흔들림과 입자 효과가 꺼집니다.

## 오래 즐길 수 있게 (2040년까지)

- **인터넷 없이도**: 한 번 열면 `sw.js`가 게임과 개인정보 처리방침을 기기에 저장해 둡니다. 비행기 모드에서도 열립니다. `/dice-dungeon/` 안의 우리 파일만 저장하고, 광고나 다른 사이트 요청은 건드리지 않아서 광고가 막혀도 게임은 시작됩니다. 홈 화면에 추가하면 앱처럼 열립니다(`manifest.webmanifest`, `icons/`).
- **기록이 버전을 넘어 살아남게**: 기록에는 `schema` 번호가 있고(지금 7, 스테이지 별은 `stages`, 모험 지도 최고 기록은 `chainBest`, 룬은 `runes`, 강화는 `upg`, 영웅 경험치는 `heroXp`), 옛 기록은 `src/save.js`의 변환 단계를 거쳐 읽힙니다. 저장 키 이름은 바꾸지 않습니다. 모르는 값은 지우지 않고, 더 새 버전이 쓴 기록도 망가뜨리지 않습니다.
- **기록 백업**: 설정 > 기록 백업과 옮기기에서 파일로 저장하거나 글자로 복사하고, 다른 기기에서 불러옵니다. 형식은 `{app, format, schema, createdAt, data}`로 작은 게임 상자 백업과 같아서, 게임 상자 전체 백업 파일도 그대로 읽습니다. 사파리는 홈 화면에 추가하지 않은 사이트의 저장 공간을 7일 동안 방문이 없으면 지울 수 있어서, 첫 판이 끝날 때 브라우저에 저장 공간 유지를 요청합니다.
- **오늘의 판 기록과 확인 코드**: 오늘의 판은 날짜만으로 정해집니다(모험가, 승천 0, 업적 카드 없음, 기기 날짜 기준). 모든 입력을 기록해 두었다가 판이 끝나면 `DD1-날짜-점수-입력-검사` 코드를 만듭니다. 공유 글의 `#v=코드` 링크를 열면 같은 날짜의 판을 같은 입력으로 처음부터 다시 돌려 점수가 맞는지 확인합니다. 날짜별·캐릭터별 최고 점수도 남깁니다.
- **확인 코드 2판**: 지금 판은 `DD2-판-점수-입력-검사` 코드를 만듭니다. `판`은 `d날짜`(오늘의 판), `w월요일날짜`(이번 주 도전), `s시드.캐릭터.승천.해금카드`(그 밖의 판) 중 하나라서, 코드만으로 같은 판을 다시 만들 수 있습니다. 조합과 주간 규칙은 `rv` 2인 판에만 켜지고, 이전 버전에서 저장된 판과 `DD1` 코드는 예전 규칙 그대로 돌아갑니다.
- **어느 브라우저에서나 같은 계산 (11번째 개편)**: 시드로 돌리는 판과 확인 코드는 브라우저마다 결과가 같아야 합니다. `+ - * / sqrt floor round`는 어디서나 같지만 `Math.pow/exp/log`와 삼각함수는 엔진마다 끝자리가 다를 수 있어서, `src/engine.js`는 직접 만든 `ipow`, `dlog`, `dexp`, `dpow`만 씁니다(테스트가 엔진 안의 `Math.pow` 등을 찾으면 실패). `tests/fixtures/golden-math.json`(고정 숫자)과 `dd3-codes.json`(모험 지도 판 5개)을 `npm test`와 실제 크롬 테스트가 함께 확인합니다. 고정 파일은 `node tools/golden.js --force`로만 다시 만듭니다.
- **확인 코드 3판 (11번째 개편)**: 모험 지도 판도 `DD3-m판-점수-입력-검사` 코드를 만듭니다. `판`에는 시드, 캐릭터, 잠금 해제 카드, 시작 보너스, 강화 레벨, 영웅 레벨, 계절이 들어가서 코드만으로 같은 시작을 다시 만듭니다. 점수는 깬 스테이지×100 + 별×20 + 처치×5입니다.
- **계절 (11번째 개편)**: 서버 없이 기기 날짜로 정합니다(3~5월 봄, 6~8월 여름, 9~11월 가을, 12~2월 겨울, 겨울은 시작한 해 이름). 계절마다 지도에 작은 규칙이 하나 붙고(`SEASONS`), 한 판은 시작한 계절의 규칙을 끝까지 씁니다. 계절마다 한 판으로 가장 멀리 간 기록이 도감에 배지로 남습니다(`seasons`). `SEASON_ORDER`는 뒤에 붙이기만 합니다.
- **전설의 족보와 접두어 (11번째 개편)**: 큰 스트레이트, 포카드, 파이브 다이스가 나오면 1~2초 빛과 글자만으로 된 연출이 나오고(카메라 이동이나 흔들림 없음), 그 턴의 공격은 방어를 무시합니다. 처음 만든 날과 족보 책 최고 레벨이 족보 도감에 남습니다(`hands`, `handBest`). 지도 보상 카드의 약 18%는 접두어(날카로운, 단단한, 싱그러운, 행운의, 빛나는)가, 유물의 약 15%는 반짝임(피해 +8%)이 붙습니다(`vars`). 10층 던전 규칙은 그대로라 `DD2` 코드는 바뀌지 않습니다.
- **지도 기록도 백업에**: 게임 자체 백업은 기록(`diceDungeon.v1`: 별, 지도 최고 점수, 족보 도감, 계절 배지 포함), 10층 판(`diceDungeon.run`), 진행 중인 지도 판(`diceDungeon.map`)을 모두 담습니다. 테스트가 실제 지도 판을 백업했다가 되살려 봅니다.
- **나중에 서버를 붙일 때**: 확인 함수 `DD.verifyCode`는 화면과 저장소를 전혀 쓰지 않아서, 순위표 서버가 같은 코드를 그대로 돌릴 수 있습니다. 서버는 아직 없습니다.

**규칙을 바꿀 때 지킬 것**

1. 점수 계산, 오늘의 판 규칙, 엔진 규칙을 바꿔서 `tests/fixtures/dd1-codes.json`의 옛 코드가 확인되지 않으면, 코드 버전을 `DD2`로 올리고 `DD1` 규칙을 확인용으로 남겨야 합니다. 고정 코드를 새로 만들어 덮지 마세요.
2. 기록 모양을 바꾸면 `SCHEMA`를 올리고 `MIGRATIONS`에 한 단계를 더합니다. 옛 기록 예시(`tests/fixtures/save-*.json`)는 지우지 않습니다.
3. 배포 전에 `npm run build`를 돌립니다. `sw.js`의 `VERSION`은 오프라인으로 저장하는 파일들의 해시라서 빌드가 알아서 바꾸고, 그래야 옛 저장본이 지워지고 새 파일이 저장됩니다. 손으로 고치지 마세요(`tests/longevity-test.js`가 맞는지 확인합니다).
4. `DD1`(`tests/fixtures/dd1-codes.json`)과 `DD2`(`tests/fixtures/dd2-codes.json`) 고정 코드는 계속 확인되어야 합니다. 조합·주간 규칙·점수를 바꿔 깨지면 `DD3`과 새 규칙 버전(`RULES`)을 만들고 예전 규칙을 남깁니다.
5. `MUT_ORDER`(주간 규칙 순서)와 `HERO_ORDER`, 잠긴 카드 순서는 뒤에 붙이기만 합니다. 순서를 바꾸면 옛 주의 규칙과 옛 코드가 달라집니다.
6. 스테이지 아이디(`1-1`~`6-8`)는 기록과 진행 중인 판에 저장되니 바꾸지 않습니다. 장은 뒤에 붙이기만 합니다. 스테이지 규칙은 10층 던전 규칙과 따로 돌아서, 스테이지를 고쳐도 확인 코드는 그대로입니다.

## 실행

`index.html` 하나로 돌아가는 게임입니다. 고칠 때는 `src/`를 고치고 `npm run build`로 `index.html`을 다시 만듭니다. 테스트는 `index.html`이 `src/`의 빌드와 다르면 실패합니다.

```bash
open index.html      # 바로 열기 (오프라인 저장은 http 서버에서만 켜져요)
npm start            # 로컬 서버 http://localhost:5173/dice-dungeon/ (패키지 없이 tools/serve.js)
npm run build        # src/ → index.html, sw.js의 VERSION도 함께
```

GitHub Pages: Settings > Pages에서 `main` 브랜치 `/ (root)`를 고르면 됩니다.

## 테스트

```bash
npm test             # 규칙 + 봇 3,000판 밸런스 + 저장·백업·날짜·확인 코드 검사 (의존성 없음)
npm install && npm run test:ui   # jsdom으로 실제 화면을 클릭해 보는 테스트 + 광고 + 백업·확인 링크 + 한국어·영어
npm install --no-save puppeteer-core@23 && CHROME_PATH=/path/to/chrome npm run test:browser   # 실제 크롬에서 서버를 끈 뒤에도 열리는지
npm install --no-save playwright-core@1.63.0 && npx playwright-core install chromium webkit && npm run test:e2e   # tests/*.browser.cjs 전부(크로미움·웹킷)
```

`npm run test:e2e`(`tools/run-browser-tests.js`)는 `tests/*.browser.cjs`를 하나씩 돌리고 요약을 보여 줍니다. `--shard 2/4`로 나눠 돌리거나(`tests/browser-seconds.json`에 적힌 걸린 시간으로 네 묶음 길이를 비슷하게 맞춤), `--retries 1`로 실패한 파일을 한 번 더 돌리거나(다시 해서 통과하면 FLAKY로 표시, CI가 이렇게 돌림) 이름 일부로 고를 수 있습니다(`npm run test:e2e -- tap-zoom`). 알려진 실패가 있는 파일은 이유와 함께 `tests/browser-quarantine.json`에 적으면 기본으로 건너뜁니다(`--quarantined`로 함께 돌림, GitHub의 'quarantined browser tests' 작업을 손으로 돌려도 됨). 2026-12에 처음 격리했던 14개를 모두 고쳐서 지금 목록은 비어 있습니다. 웹킷은 CI에서 3D를 소프트웨어로 그려 아주 느리기 때문에, 화면 배치·입력 흐름 테스트는 웹킷에서 평면 그림으로 돌립니다(`tests/webkit-flat.cjs`에 이유).

`lint` 작업은 선언하지 않은 이름처럼 실행해야만 드러나는 실수를 ESLint로 잡습니다(`npx --yes eslint@10.16.0 -c tools/eslint.config.mjs src 3d tools sw.js`, 모양 규칙은 없음).

`.github/workflows/tests.yml`이 푸시와 PR마다, 그리고 매달 한 번 이것들을 모두 돌립니다(`e2e`는 4개로 나눠 동시에). Node나 크롬이 바뀌어 게임이 깨지면 그때 알 수 있습니다.

밸런스 측정값(봇 3,000판 기준, 2026-12-18, 모험가, 출발 축복 포함):

| | 승률 | 1~3층에서 패배 | 4~6층 | 7~9층 | 10층 |
|---|---|---|---|---|---|
| 기본 | 39.5% | 4.1% | 14.1% | 19.8% | 22.5% |
| 승천 1 | 24.2% | 15.7% | 19.1% | 21.4% | 19.7% |

모험 지도는 `node tools/stage-tune.js`가 봇 400판(네 캐릭터, 시작 보너스 없음)을 1-1부터 스테이지 단위로 진행시키며 스테이지마다 적의 세기와 별 목표를 맞춘 표(`STAGE_TUNE`)를 씁니다. 그 스테이지에 도착한 판 중 전투 하나에 쓰러지는 비율이 1장 약 0.6%에서 장마다 조금씩 오르고, 장 보스에서 6% 더해지도록 맞춥니다. 1-1~1-3은 처음 하는 사람을 위해 순하게 둡니다. 세기 k는 적 체력을 k^0.5, 공격을 k^0.75만큼 올려서 뒤로 갈수록 전투가 길어지기보다 날카로워집니다(전투 하나 평균 4~9턴, 장 보스 13~16턴). 측정값(160판): 2·3·4·5·6장 도착 85%, 63%, 43%, 28%, 19%, 끝까지 깨기 13%. 시작 보너스가 중간(체력 +15, 강화 2, 유물 1)이면 36%, 크면(체력 +30, 강화 3, 유물 3) 59%라서 여러 번 도전하면 끝까지 갈 수 있습니다. 별 목표는 봇이 깬 판의 약 3분의 1에서 이루도록 정했습니다.

출발 축복이 더해진 만큼 적 체력을 10% 올려 맞췄습니다(축복 없이 측정한 이전 값은 35.5% / 22.5%). 봇은 단순한 탐욕 전략이라 사람 실력과는 다릅니다.

## 작업 안내 (고치고 올리기 전)

### 화면을 고칠 때: Impeccable 점검

- 화면(배치, 글자, 색, 단추)을 바꾸면 [Impeccable](https://github.com/pbakaus/impeccable) 기준으로도 점검합니다. 글씨 대비 4.5 이상(큰 글씨 3 이상), 글씨 11px 이상, 누르는 곳 44px 안팎, 넘치거나 잘리는 글자 없음, 카드 한쪽만 굵은 줄이나 글자로 된 그림 단추 피하기, 으뜸 단추는 화면에 하나.
- 도구는 **저장소 밖**에 설치하고 사용 정보 전송을 끄고 돌립니다. 도구 파일, 훅, 설정은 저장소에 넣지 않습니다.

      npm install --prefix ~/impeccable impeccable
      DO_NOT_TRACK=1 IMPECCABLE_OFFLINE=1 ~/impeccable/node_modules/.bin/impeccable detect src/style.css

- 파일 검사만으로는 글씨 크기와 대비를 다 보지 못합니다. 폰 세로(402×874, 320×568), 폰 가로, PC 크기로 화면을 띄워 눈으로도 봅니다.
- 도구가 짚은 것을 모두 고치지는 않습니다. 이 게임의 던전 분위기가 먼저입니다. 카드 왼쪽의 색 줄은 일부러 둔 것입니다(`tests/relic-hall-art.test.cjs`). 색감이나 구성이 크게 바뀌는 일은 전후 화면을 먼저 보여 주고 정합니다.

### 올리기 전: 검사를 직접 돌리기

GitHub의 자동 검사만 믿지 않고, 올리거나 병합하기 전에 아래를 직접 돌려 **모두 통과한 것만** 올립니다. main이 그사이 바뀌었으면 합친 뒤 다시 돌립니다. 돌리지 못한 검사가 있으면 무엇을 왜 못 돌렸는지 PR에 적습니다. 테스트를 건너뛰거나 끄지 않습니다.

타입 검사는 따로 없습니다.

1. `src/`를 고쳤으면 빌드합니다: `node tools/build.js`
2. 설치 없이 도는 검사입니다: `npm test`
3. 패키지나 브라우저가 필요한 검사는 `.github/workflows/tests.yml`에 적힌 명령 그대로 돌립니다: ESLint, `npm ci` 뒤 `npm run test:ui`, `npm run test:browser`, `node tools/run-browser-tests.js`. 그 환경이 없으면 PR의 자동 검사가 모두 통과한 뒤에 병합합니다.

## 구성

- `index.html`: 게임 전체(빌드 결과). `<script id="save">`는 기록 변환과 백업, `<script id="engine">`은 화면과 분리된 규칙 엔진(시드 고정 난수, 입력 기록, 확인 코드), `<script id="ui">`는 화면과 입력
- `src/`: 위 스크립트와 CSS의 원본. `tools/build.js`가 합쳐서 `index.html`을 만듭니다
- `sw.js`, `manifest.webmanifest`, `icons/`: 오프라인 실행과 홈 화면 아이콘 (`tools/icon.svg`에서 `tools/icons.js`로 만듦)
- `tools/serve.js`: `npm start`의 작은 로컬 서버(패키지 없음, `/`와 `/dice-dungeon/` 둘 다). `tests/serve.test.cjs`가 검사합니다
- `fonts/`: 제목 글꼴 부분 파일과 쓰는 글자 목록 (`tools/font-chars.js`)
- `tests/logic-test.js`: 규칙·결정성·밸런스 테스트
- `tests/longevity-test.js`: 옛 기록 변환, 백업, 2040년·윤년 날짜, 확인 코드, 빌드 일치
- `tests/ui-longevity.js`, `tests/browser-offline.js`: 백업·확인 링크 화면, 실제 크롬 오프라인 실행
- `tests/bot.js`: 자동 플레이 봇
- `tools/stage-tune.js`: 모험 지도 한 판을 봇으로 진행시키며 스테이지 난이도와 별 목표를 맞춰 `src/engine.js`에 붙일 표를 찍습니다
- `tests/ui-smoke.js`: 화면 클릭 테스트
- `tests/ads-smoke.js`: 광고가 기본으로 꺼져 있는지, 미리보기, 쉬는 틈 광고(`GameAds.breakAt`)와 부활 흐름 테스트
- `src/i18n.js`, `src/i18n-data.js`, `src/i18n-ui.js`: 한국어·영어. `tests/i18n-test.js`, `tools/i18n-scan.js`, `tools/i18n-data-check.js`가 빠진 번역을 찾습니다
- `privacy.html`: 개인정보 처리방침 (한국어·영어)
- `ADS.md`: 광고 설정과 AdSense 신청 순서
- CrazyGames 빌드: `node tools/build.js --crazygames [폴더]`(또는 `--out=폴더`)가 CrazyGames에 올릴 `index.html` 하나를 만듭니다(기본 `tools/crazygames/dist/dice-dungeon`, git에는 올리지 않음). AdSense와 `src/ads.js` 대신 `src/ads-crazygames.js`(CrazyGames SDK 위의 같은 광고 API)를 쓰고, 전체 화면 버튼·개인정보 링크·서비스 워커·주소 공유가 빠집니다. 공용 파일 `tools/crazygames/`는 minsoo10000.github.io `games/crazygames/`의 복사본입니다. `tests/crazygames.test.js`(npm test에 포함)가 검사합니다. 일반 `index.html`은 바뀌지 않습니다

## 메모

- 서버와 추적 없음. 기록은 이 브라우저의 localStorage에만 저장됩니다.
- 광고는 기본으로 꺼져 있습니다. 켜는 법은 [ADS.md](ADS.md). 주소 끝에 `?adsdemo=1`을 붙이면 광고 자리를 회색 상자로 미리 볼 수 있습니다.
- 진행 중인 판은 `diceDungeon.run`, 기록과 설정은 `diceDungeon.v1`에 저장됩니다. 이 이름은 앞으로도 바꾸지 않습니다.
- 효과음은 Web Audio로 합성합니다. 아이폰에서 전화나 앱 전환 뒤 소리가 멈추면 화면을 한 번 누르면 다시 켜집니다. 진동은 지원하는 브라우저(주로 안드로이드)에서만 됩니다.

## 2026-12-19 map balance revision

New adventure-map starts mark their rules with `.b1` in a DD3 start spec. The second chapter boss has 15% lower HP and attack scaling, followed by 10% lower scaling on stage 3-1 only. This reduces an isolated early wall rather than flattening the campaign; stage 3-2 onward, rewards, upgrades, dice and the 10-floor/daily/weekly modes are unchanged. Historical map saves/specs without this mark retain their original numbers and replay exactly; ongoing runs are not silently retuned. No saved progress or earned upgrades are removed.

A deterministic 320-seed wanderer bot check (no permanent upgrades, first-run pair enabled) reached chapter 2's boss on 163 seeds. Previously 84 cleared it; the revision clears 125, while preserving all 304 first-chapter clears. These are regression scenarios, not player win-rate forecasts. See `tests/map-balance.test.js`.


### Tactical campaign revision (fresh adventures only)

New adventure starts keep hand-balance `b2` and append `.t1` to the DD3 start
spec. The chapter 1 guard alternates a visible 12-block shield and a direct
attack opening (×1.30 before block). Armor breaking, damage-over-time and
burst timing remain valid alternatives; no card is mandatory. Existing saved
campaigns and published codes without `.t1` retain their old combat numbers.
Hand preview is distinguished from the first-placement-locked hand, with the
original dice preserved across save/reload for new tactical campaigns.
Upgrade choices show the current and next effect, not only the level number.

Standard mapped gamepads use D-pad to focus visible controls, A to activate,
B to go back, Start to pause, X to reroll and Y to end the turn. Up/down changes
die/card/action groups and left/right chooses within the group. A neutral
button state is required after attach/reconnect/resume. Activation is
edge-triggered; holding A cannot
consume multiple choices. Input polling sleeps when hidden or disconnected.
This is DOM-control navigation rather than free-aim analog controls. Keyboard,
touch and portable saves remain available. Physical controller and iPhone
hardware checks are still required before making hardware compatibility claims.

Targeted checks: `node tests/tactics.test.cjs`; with Playwright available,
`node tests/tactics.browser.cjs` (Chromium and WebKit, 320/390/1280px).
