import { searchContent } from "../services/postService.js";

export const search = async (req, res) => {
  res.json(await searchContent({
    q: req.query.q,
    type: req.query.type,
    page: Number.parseInt(req.query.page || "1", 10),
    limit: Number.parseInt(req.query.limit || "10", 10),
  }));
};
