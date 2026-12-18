import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import worker from "../api/bookstore.js";

const origin = "https://ein-hamelech.shakedshira.com";
const read = file => readFileSync(new URL("../dist/" + file, import.meta.url), "utf8");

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
  const json = home.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1];
  const graph = JSON.parse(json)["@graph"];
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
