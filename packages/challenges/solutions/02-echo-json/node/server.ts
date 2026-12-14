import express from "express";

const app = express();
const port = Number(process.env.PORT ?? 3000);

app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.post("/echo", (req, res) => {
  res.json(req.body);
});

app.listen(port, () => {
  console.log(`Server listening on port ${port}`);
});
