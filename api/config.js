import { handleConfig } from "../web/server.js";

export default function handler(req, res) {
  return handleConfig(req, res);
}
