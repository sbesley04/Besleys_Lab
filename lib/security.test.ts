import { renderMarkdown } from "./markdown.ts";
import { isSafeExternalUrl, isSafeImageSource } from "./images.ts";
import { safeCallbackPath } from "./navigation.ts";
import { isValidEmail, passwordProblem } from "./validation.ts";

let failures = 0;
function ok(condition: boolean, name: string) {
  if (!condition) {
    failures += 1;
    console.log("FAIL:", name);
  }
}

const rawHtml = renderMarkdown('<script>alert(1)</script>\n\n<img src=x onerror="alert(1)">');
ok(!rawHtml.includes("script") && !rawHtml.includes("onerror"), "markdown strips raw executable HTML");

const unsafeLink = renderMarkdown("[bad](javascript:alert(1))");
ok(!unsafeLink.includes("javascript:") && !unsafeLink.includes("href="), "markdown rejects javascript links");

const safeLink = renderMarkdown("[good](https://example.com/notes)");
ok(safeLink.includes('href="https://example.com/notes"'), "markdown keeps secure links");
ok(safeLink.includes('rel="noopener noreferrer"'), "external markdown links are isolated");

const photo = renderMarkdown("![Dusk](/photos/farm-dusk%202.jpg)");
ok(photo.includes('src="/photos/farm-dusk%202.jpg"'), "the original photo is still the fallback");
ok(photo.includes("/_next/image?url=%2Fphotos%2Ffarm-dusk%25202.jpg&amp;w=640&amp;q=75 640w"), "the site's own photos are offered in smaller sizes");
for (const other of ["https://cdn.example/a.jpg", "/photos/a.jpg?x=1", "/drawing.svg", "/loop.gif", "/photos/%ZZ.jpg"]) {
  ok(!renderMarkdown(`![x](${other})`).includes("srcset"), `no resized copies of ${other}`);
}
const quoted = renderMarkdown('![x](</photos/a" onload="alert(1).jpg>)');
ok(!/ onload="/.test(quoted), "a quote in an image address can't open an attribute");

const block = renderMarkdown("```js\nlet a = '<b>';\n```\n\n| a | b |\n|---|---|\n| 1 | 2 |");
ok(block.startsWith('<pre tabindex="0"><code class="language-js">') && block.includes("&lt;b&gt;"), "code can be scrolled from the keyboard, and stays escaped");
ok(/<div class="prose-table"[^>]*tabindex="0"><table>/.test(block), "so can a table");

ok(safeCallbackPath("/games?mode=1#board") === "/games?mode=1#board", "same-site callback is preserved");
for (const target of [
  "https://evil.test",
  "//evil.test",
  "/\\evil.test",
  "/%5c%5cevil.test",
  // These only turn into //evil.test once the dots are resolved.
  "/.//evil.test/phish",
  "/x/..//evil.test",
  "/%2e//evil.test",
]) {
  ok(safeCallbackPath(target) === "/", `callback rejects ${target}`);
}

ok(isSafeImageSource("/photos/farm.jpg"), "local image path is allowed");
ok(isSafeImageSource("https://cdn.example/image.jpg"), "secure external image is allowed");
ok(!isSafeImageSource("//evil.test/image.jpg"), "protocol-relative image is rejected");
ok(!isSafeImageSource("javascript:alert(1)"), "script image URL is rejected");
ok(isSafeExternalUrl("https://github.com/example"), "secure project URL is allowed");
ok(!isSafeExternalUrl("javascript:alert(1)"), "script project URL is rejected");

ok(!isValidEmail(`${"a".repeat(250)}@x.test`), "oversized email is rejected");
ok(passwordProblem("x".repeat(73)) !== null, "password beyond bcrypt's byte limit is rejected");
ok(passwordProblem("correct horse battery staple") === null, "ordinary strong password is accepted");

console.log(failures === 0 ? "\nALL SECURITY REGRESSION TESTS PASSED" : `\n${failures} failed`);
process.exit(failures ? 1 : 0);
