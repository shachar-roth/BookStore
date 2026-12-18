export default {
  fetch(request, env) {
    const url = new URL(request.url);
    if (url.protocol === "http:" && url.hostname === "ein-hamelech.shakedshira.com") {
      url.protocol = "https:";
      return Response.redirect(url.href, 308);
    }
    return env.ASSETS.fetch(request);
  }
};
