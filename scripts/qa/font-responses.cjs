'use strict';
// Cosmetic-only fixture: avoids Google Fonts network access in identity QA.
// No business/auth response is mocked. Typography is not validated by this run.
module.exports = new Proxy({}, {get:(_,url)=>typeof url==='string'&&url.startsWith('https://fonts.googleapis.com/')
  ? "@font-face { font-family: 'QA local fallback'; src: local('Arial'); font-style: normal; font-weight: 100 900; }" : undefined});
