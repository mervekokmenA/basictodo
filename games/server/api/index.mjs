// Vercel entry point; vercel.json sends every path here.
import { buildHandler } from '../src/app.mjs';

let ready;
export default async function (req, res) {
  ready ??= buildHandler();
  const { handler } = await ready;
  handler(req, res);
}
