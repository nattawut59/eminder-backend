require("dotenv").config();
const express = require("express");
const cors = require("cors");
const { z } = require("zod");
const db = require("./db");

const app = express();
app.use(cors());
app.use(express.json());

/* ================= ROOT ================= */
app.get("/", (_, res) => {
  res.json({
    message: "Reminder Backend Running 🚀",
    endpoints: [
      "GET /health",
      "POST /users/push-token",
      "POST /reminders",
      "GET /reminders?userId=1",
      "PUT /reminders/:id",
      "DELETE /reminders/:id"
    ]
  });
});

/* ================= HEALTH ================= */
app.get("/health", async (_, res) => {
  try {
    await db.query("SELECT 1");
    res.json({ ok: true, db: "connected" });
  } catch (err) {
    res.status(500).json({ ok: false, db: "disconnected", error: err.message });
  }
});

/* ================= SCHEMAS ================= */
const saveTokenSchema = z.object({
  userId: z.number().int().positive(),
  pushToken: z.string().min(10),
});

const reminderSchema = z.object({
  userId: z.number().int().positive(),
  title: z.string().min(1).max(120),
  body: z.string().max(255).optional().default(""),
  hour: z.number().int().min(0).max(23),
  minute: z.number().int().min(0).max(59),
  enabled: z.boolean().optional().default(true),
  timezone: z.string().optional().default("Asia/Bangkok"),
});

/* ================= PUSH TOKEN ================= */
app.post("/users/push-token", async (req, res) => {
  const parsed = saveTokenSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json(parsed.error);

  const { userId, pushToken } = parsed.data;

  const [rows] = await db.query("SELECT id FROM users WHERE id = ?", [userId]);
  if (rows.length === 0) {
    await db.query(
      "INSERT INTO users (id, name, push_token) VALUES (?, ?, ?)",
      [userId, `user-${userId}`, pushToken]
    );
  } else {
    await db.query(
      "UPDATE users SET push_token=? WHERE id=?",
      [pushToken, userId]
    );
  }

  res.json({ ok: true });
});

/* ================= CREATE REMINDER ================= */
app.post("/reminders", async (req, res) => {
  const parsed = reminderSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json(parsed.error);

  const { userId, title, body, hour, minute, enabled, timezone } = parsed.data;

  const [result] = await db.query(
    `INSERT INTO reminders (user_id, title, body, hour, minute, enabled, timezone)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [userId, title, body || "", hour, minute, enabled, timezone]
  );

  res.status(201).json({ id: result.insertId });
});

/* ================= LIST REMINDERS ================= */
app.get("/reminders", async (req, res) => {
  const userId = Number(req.query.userId);
  if (!userId) return res.status(400).json({ error: "userId required" });

  const [rows] = await db.query(
    `SELECT * FROM reminders WHERE user_id=? ORDER BY id DESC`,
    [userId]
  );

  res.json(rows);
});

/* ================= UPDATE ================= */
app.put("/reminders/:id", async (req, res) => {
  const id = Number(req.params.id);
  const parsed = reminderSchema.partial().safeParse(req.body);

  if (!id) return res.status(400).json({ error: "invalid id" });
  if (!parsed.success) return res.status(400).json(parsed.error);

  const data = parsed.data;
  const fields = [];
  const values = [];

  for (const [k, v] of Object.entries(data)) {
    fields.push(`${k === "userId" ? "user_id" : k}=?`);
    values.push(v);
  }

  if (!fields.length)
    return res.status(400).json({ error: "no fields to update" });

  values.push(id);

  await db.query(
    `UPDATE reminders SET ${fields.join(", ")} WHERE id=?`,
    values
  );

  res.json({ ok: true });
});

/* ================= DELETE ================= */
app.delete("/reminders/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!id) return res.status(400).json({ error: "invalid id" });

  await db.query("DELETE FROM reminders WHERE id=?", [id]);
  res.json({ ok: true });
});

/* ================= LOCAL ONLY ================= */
if (!process.env.VERCEL) {
  const PORT = process.env.PORT || 4000;
  app.listen(PORT, () =>
    console.log(`Server running on http://localhost:${PORT}`)
  );
}

/* ================= EXPORT FOR VERCEL ================= */
module.exports = app;
