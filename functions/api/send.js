export async function onRequestPost(context) {
  const { request } = context;
  const body = await request.text();

  const cf = request.cf || {};
  const locationParts = [cf.city, cf.country].filter(Boolean);
  const senderLocation = locationParts.join(", ");
  const senderIp = request.headers.get("cf-connecting-ip") || "";

  const upstreamHeaders = {
    "Content-Type": "application/json",
    apikey: request.headers.get("apikey") || "",
    Authorization: request.headers.get("Authorization") || "",
  };
  if (senderIp) upstreamHeaders["x-sender-ip"] = senderIp;
  if (senderLocation) upstreamHeaders["x-sender-location"] = encodeURIComponent(senderLocation);

  const upstream = await fetch(
    "https://zzfseumrnofpsdgdbxkw.supabase.co/functions/v1/send-message",
    {
      method: "POST",
      headers: upstreamHeaders,
      body,
    },
  );

  const text = await upstream.text();
  return new Response(text, {
    status: upstream.status,
    headers: { "Content-Type": "application/json" },
  });
}
