# 광고 (Google AdSense) 붙이는 법

게임에는 광고 자리가 이미 들어 있지만, `index.html` 맨 위의 `window.DD_ADS`에 게시자 ID를 넣기 전에는 **꺼져 있습니다**. 그 전에는 Google 서버에 아무 요청도 하지 않습니다.

```js
window.DD_ADS = { client: '', slots: { home: '', result: '' }, h5: false, test: false };
```

| 값 | 뜻 |
|---|---|
| `client` | AdSense 게시자 ID. 예: `'ca-pub-1234567890123456'`. 형식이 틀리면 광고는 꺼진 채로 있습니다 |
| `slots.home` | 처음 화면 아래 디스플레이 광고 단위 ID(숫자). 비우면 이 자리는 꺼집니다 |
| `slots.result` | 쓰러진 뒤나 결과 화면 아래 디스플레이 광고 단위 ID(숫자). 비우면 이 자리는 꺼집니다 |
| `quietSec` | 페이지를 연 뒤 첫 쉬는 틈 광고까지 기다리는 초(기본 150) |
| `gapSec` | 쉬는 틈 광고 사이 최소 간격 초(기본 180) |
| `h5` | **H5 게임 광고 승인을 받은 뒤에만** `true`. 층 사이 전면 광고와 보상형 부활 광고가 켜집니다 |
| `test` | `true`면 H5 게임 광고를 테스트 모드로 부릅니다. 주소 끝에 `?adtest=1`을 붙여도 됩니다 |

## 광고가 나오는 곳

1. **처음 화면 아래 배너** (`slots.home`): 게임 버튼과 떨어진 아래쪽, `광고` 표시를 붙였습니다. 한 번만 불러오고, 게임 중에는 숨겼다가 처음 화면으로 돌아오면 같은 광고를 다시 보여 줍니다(새로 요청하지 않음).
2. **쉬는 틈 전면 광고** (`h5: true`): 게임을 하는 동안에는 절대 나오지 않고, 아래 세 때에만 `GameAds.breakAt(kind)`가 부릅니다.
   - `death`: 쓰러져서 결과 화면으로 넘어갈 때
   - `next`: 모험 지도에서 다음 스테이지로 갈 때, 오늘의 판·이번 주 도전(10층 던전)에서 3층부터 다음 층으로 갈 때
   - `result`: 판을 끝까지 깨고 결과 화면으로 넘어갈 때

   페이지를 연 뒤 처음 `quietSec`초(기본 2분 30초)는 쉬고, 그 뒤에도 `gapSec`초(기본 3분)마다 한 번까지만 부릅니다. 실제 빈도는 Google이 다시 정합니다. 광고가 안 오면 그냥 진행합니다.
3. **보상형 부활** (`h5: true`): 쓰러지면 "광고 보고 부활"을 고를 수 있습니다. 끝까지 보면 체력 절반으로 그 전투를 이어 가고, 한 판에 한 번만 됩니다. "그만하기"를 누르면 평소처럼 결과 화면으로 갑니다. 광고가 꺼져 있으면 이 화면은 나오지 않아 게임 난이도는 그대로입니다.
4. **결과 화면 배너** (`slots.result`): 쓰러진 뒤와 판이 끝난 화면 맨 아래에 `GameAds.slot(el)`로 한 번만 불러 두고 다시 씁니다.

광고 중에는 게임 효과음을 멈춥니다.

**미리 보기:** 주소 끝에 `?adsdemo=1`을 붙이면 진짜 광고 대신 회색 상자로 모든 자리를 볼 수 있습니다(외부 요청 없음). 미리 보기에서는 같은 종류의 쉬는 틈 광고를 1분에 한 번만 보여 줍니다.

**다른 게임에 붙일 때:** `src/ads.js`를 그대로 넣고, 쓰러졌을 때 `GameAds.breakAt('death', '이름', 다음에_할_일)`, 스테이지 사이에 `GameAds.breakAt('next', …)`, 결과에서 `GameAds.breakAt('result', …)`를 부르세요. 게임 중이라는 걸 알려 주려면 `GameAds.setGuard(() => 싸우는_중)`을 넣으면 그때는 광고를 부르지 않고 바로 넘어갑니다.

## 해야 할 일 (순서대로)

가입, 사이트 등록, 신청은 계정 주인이 직접 해야 합니다.

1. **사이트가 열리는지 확인**: `https://minsoo10000.github.io/` 와 `https://minsoo10000.github.io/dice-dungeon/` 이 둘 다 떠야 합니다. 심사는 사이트에 실제 내용이 있어야 받을 수 있습니다.
2. **AdSense 가입**: 만 18세 이상, 본인 Google 계정. HTML을 직접 고칠 수 있는 사이트여야 합니다. [✓ Google 안내]
3. **사이트 추가**: AdSense > 사이트 > `minsoo10000.github.io` 입력.
4. **소유 확인**: AdSense가 주는 셋 중 하나를 고릅니다. [✓ Google 안내]
   - 메타 태그 `<meta name="google-adsense-account" content="ca-pub-...">` 를 `minsoo10000.github.io` 저장소의 `index.html` `<head>`에 넣기
   - 또는 그 저장소 맨 위에 `ads.txt` 파일 만들기. 내용은 한 줄:
     ```
     google.com, pub-0000000000000000, DIRECT, f08c47fec0942fa0
     ```
     (`pub-` 뒤 숫자를 본인 ID로. `ads.txt`는 도메인 맨 위 주소에 있어야 해서, 이 게임 저장소가 아니라 `minsoo10000.github.io` 저장소에 둬야 합니다.)
5. **유럽 동의 메시지**: AdSense > 개인정보 보호 및 메시지에서 유럽(EEA·영국·스위스)용 동의 메시지를 만들어 게시. 2024년 1월 16일부터 이 지역에 광고를 내려면 Google 인증 동의 관리 도구가 필요합니다. [✓ Google 안내]
6. **심사 기다리기**: 보통 며칠, 길면 2~4주. [✓ Google 안내]
7. **승인 뒤**: AdSense > 광고 > 광고 단위 기준 > 디스플레이 광고(반응형)를 만들고, 게시자 ID와 광고 단위 ID를 `window.DD_ADS`의 `client`, `slots.home`, `slots.result`에 넣습니다.
8. **H5 게임 광고 따로 신청**: 전면·보상형 광고는 별도 신청 상품이고, 승인된 AdSense 계정이 있어야 하며, 승인이 보장되지 않습니다. [✓ Google 안내] 승인되면 `h5: true, test: true`로 먼저 확인하고, 문제없으면 `test: false`.

## 확인한 것과 추정한 것

**Google 공식 안내에서 확인**
- 자격: 본인이 만든 독창적인 내용, HTML을 고칠 수 있어야 함, 만 18세 이상 — [support.google.com/adsense/answer/9724](https://support.google.com/adsense/answer/9724)
- 사이트 추가와 소유 확인 방법(AdSense 코드, ads.txt, 메타 태그), 심사 기간 — [support.google.com/adsense/answer/9130110](https://support.google.com/adsense/answer/9130110)
- `ads.txt`는 루트 도메인에 둬야 하고, 하위 도메인은 루트의 `ads.txt`에서 가리켜야 함 — [support.google.com/adsense/answer/9785052](https://support.google.com/adsense/answer/9785052)
- 게임 안 전면 광고는 광고 배치 API(adBreak)로만 — [support.google.com/adsense/answer/9959170](https://support.google.com/adsense/answer/9959170)
- H5 게임 광고는 별도 신청, 승인된 AdSense 계정 필요, 승인 보장 없음 — [developers.google.com/ad-placement/docs/signup](https://developers.google.com/ad-placement/docs/signup)
- 광고 태그와 adBreak 사용법 — [support.google.com/adsense/answer/9955214](https://support.google.com/adsense/answer/9955214), [developers.google.com/ad-placement/apis](https://developers.google.com/ad-placement/apis)
- EEA·영국 광고에는 Google 인증 동의 관리 도구 필요 — [support.google.com/adsense/answer/13866773](https://support.google.com/adsense/answer/13866773)

**추정 (공식 안내에 없음)**
- `github.io` 하위 주소를 AdSense가 받아 주는지는 Google 안내에 나오지 않습니다. `github.io`는 공개 접미사 목록에 있어 `minsoo10000.github.io`가 하나의 도메인처럼 취급될 가능성이 높지만, 거절될 수도 있습니다. 개인 도메인을 사서 연결하는 쪽이 더 확실합니다.
- AdSense 안의 "개인정보 보호 및 메시지" 도구가 5번의 인증 요건을 채우는 것으로 보이지만, 위 안내 페이지에는 그렇게 적혀 있지 않습니다.
- 게임 하나만 있는 사이트는 "내용이 적다"는 이유로 거절될 수 있습니다. 허브에 게임 설명, 하는 법 같은 글이 있으면 도움이 됩니다.
- 광고 코드는 `client`가 채워졌을 때 스크립트로 넣습니다. 심사 크롤러가 이 방식도 읽는 것으로 보이지만, 확인용으로는 4번의 메타 태그나 `ads.txt`를 쓰는 게 안전합니다.
