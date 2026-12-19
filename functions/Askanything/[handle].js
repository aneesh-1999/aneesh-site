export async function onRequest(context) {
  var url = new URL(context.request.url);
  var handle = String((context.params && context.params.handle) || "").trim();
  if (!handle || handle === "index.html" || handle === "manifest.webmanifest") {
    return context.next();
  }
  var target = new URL("/u/", url.origin);
  return context.env.ASSETS.fetch(new Request(target.toString(), {
    method: "GET",
    headers: context.request.headers
  }));
}
