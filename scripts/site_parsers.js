
// 부모 클래스
class SiteParser {

  // 구현체에서 구현 해야 하는 메서드
  /**
   * 글 본문 파싱해서 base64 이미지 url을 blob url로 바꿔주는 메서드
   */
  parseMainContent() {}

  /**
   * 댓글 파싱해서 base64 이미지 url을 blob url로 바꿔주는 메서드
   */
  parseComments() {}

  /**
   * 광고 차단하는 메서드
   */
  blockAds() {}

  /**
   * 본문을 최대한 넓히는 메서드
   */
  expandArticle() {}
}


// 아카라이브
class ArcaLiveParser extends SiteParser {
  parseMainContent() {
    document.querySelectorAll(".article-content > :where(p, div, table, summary > p)")
      .forEach((element) => replaceBase64Urls(element));
  }

  parseComments() {
    document.querySelectorAll("div.list-area > div.comment-wrapper")
      .forEach((element) => this._parseArcaComment(element));
  }

  // 아카라이브 전용 내부 댓글 재귀 함수
  _parseArcaComment(commentElement) {
    const comment = commentElement
      .querySelector("div.comment-item > div.content > div.message")
      .querySelector("div.text, div.emoticon-wrapper, div.combo_emoticon-wrapper");

    // 글자가 있다면 text
    // 아카콘이 있다면 emoticon-wrapper
    // 콤보 아카콘이면 combo_emoticon-wrapper
    if (comment.classList[0] === "text") {
      replaceBase64Urls(comment);
    }

    // 만약 대댓글이 있다면 한번 더 파싱
    commentElement.querySelectorAll("& > div.comment-wrapper")
      .forEach((element) => this._parseArcaComment(element));
  }

  blockAds() {
    document.querySelectorAll("div.ad")
    .forEach((ad) => {
      this._createObserver()
      .observe(ad, {
        childList: true, // 자식 요소 변경을 감지
        subtree: false,  // 자식의 자식까지는 감지하지 않음
      });
    });
  }

  _createObserver() {
    // MutationObserver 클래스는 DOM 변화를 감지하는거란다 와 세상에
    return new MutationObserver((mutationsList, obs) => {
      // 관찰 해제
      obs.disconnect();

      mutationsList.forEach((mutation) => {
        // 이벤트 내용이 자식이 만들어진게 아니라면 조기리턴
        if (mutation.type !== "childList") {
          return;
        }

        // 자식요소가 변경이 있고
        // 그 자식이 span 태그 라면
        const targetElement = mutation.target;
        if (targetElement.querySelector(":scope > span")) {
          this._appendBlockElement(targetElement);
        }
      });
    });
  }

  // 아무런 이벤트도 없는 부모보다 살짝 큰 배경화면 div 만들어서 추가
  _appendBlockElement(adElement) {
    const div = document.createElement("div");
    div.setAttribute("class", "simya-block");
    adElement.prepend(div);
    div.title = "심야 프로그램에 의한 가림";

    // 높이가 더 크다 -> 위아래로 길쭉하다
    if (div.offsetWidth < div.offsetHeight) {
      div.classList.add("simya-block-vertical");  
    }
  }

  expandArticle() {
    const mainContent = document.querySelector(".board-article:has(.article-view)");

    // 게시글이면       자식클래스는    article-view 
    // 게시글이 아니면  자식클래스는    board-article-list 
    // 없으면(게시글이 아니면) 조기리턴
    if (!mainContent) {
      return;
    }

    // 버튼 만들기
    const extendButton = this._createExtendButton();
    mainContent.querySelector(".article-link").prepend(extendButton);

    // 조작할 요소들 가져오기
    // 그냥 html 태그 -> width-... 제거용
    const root = document.querySelector("html");
    const widthClassName = Array.from(root.classList).find(cls => cls.startsWith("width-"));
    const leftSideBar = document.querySelector("div.sidebar.left-ad-area");
    const rightSideBar = document.querySelector("aside.sidebar.right-sidebar");

    extendButton.addEventListener("click", () => {
      const isExtended = extendButton.getAttribute("data-extended") === "true";
      extendButton.setAttribute("data-extended", !isExtended);
      extendButton.innerHTML = isExtended
      ? `<span class="ion-arrow-expand icon"></span> 펼치기`
      : `<span class="ion-arrow-shrink icon"></span> 줄이기`;


      // 요소들 조작하기
      // 최대너비 제거하고 없앨거 없애기
      if (isExtended) {
        if (widthClassName) root.classList.add(widthClassName);
        mainContent.classList.remove("simya-extend-main-content");
        leftSideBar.classList.remove("simya-display-none");
        rightSideBar.classList.remove("simya-display-none");
      } else {
        if (widthClassName) root.classList.remove(widthClassName);
        mainContent.classList.add("simya-extend-main-content");
        leftSideBar.classList.add("simya-display-none");
        rightSideBar.classList.add("simya-display-none");
      }
    });
  }

  _createExtendButton() {
    const button = document.createElement("button");
    button.innerHTML = `<span class="ion-arrow-expand icon"></span> 펼치기`;
    button.title = "심야 확장 펼치기";
    button.setAttribute("data-extended", "false");
    button.classList.add("simya-extend-button", "btn", "btn-sm", "btn-arca", "btn-arca-article-write");
    return button;
  }
}


// 코네
class KoneParser extends SiteParser {
  constructor() {
    super();
    // 최초 실행 시 Observer가 오작동하는 것을 막기 위한 변수
    this.isFirstLoad = true;
    this.titleObserver = null;
    this._initTitleObserver();
  }

  _initTitleObserver() {
    const titleElement = document.querySelector("title")
    if (!titleElement) {
      return;
    }

    // MutationObserver 생성
    this.titleObserver = new MutationObserver((mutations) => {
      console.log("옵저버 시작")

      // 최초 1회는 무시함
      if (this.isFirstLoad) {
        this.isFirstLoad = false;
        return;
      }

      // [중요] 무한 루프 방지를 위해 잠시 감시를 중단
      this.titleObserver.disconnect();

      // 페이지 내용이 로드될 시간을 아주 잠깐(0.3초) 준 뒤 파싱 재가동
      setTimeout(() => {
        // 기존 실행부에 정의된 startParsing() 함수를 호출하거나
        // 파서 내부의 메서드들을 직접 다시 호출합니다.
        if (typeof startParsing === "function") {
          startParsing(); 
        }
        // 파싱이 끝난 후, 새로운 페이지의 제목을 다시 감시하기 위해 재가동
        this._reConnectObserver(titleElement);
      }, 300);
    });

    // <title> 태그 내부의 텍스트(자식 노드) 변화를 감시
    this.titleObserver.observe(titleElement, { childList: true });
  }

  // 감시 재연결 헬퍼 함수
  _reConnectObserver(titleElement) {
    if (this.titleObserver) {
      this.titleObserver.observe(titleElement, { childList: true });
    }
  }

  parseMainContent() {
    console.log("시작")
    document.querySelectorAll("#post-article .ProseMirror > :where(p, div, table, summary)")
    .forEach((element) => replaceBase64Urls(element));
    console.log("끝")
  }
  parseComments() {}
  blockAds() {}
  expandArticle() {}
}


function createParser(url) {
  if (url.includes("arca.live")) {
    return new ArcaLiveParser();
  }

  else if (url.includes("kone.gg")) {
    return new KoneParser();
  }

  return null; // 지원하지 않는 사이트
}


// 실행부

// 현재 활성화된 파서 객체를 저장하는 변수
let parser = null;
const storageKeys = [
  "use_parse_main_content", 
  "use_parse_comments", 
  "use_ad_block", 
  "use_article_expander"
];
function startParsing() {
  chrome.storage.local.get(storageKeys, (result) => {
    const currentUrl = window.location.href;
    if (parser == null) {
      console.log("지원하지 않는 사이트");
      return;
    }

    if(result.use_parse_main_content ?? true) {
      // 메인 글 파싱
      parser.parseMainContent();
    }

    if(result.use_parse_comments ?? false) {
      // 댓글 파싱
      parser.parseComments();
    }

    if(result.use_ad_block ?? false) {
      // 광고 차단
      parser.blockAds();
    }

    if(result.use_article_expander ?? false) {
      // 본문 넓히기
      parser.expandArticle();
    }
  });
}


parser = createParser(window.location.href);
startParsing();
