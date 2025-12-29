const sql = require("mssql");

let pool;

function isValidEmail(email) {
  if (typeof email !== "string") return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function getClientIp(req) {
  const xff = (req.headers && (req.headers["x-forwarded-for"] || req.headers["X-Forwarded-For"])) || "";
  const ip = String(xff).split(",")[0].trim();
  return ip || (req.headers && (req.headers["x-client-ip"] || req.headers["X-Client-Ip"])) || "unknown";
}

const RATE = new Map();
function rateLimited(ip) {
  const now = Date.now();
  const windowMs = 60_000;
  const max = 8;
  const entry = RATE.get(ip) || { count: 0, ts: now };
  if (now - entry.ts > windowMs) {
    RATE.set(ip, { count: 1, ts: now });
    return false;
  }
  entry.count += 1;
  RATE.set(ip, entry);
  return entry.count > max;
}

async function getPool() {
  if (pool) return pool;
  const connStr = process.env.SQL_CONNECTION_STRING;
  if (!connStr) throw new Error("Missing SQL_CONNECTION_STRING app setting.");
  pool = await sql.connect(connStr);
  return pool;
}

function jsonResponse(status, body) {
  return { status, headers: { "content-type": "application/json" }, body };
}

module.exports = async function (context, req) {
  try {
    const ip = getClientIp(req);
    if (rateLimited(ip)) {
      context.res = jsonResponse(429, { ok: false, error: "Too many requests. Please try again shortly." });
      return;
    }

    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    if (body && typeof body._hp === "string" && body._hp.trim().length > 0) {
      context.res = jsonResponse(200, { ok: true });
      return;
    }

    const fullName = String(body.fullName || "").trim();
    const email = String(body.email || "").trim();
    const date = String(body.date || "").trim();
    const time = String(body.time || "").trim();
    const medium = String(body.medium || "").trim();
    const goal = String(body.goal || "").trim();
    const sourcePage = String(body.sourcePage || "").trim();

    if (!fullName || fullName.length < 2) return void (context.res = jsonResponse(400, { ok: false, error: "Your name is required." }));
    if (!isValidEmail(email)) return void (context.res = jsonResponse(400, { ok: false, error: "A valid email is required." }));
    if (!date) return void (context.res = jsonResponse(400, { ok: false, error: "Please select a date." }));
    if (!time) return void (context.res = jsonResponse(400, { ok: false, error: "Please select a time." }));
    if (!medium) return void (context.res = jsonResponse(400, { ok: false, error: "Please select a preferred medium." }));
    if (!goal || goal.length < 8) return void (context.res = jsonResponse(400, { ok: false, error: "Please describe your goal (8+ characters)." }));

    const p = await getPool();
    await p.request()
      .input("FullName", sql.NVarChar(120), fullName)
      .input("Email", sql.NVarChar(320), email)
      .input("BookingDate", sql.NVarChar(10), date)
      .input("BookingTime", sql.NVarChar(10), time)
      .input("Medium", sql.NVarChar(40), medium)
      .input("Goal", sql.NVarChar(sql.MAX), goal)
      .input("SourcePage", sql.NVarChar(200), sourcePage || null)
      .query(`
        INSERT INTO dbo.Bookings (FullName, Email, BookingDate, BookingTime, Medium, Goal, SourcePage)
        VALUES (@FullName, @Email, @BookingDate, @BookingTime, @Medium, @Goal, @SourcePage);
      `);

    context.res = jsonResponse(200, { ok: true, message: "Booking request received. We’ll email you shortly." });
  } catch (err) {
    context.log.error(err);
    context.res = jsonResponse(500, { ok: false, error: "Server error. Please try again." });
  }
};
