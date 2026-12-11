/*
 * 멍다방 첫 버전 실제 콘텐츠 45개 (4단계, PO 승인 배분)
 * 배움 9 · 독서 4 · 기록 1 · 미술 6 · 음악 6 · 신체 활동 6 · 일상 5 · 휴식 4 · 발견 4
 * 스키마: resources.json contentSchemaExample + 활동별 내용(detail)
 * 출처·라이선스·권리 확인 상태는 각 항목과 docs/콘텐츠_출처_라이선스_검증표.md 에 함께 기록
 * 이미지·음원 원본 메타데이터: data/media-sources.json
 */
(function () {
  // 음원 파일 준비 상태: assets/audio/ 에 실제 파일을 넣고 길이를 원본과 대조한 파일만 적는다.
  // 여기에 없는 음원 콘텐츠는 비활성(준비 중)으로 두고 추천·메뉴·이용 가능 수량에서 뺀다.
  var READY_FILES = {
    "assets/audio/music-joplin-maple-leaf-rag.mp3": 1,
    "assets/audio/music-debussy-clair-de-lune.mp3": 1,
    "assets/audio/music-chopin-waltz-op34-1.mp3": 1,
    "assets/audio/rest-rain.mp3": 1,
    "assets/audio/rest-stream.mp3": 1,
    "assets/audio/rest-forest-evening.mp3": 1,
    "assets/audio/music-mozart-symphony40-1.mp3": 1,
    "assets/audio/music-mozart-quartet15-2.mp3": 1,
    "assets/audio/music-joplin-entertainer-pianoroll.mp3": 1
  };
  function ready(file) { return READY_FILES[file] === 1; }
  var SELF = "멍다방 자체 작성";
  var SELF_LIC = "자체 제작 (외부 저작물 미사용)";
  function self(o) {
    o.mediaPath = o.mediaPath || null;
    o.source = o.source || SELF;
    o.license = o.license || SELF_LIC;
    o.rightsVerified = true;
    o.active = true;
    return o;
  }

  var MET = "메트로폴리탄 미술관 Open Access";
  var MET_LIC = "CC0 1.0 (퍼블릭 도메인, Met Open Access)";
  function art(id, objectID, title, original, artist, date, medium, about) {
    return {
      id: id, category: "미술", title: title, durationMinutes: 3,
      instructions: "그림을 천천히 들여다보세요. 눌러서 크게 볼 수 있어요.",
      mediaPath: "assets/art/met-" + objectID + ".webp",
      source: MET + " · https://www.metmuseum.org/art/collection/search/" + objectID,
      license: MET_LIC, rightsVerified: true, active: true,
      detail: { originalTitle: original, artist: artist, date: date, medium: medium, about: about,
        sourceUrl: "https://www.metmuseum.org/art/collection/search/" + objectID }
    };
  }

  function track(id, genre, title, credit, seconds, file, sourceUrl, license, note, extra) {
    return {
      id: id, category: "음악", title: title, durationMinutes: Math.ceil(seconds / 60),
      instructions: "듣고 싶은 장르를 고르고 재생을 눌러보세요. 고른 장르 안에서 무작위로 이어서 들려드려요.",
      mediaPath: file, source: "위키미디어 커먼즈 · " + sourceUrl, license: license,
      rightsVerified: true, active: ready(file),
      detail: Object.assign({ genre: genre, credit: credit, seconds: seconds, sourceUrl: sourceUrl, note: note || "" }, extra || {})
    };
  }

  function sound(id, title, minutes, file, seconds, credit, sourceUrl, license) {
    return {
      id: id, category: "휴식", title: title, durationMinutes: minutes,
      instructions: file ? "재생을 누르고 편한 자세로 들어보세요. 소리 크기는 아래에서 조절할 수 있어요."
        : "편한 자세로 앉아 눈을 감거나 먼 곳을 바라보세요.",
      mediaPath: file, source: file ? "위키미디어 커먼즈 · " + sourceUrl : SELF, license: license || SELF_LIC,
      rightsVerified: true, active: file ? ready(file) : true,
      detail: file ? { seconds: seconds, credit: credit, sourceUrl: sourceUrl, loop: true } : { silent: true }
    };
  }

  window.MDB_CONTENT = [
    // ---------- 배움 9 (영어·일본어·한국어 각 3) ----------
    self({ id: "learn-en-01", category: "배움", title: "영어 단어 5개: 쉼과 여유", durationMinutes: 3,
      instructions: "단어와 예문을 소리 내어 한 번씩 읽어보세요.",
      detail: { lang: "영어", items: [
        { term: "unwind", meaning: "긴장을 풀다", example: "I need a few minutes to unwind." },
        { term: "pause", meaning: "잠시 멈춤, 잠시 멈추다", example: "Let's take a short pause." },
        { term: "cozy", meaning: "아늑한", example: "This café feels so cozy." },
        { term: "savor", meaning: "음미하다", example: "Savor every sip of your tea." },
        { term: "breather", meaning: "잠깐의 휴식", example: "Let's take a breather." } ] } }),
    self({ id: "learn-en-02", category: "배움", title: "영어 표현 5개: 카페에서", durationMinutes: 3,
      instructions: "카페에서 바로 쓸 수 있는 표현이에요. 소리 내어 읽어보세요.",
      detail: { lang: "영어", items: [
        { term: "for here", meaning: "매장에서 먹고 갈게요", example: "One latte for here, please." },
        { term: "to go", meaning: "포장해 갈게요", example: "Can I get this to go?" },
        { term: "decaf", meaning: "카페인을 제거한 커피 또는 음료", example: "Do you have decaf?" },
        { term: "refill", meaning: "리필", example: "Can I get a refill?" },
        { term: "receipt", meaning: "영수증", example: "Could I have the receipt?" } ] } }),
    self({ id: "learn-en-03", category: "배움", title: "영어 단어 5개: 오늘의 기분", durationMinutes: 3,
      instructions: "지금 내 기분에 가까운 단어를 골라보세요.",
      detail: { lang: "영어", items: [
        { term: "cheerful", meaning: "쾌활한, 기분 좋은", example: "She sounds cheerful today." },
        { term: "drained", meaning: "녹초가 된", example: "I feel drained after work." },
        { term: "content", meaning: "만족한, 흡족한", example: "I'm content with a quiet evening." },
        { term: "overwhelmed", meaning: "벅찬, 감당하기 힘든", example: "I felt overwhelmed this morning." },
        { term: "relieved", meaning: "안도한", example: "I was relieved to hear the news." } ] } }),
    self({ id: "learn-ja-01", category: "배움", title: "일본어 여행 표현 5개: 인사", durationMinutes: 3,
      instructions: "여행에서 자주 쓰는 기본 표현이에요. 소리 내어 따라 해보세요.",
      detail: { lang: "일본어", items: [
        { term: "こんにちは", reading: "곤니치와", meaning: "안녕하세요 (낮 인사)" },
        { term: "ありがとうございます", reading: "아리가토오 고자이마스", meaning: "감사합니다" },
        { term: "すみません", reading: "스미마센", meaning: "실례합니다, 죄송합니다" },
        { term: "おねがいします", reading: "오네가이시마스", meaning: "부탁합니다" },
        { term: "だいじょうぶです", reading: "다이조오부데스", meaning: "괜찮아요" } ] } }),
    self({ id: "learn-ja-02", category: "배움", title: "일본어 여행 표현 5개: 식당에서", durationMinutes: 3,
      instructions: "식당에서 주문할 때 쓰는 표현이에요.",
      detail: { lang: "일본어", items: [
        { term: "メニューをください", reading: "메뉴오 쿠다사이", meaning: "메뉴판 주세요" },
        { term: "おすすめはなんですか", reading: "오스스메와 난데스카", meaning: "추천 메뉴는 뭐예요?" },
        { term: "これをください", reading: "코레오 쿠다사이", meaning: "이거 주세요" },
        { term: "おいしいです", reading: "오이시이데스", meaning: "맛있어요" },
        { term: "おかいけいおねがいします", reading: "오카이케이 오네가이시마스", meaning: "계산 부탁합니다" } ] } }),
    self({ id: "learn-ja-03", category: "배움", title: "일본어 여행 표현 5개: 길과 쇼핑", durationMinutes: 3,
      instructions: "길을 묻거나 물건을 살 때 쓰는 표현이에요.",
      detail: { lang: "일본어", items: [
        { term: "えきはどこですか", reading: "에키와 도코데스카", meaning: "역은 어디예요?" },
        { term: "トイレはどこですか", reading: "토이레와 도코데스카", meaning: "화장실은 어디예요?" },
        { term: "いくらですか", reading: "이쿠라데스카", meaning: "얼마예요?" },
        { term: "カードはつかえますか", reading: "카아도와 츠카에마스카", meaning: "카드 쓸 수 있어요?" },
        { term: "しゃしんをとってもいいですか", reading: "샤신오 톳테모 이이데스카", meaning: "사진 찍어도 될까요?" } ] } }),
    self({ id: "learn-ko-01", category: "배움", title: "헷갈리는 맞춤법 5개 (1)", durationMinutes: 3,
      instructions: "자주 틀리는 맞춤법이에요. 바른 표기를 확인해보세요.",
      detail: { lang: "한국어", items: [
        { term: "돼요 (O) / 되요 (X)", meaning: "'되어요'로 바꿔도 말이 되면 '돼요'가 맞아요.", example: "다 잘될 거예요. 걱정 안 해도 돼요." },
        { term: "왠지 (O) / 웬지 (X)", meaning: "'왠지'는 '왜인지'가 줄어든 말이에요. '웬일', '웬만하면'은 '웬'을 써요.", example: "왠지 기분 좋은 아침이에요." },
        { term: "안 / 않", meaning: "'안'은 '아니'의 준말로 동사나 형용사 앞에, '않'은 '아니하'의 준말로 '-지 않다' 꼴에 써요.", example: "안 먹어요. / 먹지 않아요." },
        { term: "며칠 (O) / 몇일 (X)", meaning: "날짜를 물을 때도 기간을 말할 때도 '며칠'만 맞아요.", example: "오늘이 며칠이에요?" },
        { term: "금세 (O) / 금새 (X)", meaning: "'금시에'가 줄어든 말이라 '금세'예요.", example: "차가 금세 식었어요." } ] } }),
    self({ id: "learn-ko-02", category: "배움", title: "헷갈리는 맞춤법 5개 (2)", durationMinutes: 3,
      instructions: "하나씩 소리 내어 읽으며 바른 표기를 익혀보세요.",
      detail: { lang: "한국어", items: [
        { term: "설렘 (O) / 설레임 (X)", meaning: "기본형이 '설레다'라서 명사는 '설렘'이에요.", example: "여행 전날의 설렘." },
        { term: "바라요 (O) / 바래요 (X)", meaning: "기본형이 '바라다'예요. '바래다'에는 색이 변하거나 사람을 배웅한다는 뜻 등이 있어요.", example: "좋은 하루 보내길 바라요." },
        { term: "오랜만에 (O) / 오랫만에 (X)", meaning: "'오래간만에'가 줄어든 말이에요.", example: "오랜만에 산책했어요." },
        { term: "어이없다 (O) / 어의없다 (X)", meaning: "'어이'가 맞는 표기예요.", example: "너무 어이없어서 웃음이 났어요." },
        { term: "역할 (O) / 역활 (X)", meaning: "'할(割)'을 써서 '역할'이에요.", example: "각자 역할을 나눴어요." } ] } }),
    self({ id: "learn-ko-03", category: "배움", title: "예쁜 우리말 5개", durationMinutes: 3,
      instructions: "알아두면 좋은 우리말이에요. 오늘 하나쯤 써보세요.",
      detail: { lang: "한국어", items: [
        { term: "윤슬", meaning: "햇빛이나 달빛에 비치어 반짝이는 잔물결", example: "강 위에 윤슬이 반짝였어요." },
        { term: "해거름", meaning: "해가 서쪽으로 넘어가는 일, 또는 그런 때", example: "해거름에 동네를 한 바퀴 걸었어요." },
        { term: "시나브로", meaning: "모르는 사이에 조금씩 조금씩", example: "시나브로 봄이 오고 있어요." },
        { term: "마중물", meaning: "펌프에서 물이 잘 나오지 않을 때 물을 끌어 올리려고 붓는 물", example: "작은 칭찬이 마중물이 되었어요." },
        { term: "너나들이", meaning: "서로 너니 나니 하고 부르며 터놓고 지내는 사이", example: "우리는 너나들이하는 사이예요." } ] } }),

    // ---------- 독서 4 ----------
    self({ id: "read-01", category: "독서", title: "책 한 모금, 3분", durationMinutes: 3,
      instructions: "가지고 있는 책을 펼쳐 한두 쪽만 천천히 읽어보세요.",
      detail: { tip: "마음에 드는 문장이 있으면 한 번 더 읽어보세요." } }),
    self({ id: "read-02", category: "독서", title: "내 책 5분 읽기", durationMinutes: 5,
      instructions: "읽다 만 책이 있다면 이어서, 없다면 아무 쪽이나 펼쳐 읽어보세요.",
      detail: { tip: "다 읽지 않아도 괜찮아요. 오늘은 여기까지만 읽어도 충분해요." } }),
    self({ id: "read-03", category: "독서", title: "내 책 10분 읽기", durationMinutes: 10,
      instructions: "알림을 잠시 꺼두고 책에만 머물러보세요.",
      detail: { tip: "읽은 쪽수보다 머문 시간이 더 중요해요." } }),
    self({ id: "read-04", category: "독서", title: "내 책 15분 읽기", durationMinutes: 15,
      instructions: "편한 자리에서 한 챕터를 천천히 읽어보세요.",
      detail: { tip: "눈이 피곤하면 잠깐 먼 곳을 바라봐도 좋아요." } }),

    // ---------- 기록 1 ----------
    self({ id: "note-01", category: "기록", title: "오늘의 나를 3줄로", durationMinutes: 5,
      instructions: "오늘 한 일, 감사한 일, 지금 마음을 적어보세요. 한 칸만 적어도 괜찮아요." }),

    // ---------- 미술 6 (Met Open Access, CC0) ----------
    art("art-01", 436535, "사이프러스가 있는 밀밭", "Wheat Field with Cypresses", "빈센트 반 고흐", "1889", "캔버스에 유채",
      "1889년 프랑스 남부 생레미에 머물던 시기에 그린 그림이에요. 바람에 일렁이는 밀밭과 하늘로 솟은 사이프러스를 굵은 붓질로 담았어요."),
    art("art-02", 45434, "가나가와 앞바다의 높은 파도 아래", "Under the Wave off Kanagawa (The Great Wave)", "가쓰시카 호쿠사이", "1830~32년경", "목판화",
      "연작 〈후가쿠 36경〉 중 한 점이에요. 크게 휘어지는 파도 너머로 작게 보이는 후지산을 찾아보세요."),
    art("art-03", 437881, "물주전자를 든 젊은 여인", "Young Woman with a Water Pitcher", "요하네스 페르메이르", "1662년경", "캔버스에 유채",
      "창으로 들어오는 부드러운 빛이 방 안을 채우는 고요한 순간을 그렸어요. 빛이 닿은 천과 금속의 질감을 살펴보세요."),
    art("art-04", 435809, "추수하는 사람들", "The Harvesters", "피터르 브뤼헐 (아버지)", "1565", "참나무 판에 유채",
      "한 해의 계절을 그린 연작 중 한 점이에요. 한여름 밀을 거두다 나무 그늘에서 쉬며 점심을 먹는 사람들을 찾아보세요."),
    art("art-05", 437853, "살루테 성당 현관에서 본 베네치아", "Venice, from the Porch of Madonna della Salute", "조지프 맬러드 윌리엄 터너", "1835년경", "캔버스에 유채",
      "베네치아 대운하의 풍경이에요. 물과 하늘이 맞닿은 밝은 빛과 떠 있는 배들을 천천히 따라가 보세요."),
    art("art-06", 436947, "뱃놀이", "Boating", "에두아르 마네", "1874", "캔버스에 유채",
      "1874년 여름에 그린, 강 위에서 배를 타는 두 사람의 모습이에요. 화면을 가득 채운 푸른 물빛을 느껴보세요."),

    // ---------- 음악 6 (위키미디어 커먼즈) ----------
    track("music-01", "클래식", "모차르트 〈교향곡 40번〉 1악장", "작곡 볼프강 아마데우스 모차르트 · 연주 Musopen Symphony", 359,
      "assets/audio/music-mozart-symphony40-1.mp3",
      "https://commons.wikimedia.org/wiki/File:Mozart_-_Symphony_No._40_in_G_minor,_K550_-_I._Molto_allegro_(Musopen_Symphony).flac",
      "퍼블릭 도메인 (녹음: Musopen이 권리를 포기해 공개, 작곡가 1791년 사망)"),
    track("music-02", "클래식", "모차르트 〈현악 사중주 15번〉 2악장", "작곡 볼프강 아마데우스 모차르트 · 연주 Musopen String Quartet", 315,
      "assets/audio/music-mozart-quartet15-2.mp3",
      "https://commons.wikimedia.org/wiki/File:Mozart_-_String_Quartet_No._15_in_D_minor,_K421_-_II._Andante_(Musopen_String_Quartet).flac",
      "퍼블릭 도메인 (녹음: Musopen이 권리를 포기해 공개, 작곡가 1791년 사망)"),
    track("music-03", "재즈·래그타임", "조플린 〈디 엔터테이너〉 (피아노 롤)", "작곡 스콧 조플린 · 자동 피아노 롤 연주", 157,
      "assets/audio/music-joplin-entertainer-pianoroll.mp3",
      "https://commons.wikimedia.org/wiki/File:Scott_Joplin_-_04_-_The_Entertainer_1902_piano_roll.mp3",
      "CC0 1.0 (연주) · 작곡 퍼블릭 도메인 (작곡가 1917년 사망)", "재즈의 뿌리가 된 래그타임 곡이에요. 자동 피아노(피아노 롤)로 연주한 녹음이에요."),
    track("music-04", "재즈·래그타임", "조플린 〈메이플 리프 래그〉 (1906년 녹음)", "작곡 스콧 조플린 · 연주 미 해병대 군악대 (1906년 녹음)", 115,
      "assets/audio/music-joplin-maple-leaf-rag.mp3",
      "https://commons.wikimedia.org/wiki/File:1906_-_Scott_Joplin%27s_Maple_Leaf_Rag_(1899)_played_by_the_United_States_Marine_Band.ogg",
      "퍼블릭 도메인 (1906년 녹음으로 보호기간 만료, 작곡가 1917년 사망)", "재즈의 뿌리가 된 래그타임 곡이에요. 오래된 녹음이라 잡음이 있어요."),
    track("music-05", "연주곡", "드뷔시 〈달빛〉", "작곡 클로드 드뷔시 · 피아노 Laurens Goedhart", 304,
      "assets/audio/music-debussy-clair-de-lune.mp3",
      "https://commons.wikimedia.org/wiki/File:Clair_de_lune_(Claude_Debussy)_Suite_bergamasque.ogg",
      "녹음 CC BY 3.0 · 작곡 퍼블릭 도메인 (작곡가 1918년 사망)",
      "원본 OGG 파일을 MP3로 변환해 사용했어요.",
      { licenseUrl: "https://creativecommons.org/licenses/by/3.0/deed.ko",
        originUrl: "https://soundcloud.com/laurensgoedhart/claude-debussys-clair-de-lune" }),
    track("music-06", "연주곡", "쇼팽 〈왈츠 A♭장조 작품 34-1〉", "작곡 프레데리크 쇼팽 · 피아노 그레그 니엠추크", 341,
      "assets/audio/music-chopin-waltz-op34-1.mp3",
      "https://commons.wikimedia.org/wiki/File:F._Chopin_-_Waltz_A_flat_major_Op.34_no._1_-_Greg_Niemczuk_rehearsal.ogg",
      "CC0 1.0 (연주자 기증, 작곡가 1849년 사망)", "리허설 녹음이에요."),

    // ---------- 신체 활동 6 ----------
    self({ id: "body-01", category: "신체 활동", title: "목 천천히 풀기", durationMinutes: 3,
      instructions: "의자에 바르게 앉아 천천히 따라 해보세요. 아프면 바로 멈춰요.",
      detail: { steps: ["어깨 힘을 빼고 숨을 한 번 길게 내쉬어요.", "고개를 오른쪽으로 천천히 기울여 10초 머물러요.", "반대쪽도 10초 머물러요.", "턱을 가볍게 당겨 고개를 앞으로 숙이고 10초 머물러요.", "처음 자세로 돌아와 숨을 고르세요."] } }),
    self({ id: "body-02", category: "신체 활동", title: "어깨 돌리기", durationMinutes: 3,
      instructions: "굳은 어깨를 부드럽게 풀어봐요. 아프면 바로 멈춰요.",
      detail: { steps: ["양어깨를 귀 쪽으로 끌어올렸다가 툭 내려요. 3번 반복해요.", "어깨를 뒤로 크게 5번 돌려요.", "앞으로 크게 5번 돌려요.", "양손을 깍지 껴 앞으로 쭉 밀며 등을 둥글게 10초 펴요."] } }),
    self({ id: "body-03", category: "신체 활동", title: "손목과 손가락 풀기", durationMinutes: 3,
      instructions: "키보드와 휴대폰으로 지친 손을 쉬게 해요. 아프면 바로 멈춰요.",
      detail: { steps: ["손을 가볍게 털어요.", "주먹을 쥐었다가 손가락을 활짝 펴요. 5번 반복해요.", "손목을 안쪽으로 5번, 바깥쪽으로 5번 천천히 돌려요.", "한쪽 팔을 앞으로 뻗고 다른 손으로 손가락을 몸 쪽으로 살짝 당겨 10초 머물러요. 반대쪽도 해요."] } }),
    self({ id: "body-04", category: "신체 활동", title: "눈 쉬기", durationMinutes: 3,
      instructions: "화면에서 잠시 눈을 떼봐요.",
      detail: { steps: ["화면에서 눈을 떼고 6미터(약 20피트)쯤 먼 곳을 20초 바라봐요.", "눈을 천천히 10번 깜박여요.", "눈을 감고 손바닥으로 살며시 덮은 채 숨을 세 번 쉬어요.", "눈을 뜨고 먼 곳을 한 번 더 바라봐요."],
        note: "화면을 볼 때 20분마다 20초씩 먼 곳을 보는 '20-20-20' 습관도 도움이 돼요." } }),
    self({ id: "body-05", category: "신체 활동", title: "전신 기지개", durationMinutes: 5,
      instructions: "자리에서 일어나 온몸을 깨워봐요. 아프면 바로 멈춰요.",
      detail: { steps: ["두 발을 골반 너비로 벌리고 서요.", "양팔을 머리 위로 쭉 뻗고 발뒤꿈치를 들며 10초 늘려요.", "팔을 올린 채 몸을 오른쪽, 왼쪽으로 천천히 기울여요.", "무릎을 살짝 굽히고 상체를 앞으로 편하게 숙여 10초 머물러요.", "천천히 일어나 숨을 크게 세 번 쉬어요."] } }),
    self({ id: "body-06", category: "신체 활동", title: "주변 가볍게 걷기", durationMinutes: 10,
      instructions: "건물 안이나 가까운 곳을 가볍게 걸어보세요. 안전한 곳에서만 걸어요.",
      detail: { steps: ["휴대폰은 주머니에 넣고 고개를 들어요.", "평소보다 조금 천천히 걸어요.", "보이는 것 세 가지, 들리는 것 두 가지를 찾아보세요.", "돌아와서 물 한 모금 마셔요."] } }),

    // ---------- 일상 5 ----------
    self({ id: "daily-01", category: "일상", title: "따뜻한 물 한 잔", durationMinutes: 3,
      instructions: "따뜻한 물을 한 잔 따라 천천히 마셔보세요.",
      detail: { tip: "컵을 두 손으로 감싸 온기를 느껴보세요.", skippable: true } }),
    self({ id: "daily-02", category: "일상", title: "커피 한 잔 천천히", durationMinutes: 5,
      instructions: "커피나 차를 한 잔 준비해 향부터 맡아보세요.",
      detail: { tip: "첫 모금은 일부러 천천히 음미해보세요.", skippable: true } }),
    self({ id: "daily-03", category: "일상", title: "창밖 바라보기", durationMinutes: 3,
      instructions: "가까운 창가에서 밖을 바라보세요.",
      detail: { tip: "하늘 색, 구름 모양, 지나가는 사람을 그냥 바라만 봐요.", skippable: true } }),
    self({ id: "daily-04", category: "일상", title: "좋아하는 향 맡기", durationMinutes: 3,
      instructions: "향수, 핸드크림, 차, 비누처럼 가까이 있는 좋아하는 향을 맡아보세요.",
      detail: { tip: "눈을 감고 숨을 천천히 들이쉬어 보세요.", skippable: true } }),
    self({ id: "daily-05", category: "일상", title: "반려동물이나 식물과 인사하기", durationMinutes: 5,
      instructions: "곁에 있는 반려동물을 쓰다듬거나, 식물의 잎을 살펴보세요.",
      detail: { tip: "식물이라면 흙이 말랐는지도 한번 확인해보세요.", skippable: true } }),

    // ---------- 휴식 4 (자연음은 위키미디어 커먼즈 CC0) ----------
    sound("rest-01", "빗소리 듣기", 5, "assets/audio/rest-rain.mp3", 110, "녹음 kvgarlic (CC0)",
      "https://commons.wikimedia.org/wiki/File:Light_Rain_Distant_Thunder_July_5th_2016.wav", "CC0 1.0"),
    sound("rest-02", "시냇물 소리 듣기", 10, "assets/audio/rest-stream.mp3", 69, "녹음 jackthemurray (CC0)",
      "https://commons.wikimedia.org/wiki/File:433589_jackthemurray_stream-river-water-up-close.wav", "CC0 1.0"),
    sound("rest-03", "저녁 숲 소리 듣기", 15, "assets/audio/rest-forest-evening.mp3", 192, "녹음 Evillan (CC0)",
      "https://commons.wikimedia.org/wiki/File:Waidachswald_Oberschefflenz_Abend_20250616_2005.ogg", "CC0 1.0"),
    sound("rest-04", "조용히 멍하기", 3, null),

    // ---------- 발견 4 ----------
    self({ id: "find-01", category: "발견", title: "3년 전 오늘의 사진 찾아보기", durationMinutes: 3,
      instructions: "기기의 사진첩에서 3년 전 오늘 무렵의 사진을 찾아보세요. 사진은 멍다방에 올리지 않아요.",
      detail: { prompt: "그때 나는 무엇을 하고 있었나요?" } }),
    self({ id: "find-02", category: "발견", title: "좋아하는 색 3개 찾기", durationMinutes: 3,
      instructions: "지금 있는 곳에서 마음에 드는 색 세 가지를 찾아보세요.",
      detail: { prompt: "찾은 색과 그 색을 가진 물건을 적어봐도 좋아요." } }),
    self({ id: "find-03", category: "발견", title: "가볍게 낙서하기", durationMinutes: 3,
      instructions: "종이와 펜을 꺼내 아무 생각 없이 선과 모양을 그려보세요.",
      detail: { prompt: "다 그린 낙서가 무엇처럼 보이나요?" } }),
    self({ id: "find-04", category: "발견", title: "낯선 도시 상상 여행", durationMinutes: 5,
      instructions: "가보지 않은 도시 하나를 떠올리고, 그곳에서 보내는 하루를 상상해보세요.",
      detail: { prompt: "아침에 무엇을 먹고, 어디를 걷고 싶나요?" } })
  ];
})();
