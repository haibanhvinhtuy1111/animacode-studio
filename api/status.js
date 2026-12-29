export default function handler(_req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  return res.status(200).json({ hasServerKey: Boolean(process.env.GEMINI_API_KEY) });
}
