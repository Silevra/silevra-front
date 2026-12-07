const apiOrigin = "https://silevra-back.onrender.com";

export function onRequest({ request }) {
  const url = new URL(request.url);
  const upstream = new URL(apiOrigin);
  upstream.pathname = url.pathname;
  upstream.search = url.search;

  return fetch(new Request(upstream, request), {
    redirect: "manual",
    cache: "no-store",
  });
}
