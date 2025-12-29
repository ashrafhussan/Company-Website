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
  const max = 10;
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
    const website = String(body.website || "").trim();
    const helpTopic = String(body.helpTopic || "").trim();
    const message = String(body.message || "").trim();
    const sourcePage = String(body.sourcePage || "").trim();

    if (!fullName || fullName.length < 2) return void (context.res = jsonResponse(400, { ok: false, error: "Full name is required." }));
    if (!isValidEmail(email)) return void (context.res = jsonResponse(400, { ok: false, error: "A valid email is required." }));
    if (!message || message.length < 10) return void (context.res = jsonResponse(400, { ok: false, error: "Please add a short message (10+ chars)." }));

    const p = await getPool();
    await p.request()
      .input("FullName", sql.NVarChar(120), fullName)
      .input("Email", sql.NVarChar(320), email)
      .input("CompanyWebsite", sql.NVarChar(500), website || null)
      .input("HelpTopic", sql.NVarChar(80), helpTopic || null)
      .input("Message", sql.NVarChar(sql.MAX), message)
      .input("SourcePage", sql.NVarChar(200), sourcePage || null)
      .query(`
        INSERT INTO dbo.Leads (FullName, Email, CompanyWebsite, HelpTopic, Message, SourcePage)
        VALUES (@FullName, @Email, @CompanyWebsite, @HelpTopic, @Message, @SourcePage);
      `);

    context.res = jsonResponse(200, { ok: true, message: "Thanks — we received your enquiry." });
  } catch (err) {
    context.log.error(err);
    context.res = jsonResponse(500, { ok: false, error: "Server error. Please try again." });
  }
};
