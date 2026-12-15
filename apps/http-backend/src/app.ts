import express from "express";

const app: express.Application = express();
const PORT = 3000;

app.use(express.json());

app.get("/health", (req, res) => {
    res.status(200).send("OK");
});

export default app