import { access, readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const root = path.join(projectRoot, "dist");
const expectedApps = [
  "tttt", "triple-take", "otolume", "shortcuts-browser",
  "tax-calculator", "flickless-keyboard", "tsugidopa", "playwoods",
];
const hiddenApps = ["sake-rhythm"];
const localApps = [...expectedApps.filter((slug) => slug !== "tttt"), ...hiddenApps];
const publicPages = [
  "index.html",
  "apps/triple-take/index.html",
  "apps/triple-take/privacy.html",
  "apps/otolume/index.html",
  "apps/otolume/privacy.html",
  "apps/shortcuts-browser/index.html",
  "apps/shortcuts-browser/privacy.html",
  "apps/tax-calculator/index.html",
  "apps/tax-calculator/privacy.html",
  "apps/flickless-keyboard/index.html",
  "apps/flickless-keyboard/privacy.html",
  "apps/tsugidopa/index.html",
  "apps/tsugidopa/privacy.html",
  "apps/playwoods/index.html",
  "apps/playwoods/privacy.html",
];
const privacyPages = [
  "apps/playwoods/privacy.html",
  "apps/tsugidopa/privacy.html",
  "apps/flickless-keyboard/privacy.html",
  "apps/triple-take/privacy.html",
  "apps/otolume/privacy.html",
  "apps/shortcuts-browser/privacy.html",
  "apps/tax-calculator/privacy.html",
];
const allPages = [
  ...publicPages,
  "apps/sake-rhythm/index.html",
  "apps/sake-rhythm/privacy.html",
  "apps/playwoods/index.html",
  "apps/playwoods/privacy.html",
  "404.html",
];
const footerPages = [
  ...publicPages,
  "404.html",
];
const shareImagePath = "assets/images/orbit/share.jpg";
const staticFiles = [
  "ads.txt",
  "app-ads.txt",
  "favicon.svg",
  "google72183cdf8f2714c0.html",
  "robots.txt",
  "sitemap.xml",
  shareImagePath,
  ...expectedApps.map((slug) => `assets/images/orbit/icons/${slug}.webp`),
  "assets/images/orbit/icons/sake-rhythm.webp",
  "assets/images/orbit/icons/playwoods.webp",
  ...localApps.map((slug) => `assets/images/orbit/icons/${slug}-256.webp`),
  ...["wordmark", "look", "walk-0", "walk-1", "walk-2", "walk-3"].map(
    (sprite) => `assets/images/orbit/${sprite}.png`,
  ),
  "assets/images/apps/otolume.png",
  "assets/images/apps/tttt.svg",
  "assets/images/apps/shortcuts-browser.jpg",
  "assets/images/apps/tax-calculator.jpg",
  "assets/images/apps/sake-rhythm.jpg",
  "assets/images/apps/triple-take.png",
  "assets/images/apps/flickless-keyboard.png",
  "assets/images/apps/tsugidopa.png",
  "assets/images/apps/playwoods.png",
];

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function fileExists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function read(relativePath) {
  return readFile(path.join(root, relativePath), "utf8");
}

function attributes(tag) {
  return Object.fromEntries(
    Array.from(tag.matchAll(/\s([\w:-]+)="([^"]*)"/g), ([, name, value]) => [name, value]),
  );
}

async function listFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = await Promise.all(
    entries.map((entry) => {
      const filePath = path.join(directory, entry.name);
      return entry.isDirectory() ? listFiles(filePath) : [filePath];
    }),
  );
  return files.flat();
}

for (const relativePath of [...allPages, ...staticFiles]) {
  assert(
    await fileExists(path.join(root, relativePath)),
    relativePath + ": missing from Astro build output",
  );
}

for (const relativePath of publicPages) {
  const html = await read(relativePath);
  assert(/<main(?:\s[^>]*)?>/.test(html), `${relativePath}: missing <main>`);
  assert(html.includes('rel="canonical"'), `${relativePath}: missing canonical URL`);
  assert(html.includes('property="og:title"'), `${relativePath}: missing Open Graph title`);
  assert(html.includes('rel="icon"'), `${relativePath}: missing favicon`);
}

for (const relativePath of allPages) {
  const html = await read(relativePath);
  assert(html.includes('property="og:site_name" content="bits by me"'), `${relativePath}: missing site identity`);
  assert(html.includes('<html lang="en">'), `${relativePath}: page language must be English`);
  assert(!/[ぁ-んァ-ヶ一-龯]/u.test(html), `${relativePath}: non-English Japanese text found`);
  assert(!html.includes('href="#"'), `${relativePath}: placeholder href found`);

  for (const match of html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)) {
    const href = match[1];
    if (/^(?:https?:|mailto:|tel:|#)/.test(href)) continue;

    const cleanHref = href.split(/[?#]/, 1)[0];
    let target = cleanHref.startsWith("/")
      ? path.join(root, cleanHref.slice(1))
      : path.resolve(path.dirname(path.join(root, relativePath)), cleanHref);
    if (cleanHref.endsWith("/")) target = path.join(target, "index.html");

    assert(await fileExists(target), `${relativePath}: broken internal link ${href}`);
  }
}

for (const relativePath of footerPages) {
  const html = await read(relativePath);
  const footer = html.match(/<footer\b[\s\S]*?<\/footer>/)?.[0];
  assert(footer, `${relativePath}: missing footer`);
  assert(!footer.includes("<a"), `${relativePath}: footer contact link must be removed`);
}

for (const relativePath of privacyPages) {
  const html = await read(relativePath);
  assert(html.includes("mailto:Keisuke.Karijuku@gmail.com"), `${relativePath}: privacy contact email is missing`);
}

const home = await read("index.html");
const head = home.match(/<head\b[^>]*>([\s\S]*?)<\/head>/)?.[1] ?? "";
const metadata = new Map();
for (const [tag] of head.matchAll(/<meta\b[^>]*>/g)) {
  const { name, property, content } = attributes(tag);
  if (name || property) metadata.set(name || property, content);
}
for (const key of ["og:title", "og:site_name", "twitter:title"]) {
  assert(metadata.get(key) === "bits by me", "index.html: incorrect " + key);
}
const shareImageUrl = new URL(shareImagePath + "?v=bits-by-me", "https://ifapmzadu6.github.io/").href;
for (const [key, expected] of Object.entries({
  "og:image": shareImageUrl,
  "og:image:type": "image/jpeg",
  "og:image:width": "1200",
  "og:image:height": "630",
  "twitter:card": "summary_large_image",
  "twitter:image": shareImageUrl,
})) {
  assert(metadata.get(key) === expected, "index.html: incorrect " + key);
}
const imageAlt = metadata.get("og:image:alt");
assert(
  imageAlt?.trim() && imageAlt === metadata.get("twitter:image:alt"),
  "index.html: missing or inconsistent social image description",
);

assert(home.includes('href="/apps/triple-take/"') && home.includes("Triple Take"), "index.html: Triple Take introduction is missing");
assert(!/sake-rhythm|SakeRhythm/.test(home), "index.html: hidden SakeRhythm entry is still public");
assert(home.includes('href="/apps/playwoods/"'), "index.html: Playwoods introduction is missing");
const appLinks = Array.from(home.matchAll(/<a\b[^>]*>/g), ([tag]) => attributes(tag))
  .filter((link) => link["data-stop"]);
assert(appLinks.length === expectedApps.length, "index.html: expected eight public app links");
assert(appLinks[0]["data-stop"] === "tttt", "index.html: tttt.. must be the first app");
for (const slug of expectedApps) {
  const href = slug === "tttt" ? "https://tootiredtotype.com/en/" : "/apps/" + slug + "/";
  assert(
    appLinks.some((link) => link["data-stop"] === slug && link.href === href),
    "index.html: missing catalogue link for " + slug,
  );
}

const shortcutsIndex = await read("apps/shortcuts-browser/index.html");
const tripleTakeIndex = await read("apps/triple-take/index.html");
assert(tripleTakeIndex.includes('href="https://apps.apple.com/app/id6816802473"'), "Triple Take App Store link is missing");
assert(!tripleTakeIndex.includes("App Store release planned"), "Triple Take must not show a planned release after launch");
assert(tripleTakeIndex.includes('content="index,follow"'), "Triple Take introduction must be publicly indexed");
const flicklessIndex = await read("apps/flickless-keyboard/index.html");
assert(home.includes('href="/apps/flickless-keyboard/"'), "index.html: Flickless Keyboard introduction is missing");
assert(flicklessIndex.includes('href="https://apps.apple.com/app/id6826770157"'), "Flickless Keyboard App Store link is missing");
assert(!flicklessIndex.includes("App Store release planned"), "Flickless Keyboard must not show a planned release after launch");
assert(flicklessIndex.includes('content="index,follow"'), "Flickless Keyboard introduction must be publicly indexed");
assert(flicklessIndex.includes("Allow Full Access"), "Flickless Keyboard setup steps are missing");
const flicklessPrivacy = await read("apps/flickless-keyboard/privacy.html");
assert(flicklessPrivacy.includes("November 5, 2026"), "Flickless Keyboard policy revision date is missing");
assert(flicklessPrivacy.includes("skin tone"), "Flickless Keyboard skin tone storage disclosure is missing");
assert(flicklessPrivacy.includes("Typing statistics"), "Flickless Keyboard typing statistics disclosure is missing");
const tripleTakePrivacy = await read("apps/triple-take/privacy.html");
assert(tripleTakePrivacy.includes("October 1, 2026"), "Triple Take policy revision date is missing");
assert(tripleTakePrivacy.includes("does not upload your photos"), "Triple Take local-processing disclosure is missing");
assert(tripleTakePrivacy.includes("remain on your device"), "Triple Take saved-image retention is missing");
assert(!tripleTakePrivacy.includes("AdMob"), "Triple Take must not inherit another app's advertising disclosure");
const shortcutsPrivacy = await read("apps/shortcuts-browser/privacy.html");
assert(shortcutsIndex.includes("16+") && shortcutsPrivacy.includes("16+"), "Shortcuts Browser age rating is inconsistent");
assert(shortcutsPrivacy.includes("Google Mobile Ads (AdMob)"), "Shortcuts Browser advertising disclosure is missing");

const taxIndex = await read("apps/tax-calculator/index.html");
const taxPrivacy = await read("apps/tax-calculator/privacy.html");
for (const rating of ["18+", "3+"]) {
  assert(taxIndex.includes(rating) && taxPrivacy.includes(rating), `Tax Calculator age rating ${rating} is inconsistent`);
}
assert(taxIndex.includes("contains advertising"), "Tax Calculator advertising label is missing");
assert(taxPrivacy.includes("The app uses Google Mobile Ads (AdMob)"), "Tax Calculator AdMob disclosure must be definitive");

const sitemap = await read("sitemap.xml");
assert(!sitemap.includes("sake-rhythm"), "sitemap.xml: hidden SakeRhythm page is still listed");

for (const url of [
  "https://ifapmzadu6.github.io/",
  "https://ifapmzadu6.github.io/apps/triple-take/",
  "https://ifapmzadu6.github.io/apps/otolume/",
  "https://ifapmzadu6.github.io/apps/shortcuts-browser/",
  "https://ifapmzadu6.github.io/apps/tax-calculator/",
  "https://ifapmzadu6.github.io/apps/flickless-keyboard/",
  "https://ifapmzadu6.github.io/apps/tsugidopa/",
  "https://ifapmzadu6.github.io/apps/playwoods/",
]) {
  assert(sitemap.includes(`<loc>${url}</loc>`), `sitemap.xml: missing ${url}`);
}

const robots = await read("robots.txt");
assert(!robots.includes("Disallow: /apps/sake-rhythm/"), "robots.txt: noindex pages must remain crawlable so crawlers can read the directive");
assert(robots.includes("Sitemap: https://ifapmzadu6.github.io/sitemap.xml"), "robots.txt: sitemap declaration is missing");

for (const relativePath of [
  "apps/sake-rhythm/index.html",
  "apps/sake-rhythm/privacy.html",
]) {
  const html = await read(relativePath);
  assert(html.includes('content="noindex,nofollow,noarchive"'), `${relativePath}: hidden page must be noindex`);
}

const tsugidopaIndex = await read("apps/tsugidopa/index.html");
assert(home.includes('href="/apps/tsugidopa/"'), "index.html: Tsugidopa introduction is missing");
assert(tsugidopaIndex.includes('href="https://apps.apple.com/app/id6834001911"'), "Tsugidopa App Store link is missing");
assert(!tsugidopaIndex.includes("App Store release planned"), "Tsugidopa must not show a planned release after launch");
assert(tsugidopaIndex.includes('content="index,follow"'), "Tsugidopa introduction must be publicly indexed");
const tsugidopaPrivacy = await read("apps/tsugidopa/privacy.html");
assert(tsugidopaPrivacy.includes("November 14, 2026"), "Tsugidopa policy revision date is missing");
assert(tsugidopaPrivacy.includes("only on your device"), "Tsugidopa on-device storage disclosure is missing");

const generatedCssFiles = (await listFiles(root)).filter((filePath) =>
  filePath.endsWith(".css"),
);
assert(generatedCssFiles.length > 0, "Astro build: generated stylesheet is missing");
const generatedCss = (
  await Promise.all(generatedCssFiles.map((filePath) => readFile(filePath, "utf8")))
).join("\n");
assert(!/#007aff/i.test(generatedCss), "generated CSS: old low-contrast blue remains");

console.log(
  `Validated the Astro build: ${allPages.length} HTML pages, ${staticFiles.length} static files, metadata, privacy disclosures, ratings, and internal links.`,
);

const playwoodsIndex = await read("apps/playwoods/index.html");
assert(playwoodsIndex.includes("App Store release planned"), "Playwoods must show a planned release before launch");
assert(playwoodsIndex.includes('href="privacy.html"'), "Playwoods privacy link is missing");
assert(playwoodsIndex.includes('href="https://play.playwoods.tootiredtotype.com/"'), "Playwoods web version link is missing");
assert(playwoodsIndex.includes('content="index,follow"'), "Playwoods introduction must be publicly indexed");
const playwoodsPrivacy = await read("apps/playwoods/privacy.html");
assert(playwoodsPrivacy.includes("December 3, 2026"), "Playwoods policy revision date is missing");
assert(playwoodsPrivacy.includes("only on your device"), "Playwoods on-device storage disclosure is missing");
assert(playwoodsPrivacy.includes("does not use your location"), "Playwoods location disclosure is missing");
