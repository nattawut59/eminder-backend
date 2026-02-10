// server.js
require("dotenv").config();
const express = require("express");
const cors = require("cors");
const { z } = require("zod");
const db = require("./db");

const app = express();
app.use(cors());
app.use(express.json());

// --- schemas ---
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

// --- routes ---
app.get("/health", (_, res) => res.json({ ok: true }));

// save/update push token
app.post("/users/push-token", async (req, res) => {
  const parsed = saveTokenSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json(parsed.error);

  const { userId, pushToken } = parsed.data;

  // upsert แบบง่าย: อัปเดต user ถ้ามี ไม่มีก็สร้าง
  const [rows] = await db.query("SELECT id FROM users WHERE id = ?", [userId]);
  if (rows.length === 0) {
    await db.query("INSERT INTO users (id, name, push_token) VALUES (?, ?, ?)", [
      userId,
      `user-${userId}`,
      pushToken,
    ]);
  } else {
    await db.query("UPDATE users SET push_token=? WHERE id=?", [pushToken, userId]);
  }

  res.json({ ok: true });
});

// create reminder
app.post("/reminders", async (req, res) => {
  const parsed = reminderSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json(parsed.error);

  const { userId, title, body, hour, minute, enabled, timezone } = parsed.data;
  const [result] = await db.query(
    `INSERT INTO reminders (user_id, title, body, hour, minute, enabled, timezone)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [userId, title, body || "", hour, minute, enabled, timezone]
  );

  res.status(201).json({ id: result.insertId, ...parsed.data });
});

// list reminders for user
app.get("/reminders", async (req, res) => {
  const userId = Number(req.query.userId);
  if (!userId) return res.status(400).json({ error: "userId required" });

  const [rows] = await db.query(
    `SELECT id, user_id, title, body, hour, minute, enabled, timezone
     FROM reminders WHERE user_id=? ORDER BY id DESC`,
    [userId]
  );
  res.json(rows);
});

// update reminder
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
  if (fields.length === 0) return res.status(400).json({ error: "no fields" });

  values.push(id);
  await db.query(`UPDATE reminders SET ${fields.join(", ")} WHERE id=?`, values);
  res.json({ ok: true });
});

// delete reminder
app.delete("/reminders/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!id) return res.status(400).json({ error: "invalid id" });

  await db.query("DELETE FROM reminders WHERE id=?", [id]);
  res.json({ ok: true });
});

app.listen(process.env.PORT || 4000, () => {
  console.log("API running on port", process.env.PORT || 4000);
});
