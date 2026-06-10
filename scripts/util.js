

/**
 * 글이 있는 태그요소 중 base64 로 변환 된 주소 찾아서 디코딩
 * @param {Element} element 
 * @returns 
 */
function replaceBase64Urls(element) {
  // 변환요소 없다면 조기리턴
  // textContent 안쓰고 innerHTML 쓰는 이유: 띄어쓰기 등 모두 사라져서
  const htmlContent = element.innerHTML;
  const regExpMatchText = matchUrlToBase64(htmlContent);
  if (regExpMatchText === null) {
    return;
  }

  // 있다면 변환시키고 a 태크로 감쌈 => 바꾸기
  // 그와중에 오류나면 그냥 패스하기
  const url = base64ToString(regExpMatchText)
  if (url === null) {
    return;
  }

  const updatedContent = htmlContent.replace(regExpMatchText, aTag(url, regExpMatchText));
  element.innerHTML = updatedContent;
}


function aTag(link, base64) {
  // const a = document.createElement("a");
  // a.setAttribute("href", link);
  // a.setAttribute("target", "_blank");
  // a.textContent = link;
  // return a;
  return `<a href="${link}" title="${base64} (심야 프로그램에 의한 변환)" target="_blank">${link}</a>`;
}



/**
 * base64로 이루어진 url주소가 있다면 반환
 * 
 * 없으면 null 반환
 * 
 * @param {string} str 
 * @returns 
 */
function matchUrlToBase64(str) { // ["결과"] or null
  return str.match(/aHR0[0-9A-Za-z_+/]+={0,2}/g);
}


/**
 * base64 를 문자열로 변환
 * 
 * 오류시 null 반환
 * 
 * @param {string} base64 str 타입 base64
 * @returns 
 */
function base64ToString(base64) {
  function base64ToBytes(base64) {
    const binString = atob(base64);
    return Uint8Array.from(binString, (m) => m.codePointAt(0));
  }

  try {
    const decodedString = new TextDecoder().decode(base64ToBytes(decodeURIComponent(base64)))
    return decodedString;
  } catch (error) {
    return null;
  }
}


// 예전 버젼
// utf-8 로 하는게 아닌거 같음
// 그래서 주소는 괜찮은데 나머지는 오류 남
// function base64ToString(base64) {
//   try {
//     return atob(base64);
//   } catch (error) {
//     return null;
//   }
// }