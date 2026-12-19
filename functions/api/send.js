export async function onRequestPost(context) {
  const { request } = context;
  const body = await request.text();

  // Forward client IP in memory only so send-message can compute a salted rate-limit hash.
  const rateIp = request.headers.get("cf-connecting-ip") || "";
  const upstreamHeaders = {
    "Content-Type": "application/json",
    apikey: request.headers.get("apikey") || "",
    Authorization: request.headers.get("Authorization") || "",
  };
  if (rateIp) upstreamHeaders["x-rate-ip"] = rateIp;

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
