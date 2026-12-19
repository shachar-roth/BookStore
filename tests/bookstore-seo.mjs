import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import worker from "../api/bookstore.js";

const origin = "https://ein-hamelech.shakedshira.com";
const read = file => readFileSync(new URL("../dist/" + file, import.meta.url), "utf8");
const structuredData = html => JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1]);

test("every public page has a clean canonical and a distinct Hebrew description", () => {
  const urls = new Set();
  const descriptions = new Set();
  const links = new Set();
  const files = readdirSync(new URL("../dist/", import.meta.url), { recursive: true });
  for (const file of files.filter(name => name.endsWith(".html"))) {
    const html = read(file.replaceAll("\\", "/"));
    const url = origin + "/" + file.replaceAll("\\", "/").replace(/^(index\.html)$|\.html$/, "");
    const canonicals = [...html.matchAll(/<link rel="canonical" href="([^"]+)"/g)];
    assert.deepEqual(canonicals.map(match => match[1]), [url]);
    urls.add(url);
    const description = html.match(/<meta name="description" content="([^"]+)"/)?.[1];
    assert.match(description, /[א-ת]|&#x5[D-F][0-9A-F];/i, url);
    assert(!descriptions.has(description), url);
    descriptions.add(description);
    for (const [, href] of html.matchAll(/<a\s[^>]*?href="([^"]+)"/g)) {
      const target = new URL(href, url);
      if (target.origin === origin && !target.pathname.startsWith("/media/"))
        links.add(target.origin + target.pathname);
    }
  }
  for (const [, url] of read("sitemap.xml").matchAll(/<loc>([^<]+)<\/loc>/g))
    links.add(url);
  for (const url of links) assert(urls.has(url), url);
});

test("the series and books reference the visible author and publisher", () => {
  const home = read("index.html");
  const graph = structuredData(home)["@graph"];
  const get = type => graph.find(item => item["@type"] === type);
  for (const type of ["Person", "Organization"])
    assert(home.includes('href="' + get(type).url + '"'));
  const books = graph.filter(item => item["@type"] === "Book");
  assert.equal(books.length, 2);
  for (const book of books) {
    assert.equal(book.author["@id"], get("Person")["@id"]);
    assert.equal(book.isPartOf["@id"], get("BookSeries")["@id"]);
  }
  assert.equal(books[0].publisher["@id"], get("Organization")["@id"]);
  assert.equal(books[0].isbn, "9789655960082");
  assert.equal(books[0].numberOfPages, 313);
  assert.equal(books[1].isbn, undefined);
  assert.equal(books[1].numberOfPages, undefined);
});

test("the HTML sample contains the introduction and all six chapters without JavaScript", () => {
  const sections = JSON.parse(readFileSync(new URL("../App_Data/first-chapters.json", import.meta.url), "utf8"));
  const html = read("first-chapters.html");
  assert.match(html, /class="pdf-book-viewer"/);
  const article = html.match(/<article class="sample-text"[^>]*>([\s\S]*?)<\/article>/)[1]
    .replace(/&#x([\da-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replaceAll("&quot;", '"');
  assert.deepEqual(sections.map(s => s.Id), [
    "prologue", "ein-hamelech", "chapter-1", "chapter-2", "chapter-3", "chapter-4", "chapter-5", "chapter-6"
  ]);
  for (const section of sections) {
    assert(article.includes('href="#' + section.Id + '"'));
    assert(article.includes('id="' + section.Id + '"'));
    assert(article.includes("<h3>" + section.Title + "</h3>"));
  }
  const paragraphs = [...article.matchAll(/<p dir="auto">([^<]+)<\/p>/g)].map(match => match[1]);
  assert.deepEqual(paragraphs, sections.flatMap(section => section.Paragraphs));
  assert.doesNotMatch(article, /\uFFFD/);
  assert.match(article, /שנת 586 לפני הספירה/);
  assert.match(article, /מה הוא מסתיר\?[\s\S]+href="\/order"/);
});

test("the order page identifies the book and links to the sample and digital edition", () => {
  const html = read("order.html").replace(/&#x([\da-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)));
  assert.match(html, /<title>עין המלך והנערה בנקבה.*שקד שירה רוט<\/title>/);
  assert.match(html, /<h1[^>]*>עין המלך והנערה בנקבה<\/h1>/);
  assert(html.includes('<bdi dir="ltr">978-965-596-008-2</bdi>'));
  assert(html.includes("מהדורה מודפסת: 313 עמודים"));
  assert(html.includes('src="media/book-covers/haneara-banikba.png"'));
  assert(html.includes('href="/first-chapters"'));
  assert(html.includes('href="https://www.e-vrit.co.il/product/40504/"'));
});

test("the order page offers only the printed book at the displayed checkout price", () => {
  const html = read("order.html");
  const product = structuredData(html);
  const book = structuredData(read("index.html"))["@graph"].find(item => item.isbn);
  assert.equal(product["@context"], "https://schema.org");
  assert.deepEqual(product["@type"], ["Product", "Book"]);
  for (const field of ["@id", "name", "image", "isbn", "numberOfPages", "inLanguage"])
    assert.equal(product[field], book[field], field);
  for (const field of ["author", "publisher"])
    assert.equal(product[field]["@id"], book[field]["@id"]);
  const visible = html.replace(/&#x([\da-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)));
  assert(visible.includes('<p class="product-synopsis">' + product.description + '</p>'));
  const offer = product.offers;
  assert.equal(offer["@type"], "Offer");
  assert.equal(offer.url, origin + "/order");
  assert.equal(offer.priceCurrency, "ILS");
  assert.equal(offer.availability, "https://schema.org/InStock");
  assert(visible.includes('ספר מודפס <span>' + offer.price + ' ₪</span>'));
  assert(read("order-details.html").includes('data-order-unit-price>' + offer.price + '</span>'));
});

test("reader and checkout keep order routes and delivery parameters", () => {
  assert.match(read("first-chapters.html"), /href="\/order"/);
  for (const method of ["self-pickup", "israel-mail"])
    assert(read("order.html").includes('/order-details?bookType=physical&amp;deliveryMethod=' + method));
  assert.match(read("order-details.html"), /data-thanks-url="\/order-thanks"/);
});

test("HTTP upgrades preserve paths and queries, HTTPS passes through to static assets", async () => {
  for (const path of ["/", "/bonus/chapter-992c925e.html", "/order-thanks?orderRef=EM-TEST&quantity=1"]) {
    const target = origin + path;
    const redirect = await worker.fetch(new Request(target.replace("https:", "http:")), {});
    assert.equal(redirect.status, 308);
    assert.equal(redirect.headers.get("location"), target);
    const request = new Request(target);
    assert.equal(await worker.fetch(request, { ASSETS: { fetch: req => req } }), request);
  }
});
